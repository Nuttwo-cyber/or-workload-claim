import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Printer,
  Users,
  Highlighter,
  Cloud,
  CloudUpload,
  CheckCircle2,
  CloudOff,
  Download,
  Upload,
  Sparkles,
  Trash2,
  Calendar,
  FileText,
  Loader2,
} from 'lucide-react';
import {
  THAI_MONTHS,
  getMonthKey,
  getDaysInMonth,
  createDefaultDocument,
  applySampleData,
  migrateDocumentPositions,
} from './data/defaultData';
import MemoHeader from './components/MemoHeader';
import SignatureFooter from './components/SignatureFooter';
import StaffModal from './components/StaffModal';
import WorkloadTable from './components/WorkloadTable';
import PrintPreview from './components/PrintPreview';
import SyncModal from './components/SyncModal';
import * as cloudSync from './services/cloudSync';

  const YEAR_OPTIONS = [2567, 2568, 2569, 2570, 2571, 2572, 2573, 2574, 2575];

function loadInitialDocument() {
  try {
    const saved = cloudSync.loadLocalDocs();
    const defaultKey = getMonthKey(6, 2569);
    if (saved && saved[defaultKey]) {
      return migrateDocumentPositions(saved[defaultKey]);
    }
    const keys = saved ? Object.keys(saved) : [];
    if (keys.length > 0) {
      keys.sort().reverse();
      return migrateDocumentPositions(saved[keys[0]]);
    }
  } catch (err) {
    console.warn('Failed to load local documents:', err);
  }
  return createDefaultDocument(6, 2569);
}

function formatTimeHHMMSS(isoStr) {
  try {
    const d = isoStr ? new Date(isoStr) : new Date();
    return d.toLocaleTimeString('th-TH', { hour12: false });
  } catch {
    return '';
  }
}

const DEFAULT_FONT_SIZE_MAP = {
  'part:money-all': 10,
  'part:memo-title': 20,
  'part:memo-body': 14,
  'part:staff-name': 11,
  'part:staff-pos': 10.5,
  'part:shift-label': 10,
  'part:shift-total': 10.5,
  'part:money-total': 11,
  'part:table-header': 10,
  'part:signature': 12,
};

function getBaseFontSize(key) {
  if (!key) return 10;
  if (key.startsWith('cell:')) return 10;
  return DEFAULT_FONT_SIZE_MAP[key] || 11;
}

export default function App() {
  const [doc, setDoc] = useState(loadInitialDocument);
  const [paperSize, setPaperSize] = useState('Legal');
  const [dayPageTab, setDayPageTab] = useState('page1'); // 'page1' (1-16) | 'page2' (17-end) | 'all'
  const [showPrintPreview, setShowPrintPreview] = useState(false);
  const [showStaffModal, setShowStaffModal] = useState(false);
  const [showSyncModal, setShowSyncModal] = useState(false);
  const [highlightMode, setHighlightMode] = useState(false);
  const [selectedFontKeys, setSelectedFontKeys] = useState(['part:money-all']);
  const [selectedFontLabel, setSelectedFontLabel] = useState('ช่องเงินทั้งหมด');

  const [syncConfig, setSyncConfig] = useState(() => {
    try {
      const cfg = cloudSync.getSyncConfig();
      return { ...cfg, autoSync: cfg.autoSync !== false };
    } catch {
      return { scriptUrl: '', autoSync: true, lastSyncedAt: null };
    }
  });

  const [syncStatus, setSyncStatus] = useState(() => ({
    state: syncConfig.scriptUrl ? 'idle' : 'offline',
    message: syncConfig.scriptUrl
      ? 'พร้อมบันทึกขึ้นคลาวด์อัตโนมัติ'
      : '✓ บันทึกอัตโนมัติในเครื่องทุกครั้งที่พิมพ์ (คลิกเพื่อซิงก์ Google Sheets)',
  }));

  const [toast, setToast] = useState(null);
  const fileInputRef = useRef(null);
  const autoSyncTimerRef = useRef(null);
  const isFirstMountRef = useRef(true);
  const pendingCloudSaveRef = useRef(false);
  const latestDocRef = useRef(doc);
  const latestSyncConfigRef = useRef(syncConfig);

  latestDocRef.current = doc;
  latestSyncConfigRef.current = syncConfig;

  const showToast = useCallback((message, type = 'info') => {
    setToast({ message, type, id: Date.now() });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(t);
  }, [toast]);

  // Keep @page size always active globally (works for both direct Ctrl+P and PrintPreview)
  useEffect(() => {
    let styleEl = document.getElementById('dynamic-page-size');
    if (!styleEl) {
      styleEl = document.createElement('style');
      styleEl.id = 'dynamic-page-size';
      document.head.appendChild(styleEl);
    }
    styleEl.textContent =
      paperSize === 'A4'
        ? '@page { size: A4 landscape; margin: 4mm 5mm; }'
        : '@page { size: legal landscape; margin: 4mm 5mm; }';
  }, [paperSize]);

  // Auto-pull newer cloud version on startup when scriptUrl is configured
  useEffect(() => {
    const url = syncConfig.scriptUrl;
    if (!url) return;
    let cancelled = false;
    (async () => {
      try {
        const res = await cloudSync.fetchRemoteDoc(url, latestDocRef.current.id);
        if (cancelled || !res?.ok || !res.data) return;
        const remoteTime = Date.parse(res.data.updatedAt || '') || 0;
        const localTime = Date.parse(latestDocRef.current.updatedAt || '') || 0;
        if (remoteTime > localTime) {
          const migrated = migrateDocumentPositions(res.data);
          setDoc(migrated);
          cloudSync.saveLocalDoc(migrated);
          setSyncStatus({
            state: 'synced',
            message: `✓ ซิงก์ข้อมูลล่าสุดจากคลาวด์แล้ว (${formatTimeHHMMSS(migrated.updatedAt)})`,
          });
        }
      } catch {
        // Silent fallback to local data
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [syncConfig.scriptUrl]);

  // Flush any pending cloud auto-save on tab hide / page close
  useEffect(() => {
    const flushPending = () => {
      if (!pendingCloudSaveRef.current) return;
      const cfg = latestSyncConfigRef.current;
      if (!cfg?.scriptUrl || cfg.autoSync === false) return;
      pendingCloudSaveRef.current = false;
      cloudSync.saveRemoteDoc(cfg.scriptUrl, latestDocRef.current, { keepalive: true }).catch(() => {});
    };
    const onVisChange = () => {
      if (document.visibilityState === 'hidden') flushPending();
    };
    window.addEventListener('pagehide', flushPending);
    document.addEventListener('visibilitychange', onVisChange);
    return () => {
      window.removeEventListener('pagehide', flushPending);
      document.removeEventListener('visibilitychange', onVisChange);
    };
  }, []);

  // Auto-save to localStorage on every document edit + 900ms Google-Sheets-style cloud auto-save
  useEffect(() => {
    try {
      cloudSync.saveLocalDoc(doc);
    } catch (err) {
      console.error('Failed to auto-save local doc:', err);
    }

    if (isFirstMountRef.current) {
      isFirstMountRef.current = false;
      return;
    }

    if (syncConfig.autoSync !== false && syncConfig.scriptUrl) {
      pendingCloudSaveRef.current = true;
      setSyncStatus({ state: 'syncing', message: 'กำลังบันทึกอัตโนมัติ...' });
      if (autoSyncTimerRef.current) clearTimeout(autoSyncTimerRef.current);
      autoSyncTimerRef.current = setTimeout(async () => {
        try {
          const res = await cloudSync.saveRemoteDoc(syncConfig.scriptUrl, doc);
          pendingCloudSaveRef.current = false;
          if (res && res.ok) {
            const ts = res.updatedAt || new Date().toISOString();
            const nextCfg = { ...syncConfig, lastSyncedAt: ts };
            setSyncConfig(nextCfg);
            cloudSync.saveSyncConfig(nextCfg);
            setSyncStatus({
              state: 'synced',
              message: `✓ บันทึกขึ้นคลาวด์อัตโนมัติแล้ว (${formatTimeHHMMSS(ts)})`,
            });
          } else {
            setSyncStatus({
              state: 'error',
              message: res?.message || 'ซิงก์ไม่สำเร็จ',
            });
          }
        } catch {
          pendingCloudSaveRef.current = false;
          setSyncStatus({ state: 'error', message: 'เชื่อมต่อคลาวด์ไม่สำเร็จ (บันทึกในเครื่องแล้ว)' });
        }
      }, 900);
    } else {
      setSyncStatus({
        state: 'offline',
        message: '✓ บันทึกอัตโนมัติในเครื่องทุกครั้งที่พิมพ์ (คลิกเพื่อซิงก์ Google Sheets)',
      });
    }

    return () => {
      if (autoSyncTimerRef.current) clearTimeout(autoSyncTimerRef.current);
    };
  }, [doc, syncConfig.autoSync, syncConfig.scriptUrl]);

  const handleSyncConfigChange = (nextCfg) => {
    setSyncConfig(nextCfg);
    cloudSync.saveSyncConfig(nextCfg);
    if (!nextCfg.scriptUrl) {
      setSyncStatus({
        state: 'offline',
        message: '✓ บันทึกอัตโนมัติในเครื่องทุกครั้งที่พิมพ์ (คลิกเพื่อซิงก์ Google Sheets)',
      });
    } else if (syncStatus.state === 'offline') {
      setSyncStatus({ state: 'idle', message: 'พร้อมบันทึกขึ้นคลาวด์อัตโนมัติ' });
    }
  };

  const handleMonthYearChange = (nextMonth, nextYear) => {
    const m = Number(nextMonth);
    const y = Number(nextYear);
    const targetKey = getMonthKey(m, y);
    const allLocal = cloudSync.loadLocalDocs() || {};
    let localCandidate = null;
    if (allLocal[targetKey]) {
      localCandidate = migrateDocumentPositions(allLocal[targetKey]);
      setDoc(localCandidate);
      showToast(`โหลดข้อมูลเดือน ${THAI_MONTHS[m - 1]} พ.ศ. ${y} แล้ว`, 'info');
    } else {
      localCandidate = createDefaultDocument(m, y, doc.staff);
      setDoc(localCandidate);
      showToast(`สร้างเอกสารใหม่สำหรับเดือน ${THAI_MONTHS[m - 1]} พ.ศ. ${y}`, 'info');
    }

    if (syncConfig.scriptUrl) {
      cloudSync
        .fetchRemoteDoc(syncConfig.scriptUrl, targetKey)
        .then((res) => {
          if (!res?.ok || !res.data) return;
          const remoteTime = Date.parse(res.data.updatedAt || '') || 0;
          const localTime = Date.parse(localCandidate?.updatedAt || '') || 0;
          if (!allLocal[targetKey] || remoteTime > localTime) {
            const migrated = migrateDocumentPositions(res.data);
            setDoc(migrated);
            cloudSync.saveLocalDoc(migrated);
            setSyncStatus({
              state: 'synced',
              message: `✓ ซิงก์ข้อมูลล่าสุดจากคลาวด์แล้ว (${formatTimeHHMMSS(migrated.updatedAt)})`,
            });
          }
        })
        .catch(() => {});
    }
  };

  const handleHeaderChange = (nextHeader) => {
    setDoc((prev) => ({
      ...prev,
      updatedAt: new Date().toISOString(),
      header: nextHeader,
    }));
  };

  const handleSignaturesChange = (nextSignatures) => {
    setDoc((prev) => ({
      ...prev,
      updatedAt: new Date().toISOString(),
      signatures: nextSignatures,
    }));
  };

  const handleSaveStaff = (nextStaff) => {
    setDoc((prev) => ({
      ...prev,
      updatedAt: new Date().toISOString(),
      staff: nextStaff,
    }));
    showToast(`อัปเดตรายชื่อเจ้าหน้าที่แล้ว (${nextStaff.length} คน)`, 'success');
  };

  const handleUpdateStaff = useCallback((staffId, patch) => {
    if (!staffId || !patch) return;
    setDoc((prev) => ({
      ...prev,
      updatedAt: new Date().toISOString(),
      staff: prev.staff.map((member) =>
        member.id === staffId ? { ...member, ...patch } : member
      ),
    }));
  }, []);

  const handleUpdateCell = useCallback((staffId, shiftKey, day, fieldKey, rawValue) => {
    const dayKey = String(day);
    setDoc((prev) => ({
      ...prev,
      updatedAt: new Date().toISOString(),
      staff: prev.staff.map((member) => {
        if (member.id !== staffId) return member;
        const prevShift = member.entries?.[shiftKey] || {};
        const prevDayObj = prevShift[dayKey] || {};
        let parsed = '';
        if (rawValue !== '' && rawValue !== null && rawValue !== undefined) {
          const str = String(rawValue).trim();
          if (str === '') {
            parsed = '';
          } else if (str.endsWith('.') && !Number.isNaN(Number(str.slice(0, -1)))) {
            parsed = str;
          } else {
            const num = Number(str);
            parsed = Number.isNaN(num) ? '' : num;
          }
        }
        return {
          ...member,
          entries: {
            ...member.entries,
            [shiftKey]: {
              ...prevShift,
              [dayKey]: {
                ...prevDayObj,
                [fieldKey]: parsed,
              },
            },
          },
        };
      }),
    }));
  }, []);

  const handleToggleHighlight = useCallback((staffId, shiftKey, day, fieldKey) => {
    const hKey = `${shiftKey}-${day}-${fieldKey}`;
    setDoc((prev) => ({
      ...prev,
      updatedAt: new Date().toISOString(),
      staff: prev.staff.map((member) => {
        if (member.id !== staffId) return member;
        const nextHighlights = { ...(member.highlights || {}) };
        if (nextHighlights[hKey]) {
          delete nextHighlights[hKey];
        } else {
          nextHighlights[hKey] = true;
        }
        return { ...member, highlights: nextHighlights };
      }),
    }));
  }, []);

  const handleToggleHoliday = useCallback((day) => {
    const dayNum = Number(day);
    setDoc((prev) => {
      const current = prev.header.holidays || [];
      const exists = current.includes(dayNum);
      const nextHolidays = exists
        ? current.filter((d) => d !== dayNum)
        : [...current, dayNum].sort((a, b) => a - b);
      return {
        ...prev,
        updatedAt: new Date().toISOString(),
        header: {
          ...prev.header,
          holidays: nextHolidays,
        },
      };
    });
  }, []);

  const handleSelectFontKeys = useCallback((keys, label) => {
    const arr = Array.isArray(keys) ? keys : Array.from(keys || []);
    if (arr.length === 0) return;
    setSelectedFontKeys(arr);
    if (label) setSelectedFontLabel(label);
  }, []);

  const currentSelectedFontSize = (() => {
    const custom = doc.customFontSizes || {};
    const firstKey = selectedFontKeys[0] || 'part:money-all';
    if (custom[firstKey] !== undefined) return custom[firstKey];
    if (firstKey.startsWith('cell:') && custom['part:money-all'] !== undefined) {
      return custom['part:money-all'];
    }
    return getBaseFontSize(firstKey);
  })();

  const handleAdjustFontSize = (delta) => {
    const keys = selectedFontKeys.length > 0 ? selectedFontKeys : ['part:money-all'];
    setDoc((prev) => {
      const nextCustom = { ...(prev.customFontSizes || {}) };
      keys.forEach((k) => {
        const cur =
          nextCustom[k] !== undefined
            ? nextCustom[k]
            : k.startsWith('cell:') && nextCustom['part:money-all'] !== undefined
              ? nextCustom['part:money-all']
              : getBaseFontSize(k);
        const clamped = Math.max(6, Math.min(28, Math.round((cur + delta) * 2) / 2));
        nextCustom[k] = clamped;
      });
      return {
        ...prev,
        updatedAt: new Date().toISOString(),
        customFontSizes: nextCustom,
      };
    });
  };

  const handleResetFontSize = (clearAll = false) => {
    setDoc((prev) => {
      if (clearAll) {
        return { ...prev, updatedAt: new Date().toISOString(), customFontSizes: {} };
      }
      const nextCustom = { ...(prev.customFontSizes || {}) };
      selectedFontKeys.forEach((k) => {
        delete nextCustom[k];
      });
      return {
        ...prev,
        updatedAt: new Date().toISOString(),
        customFontSizes: nextCustom,
      };
    });
    showToast(clearAll ? 'รีเซ็ตขนาดตัวอักษรทั้งหมดแล้ว' : `รีเซ็ตขนาด: ${selectedFontLabel}`, 'info');
  };

  const handleLoadSampleData = () => {
    setDoc((prev) => applySampleData(prev));
    showToast('โหลดตัวเลขตัวอย่างลงในตารางแล้ว (5 รายชื่อแรก)', 'success');
  };

  const handleClearNumbers = () => {
    if (!window.confirm('ต้องการล้างตัวเลขและไฮไลต์ทั้งหมดของเดือนนี้หรือไม่? (รายชื่อเจ้าหน้าที่และหัวบันทึกข้อความจะยังคงอยู่)')) {
      return;
    }
    setDoc((prev) => ({
      ...prev,
      updatedAt: new Date().toISOString(),
      staff: prev.staff.map((m) => ({
        ...m,
        entries: { morning: {}, afternoon: {}, night: {} },
        highlights: {},
      })),
    }));
    showToast('ล้างตัวเลขเดือนนี้เรียบร้อยแล้ว', 'info');
  };

  const handleQuickPushOnline = async () => {
    if (!syncConfig.scriptUrl) {
      setShowSyncModal(true);
      return;
    }
    setSyncStatus({ state: 'syncing', message: 'กำลังบันทึกขึ้นคลาวด์...' });
    try {
      const res = await cloudSync.saveRemoteDoc(syncConfig.scriptUrl, doc);
      if (res && res.ok) {
        const nextCfg = {
          ...syncConfig,
          lastSyncedAt: res.updatedAt || new Date().toISOString(),
        };
        setSyncConfig(nextCfg);
        cloudSync.saveSyncConfig(nextCfg);
        setSyncStatus({ state: 'synced', message: 'บันทึกออนไลน์แล้ว' });
        showToast('บันทึกข้อมูลขึ้น Google Sheets เรียบร้อยแล้ว', 'success');
      } else {
        setSyncStatus({ state: 'error', message: res?.message || 'บันทึกไม่สำเร็จ' });
        showToast(res?.message || 'ไม่สามารถบันทึกออนไลน์ได้', 'error');
      }
    } catch (err) {
      setSyncStatus({ state: 'error', message: 'เชื่อมต่อไม่สำเร็จ' });
      showToast('เกิดข้อผิดพลาดในการเชื่อมต่อออนไลน์', 'error');
    }
  };

  const handleExportJson = () => {
    cloudSync.exportDocJson(doc);
    showToast(`ส่งออกไฟล์ or-workload-${doc.id}.json แล้ว`, 'success');
  };

  const handleImportFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const imported = migrateDocumentPositions(await cloudSync.importDocJson(file));
      setDoc(imported);
      cloudSync.saveLocalDoc(imported);
      showToast(`นำเข้าข้อมูลเดือน ${THAI_MONTHS[(imported.header.month || 1) - 1]} พ.ศ. ${imported.header.buddhistYear} เรียบร้อยแล้ว`, 'success');
    } catch (err) {
      showToast(err?.message || 'ไฟล์ JSON ไม่ถูกต้อง', 'error');
    } finally {
      e.target.value = '';
    }
  };

  const handleLoadDocFromSync = (loadedDoc) => {
    if (!loadedDoc) return;
    const migrated = migrateDocumentPositions(loadedDoc);
    setDoc(migrated);
    cloudSync.saveLocalDoc(migrated);
    showToast(
      `โหลดข้อมูลเดือน ${THAI_MONTHS[(loadedDoc.header?.month || 1) - 1]} พ.ศ. ${loadedDoc.header?.buddhistYear || ''} สำเร็จ`,
      'success'
    );
  };

  const renderSyncIcon = () => {
    if (syncStatus.state === 'syncing') return <Loader2 size={14} className="spin" />;
    if (syncStatus.state === 'synced') return <CheckCircle2 size={14} />;
    if (syncStatus.state === 'offline' || syncStatus.state === 'error') return <CloudOff size={14} />;
    return <Cloud size={14} />;
  };

  const totalDaysInMonth = getDaysInMonth(doc.header.month, doc.header.buddhistYear).length;
  const activeDayRange =
    dayPageTab === 'page1'
      ? { start: 1, end: Math.min(16, totalDaysInMonth) }
      : dayPageTab === 'page2'
        ? { start: 17, end: totalDaysInMonth }
        : null;
  const activePageLabel =
    dayPageTab === 'page1'
      ? 'Page 1 of 2'
      : dayPageTab === 'page2'
        ? 'Page 2 of 2'
        : 'Page 1 of 1';

  return (
    <div className="app-shell">
      {/* Top Toolbar (Hidden when printing) */}
      <div className="top-toolbar no-print">
        <div className="toolbar-row toolbar-row-main">
          <div className="toolbar-brand">
            <div className="brand-icon">
              <FileText size={18} />
            </div>
            <div>
              <div className="brand-title">ใบเบิกค่าตอบแทน Work load ห้องผ่าตัด</div>
              <div className="brand-subtitle">บันทึกข้อความราชการ + ตารางเบิกค่าเวร/OT/On-Call</div>
            </div>
          </div>

          <div className="toolbar-controls">
            {/* Month & Year Selector */}
            <div className="control-group month-picker-group">
              <Calendar size={15} className="control-icon" />
              <select
                className="toolbar-select"
                value={doc.header.month}
                onChange={(e) => handleMonthYearChange(e.target.value, doc.header.buddhistYear)}
                aria-label="เลือกเดือน"
              >
                {THAI_MONTHS.map((name, idx) => (
                  <option key={name} value={idx + 1}>
                    {name}
                  </option>
                ))}
              </select>
              <select
                className="toolbar-select toolbar-select-year"
                value={doc.header.buddhistYear}
                onChange={(e) => handleMonthYearChange(doc.header.month, e.target.value)}
                aria-label="เลือกปี พ.ศ."
              >
                {YEAR_OPTIONS.map((yr) => (
                  <option key={yr} value={yr}>
                    พ.ศ. {yr}
                  </option>
                ))}
              </select>
            </div>

            {/* Paper Size Quick Selector + Print Preview */}
            <div className="control-group print-group">
              <select
                className="toolbar-select"
                value={paperSize}
                onChange={(e) => setPaperSize(e.target.value)}
                aria-label="ขนาดกระดาษ"
              >
                <option value="A4">A4 แนวนอน</option>
                <option value="Legal">Legal แนวนอน</option>
              </select>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => setShowPrintPreview(true)}
              >
                <Printer size={16} />
                <span>ดูตัวอย่างและพิมพ์ (A4 / Legal)</span>
              </button>
            </div>

            {/* Staff Manager */}
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setShowStaffModal(true)}
            >
              <Users size={15} />
              <span>จัดการรายชื่อ ({doc.staff.length})</span>
            </button>

            {/* Highlight Paintbrush Toggle */}
            <button
              type="button"
              className={`btn ${highlightMode ? 'btn-highlight-active' : 'btn-secondary'}`}
              onClick={() => setHighlightMode((v) => !v)}
              title="เปิดโหมดแต้มสีเหลืองลงช่องตาราง (หรือคลิกขวาที่ช่องได้ตลอดเวลา)"
            >
              <Highlighter size={15} />
              <span>{highlightMode ? 'กำลังไฮไลต์สีเหลือง' : 'ไฮไลต์สีเหลือง'}</span>
            </button>
          </div>
        </div>

        {/* Second row: Sync + Utilities + Rate Hint */}
        <div className="toolbar-row toolbar-row-secondary">
          <div className="toolbar-sync-group">
            <button
              type="button"
              className="btn btn-outline-cloud"
              onClick={() => setShowSyncModal(true)}
            >
              <Cloud size={15} />
              <span>เชื่อมต่อออนไลน์ / ซิงก์ข้อมูล</span>
            </button>

            <button
              type="button"
              className={`sync-badge sync-badge-${syncStatus.state}`}
              onClick={() => setShowSyncModal(true)}
              style={{ border: 'none', cursor: 'pointer' }}
              title="คลิกเพื่อตั้งค่าหรือดูสถานะซิงก์ Google Sheets"
            >
              {renderSyncIcon()}
              <span>{syncStatus.message}</span>
            </button>

            <button
              type="button"
              className="btn btn-cloud-push"
              onClick={handleQuickPushOnline}
              disabled={syncStatus.state === 'syncing'}
              title="บันทึกเดือนนี้ขึ้นคลาวด์ทันที"
            >
              <CloudUpload size={15} />
              <span>บันทึกออนไลน์</span>
            </button>
          </div>

          <div className="toolbar-utility-group">
            {/* Interactive Font Size Adjuster */}
            <div className="font-size-bar" title="ลากครอบช่องเงิน หรือคลิกส่วนใดของฟอร์ม แล้วกด A- / A+ เพื่อปรับขนาดตัวอักษร">
              <span className="font-size-target" title={selectedFontLabel}>
                เลือก: <strong>{selectedFontLabel}</strong>
              </span>
              <button
                type="button"
                className="btn-font-step"
                onClick={() => handleAdjustFontSize(-0.5)}
                title="ลดขนาดตัวอักษร (-0.5px)"
              >
                A-
              </button>
              <span className="font-size-readout">{currentSelectedFontSize}px</span>
              <button
                type="button"
                className="btn-font-step"
                onClick={() => handleAdjustFontSize(0.5)}
                title="เพิ่มขนาดตัวอักษร (+0.5px)"
              >
                A+
              </button>
              <button
                type="button"
                className={`btn btn-ghost-sm ${selectedFontKeys.includes('part:money-all') ? 'btn-font-all-active' : ''}`}
                onClick={() => handleSelectFontKeys(['part:money-all'], 'ช่องเงินทั้งหมด')}
                title="เลือกช่องกรอกเงินทั้งหมดในตาราง"
              >
                เลือกช่องเงินทั้งหมด
              </button>
              <button
                type="button"
                className="btn btn-ghost-sm"
                onClick={(e) => handleResetFontSize(e.shiftKey)}
                title="รีเซ็ตขนาดส่วนที่เลือก (กด Shift+คลิก เพื่อรีเซ็ตทั้งหมด)"
              >
                รีเซ็ตขนาด
              </button>
            </div>
            <span className="toolbar-divider" />
            <button
              type="button"
              className="btn btn-ghost-sm"
              onClick={handleLoadSampleData}
              title="เติมตัวเลขตัวอย่างเพื่อทดลองดูผลรวมและรูปแบบการพิมพ์"
            >
              <Sparkles size={14} />
              <span>ข้อมูลตัวอย่าง</span>
            </button>
            <button
              type="button"
              className="btn btn-ghost-sm"
              onClick={handleClearNumbers}
              title="ล้างตัวเลขทั้งหมดของเดือนนี้"
            >
              <Trash2 size={14} />
              <span>ล้างตัวเลข</span>
            </button>
            <span className="toolbar-divider" />
            <button
              type="button"
              className="btn btn-ghost-sm"
              onClick={handleExportJson}
              title="ส่งออกไฟล์สำรอง .json"
            >
              <Download size={14} />
              <span>ส่งออก JSON</span>
            </button>
            <button
              type="button"
              className="btn btn-ghost-sm"
              onClick={() => fileInputRef.current?.click()}
              title="นำเข้าไฟล์สำรอง .json"
            >
              <Upload size={14} />
              <span>นำเข้า JSON</span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              style={{ display: 'none' }}
              onChange={handleImportFileChange}
            />
          </div>
        </div>

        {/* Helpful rate hint strip */}
        <div className="toolbar-hint-bar">
          <span>
            <strong>อัตราอ้างอิงที่พบบ่อย:</strong> OT = 680 | work = 250, 750, 1125, 1250, 1500, 1750 | on call = 136
          </span>
          <span className="hint-sep">•</span>
          <span>คลิกเลขวันที่บนหัวตารางเพื่อกำหนดวันหยุดนักขัตฤกษ์ (สีแดง)</span>
          <span className="hint-sep">•</span>
          <span>คลิกขวาที่ช่องตัวเลขเพื่อแต้มไฮไลต์สีเหลือง</span>
        </div>
      </div>

      {/* Toast Notification */}
      {toast && (
        <div className={`toast-banner toast-${toast.type} no-print`} role="status">
          {toast.message}
        </div>
      )}

      {/* Main Editable Document Canvas */}
      <main className={`workspace-main ${showPrintPreview ? 'no-print-screen-hidden' : ''}`}>
        {/* 16-Day Page View Tabs (Hidden when printing) */}
        <div className="day-page-tabs no-print">
          <span className="day-page-tabs-label">ช่วงวันที่ที่แสดงในตาราง:</span>
          <button
            type="button"
            className={`day-tab-btn ${dayPageTab === 'page1' ? 'active' : ''}`}
            onClick={() => setDayPageTab('page1')}
          >
            หน้า 1 (วันที่ 1–16)
          </button>
          <button
            type="button"
            className={`day-tab-btn ${dayPageTab === 'page2' ? 'active' : ''}`}
            onClick={() => setDayPageTab('page2')}
          >
            หน้า 2 (วันที่ 17–{totalDaysInMonth})
          </button>
          <button
            type="button"
            className={`day-tab-btn ${dayPageTab === 'all' ? 'active' : ''}`}
            onClick={() => setDayPageTab('all')}
          >
            แสดงทั้งหมด (วันที่ 1–{totalDaysInMonth})
          </button>
        </div>

        <div className="document-canvas">
          <MemoHeader
            header={doc.header}
            onChange={handleHeaderChange}
            onMonthYearChange={handleMonthYearChange}
            pageLabel={activePageLabel}
            readOnly={false}
            customFontSizes={doc.customFontSizes || {}}
            selectedFontKeys={selectedFontKeys}
            onSelectFontKeys={handleSelectFontKeys}
          />

          <div className="canvas-table-section">
            <WorkloadTable
              doc={doc}
              onUpdateCell={handleUpdateCell}
              onUpdateStaff={handleUpdateStaff}
              onToggleHighlight={handleToggleHighlight}
              onToggleHoliday={handleToggleHoliday}
              dayRange={activeDayRange}
              readOnly={false}
              compact={false}
              highlightMode={highlightMode}
              customFontSizes={doc.customFontSizes || {}}
              selectedFontKeys={selectedFontKeys}
              onSelectFontKeys={handleSelectFontKeys}
            />
          </div>

          <SignatureFooter
            signatures={doc.signatures}
            onChange={handleSignaturesChange}
            readOnly={false}
            customFontSizes={doc.customFontSizes || {}}
            selectedFontKeys={selectedFontKeys}
            onSelectFontKeys={handleSelectFontKeys}
          />
        </div>
      </main>

      {/* Modals & Print Preview */}
      <StaffModal
        isOpen={showStaffModal}
        onClose={() => setShowStaffModal(false)}
        staff={doc.staff}
        onSaveStaff={handleSaveStaff}
      />

      <SyncModal
        isOpen={showSyncModal}
        onClose={() => setShowSyncModal(false)}
        doc={doc}
        onLoadDoc={handleLoadDocFromSync}
        syncConfig={syncConfig}
        onSyncConfigChange={handleSyncConfigChange}
        onSyncStatusChange={setSyncStatus}
      />

      {showPrintPreview && (
        <PrintPreview
          doc={doc}
          paperSize={paperSize}
          onPaperSizeChange={setPaperSize}
          onClose={() => setShowPrintPreview(false)}
          MemoHeaderComponent={MemoHeader}
          SignatureFooterComponent={SignatureFooter}
          WorkloadTableComponent={WorkloadTable}
        />
      )}
    </div>
  );
}
