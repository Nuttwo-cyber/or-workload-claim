import React, { useEffect, useMemo, useState } from 'react';
import { Printer, X, FileText } from 'lucide-react';
import { getDaysInMonth } from '../data/defaultData';

const PAPER_OPTIONS = [
  { value: 'Legal', label: 'Legal แนวนอน (355.6 × 215.9 mm)' },
  { value: 'A4', label: 'A4 แนวนอน (297 × 210 mm)' },
];

const SPLIT_OPTIONS = [
  {
    value: 'split-16',
    label: '2 แผ่นจบเดือน: แผ่น 1 วันที่ 1–16 / แผ่น 2 วันที่ 17–สิ้นเดือน (แนะนำ)',
  },
  {
    value: 'page-1-only',
    label: 'พิมพ์เฉพาะหน้า 1: วันที่ 1–16 (1 แผ่นพอดี)',
  },
  {
    value: 'page-2-only',
    label: 'พิมพ์เฉพาะหน้า 2: วันที่ 17–สิ้นเดือน (1 แผ่นพอดี)',
  },
  {
    value: 'split-11',
    label: 'แบ่ง 3 ช่วง (1–11 / 12–22 / 23–สิ้นเดือน)',
  },
  {
    value: 'full',
    label: 'รวมทั้งเดือน 1–สิ้นเดือน ใน 1 แผ่นเดียว',
  },
];

const STAFF_PER_PAGE_OPTIONS = [
  { value: '15', label: '15 คน/หน้า (มาตรฐาน Image 1)' },
  { value: 'all', label: 'ทั้งหมดใน 2 หน้า (หน้า 1: 1–16, หน้า 2: 17–สิ้นเดือน)' },
  { value: '10', label: '10 คน/หน้า' },
  { value: '8', label: '8 คน/หน้า' },
  { value: '6', label: '6 คน/หน้า' },
  { value: '5', label: '5 คน/หน้า' },
];

export function buildDayChunks(splitMode, totalDays) {
  if (splitMode === 'full') {
    return [{ start: 1, end: totalDays, label: `วันที่ 1 - ${totalDays}` }];
  }
  if (splitMode === 'page-1-only') {
    const firstEnd = Math.min(16, totalDays);
    return [{ start: 1, end: firstEnd, label: `วันที่ 1 - ${firstEnd}` }];
  }
  if (splitMode === 'page-2-only') {
    const startDay = Math.min(17, totalDays);
    return [{ start: startDay, end: totalDays, label: `วันที่ ${startDay} - ${totalDays}` }];
  }
  if (splitMode === 'split-11') {
    const chunks = [
      { start: 1, end: Math.min(11, totalDays), label: 'วันที่ 1 - 11' },
    ];
    if (totalDays > 11) {
      chunks.push({
        start: 12,
        end: Math.min(22, totalDays),
        label: `วันที่ 12 - ${Math.min(22, totalDays)}`,
      });
    }
    if (totalDays > 22) {
      chunks.push({
        start: 23,
        end: totalDays,
        label: `วันที่ 23 - ${totalDays}`,
      });
    }
    return chunks;
  }
  // Default: 'split-16' -> Page 1: วันที่ 1–16, Page 2: วันที่ 17–สิ้นเดือน
  const firstEnd = Math.min(16, totalDays);
  const chunks = [{ start: 1, end: firstEnd, label: `วันที่ 1 - ${firstEnd}` }];
  if (totalDays > 16) {
    chunks.push({
      start: 17,
      end: totalDays,
      label: `วันที่ 17 - ${totalDays}`,
    });
  }
  return chunks;
}

export default function PrintPreview({
  doc,
  paperSize = 'Legal',
  onPaperSizeChange,
  onClose,
  MemoHeaderComponent,
  SignatureFooterComponent,
  WorkloadTableComponent,
}) {
  const [daySplitMode, setDaySplitMode] = useState('split-16');
  const [staffPerPage, setStaffPerPage] = useState('15');
  const [scale, setScale] = useState(100);
  const [signatureEveryPage, setSignatureEveryPage] = useState(true);

  const month = doc?.header?.month || 6;
  const buddhistYear = doc?.header?.buddhistYear || 2569;

  const allDays = useMemo(
    () => getDaysInMonth(month, buddhistYear),
    [month, buddhistYear]
  );

  // Dynamically inject/update @page size rule for Legal Landscape vs A4 Landscape
  useEffect(() => {
    const styleId = 'dynamic-page-size';
    let styleEl = document.getElementById(styleId);
    if (!styleEl) {
      styleEl = document.createElement('style');
      styleEl.id = styleId;
      document.head.appendChild(styleEl);
    }
    const sizeRule = paperSize === 'A4' ? 'A4 landscape' : 'legal landscape';
    styleEl.textContent = `@page { size: ${sizeRule}; margin: 4mm 5mm; }`;
  }, [paperSize]);

  // Mark body while print preview is open so @media print renders only the sheets
  useEffect(() => {
    document.body.classList.add('print-preview-open');
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && onClose) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.classList.remove('print-preview-open');
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [onClose]);

  const pages = useMemo(() => {
    const dayChunks = buildDayChunks(daySplitMode, allDays.length);
    const staffList = doc?.staff || [];
    const staffChunks = [];

    if (staffList.length === 0) {
      staffChunks.push({ staff: [], startIndex: 0 });
    } else if (staffPerPage === 'all') {
      staffChunks.push({ staff: staffList, startIndex: 0 });
    } else {
      const perPage = Math.max(1, Number(staffPerPage) || 15);
      for (let i = 0; i < staffList.length; i += perPage) {
        staffChunks.push({
          staff: staffList.slice(i, i + perPage),
          startIndex: i,
        });
      }
    }

    const result = [];
    staffChunks.forEach((sChunk, sIdx) => {
      dayChunks.forEach((dChunk, dIdx) => {
        result.push({
          staffSlice: sChunk.staff,
          staffStartIndex: sChunk.startIndex,
          dayRange: dChunk,
          isLastStaffChunk: sIdx === staffChunks.length - 1,
          isLastDayChunk: dIdx === dayChunks.length - 1,
          showRangeBanner: dayChunks.length > 1,
          isDense: sChunk.staff.length > 15,
        });
      });
    });

    return result.map((p, idx) => ({
      ...p,
      pageNumber: idx + 1,
      totalPages: result.length,
      isLastPage: idx === result.length - 1,
    }));
  }, [daySplitMode, allDays.length, doc?.staff, staffPerPage]);

  const handlePrint = () => {
    window.print();
  };

  const handlePaperChange = (newSize) => {
    if (onPaperSizeChange) {
      onPaperSizeChange(newSize);
    }
  };

  const baseSheetClass =
    paperSize === 'A4'
      ? 'pp-sheet pp-sheet--a4'
      : 'pp-sheet pp-sheet--legal';

  return (
    <div
      className="pp-overlay"
      role="dialog"
      aria-modal="true"
      aria-label="ตัวอย่างก่อนพิมพ์"
    >
      {/* Toolbar (hidden during window.print()) */}
      <div className="pp-toolbar no-print">
        <div className="pp-toolbar-group">
          <span className="pp-title">
            <FileText size={18} />
            ตัวอย่างก่อนพิมพ์
          </span>
          <span className="pp-badge">ทั้งหมด {pages.length} หน้า</span>
        </div>

        <div className="pp-toolbar-group">
          <label className="pp-control">
            <span>ขนาดกระดาษ:</span>
            <select
              className="pp-select"
              value={paperSize}
              onChange={(e) => handlePaperChange(e.target.value)}
            >
              {PAPER_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </label>

          <label className="pp-control">
            <span>การแบ่งวัน:</span>
            <select
              className="pp-select"
              value={daySplitMode}
              onChange={(e) => setDaySplitMode(e.target.value)}
            >
              {SPLIT_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </label>

          <label className="pp-control">
            <span>จำนวนคน/หน้า:</span>
            <select
              className="pp-select"
              value={staffPerPage}
              onChange={(e) => setStaffPerPage(e.target.value)}
            >
              {STAFF_PER_PAGE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </label>

          <label className="pp-control">
            <span>ขนาดตัวอักษร: {scale}%</span>
            <input
              type="range"
              className="pp-range"
              min={70}
              max={110}
              step={2}
              value={scale}
              onChange={(e) => setScale(Number(e.target.value))}
            />
          </label>

          <label className="pp-control" style={{ cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={signatureEveryPage}
              onChange={(e) => setSignatureEveryPage(e.target.checked)}
            />
            <span>แสดงช่องลงชื่อทุกหน้า</span>
          </label>
        </div>

        <div className="pp-toolbar-group">
          <button
            type="button"
            className="pp-btn pp-btn--primary"
            onClick={handlePrint}
          >
            <Printer size={16} />
            สั่งพิมพ์ / บันทึกเป็น PDF
          </button>
          <button
            type="button"
            className="pp-btn pp-btn--secondary"
            onClick={onClose}
          >
            <X size={16} />
            ปิด
          </button>
        </div>
      </div>

      {/* Paginated Visual Sheet Cards */}
      <div className="pp-stage">
        {pages.map((page) => {
          const pageDoc = {
            ...doc,
            staff: page.staffSlice,
          };
          const showFooter = signatureEveryPage || page.isLastPage;
          const sheetClass = `${baseSheetClass}${page.isDense ? ' pp-sheet--dense' : ''}`;

          return (
            <section
              key={`sheet-${page.pageNumber}`}
              className={sheetClass}
              style={{ '--print-scale': scale / 100 }}
            >
              <div className="pp-sheet-body">
                {MemoHeaderComponent && (
                  <MemoHeaderComponent
                    header={doc.header}
                    doc={doc}
                    customFontSizes={doc?.customFontSizes}
                    readOnly={true}
                    pageLabel={`Page ${page.pageNumber} of ${page.totalPages}`}
                  />
                )}

                {page.showRangeBanner && (
                  <div className="pp-range-banner">
                    <span>ตารางปฏิบัติงานช่วง {page.dayRange.label}</span>
                    <span>
                      ลำดับที่ {page.staffStartIndex + 1} -{' '}
                      {page.staffStartIndex + page.staffSlice.length} (ยอดรวมรายเวรและรวมเงินคำนวณเต็มเดือน)
                    </span>
                  </div>
                )}

                {WorkloadTableComponent && (
                  <WorkloadTableComponent
                    doc={pageDoc}
                    customFontSizes={doc?.customFontSizes}
                    dayRange={page.dayRange}
                    readOnly={true}
                    compact={true}
                    staffStartIndex={page.staffStartIndex}
                    showGrandTotal={page.isLastStaffChunk}
                    grandTotalStaff={doc?.staff || []}
                  />
                )}
              </div>

              {showFooter && SignatureFooterComponent && (
                <div className="pp-sheet-footer">
                  <SignatureFooterComponent
                    signatures={doc.signatures}
                    doc={doc}
                    customFontSizes={doc?.customFontSizes}
                    readOnly={true}
                  />
                </div>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}
