/**
 * Cloud Sync & Local Persistence Service
 * Zero-cost multi-device sync via Google Sheets + Google Apps Script Web App,
 * with LocalStorage offline cache and JSON file backup/restore.
 */

const LOCAL_DOCS_KEY = 'or_workload_docs_v1';
const SYNC_CONFIG_KEY = 'or_workload_sync_cfg_v1';

const DEFAULT_SYNC_CONFIG = {
  scriptUrl: '',
  autoSync: true,
  lastSyncedAt: null,
};

/**
 * Load all locally saved monthly documents from localStorage.
 * @returns {Record<string, object>} Map of { [monthId]: doc }
 */
export function loadLocalDocs() {
  try {
    const raw = window.localStorage.getItem(LOCAL_DOCS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? parsed
      : {};
  } catch (err) {
    console.warn('Failed to load local documents:', err);
    return {};
  }
}

/**
 * Save a monthly document to localStorage with an updated ISO timestamp.
 * @param {object} doc
 * @returns {object} The saved document with updatedAt set
 */
export function saveLocalDoc(doc) {
  if (!doc || !doc.id) {
    throw new Error('เอกสารไม่ถูกต้อง (ไม่มีรหัสเดือน id)');
  }
  const updatedDoc = {
    ...doc,
    updatedAt: new Date().toISOString(),
  };
  const docs = loadLocalDocs();
  docs[updatedDoc.id] = updatedDoc;
  try {
    window.localStorage.setItem(LOCAL_DOCS_KEY, JSON.stringify(docs));
  } catch (err) {
    console.error('Failed to save document to localStorage:', err);
  }
  return updatedDoc;
}

/**
 * Delete a monthly document from localStorage by its monthId.
 * @param {string} id
 */
export function deleteLocalDoc(id) {
  if (!id) return;
  const docs = loadLocalDocs();
  if (Object.prototype.hasOwnProperty.call(docs, id)) {
    delete docs[id];
    try {
      window.localStorage.setItem(LOCAL_DOCS_KEY, JSON.stringify(docs));
    } catch (err) {
      console.error('Failed to delete local document:', err);
    }
  }
}

/**
 * Read sync configuration from localStorage.
 * @returns {{ scriptUrl: string, autoSync: boolean, lastSyncedAt: string | null }}
 */
export function getSyncConfig() {
  try {
    const raw = window.localStorage.getItem(SYNC_CONFIG_KEY);
    if (!raw) return { ...DEFAULT_SYNC_CONFIG };
    const parsed = JSON.parse(raw);
    return {
      scriptUrl: typeof parsed.scriptUrl === 'string' ? parsed.scriptUrl.trim() : '',
      autoSync: parsed.autoSync !== false,
      lastSyncedAt: typeof parsed.lastSyncedAt === 'string' ? parsed.lastSyncedAt : null,
    };
  } catch {
    return { ...DEFAULT_SYNC_CONFIG };
  }
}

/**
 * Persist sync configuration to localStorage.
 * @param {Partial<{ scriptUrl: string, autoSync: boolean, lastSyncedAt: string | null }>} cfg
 * @returns {{ scriptUrl: string, autoSync: boolean, lastSyncedAt: string | null }}
 */
export function saveSyncConfig(cfg) {
  const current = getSyncConfig();
  const next = {
    scriptUrl: typeof cfg?.scriptUrl === 'string' ? cfg.scriptUrl.trim() : current.scriptUrl,
    autoSync: typeof cfg?.autoSync === 'boolean' ? cfg.autoSync : current.autoSync,
    lastSyncedAt: cfg && 'lastSyncedAt' in cfg ? cfg.lastSyncedAt : current.lastSyncedAt,
  };
  try {
    window.localStorage.setItem(SYNC_CONFIG_KEY, JSON.stringify(next));
  } catch (err) {
    console.error('Failed to save sync config:', err);
  }
  return next;
}

/**
 * Normalize and validate a Google Apps Script Web App URL.
 * @param {string} scriptUrl
 * @returns {{ valid: boolean, url: string, error?: string }}
 */
function normalizeScriptUrl(scriptUrl) {
  const url = (scriptUrl || '').trim();
  if (!url) {
    return { valid: false, url: '', error: 'กรุณาระบุ URL ของ Google Apps Script Web App' };
  }
  if (!/^https?:\/\/.+/i.test(url)) {
    return { valid: false, url: '', error: 'รูปแบบ URL ไม่ถูกต้อง (ต้องขึ้นต้นด้วย https://)' };
  }
  return { valid: true, url: url.replace(/\?.*$/, '') };
}

/**
 * Safely parse a fetch Response as JSON, giving helpful Thai errors if HTML is returned.
 * @param {Response} response
 */
async function parseJsonResponse(response) {
  const text = await response.text();
  if (!response.ok) {
    throw new Error(`เซิร์ฟเวอร์ตอบกลับผิดพลาด (HTTP ${response.status})`);
  }
  try {
    return JSON.parse(text);
  } catch {
    if (text.includes('<!DOCTYPE html') || text.includes('<html')) {
      throw new Error(
        'ไม่สามารถอ่านข้อมูล JSON ได้ กรุณาตรวจสอบว่า Deploy Apps Script โดยตั้งค่า "Who has access" เป็น "Anyone" (ทุกคน)'
      );
    }
    throw new Error('ข้อมูลที่ตอบกลับจาก Google Apps Script ไม่ใช่รูปแบบ JSON ที่ถูกต้อง');
  }
}

/**
 * Test connectivity to the Google Apps Script Web App (?action=ping).
 * @param {string} scriptUrl
 * @returns {Promise<{ ok: boolean, message: string }>}
 */
export async function testConnection(scriptUrl) {
  const check = normalizeScriptUrl(scriptUrl);
  if (!check.valid) {
    return { ok: false, message: check.error };
  }
  try {
    const res = await fetch(`${check.url}?action=ping`, {
      method: 'GET',
      redirect: 'follow',
    });
    const data = await parseJsonResponse(res);
    if (data && data.ok) {
      const sheetInfo = data.spreadsheetName ? ` (${data.spreadsheetName})` : '';
      return {
        ok: true,
        message: `${data.message || 'เชื่อมต่อ Google Sheets สำเร็จ'}${sheetInfo}`,
      };
    }
    return {
      ok: false,
      message: data?.message || 'การเชื่อมต่อไม่สำเร็จ กรุณาตรวจสอบโค้ด Apps Script',
    };
  } catch (err) {
    return {
      ok: false,
      message: err?.message || 'ไม่สามารถเชื่อมต่อกับ Google Apps Script ได้ กรุณาตรวจสอบอินเทอร์เน็ตและ URL',
    };
  }
}

/**
 * List all saved months on the remote Google Sheet (?action=list).
 * @param {string} scriptUrl
 * @returns {Promise<{ ok: boolean, months: Array<{ id: string, updatedAt: string, staffCount: number }>, message: string }>}
 */
export async function listRemoteMonths(scriptUrl) {
  const check = normalizeScriptUrl(scriptUrl);
  if (!check.valid) {
    return { ok: false, months: [], message: check.error };
  }
  try {
    const res = await fetch(`${check.url}?action=list`, {
      method: 'GET',
      redirect: 'follow',
    });
    const data = await parseJsonResponse(res);
    if (data && data.ok) {
      const months = Array.isArray(data.months)
        ? data.months.map((m) => ({
            id: String(m.id || ''),
            updatedAt: m.updatedAt || '',
            staffCount: Number(m.staffCount) || 0,
          }))
        : [];
      return {
        ok: true,
        months,
        message: data.message || `พบข้อมูลบนคลาวด์ ${months.length} เดือน`,
      };
    }
    return {
      ok: false,
      months: [],
      message: data?.message || 'ไม่สามารถดึงรายการเดือนจากคลาวด์ได้',
    };
  } catch (err) {
    return {
      ok: false,
      months: [],
      message: err?.message || 'เกิดข้อผิดพลาดในการดึงรายการเดือนจากคลาวด์',
    };
  }
}

/**
 * Fetch a specific monthly document from the remote Google Sheet (?action=get&id=...).
 * @param {string} scriptUrl
 * @param {string} monthId
 * @returns {Promise<{ ok: boolean, data: object | null, message: string }>}
 */
export async function fetchRemoteDoc(scriptUrl, monthId) {
  const check = normalizeScriptUrl(scriptUrl);
  if (!check.valid) {
    return { ok: false, data: null, message: check.error };
  }
  if (!monthId) {
    return { ok: false, data: null, message: 'กรุณาระบุรหัสเดือนที่ต้องการดึงข้อมูล' };
  }
  try {
    const res = await fetch(
      `${check.url}?action=get&id=${encodeURIComponent(monthId)}`,
      {
        method: 'GET',
        redirect: 'follow',
      }
    );
    const json = await parseJsonResponse(res);
    if (json && json.ok) {
      return {
        ok: true,
        data: json.data || null,
        message:
          json.message ||
          (json.data ? `ดึงข้อมูลเดือน ${monthId} สำเร็จ` : `ยังไม่มีข้อมูลเดือน ${monthId} บนคลาวด์`),
      };
    }
    return {
      ok: false,
      data: null,
      message: json?.message || 'ไม่สามารถดึงข้อมูลจากคลาวด์ได้',
    };
  } catch (err) {
    return {
      ok: false,
      data: null,
      message: err?.message || 'เกิดข้อผิดพลาดในการดึงข้อมูลจากคลาวด์',
    };
  }
}

/**
 * Save a monthly document to the remote Google Sheet via POST.
 * Uses Content-Type: text/plain;charset=utf-8 to avoid CORS preflight (OPTIONS) issues on Google Apps Script.
 * @param {string} scriptUrl
 * @param {object} doc
 * @param {{ keepalive?: boolean }} [options]
 * @returns {Promise<{ ok: boolean, updatedAt: string | null, message: string }>}
 */
export async function saveRemoteDoc(scriptUrl, doc, options = {}) {
  const check = normalizeScriptUrl(scriptUrl);
  if (!check.valid) {
    return { ok: false, updatedAt: null, message: check.error };
  }
  if (!doc || !doc.id) {
    return { ok: false, updatedAt: null, message: 'ไม่พบข้อมูลเอกสารที่จะบันทึก' };
  }

  const timestamp = new Date().toISOString();
  const payload = {
    ...doc,
    updatedAt: timestamp,
  };

  try {
    const res = await fetch(check.url, {
      method: 'POST',
      redirect: 'follow',
      keepalive: Boolean(options && options.keepalive),
      headers: {
        'Content-Type': 'text/plain;charset=utf-8',
      },
      body: JSON.stringify({
        action: 'save',
        id: payload.id,
        payload,
      }),
    });
    const json = await parseJsonResponse(res);
    if (json && json.ok) {
      const updatedAt = json.updatedAt || timestamp;
      return {
        ok: true,
        updatedAt,
        message: json.message || `บันทึกข้อมูลเดือน ${payload.id} ขึ้นคลาวด์สำเร็จ`,
      };
    }
    return {
      ok: false,
      updatedAt: null,
      message: json?.message || 'บันทึกข้อมูลขึ้นคลาวด์ไม่สำเร็จ',
    };
  } catch (err) {
    return {
      ok: false,
      updatedAt: null,
      message: err?.message || 'เกิดข้อผิดพลาดในการส่งข้อมูลขึ้นคลาวด์',
    };
  }
}

/**
 * Trigger a browser download of the document as a formatted JSON file.
 * @param {object} doc
 */
export function exportDocJson(doc) {
  if (!doc) return;
  const safeId = String(doc.id || 'backup').replace(/[^a-zA-Z0-9_-]/g, '_');
  const filename = `or-workload-${safeId}.json`;
  const jsonText = JSON.stringify(doc, null, 2);
  const blob = new Blob([jsonText], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);

  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Read and validate an uploaded .json backup file into a document object.
 * @param {File} file
 * @returns {Promise<object>}
 */
export function importDocJson(file) {
  return new Promise((resolve, reject) => {
    if (!file) {
      reject(new Error('ไม่ได้เลือกไฟล์'));
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      try {
        const text = String(reader.result || '');
        const parsed = JSON.parse(text);
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
          reject(new Error('โครงสร้างไฟล์ JSON ไม่ถูกต้อง'));
          return;
        }
        if (typeof parsed.id !== 'string' || !parsed.id.trim()) {
          reject(new Error('ไฟล์ JSON ไม่มีรหัสเดือน (id)'));
          return;
        }
        if (!parsed.header || typeof parsed.header !== 'object') {
          reject(new Error('ไฟล์ JSON ไม่มีข้อมูลส่วนหัวเอกสาร (header)'));
          return;
        }
        if (!Array.isArray(parsed.staff)) {
          reject(new Error('ไฟล์ JSON ไม่มีรายชื่อเจ้าหน้าที่ (staff)'));
          return;
        }
        if (!Array.isArray(parsed.signatures)) {
          reject(new Error('ไฟล์ JSON ไม่มีข้อมูลช่องลงนาม (signatures)'));
          return;
        }
        resolve(parsed);
      } catch {
        reject(new Error('ไม่สามารถอ่านไฟล์ JSON ได้ กรุณาตรวจสอบว่าไฟล์ไม่เสียหาย'));
      }
    };
    reader.onerror = () => {
      reject(new Error('เกิดข้อผิดพลาดในการอ่านไฟล์จากเครื่อง'));
    };
    reader.readAsText(file, 'utf-8');
  });
}
