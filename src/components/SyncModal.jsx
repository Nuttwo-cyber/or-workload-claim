import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  Cloud,
  CloudUpload,
  CloudDownload,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Copy,
  Check,
  Download,
  Upload,
  BookOpen,
  FileJson,
  Globe,
  Link2,
  Loader2,
  Calendar,
  Users,
  Clock,
} from 'lucide-react';
import {
  saveSyncConfig,
  testConnection,
  listRemoteMonths,
  fetchRemoteDoc,
  saveRemoteDoc,
  exportDocJson,
  importDocJson,
} from '../services/cloudSync';

const THAI_MONTHS = [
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
  'ธันวาคม',
];

const APPS_SCRIPT_CODE = `/**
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

function jsonResponse_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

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
    Logger.log('Summary_Log update skipped: ' + err);
  }
}

function splitIntoChunks_(str) {
  var chunks = [];
  if (!str) return [''];
  for (var i = 0; i < str.length; i += CHUNK_SIZE) {
    chunks.push(str.substring(i, i + CHUNK_SIZE));
  }
  return chunks;
}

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

    var existingCols = Math.max(sheet.getLastColumn(), 4);
    var neededCols = 3 + chunks.length;
    var totalWriteCols = Math.max(existingCols, neededCols);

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
}`;

function formatMonthLabel(monthId) {
  if (!monthId) return '-';
  const parts = String(monthId).split('-');
  if (parts.length === 2) {
    const year = parts[0];
    const monthNum = parseInt(parts[1], 10);
    if (THAI_MONTHS[monthNum]) {
      return `${THAI_MONTHS[monthNum]} ${year}`;
    }
  }
  return monthId;
}

function formatThaiDateTime(isoString) {
  if (!isoString) return 'ยังไม่เคยซิงก์';
  try {
    const d = new Date(isoString);
    if (Number.isNaN(d.getTime())) return isoString;
    return d.toLocaleString('th-TH', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return isoString;
  }
}

export default function SyncModal({
  isOpen,
  onClose,
  doc,
  onLoadDoc,
  syncConfig,
  onSyncConfigChange,
  onSyncStatusChange,
}) {
  const [activeTab, setActiveTab] = useState('cloud'); // 'cloud' | 'guide' | 'backup'
  const [urlInput, setUrlInput] = useState(syncConfig?.scriptUrl || '');
  const [busyAction, setBusyAction] = useState(null); // 'test' | 'push' | 'pull' | 'list' | 'open:<id>'
  const [feedback, setFeedback] = useState(null); // { type: 'success' | 'error' | 'info', text: string }
  const [remoteMonths, setRemoteMonths] = useState([]);
  const [copiedCode, setCopiedCode] = useState(false);
  const [showCodePreview, setShowCodePreview] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const fileInputRef = useRef(null);

  useEffect(() => {
    if (isOpen) {
      setUrlInput(syncConfig?.scriptUrl || '');
      setFeedback(null);
      if (syncConfig?.scriptUrl) {
        handleRefreshList(syncConfig.scriptUrl, true);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const updateConfig = (patch) => {
    const next = saveSyncConfig({ ...syncConfig, ...patch });
    onSyncConfigChange?.(next);
    return next;
  };

  const handleSaveUrl = () => {
    const trimmed = urlInput.trim();
    updateConfig({ scriptUrl: trimmed });
    setFeedback({ type: 'info', text: 'บันทึก URL เรียบร้อยแล้ว' });
  };

  const handleTestConnection = async () => {
    const trimmed = urlInput.trim();
    updateConfig({ scriptUrl: trimmed });
    setBusyAction('test');
    setFeedback(null);
    onSyncStatusChange?.({ state: 'syncing', message: 'กำลังทดสอบการเชื่อมต่อ...' });

    const res = await testConnection(trimmed);
    setBusyAction(null);
    if (res.ok) {
      setFeedback({ type: 'success', text: res.message });
      onSyncStatusChange?.({ state: 'synced', message: 'เชื่อมต่อ Google Sheets แล้ว' });
      handleRefreshList(trimmed, true);
    } else {
      setFeedback({ type: 'error', text: res.message });
      onSyncStatusChange?.({ state: 'error', message: res.message });
    }
  };

  const handleToggleAutoSync = () => {
    const currentAutoSync = syncConfig?.autoSync !== false;
    const nextVal = !currentAutoSync;
    updateConfig({ scriptUrl: urlInput.trim(), autoSync: nextVal });
    setFeedback({
      type: 'info',
      text: nextVal
        ? 'เปิดใช้งานการบันทึกขึ้นคลาวด์อัตโนมัติแล้ว (ทุกครั้งที่พิมพ์จะบันทึกขึ้น Google Sheets ทันที)'
        : 'ปิดการบันทึกขึ้นคลาวด์อัตโนมัติแล้ว (สามารถกดบันทึกเองได้ตลอดเวลา)',
    });
  };

  const handleRefreshList = async (targetUrl, silent = false) => {
    const url = (targetUrl ?? urlInput).trim();
    if (!url) {
      if (!silent) {
        setFeedback({ type: 'error', text: 'กรุณาระบุ Google Apps Script URL ก่อนดึงรายการ' });
      }
      return;
    }
    if (!silent) setBusyAction('list');
    const res = await listRemoteMonths(url);
    if (!silent) setBusyAction(null);
    if (res.ok) {
      setRemoteMonths(res.months);
      if (!silent) {
        setFeedback({ type: 'success', text: `อัปเดตรายการบนคลาวด์แล้ว (${res.months.length} เดือน)` });
      }
    } else if (!silent) {
      setFeedback({ type: 'error', text: res.message });
    }
  };

  const handlePushCurrent = async () => {
    const url = urlInput.trim();
    updateConfig({ scriptUrl: url });
    setBusyAction('push');
    setFeedback(null);
    onSyncStatusChange?.({ state: 'syncing', message: 'กำลังบันทึกขึ้นคลาวด์...' });

    const res = await saveRemoteDoc(url, doc);
    setBusyAction(null);
    if (res.ok) {
      updateConfig({ scriptUrl: url, lastSyncedAt: res.updatedAt });
      onSyncStatusChange?.({ state: 'synced', message: 'ซิงก์ออนไลน์ล่าสุดแล้ว' });
      setFeedback({
        type: 'success',
        text: `${res.message} (${formatMonthLabel(doc?.id)})`,
      });
      handleRefreshList(url, true);
    } else {
      onSyncStatusChange?.({ state: 'error', message: res.message });
      setFeedback({ type: 'error', text: res.message });
    }
  };

  const handlePullCurrent = async () => {
    const url = urlInput.trim();
    updateConfig({ scriptUrl: url });
    setBusyAction('pull');
    setFeedback(null);
    onSyncStatusChange?.({ state: 'syncing', message: 'กำลังดึงข้อมูลจากคลาวด์...' });

    const res = await fetchRemoteDoc(url, doc?.id);
    setBusyAction(null);
    if (res.ok && res.data) {
      onLoadDoc?.(res.data);
      updateConfig({ scriptUrl: url, lastSyncedAt: new Date().toISOString() });
      onSyncStatusChange?.({ state: 'synced', message: 'ดึงข้อมูลล่าสุดจากคลาวด์แล้ว' });
      setFeedback({
        type: 'success',
        text: `ดึงข้อมูลล่าสุดของเดือน ${formatMonthLabel(doc?.id)} เรียบร้อยแล้ว`,
      });
    } else if (res.ok && !res.data) {
      onSyncStatusChange?.({ state: 'idle', message: 'พร้อมซิงก์ออนไลน์' });
      setFeedback({
        type: 'info',
        text: `ยังไม่มีข้อมูลเดือน ${formatMonthLabel(doc?.id)} บนคลาวด์ (สามารถกด "บันทึกเดือนนี้ขึ้นคลาวด์" เพื่อสร้างได้เลย)`,
      });
    } else {
      onSyncStatusChange?.({ state: 'error', message: res.message });
      setFeedback({ type: 'error', text: res.message });
    }
  };

  const handleOpenRemoteMonth = async (monthId) => {
    const url = urlInput.trim();
    setBusyAction(`open:${monthId}`);
    setFeedback(null);
    onSyncStatusChange?.({ state: 'syncing', message: `กำลังเปิดเดือน ${monthId}...` });

    const res = await fetchRemoteDoc(url, monthId);
    setBusyAction(null);
    if (res.ok && res.data) {
      onLoadDoc?.(res.data);
      updateConfig({ scriptUrl: url, lastSyncedAt: new Date().toISOString() });
      onSyncStatusChange?.({ state: 'synced', message: 'โหลดข้อมูลจากคลาวด์แล้ว' });
      setFeedback({
        type: 'success',
        text: `เปิดข้อมูลเดือน ${formatMonthLabel(monthId)} จากคลาวด์สำเร็จ`,
      });
    } else {
      onSyncStatusChange?.({ state: 'error', message: res.message || 'ไม่สามารถเปิดข้อมูลเดือนนี้ได้' });
      setFeedback({ type: 'error', text: res.message || 'ไม่สามารถเปิดข้อมูลเดือนนี้ได้' });
    }
  };

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(APPS_SCRIPT_CODE);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2500);
    } catch {
      // Fallback for older browsers / non-HTTPS local preview
      const textarea = document.createElement('textarea');
      textarea.value = APPS_SCRIPT_CODE;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2500);
    }
  };

  const handleImportFile = async (file) => {
    if (!file) return;
    setFeedback(null);
    try {
      const imported = await importDocJson(file);
      onLoadDoc?.(imported);
      setFeedback({
        type: 'success',
        text: `นำเข้าข้อมูลเดือน ${formatMonthLabel(imported.id)} (${imported.staff.length} คน) สำเร็จ`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err?.message || 'ไม่สามารถนำเข้าไฟล์ JSON ได้',
      });
    } finally {
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const isBusy = Boolean(busyAction);

  return (
    <div
      className="sync-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="เชื่อมต่อออนไลน์และสำรองข้อมูล"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <style>{SYNC_MODAL_STYLES}</style>
      <div className="sync-modal-container">
        {/* Header */}
        <div className="sync-modal-header">
          <div className="sync-modal-title-group">
            <div className="sync-modal-icon-badge">
              <Cloud size={22} />
            </div>
            <div>
              <h2 className="sync-modal-title">เชื่อมต่อออนไลน์ / ซิงก์ข้อมูลข้ามเครื่อง</h2>
              <p className="sync-modal-subtitle">
                ใช้งานร่วมกันได้หลายเครื่องผ่าน Google Sheets (ฟรี 100%) หรือสำรองเป็นไฟล์ JSON
              </p>
            </div>
          </div>
          <button
            type="button"
            className="sync-modal-close-btn"
            onClick={onClose}
            aria-label="ปิดหน้าต่าง"
          >
            <X size={20} />
          </button>
        </div>

        {/* Tabs */}
        <div className="sync-modal-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'cloud'}
            className={`sync-modal-tab ${activeTab === 'cloud' ? 'active' : ''}`}
            onClick={() => setActiveTab('cloud')}
          >
            <Cloud size={16} />
            <span>เชื่อมต่อออนไลน์ (Google Sheets ฟรี 100%)</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'guide'}
            className={`sync-modal-tab ${activeTab === 'guide' ? 'active' : ''}`}
            onClick={() => setActiveTab('guide')}
          >
            <BookOpen size={16} />
            <span>วิธีตั้งค่าฟรี (ใช้เวลา 3 นาที)</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'backup'}
            className={`sync-modal-tab ${activeTab === 'backup' ? 'active' : ''}`}
            onClick={() => setActiveTab('backup')}
          >
            <FileJson size={16} />
            <span>สำรอง/นำเข้าไฟล์ (JSON)</span>
          </button>
        </div>

        {/* Body */}
        <div className="sync-modal-body">
          {feedback && (
            <div className={`sync-modal-alert sync-modal-alert-${feedback.type}`}>
              {feedback.type === 'success' ? (
                <CheckCircle2 size={18} />
              ) : (
                <AlertCircle size={18} />
              )}
              <span>{feedback.text}</span>
            </div>
          )}

          {/* TAB 1: Cloud Sync */}
          {activeTab === 'cloud' && (
            <div className="sync-modal-section-stack">
              {/* Auto-Save Guarantee Highlight Banner */}
              <div className="sync-modal-autosave-banner">
                <div className="sync-modal-autosave-row">
                  <CheckCircle2 size={17} className="sync-modal-autosave-icon" />
                  <div>
                    <strong>ในเครื่อง (Local Auto-Save):</strong>{' '}
                    บันทึกอัตโนมัติทันทีทุกครั้งที่พิมพ์หรือคลิก 100% (ข้อมูลไม่หายแม้ปิดเบราว์เซอร์หรือเน็ตหลุด)
                  </div>
                </div>
                <div className="sync-modal-autosave-row">
                  <Cloud size={17} className="sync-modal-autosave-icon-blue" />
                  <div>
                    <strong>บนคลาวด์ (Google Sheets Real-time Auto-Save):</strong>{' '}
                    เมื่อวาง URL เชื่อมต่อแล้ว ทุกครั้งที่พิมพ์หรือแก้ไข ระบบจะบันทึกขึ้น Google Sheets
                    อัตโนมัติทันทีเหมือน Google Sheets (ไม่ต้องคอยกดปุ่มบันทึกเอง!)
                  </div>
                </div>
              </div>

              {/* Connection Card */}
              <div className="sync-modal-card">
                <div className="sync-modal-card-head">
                  <div className="sync-modal-card-title">
                    <Link2 size={17} />
                    <span>Google Apps Script Web App URL</span>
                  </div>
                  <span className="sync-modal-meta-pill">
                    <Clock size={13} />
                    <span>ซิงก์ล่าสุด: {formatThaiDateTime(syncConfig?.lastSyncedAt)}</span>
                  </span>
                </div>

                <div className="sync-modal-input-row">
                  <input
                    type="url"
                    className="sync-modal-input"
                    value={urlInput}
                    onChange={(e) => setUrlInput(e.target.value)}
                    onBlur={handleSaveUrl}
                    placeholder="https://script.google.com/macros/s/AKfycb.../exec"
                    disabled={isBusy}
                  />
                  <button
                    type="button"
                    className="sync-modal-btn sync-modal-btn-primary"
                    onClick={handleTestConnection}
                    disabled={isBusy || !urlInput.trim()}
                  >
                    {busyAction === 'test' ? (
                      <Loader2 size={16} className="sync-spin" />
                    ) : (
                      <CheckCircle2 size={16} />
                    )}
                    <span>ทดสอบการเชื่อมต่อ</span>
                  </button>
                </div>

                <div className="sync-modal-toggle-row">
                  <div>
                    <div className="sync-modal-toggle-label">บันทึกขึ้นคลาวด์อัตโนมัติ (Auto-Sync)</div>
                    <div className="sync-modal-toggle-desc">
                      เมื่อแก้ไขตัวเลข ระบบจะส่งข้อมูลขึ้น Google Sheets ให้อัตโนมัติหลังจากหยุดพิมพ์สักครู่
                    </div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={syncConfig?.autoSync !== false}
                    className={`sync-modal-switch ${syncConfig?.autoSync !== false ? 'on' : ''}`}
                    onClick={handleToggleAutoSync}
                  >
                    <span className="sync-modal-switch-thumb" />
                  </button>
                </div>
              </div>

              {/* Manual Push / Pull */}
              <div className="sync-modal-card">
                <div className="sync-modal-card-head">
                  <div className="sync-modal-card-title">
                    <Calendar size={17} />
                    <span>ซิงก์ข้อมูลเดือนปัจจุบัน: {formatMonthLabel(doc?.id)}</span>
                  </div>
                  <span className="sync-modal-badge-blue">
                    {doc?.staff?.length || 0} คน
                  </span>
                </div>

                <div className="sync-modal-action-grid">
                  <button
                    type="button"
                    className="sync-modal-btn sync-modal-btn-emerald"
                    onClick={handlePushCurrent}
                    disabled={isBusy || !urlInput.trim()}
                  >
                    {busyAction === 'push' ? (
                      <Loader2 size={18} className="sync-spin" />
                    ) : (
                      <CloudUpload size={18} />
                    )}
                    <span>บันทึกเดือนนี้ขึ้นคลาวด์ (Push)</span>
                  </button>

                  <button
                    type="button"
                    className="sync-modal-btn sync-modal-btn-outline"
                    onClick={handlePullCurrent}
                    disabled={isBusy || !urlInput.trim()}
                  >
                    {busyAction === 'pull' ? (
                      <Loader2 size={18} className="sync-spin" />
                    ) : (
                      <CloudDownload size={18} />
                    )}
                    <span>ดึงข้อมูลล่าสุดจากคลาวด์ (Pull)</span>
                  </button>
                </div>
              </div>

              {/* Remote Months List */}
              <div className="sync-modal-card">
                <div className="sync-modal-card-head">
                  <div className="sync-modal-card-title">
                    <Cloud size={17} />
                    <span>รายการเดือนที่บันทึกไว้บนคลาวด์</span>
                  </div>
                  <button
                    type="button"
                    className="sync-modal-btn sync-modal-btn-ghost"
                    onClick={() => handleRefreshList(urlInput, false)}
                    disabled={isBusy || !urlInput.trim()}
                  >
                    <RefreshCw size={14} className={busyAction === 'list' ? 'sync-spin' : ''} />
                    <span>รีเฟรชรายการ</span>
                  </button>
                </div>

                {!urlInput.trim() ? (
                  <div className="sync-modal-empty">
                    ยังไม่ได้เชื่อมต่อ Google Sheets — ดูวิธีตั้งค่าฟรี 3 นาทีได้ที่แท็บ{' '}
                    <button
                      type="button"
                      className="sync-modal-link-btn"
                      onClick={() => setActiveTab('guide')}
                    >
                      “วิธีตั้งค่าฟรี”
                    </button>
                  </div>
                ) : remoteMonths.length === 0 ? (
                  <div className="sync-modal-empty">
                    ยังไม่มีข้อมูลเดือนที่บันทึกไว้บนคลาวด์ (กด “บันทึกเดือนนี้ขึ้นคลาวด์” หรือ “รีเฟรชรายการ”)
                  </div>
                ) : (
                  <div className="sync-modal-month-list">
                    {remoteMonths.map((item) => {
                      const isCurrent = item.id === doc?.id;
                      const isOpening = busyAction === `open:${item.id}`;
                      return (
                        <div
                          key={item.id}
                          className={`sync-modal-month-item ${isCurrent ? 'current' : ''}`}
                        >
                          <div className="sync-modal-month-info">
                            <div className="sync-modal-month-name">
                              <span>{formatMonthLabel(item.id)}</span>
                              <span className="sync-modal-month-id">({item.id})</span>
                              {isCurrent && (
                                <span className="sync-modal-current-tag">กำลังเปิดอยู่</span>
                              )}
                            </div>
                            <div className="sync-modal-month-meta">
                              <span>
                                <Users size={12} /> {item.staffCount} คน
                              </span>
                              <span>
                                <Clock size={12} /> อัปเดต: {formatThaiDateTime(item.updatedAt)}
                              </span>
                            </div>
                          </div>
                          <button
                            type="button"
                            className="sync-modal-btn sync-modal-btn-sm"
                            onClick={() => handleOpenRemoteMonth(item.id)}
                            disabled={isBusy}
                          >
                            {isOpening ? (
                              <Loader2 size={14} className="sync-spin" />
                            ) : (
                              <CloudDownload size={14} />
                            )}
                            <span>เปิดเดือนนี้</span>
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 2: Free 3-Minute Setup Guide */}
          {activeTab === 'guide' && (
            <div className="sync-modal-section-stack">
              <div className="sync-modal-card">
                <div className="sync-modal-card-head">
                  <div className="sync-modal-card-title">
                    <BookOpen size={17} />
                    <span>ขั้นตอนตั้งค่าฐานข้อมูล Google Sheets ฟรี 100% (ใช้เวลา 3 นาที)</span>
                  </div>
                  <button
                    type="button"
                    className={`sync-modal-btn ${
                      copiedCode ? 'sync-modal-btn-emerald' : 'sync-modal-btn-primary'
                    }`}
                    onClick={handleCopyCode}
                  >
                    {copiedCode ? <Check size={16} /> : <Copy size={16} />}
                    <span>{copiedCode ? 'คัดลอกโค้ดแล้ว!' : 'คัดลอกโค้ด Apps Script'}</span>
                  </button>
                </div>

                <ol className="sync-modal-steps">
                  <li>
                    <strong>สร้าง Google Sheet ใหม่</strong> โดยไปที่{' '}
                    <a href="https://sheets.new" target="_blank" rel="noreferrer">
                      sheets.new
                    </a>{' '}
                    และตั้งชื่อไฟล์ เช่น <code>OR_Workload_Database</code>
                  </li>
                  <li>
                    ไปที่เมนูด้านบน <strong>ส่วนขยาย (Extensions)</strong> →{' '}
                    <strong>Apps Script</strong>
                  </li>
                  <li>
                    ลบโค้ดเดิมทั้งหมดในไฟล์ <code>Code.gs</code> แล้วกดปุ่ม{' '}
                    <strong>“คัดลอกโค้ด Apps Script”</strong> ด้านบนเพื่อวางลงไป จากนั้นกดบันทึก (
                    <code>Ctrl + S</code>)
                  </li>
                  <li>
                    กดปุ่มสีน้ำเงิน <strong>ทำให้ใช้งานได้ (Deploy)</strong> →{' '}
                    <strong>การทำให้ใช้งานได้รายการใหม่ (New deployment)</strong> → เลือกประเภท{' '}
                    <strong>เว็บแอป (Web app)</strong>
                    <div className="sync-modal-subbox">
                      • ดำเนินการในฐานะ (Execute as): <strong>ฉัน (Me)</strong>
                      <br />• ผู้มีสิทธิ์เข้าถึง (Who has access): <strong>ทุกคน (Anyone)</strong>
                    </div>
                  </li>
                  <li>
                    กด <strong>ทำให้ใช้งานได้ (Deploy)</strong> → อนุญาตสิทธิ์การเข้าถึง Google
                    Sheet → คัดลอก <strong>Web app URL</strong> (ลงท้ายด้วย <code>/exec</code>)
                    มาวางในแท็บ <strong>“เชื่อมต่อออนไลน์”</strong> แล้วกดทดสอบการเชื่อมต่อได้เลย!
                  </li>
                </ol>

                <div className="sync-modal-code-toggle">
                  <button
                    type="button"
                    className="sync-modal-link-btn"
                    onClick={() => setShowCodePreview((v) => !v)}
                  >
                    {showCodePreview ? 'ซ่อนโค้ด Apps Script ▲' : 'ดูตัวอย่างโค้ด Apps Script ▼'}
                  </button>
                </div>
                {showCodePreview && (
                  <pre className="sync-modal-code-box">
                    <code>{APPS_SCRIPT_CODE}</code>
                  </pre>
                )}
              </div>

              {/* Free Hosting Guide */}
              <div className="sync-modal-card sync-modal-card-tint">
                <div className="sync-modal-card-head">
                  <div className="sync-modal-card-title">
                    <Globe size={17} />
                    <span>วิธีนำเว็บขึ้นออนไลน์ฟรี 0 บาทตลอดชีพ (เปิดได้ทุกเครื่องในโรงพยาบาล)</span>
                  </div>
                </div>
                <p className="sync-modal-para">
                  เมื่อรันคำสั่ง <code>npm run build</code> จะได้โฟลเดอร์ <code>dist/</code>{' '}
                  ซึ่งสามารถอัปโหลดขึ้นเว็บโฮสติ้งฟรีได้ทันที ไม่ต้องเช่าเซิร์ฟเวอร์:
                </p>
                <div className="sync-modal-host-grid">
                  <div className="sync-modal-host-item">
                    <strong>1. Netlify Drop (ง่ายที่สุด)</strong>
                    <p>
                      ลากโฟลเดอร์ <code>dist/</code> ไปวางที่{' '}
                      <a href="https://app.netlify.com/drop" target="_blank" rel="noreferrer">
                        app.netlify.com/drop
                      </a>{' '}
                      ได้ลิงก์ HTTPS ใช้งานทันที
                    </p>
                  </div>
                  <div className="sync-modal-host-item">
                    <strong>2. Cloudflare Pages</strong>
                    <p>
                      เชื่อม GitHub หรืออัปโหลด <code>dist/</code> ฟรีไม่จำกัดแบนด์วิดท์ รวดเร็วมากในไทย
                    </p>
                  </div>
                  <div className="sync-modal-host-item">
                    <strong>3. GitHub Pages</strong>
                    <p>
                      โปรเจกต์ตั้งค่า <code>base: './'</code> ไว้แล้ว พร้อม Deploy ขึ้น GitHub Pages
                      ได้ทันที
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: JSON Backup & Import */}
          {activeTab === 'backup' && (
            <div className="sync-modal-section-stack">
              <div className="sync-modal-backup-grid">
                {/* Export Card */}
                <div className="sync-modal-card">
                  <div className="sync-modal-card-title">
                    <Download size={18} />
                    <span>ส่งออกไฟล์สำรอง (Export JSON)</span>
                  </div>
                  <p className="sync-modal-para">
                    ดาวน์โหลดข้อมูลใบเบิกเดือน <strong>{formatMonthLabel(doc?.id)}</strong>{' '}
                    (รวมรายชื่อ, ตัวเลขทุกเวร, ช่องไฮไลต์ และผู้ลงนาม) เก็บไว้เป็นไฟล์ในเครื่องหรือส่งต่อทาง
                    LINE / อีเมล
                  </p>
                  <button
                    type="button"
                    className="sync-modal-btn sync-modal-btn-primary"
                    onClick={() => {
                      exportDocJson(doc);
                      setFeedback({
                        type: 'success',
                        text: `ดาวน์โหลดไฟล์ or-workload-${doc?.id || 'backup'}.json แล้ว`,
                      });
                    }}
                  >
                    <Download size={16} />
                    <span>ดาวน์โหลดไฟล์ or-workload-{doc?.id || 'backup'}.json</span>
                  </button>
                </div>

                {/* Import Card */}
                <div className="sync-modal-card">
                  <div className="sync-modal-card-title">
                    <Upload size={18} />
                    <span>นำเข้าไฟล์สำรอง (Import JSON)</span>
                  </div>
                  <p className="sync-modal-para">
                    เลือกไฟล์ <code>.json</code> ที่เคยส่งออกจากระบบนี้ เพื่อเปิดแก้ไขหรือพิมพ์ต่อบนเครื่องนี้
                  </p>

                  <div
                    className={`sync-modal-dropzone ${dragActive ? 'active' : ''}`}
                    onDragOver={(e) => {
                      e.preventDefault();
                      setDragActive(true);
                    }}
                    onDragLeave={() => setDragActive(false)}
                    onDrop={(e) => {
                      e.preventDefault();
                      setDragActive(false);
                      const file = e.dataTransfer?.files?.[0];
                      if (file) handleImportFile(file);
                    }}
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <Upload size={26} />
                    <div>คลิกเพื่อเลือกไฟล์ .json หรือลากไฟล์มาวางที่นี่</div>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".json,application/json"
                      style={{ display: 'none' }}
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) handleImportFile(file);
                      }}
                    />
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

const SYNC_MODAL_STYLES = `
.sync-modal-backdrop {
  position: fixed;
  inset: 0;
  z-index: 1000;
  background: rgba(15, 23, 42, 0.55);
  backdrop-filter: blur(3px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
  font-family: 'Sarabun', 'TH Sarabun New', sans-serif;
}

.sync-modal-container {
  background: #ffffff;
  color: #1e293b;
  width: 100%;
  max-width: 780px;
  max-height: 90vh;
  border-radius: 14px;
  box-shadow: 0 24px 48px rgba(15, 23, 42, 0.25);
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.sync-modal-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 16px 20px;
  border-bottom: 1px solid #e2e8f0;
  background: linear-gradient(135deg, #f8fafc 0%, #eff6ff 100%);
}

.sync-modal-title-group {
  display: flex;
  align-items: center;
  gap: 12px;
}

.sync-modal-icon-badge {
  width: 42px;
  height: 42px;
  border-radius: 10px;
  background: #2563eb;
  color: #ffffff;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.sync-modal-title {
  margin: 0;
  font-size: 18px;
  font-weight: 700;
  color: #0f172a;
}

.sync-modal-subtitle {
  margin: 2px 0 0;
  font-size: 13px;
  color: #475569;
}

.sync-modal-close-btn {
  border: none;
  background: transparent;
  color: #64748b;
  cursor: pointer;
  padding: 6px;
  border-radius: 8px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}
.sync-modal-close-btn:hover {
  background: #e2e8f0;
  color: #0f172a;
}

.sync-modal-tabs {
  display: flex;
  gap: 4px;
  padding: 8px 16px 0;
  background: #f8fafc;
  border-bottom: 1px solid #e2e8f0;
  overflow-x: auto;
}

.sync-modal-tab {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 10px 14px;
  border: none;
  border-bottom: 2px solid transparent;
  background: transparent;
  color: #475569;
  font-family: inherit;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;
  border-radius: 8px 8px 0 0;
  transition: all 0.15s ease;
}
.sync-modal-tab:hover {
  color: #1d4ed8;
  background: #eff6ff;
}
.sync-modal-tab.active {
  color: #1d4ed8;
  background: #ffffff;
  border-bottom-color: #2563eb;
}

.sync-modal-body {
  padding: 18px 20px 22px;
  overflow-y: auto;
  flex: 1;
}

.sync-modal-section-stack {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.sync-modal-alert {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 14px;
  border-radius: 10px;
  font-size: 14px;
  font-weight: 500;
  margin-bottom: 14px;
}
.sync-modal-alert-success {
  background: #ecfdf5;
  color: #065f46;
  border: 1px solid #a7f3d0;
}
.sync-modal-alert-error {
  background: #fef2f2;
  color: #991b1b;
  border: 1px solid #fecaca;
}
.sync-modal-alert-info {
  background: #eff6ff;
  color: #1e40af;
  border: 1px solid #bfdbfe;
}

.sync-modal-autosave-banner {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px 14px;
  border-radius: 12px;
  background: linear-gradient(135deg, #ecfdf5 0%, #eff6ff 100%);
  border: 1px solid #a7f3d0;
  font-size: 13.5px;
  line-height: 1.5;
  color: #0f172a;
}

.sync-modal-autosave-row {
  display: flex;
  align-items: flex-start;
  gap: 8px;
}

.sync-modal-autosave-icon {
  color: #059669;
  flex-shrink: 0;
  margin-top: 2px;
}

.sync-modal-autosave-icon-blue {
  color: #2563eb;
  flex-shrink: 0;
  margin-top: 2px;
}

.sync-modal-card {
  border: 1px solid #e2e8f0;
  border-radius: 12px;
  padding: 15px 16px;
  background: #ffffff;
}
.sync-modal-card-tint {
  background: #f8fafc;
}

.sync-modal-card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
  margin-bottom: 12px;
}

.sync-modal-card-title {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  font-size: 15px;
  font-weight: 700;
  color: #0f172a;
}

.sync-modal-meta-pill {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 12.5px;
  color: #475569;
  background: #f1f5f9;
  padding: 4px 10px;
  border-radius: 999px;
}

.sync-modal-badge-blue {
  font-size: 12.5px;
  font-weight: 600;
  color: #1d4ed8;
  background: #dbeafe;
  padding: 3px 10px;
  border-radius: 999px;
}

.sync-modal-input-row {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

.sync-modal-input {
  flex: 1;
  min-width: 220px;
  padding: 9px 12px;
  border: 1px solid #cbd5e1;
  border-radius: 8px;
  font-family: inherit;
  font-size: 14px;
  color: #0f172a;
  outline: none;
}
.sync-modal-input:focus {
  border-color: #2563eb;
  box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.14);
}

.sync-modal-toggle-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  margin-top: 14px;
  padding-top: 12px;
  border-top: 1px dashed #e2e8f0;
}

.sync-modal-toggle-label {
  font-size: 14px;
  font-weight: 600;
  color: #0f172a;
}

.sync-modal-toggle-desc {
  font-size: 12.5px;
  color: #64748b;
  margin-top: 2px;
}

.sync-modal-switch {
  position: relative;
  width: 46px;
  height: 26px;
  border-radius: 999px;
  border: none;
  background: #cbd5e1;
  cursor: pointer;
  padding: 3px;
  flex-shrink: 0;
  transition: background 0.2s ease;
}
.sync-modal-switch.on {
  background: #10b981;
}
.sync-modal-switch-thumb {
  display: block;
  width: 20px;
  height: 20px;
  border-radius: 50%;
  background: #ffffff;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.25);
  transition: transform 0.2s ease;
}
.sync-modal-switch.on .sync-modal-switch-thumb {
  transform: translateX(20px);
}

.sync-modal-action-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 10px;
}

.sync-modal-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  padding: 9px 14px;
  border-radius: 8px;
  border: 1px solid transparent;
  font-family: inherit;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.15s ease;
}
.sync-modal-btn:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}
.sync-modal-btn-primary {
  background: #2563eb;
  color: #ffffff;
}
.sync-modal-btn-primary:hover:not(:disabled) {
  background: #1d4ed8;
}
.sync-modal-btn-emerald {
  background: #059669;
  color: #ffffff;
}
.sync-modal-btn-emerald:hover:not(:disabled) {
  background: #047857;
}
.sync-modal-btn-outline {
  background: #ffffff;
  color: #1e293b;
  border-color: #cbd5e1;
}
.sync-modal-btn-outline:hover:not(:disabled) {
  background: #f8fafc;
  border-color: #94a3b8;
}
.sync-modal-btn-ghost {
  background: transparent;
  color: #2563eb;
  padding: 5px 10px;
  font-size: 13px;
}
.sync-modal-btn-ghost:hover:not(:disabled) {
  background: #eff6ff;
}
.sync-modal-btn-sm {
  padding: 6px 12px;
  font-size: 13px;
  background: #eff6ff;
  color: #1d4ed8;
  border-color: #bfdbfe;
}
.sync-modal-btn-sm:hover:not(:disabled) {
  background: #dbeafe;
}

.sync-modal-empty {
  text-align: center;
  padding: 18px 12px;
  color: #64748b;
  font-size: 14px;
  background: #f8fafc;
  border-radius: 8px;
}

.sync-modal-link-btn {
  border: none;
  background: none;
  color: #2563eb;
  font-family: inherit;
  font-size: inherit;
  font-weight: 600;
  cursor: pointer;
  padding: 0;
  text-decoration: underline;
}

.sync-modal-month-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  max-height: 220px;
  overflow-y: auto;
}

.sync-modal-month-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 10px 12px;
  border: 1px solid #e2e8f0;
  border-radius: 9px;
  background: #ffffff;
}
.sync-modal-month-item.current {
  border-color: #93c5fd;
  background: #eff6ff;
}

.sync-modal-month-name {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 14.5px;
  font-weight: 700;
  color: #0f172a;
}

.sync-modal-month-id {
  font-weight: 500;
  font-size: 12.5px;
  color: #64748b;
}

.sync-modal-current-tag {
  font-size: 11.5px;
  font-weight: 600;
  background: #2563eb;
  color: #ffffff;
  padding: 1px 8px;
  border-radius: 999px;
}

.sync-modal-month-meta {
  display: flex;
  align-items: center;
  gap: 14px;
  margin-top: 3px;
  font-size: 12.5px;
  color: #64748b;
}
.sync-modal-month-meta span {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

.sync-modal-steps {
  margin: 0;
  padding-left: 20px;
  display: flex;
  flex-direction: column;
  gap: 10px;
  font-size: 14px;
  line-height: 1.55;
  color: #334155;
}
.sync-modal-steps a {
  color: #2563eb;
  font-weight: 600;
}
.sync-modal-steps code {
  background: #f1f5f9;
  padding: 1px 6px;
  border-radius: 5px;
  font-size: 13px;
  color: #0f172a;
}

.sync-modal-subbox {
  margin-top: 6px;
  padding: 8px 12px;
  background: #eff6ff;
  border-left: 3px solid #2563eb;
  border-radius: 6px;
  font-size: 13.5px;
  color: #1e3a8a;
}

.sync-modal-code-toggle {
  margin-top: 12px;
}

.sync-modal-code-box {
  margin: 10px 0 0;
  padding: 12px;
  background: #0f172a;
  color: #e2e8f0;
  border-radius: 8px;
  font-size: 12px;
  line-height: 1.45;
  max-height: 220px;
  overflow: auto;
}

.sync-modal-para {
  margin: 0 0 12px;
  font-size: 14px;
  line-height: 1.55;
  color: #475569;
}
.sync-modal-para code {
  background: #e2e8f0;
  padding: 1px 6px;
  border-radius: 5px;
  font-size: 13px;
}

.sync-modal-host-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(190px, 1fr));
  gap: 10px;
}

.sync-modal-host-item {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 9px;
  padding: 10px 12px;
  font-size: 13px;
  color: #475569;
}
.sync-modal-host-item strong {
  display: block;
  color: #0f172a;
  margin-bottom: 4px;
}
.sync-modal-host-item p {
  margin: 0;
  line-height: 1.45;
}
.sync-modal-host-item a {
  color: #2563eb;
  font-weight: 600;
}

.sync-modal-backup-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
  gap: 14px;
}

.sync-modal-dropzone {
  border: 2px dashed #cbd5e1;
  border-radius: 10px;
  padding: 24px 16px;
  text-align: center;
  color: #475569;
  font-size: 14px;
  cursor: pointer;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  transition: all 0.15s ease;
  background: #f8fafc;
}
.sync-modal-dropzone:hover,
.sync-modal-dropzone.active {
  border-color: #2563eb;
  background: #eff6ff;
  color: #1d4ed8;
}

.sync-spin {
  animation: sync-rotate 0.9s linear infinite;
}
@keyframes sync-rotate {
  from { transform: rotate(0deg); }
  to { transform: rotate(360deg); }
}
`;
