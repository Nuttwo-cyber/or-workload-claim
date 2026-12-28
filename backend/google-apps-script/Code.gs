/**
 * ============================================================================
 * OR Workload Compensation Claim - Zero-Cost Google Sheets Cloud Backend
 * ============================================================================
 * วิธีติดตั้ง (ใช้เวลา 3 นาที ฟรี 100%):
 * 1. สร้าง Google Sheet ใหม่ที่ https://sheets.new
 * 2. ไปที่เมนู ส่วนขยาย (Extensions) -> Apps Script
 * 3. ลบโค้ดเดิมทั้งหมด แล้ววางโค้ดนี้ลงไป กดบันทึก (Ctrl+S)
 * 4. กดปุ่ม "ทำให้ใช้งานได้" (Deploy) -> "การทำให้ใช้งานได้รายการใหม่" (New deployment)
 * 5. เลือกประเภทเป็น "เว็บแอป" (Web app)
 *    - ดำเนินการในฐานะ (Execute as): ฉัน (Me)
 *    - ผู้มีสิทธิ์เข้าถึง (Who has access): ทุกคน (Anyone)
 * 6. กด "ทำให้ใช้งานได้" (Deploy) และอนุญาตสิทธิ์ แล้วคัดลอก Web App URL ไปวางในแอป
 * ============================================================================
 */

var DB_SHEET_NAME = 'OR_Workload_DB';
var SUMMARY_SHEET_NAME = 'Summary_Log';
var CHUNK_SIZE = 45000; // แบ่งคอลัมน์อัตโนมัติเมื่อข้อมูลเกิน 45,000 ตัวอักษร (ขีดจำกัดเซลล์ Google Sheets คือ 50,000)

var THAI_MONTHS_MAP = [
  '',
  'มกราคม',
  'กุมภาพันธ์',
  'มีนาคม',
  'เมษายน',
  'พฤษภาคม',
  'มิถุนายน',
  'กรกฎาคม',
  'สิงหาคม',
  'กันยายน',
  'ตุลาคม',
  'พฤศจิกายน',
  'ธันวาคม'
];

/**
 * สร้างหรือดึงชีตฐานข้อมูลหลัก (OR_Workload_DB)
 */
function getOrCreateDbSheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(DB_SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(DB_SHEET_NAME);
    sheet.getRange(1, 1, 1, 4).setValues([['id', 'updatedAt', 'staffCount', 'jsonPayload']]);
    sheet.getRange(1, 1, 1, 4).setFontWeight('bold').setBackground('#e2e8f0');
    sheet.setFrozenRows(1);
  }
  return sheet;
}

/**
 * สร้างหรือดึงชีตสรุปรายการสำหรับอ่านง่าย (Summary_Log)
 */
function getOrCreateSummarySheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(SUMMARY_SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(SUMMARY_SHEET_NAME);
    var headers = [
      'รหัสเดือน (ID)',
      'เดือน / ปี (พ.ศ.)',
      'หน่วยงาน',
      'จำนวนเจ้าหน้าที่ (คน)',
      'ยอดเบิกรวมทั้งสิ้น (บาท)',
      'อัปเดตล่าสุด'
    ];
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
    sheet.getRange(1, 1, 1, headers.length).setFontWeight('bold').setBackground('#dbeafe');
    sheet.setFrozenRows(1);
    sheet.setColumnWidth(1, 120);
    sheet.setColumnWidth(2, 160);
    sheet.setColumnWidth(3, 280);
    sheet.setColumnWidth(4, 150);
    sheet.setColumnWidth(5, 180);
    sheet.setColumnWidth(6, 200);
  }
  return sheet;
}

/**
 * ส่งผลลัพธ์กลับเป็น JSON
 */
function jsonResponse_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

/**
 * คำนวณยอดเงินรวมทั้งสิ้น (บาท) จากข้อมูล doc
 */
function computeTotalBaht_(doc) {
  var total = 0;
  if (!doc || !Array.isArray(doc.staff)) return 0;
  var shifts = ['morning', 'afternoon', 'night'];
  for (var i = 0; i < doc.staff.length; i++) {
    var person = doc.staff[i];
    if (!person || !person.entries) continue;
    for (var s = 0; s < shifts.length; s++) {
      var shiftEntries = person.entries[shifts[s]];
      if (!shiftEntries) continue;
      var days = Object.keys(shiftEntries);
      for (var d = 0; d < days.length; d++) {
        var cell = shiftEntries[days[d]];
        if (!cell) continue;
        total += (Number(cell.ot) || 0) + (Number(cell.work) || 0) + (Number(cell.oncall) || 0);
      }
    }
  }
  return Math.round(total * 100) / 100;
}

/**
 * อัปเดตตารางสรุป Summary_Log
 */
function updateSummaryLog_(id, updatedAt, staffCount, payload) {
  try {
    var sheet = getOrCreateSummarySheet_();
    var header = (payload && payload.header) ? payload.header : {};
    var monthNum = Number(header.month) || 0;
    var monthName = THAI_MONTHS_MAP[monthNum] || '';
    var yearStr = header.buddhistYear ? String(header.buddhistYear) : '';
    var monthYearLabel = (monthName && yearStr) ? (monthName + ' ' + yearStr) : id;
    var dept = header.department || header.unit || 'งานห้องผ่าตัด';
    var totalBaht = computeTotalBaht_(payload);

    var lastRow = sheet.getLastRow();
    var targetRow = -1;
    if (lastRow >= 2) {
      var ids = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
      for (var i = 0; i < ids.length; i++) {
        if (String(ids[i][0]) === String(id)) {
          targetRow = i + 2;
          break;
        }
      }
    }
    if (targetRow === -1) {
      targetRow = lastRow + 1;
    }

    var rowData = [String(id), monthYearLabel, dept, Number(staffCount) || 0, totalBaht, updatedAt];
    sheet.getRange(targetRow, 1, 1, rowData.length).setValues([rowData]);
    sheet.getRange(targetRow, 5).setNumberFormat('#,##0.00');
  } catch (err) {
    // ไม่ให้ error ใน Summary_Log ขัดขวางการบันทึกหลัก
    Logger.log('Summary_Log update skipped: ' + err);
  }
}

/**
 * แบ่งข้อความยาวเป็นชิ้นย่อยไม่เกิน CHUNK_SIZE ตัวอักษร
 */
function splitIntoChunks_(str) {
  var chunks = [];
  if (!str) return [''];
  for (var i = 0; i < str.length; i += CHUNK_SIZE) {
    chunks.push(str.substring(i, i + CHUNK_SIZE));
  }
  return chunks;
}

/**
 * รองรับคำขอ GET:
 * - ?action=ping
 * - ?action=list
 * - ?action=get&id=2569-06
 */
function doGet(e) {
  try {
    var params = (e && e.parameter) ? e.parameter : {};
    var action = String(params.action || 'ping').toLowerCase();

    if (action === 'ping') {
      var ss = SpreadsheetApp.getActiveSpreadsheet();
      return jsonResponse_({
        ok: true,
        message: 'เชื่อมต่อ Google Sheets สำเร็จ',
        spreadsheetName: ss ? ss.getName() : '',
        timestamp: new Date().toISOString()
      });
    }

    var sheet = getOrCreateDbSheet_();
    var lastRow = sheet.getLastRow();

    if (action === 'list') {
      var months = [];
      if (lastRow >= 2) {
        var metaRows = sheet.getRange(2, 1, lastRow - 1, 3).getValues();
        for (var i = 0; i < metaRows.length; i++) {
          var rowId = String(metaRows[i][0] || '').trim();
          if (!rowId) continue;
          months.push({
            id: rowId,
            updatedAt: String(metaRows[i][1] || ''),
            staffCount: Number(metaRows[i][2]) || 0
          });
        }
      }
      months.sort(function (a, b) {
        return b.id.localeCompare(a.id);
      });
      return jsonResponse_({
        ok: true,
        months: months,
        message: 'โหลดรายการเดือนสำเร็จ'
      });
    }

    if (action === 'get') {
      var targetId = String(params.id || '').trim();
      if (!targetId) {
        return jsonResponse_({ ok: false, data: null, message: 'กรุณาระบุพารามิเตอร์ id' });
      }
      if (lastRow < 2) {
        return jsonResponse_({ ok: true, data: null, message: 'ยังไม่มีข้อมูลเดือนนี้บนคลาวด์' });
      }

      var lastCol = Math.max(sheet.getLastColumn(), 4);
      var idCol = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
      var foundRow = -1;
      for (var r = 0; r < idCol.length; r++) {
        if (String(idCol[r][0]).trim() === targetId) {
          foundRow = r + 2;
          break;
        }
      }

      if (foundRow === -1) {
        return jsonResponse_({ ok: true, data: null, message: 'ยังไม่มีข้อมูลเดือนนี้บนคลาวด์' });
      }

      var rowVals = sheet.getRange(foundRow, 4, 1, lastCol - 3).getValues()[0];
      var jsonStr = '';
      for (var c = 0; c < rowVals.length; c++) {
        if (rowVals[c] !== null && rowVals[c] !== undefined && rowVals[c] !== '') {
          jsonStr += String(rowVals[c]);
        }
      }

      var parsedDoc = jsonStr ? JSON.parse(jsonStr) : null;
      return jsonResponse_({
        ok: true,
        data: parsedDoc,
        message: 'โหลดข้อมูลสำเร็จ'
      });
    }

    return jsonResponse_({ ok: false, message: 'ไม่รู้จัก action: ' + action });
  } catch (err) {
    return jsonResponse_({
      ok: false,
      message: 'เกิดข้อผิดพลาดฝั่งเซิร์ฟเวอร์: ' + (err && err.message ? err.message : String(err))
    });
  }
}

/**
 * รองรับคำขอ POST:
 * Body (text/plain JSON): { action: 'save', id: '2569-06', payload: { ... } }
 */
function doPost(e) {
  var lock = LockService.getScriptLock();
  var hasLock = false;
  try {
    hasLock = lock.tryLock(25000);
    if (!hasLock) {
      return jsonResponse_({
        ok: false,
        message: 'มีเครื่องอื่นกำลังบันทึกข้อมูลอยู่ กรุณาลองใหม่อีกครั้งในอีกสักครู่'
      });
    }

    var rawBody = (e && e.postData && e.postData.contents) ? e.postData.contents : '';
    if (!rawBody) {
      return jsonResponse_({ ok: false, message: 'ไม่พบข้อมูลที่ส่งมาในคำขอ' });
    }

    var body = JSON.parse(rawBody);
    var action = String(body.action || 'save').toLowerCase();

    if (action !== 'save') {
      return jsonResponse_({ ok: false, message: 'ไม่รองรับ POST action: ' + action });
    }

    var id = String(body.id || (body.payload && body.payload.id) || '').trim();
    var payload = body.payload;
    if (!id || !payload || typeof payload !== 'object') {
      return jsonResponse_({ ok: false, message: 'ข้อมูลเอกสาร (id หรือ payload) ไม่ครบถ้วน' });
    }

    var updatedAt = payload.updatedAt || new Date().toISOString();
    payload.updatedAt = updatedAt;
    var staffCount = Array.isArray(payload.staff) ? payload.staff.length : 0;

    var jsonStr = JSON.stringify(payload);
    var chunks = splitIntoChunks_(jsonStr);

    var sheet = getOrCreateDbSheet_();
    var lastRow = sheet.getLastRow();
    var targetRow = -1;

    if (lastRow >= 2) {
      var idValues = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
      for (var i = 0; i < idValues.length; i++) {
        if (String(idValues[i][0]).trim() === id) {
          targetRow = i + 2;
          break;
        }
      }
    }
    if (targetRow === -1) {
      targetRow = lastRow + 1;
    }

    // ตรวจสอบจำนวนคอลัมน์เดิม เพื่อเคลียร์คอลัมน์ chunk ส่วนเกินหากข้อมูลใหม่สั้นลง
    var existingCols = Math.max(sheet.getLastColumn(), 4);
    var neededCols = 3 + chunks.length;
    var totalWriteCols = Math.max(existingCols, neededCols);

    // เพิ่มหัวคอลัมน์ chunk ใหม่หากจำเป็น
    if (neededCols > existingCols) {
      var extraHeaders = [];
      for (var col = existingCols + 1; col <= neededCols; col++) {
        extraHeaders.push('jsonPayload_part' + (col - 3));
      }
      sheet.getRange(1, existingCols + 1, 1, extraHeaders.length)
        .setValues([extraHeaders])
        .setFontWeight('bold')
        .setBackground('#e2e8f0');
    }

    var rowValues = [id, updatedAt, staffCount];
    for (var k = 0; k < chunks.length; k++) {
      rowValues.push(chunks[k]);
    }
    while (rowValues.length < totalWriteCols) {
      rowValues.push('');
    }

    sheet.getRange(targetRow, 1, 1, rowValues.length).setValues([rowValues]);

    // อัปเดตชีตสรุป Summary_Log
    updateSummaryLog_(id, updatedAt, staffCount, payload);

    return jsonResponse_({
      ok: true,
      id: id,
      updatedAt: updatedAt,
      staffCount: staffCount,
      chunks: chunks.length,
      message: 'บันทึกข้อมูลขึ้น Google Sheets สำเร็จ'
    });
  } catch (err) {
    return jsonResponse_({
      ok: false,
      message: 'บันทึกข้อมูลไม่สำเร็จ: ' + (err && err.message ? err.message : String(err))
    });
  } finally {
    if (hasLock) {
      lock.releaseLock();
    }
  }
}
