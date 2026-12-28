import React from 'react';
import {
  GARUDA_DATA_URI,
  THAI_MONTHS,
  getThaiMonthName,
  toThaiDigits,
} from '../data/defaultData';

const YEAR_OPTIONS = [2567, 2568, 2569, 2570, 2571, 2572, 2573, 2574, 2575];
const DAY_OPTIONS = Array.from({ length: 31 }, (_, i) => i + 1);

/**
 * Parses a Thai date string like "3 กรกฎาคม 2569" into { day, monthName, year }
 */
export function parseThaiDocDate(str, fallbackMonth, fallbackYear) {
  const clean = String(str || '').trim();
  const arabic = clean.replace(/[๐-๙]/g, (ch) => String('๐๑๒๓๔๕๖๗๘๙'.indexOf(ch)));
  const dayMatch = arabic.match(/^(\d{1,2})\b/);
  const yearMatch = arabic.match(/(\d{4})\s*$/);
  const foundMonth = THAI_MONTHS.find((m) => arabic.includes(m));
  return {
    day: dayMatch ? String(Number(dayMatch[1])) : '',
    monthName: foundMonth || getThaiMonthName(fallbackMonth || 1),
    year: yearMatch ? String(Number(yearMatch[1])) : String(fallbackYear || 2569),
  };
}

function formatThaiDocDate({ day, monthName, year }) {
  return [day, monthName, year].filter(Boolean).join(' ');
}

function toIsoDateValue({ day, monthName, year }) {
  const mIdx = THAI_MONTHS.indexOf(monthName);
  const gy = Number(year) - 543;
  const d = Number(day) || 1;
  if (mIdx < 0 || Number.isNaN(gy) || gy < 1900) return '';
  return `${gy}-${String(mIdx + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

/**
 * Official Thai Garuda (ครุฑ) emblem from the hospital's existing OR workload app
 */
function GarudaEmblem() {
  return (
    <img
      className="memo-garuda-img"
      src={GARUDA_DATA_URI}
      alt="ตราครุฑ"
    />
  );
}

function MemoCheckbox({ checked, label, onToggle, readOnly }) {
  if (readOnly) {
    return (
      <span className="memo-checkbox-item">
        <span className="memo-checkbox-box" aria-checked={checked}>
          {checked ? '✓' : ''}
        </span>
        <span className="memo-checkbox-label">{label}</span>
      </span>
    );
  }

  return (
    <label className="memo-checkbox-item memo-checkbox-interactive">
      <input
        type="checkbox"
        className="memo-checkbox-native"
        checked={Boolean(checked)}
        onChange={(e) => onToggle(e.target.checked)}
      />
      <span className="memo-checkbox-box">{checked ? '✓' : ''}</span>
      <span className="memo-checkbox-label">{label}</span>
    </label>
  );
}

export default function MemoHeader({
  header,
  onChange,
  onMonthYearChange,
  pageLabel = 'Page 1 of 2',
  readOnly = false,
  customFontSizes = {},
  selectedFontKeys = [],
  onSelectFontKeys,
}) {
  const updateField = (key, value) => {
    if (readOnly || !onChange) return;
    onChange({ ...header, [key]: value });
  };

  const titleSize = customFontSizes?.['part:memo-title'];
  const bodySize = customFontSizes?.['part:memo-body'];
  const isTitleSelected = !readOnly && selectedFontKeys.includes('part:memo-title');
  const isBodySelected = !readOnly && selectedFontKeys.includes('part:memo-body');
  const bodyInlineStyle = bodySize ? { fontSize: `${bodySize}px` } : undefined;
  const titleInlineStyle = titleSize ? { fontSize: `${titleSize}px` } : undefined;

  const monthName = getThaiMonthName(header.month);
  const thaiYear = toThaiDigits(header.buddhistYear);
  const parsedDate = parseThaiDocDate(header.docDate, header.month, header.buddhistYear);

  const handleDatePartChange = (part, val) => {
    const next = { ...parsedDate, [part]: val };
    updateField('docDate', formatThaiDocDate(next));
  };

  const handleCalendarPick = (e) => {
    const iso = e.target.value;
    if (!iso) return;
    const [yStr, mStr, dStr] = iso.split('-');
    const gy = Number(yStr);
    const m = Number(mStr);
    const d = Number(dStr);
    if (!gy || !m || !d) return;
    updateField(
      'docDate',
      formatThaiDocDate({
        day: String(d),
        monthName: getThaiMonthName(m),
        year: String(gy + 543),
      })
    );
  };

  const handleInlineMonthYear = (nextMonth, nextYear) => {
    if (onMonthYearChange) {
      onMonthYearChange(Number(nextMonth), Number(nextYear));
    } else if (onChange) {
      onChange({ ...header, month: Number(nextMonth), buddhistYear: Number(nextYear) });
    }
  };

  return (
    <header
      className={`memo-header ${readOnly ? 'memo-header-readonly' : ''} ${isBodySelected ? 'font-part-selected' : ''}`}
      style={bodyInlineStyle}
      onClick={() => {
        if (!readOnly && onSelectFontKeys) {
          onSelectFontKeys(['part:memo-body'], 'ข้อความหัวกระดาษ');
        }
      }}
    >
      {/* Top Row: Garuda + บันทึกข้อความ */}
      <div className="memo-top-row">
        <div className="memo-garuda-wrap">
          <GarudaEmblem />
        </div>
        <h1
          className={`memo-title ${isTitleSelected ? 'font-part-selected' : ''}`}
          style={titleInlineStyle}
          onClick={(e) => {
            if (!readOnly && onSelectFontKeys) {
              e.stopPropagation();
              onSelectFontKeys(['part:memo-title'], 'หัวข้อบันทึกข้อความ');
            }
          }}
          title={readOnly ? undefined : 'คลิกเพื่อปรับขนาดตัวอักษรหัวข้อบันทึกข้อความ'}
        >
          บันทึกข้อความ
        </h1>
        <div className="memo-top-spacer" />
      </div>

      {/* Row 1: ส่วนราชการ + วันที่ */}
      <div className="memo-row memo-row-dept">
        <div className="memo-field memo-field-grow">
          <span className="memo-label">ส่วนราชการ</span>
          {readOnly ? (
            <span className="memo-value">{header.department}</span>
          ) : (
            <input
              type="text"
              className="memo-input memo-input-dept"
              value={header.department}
              onChange={(e) => updateField('department', e.target.value)}
              placeholder="ระบุส่วนราชการ"
            />
          )}
        </div>
        <div className="memo-field memo-field-date">
          <span className="memo-label">วันที่</span>
          {readOnly ? (
            <span className="memo-value memo-date-print-text">
              {parsedDate.day ? `${parsedDate.day}\u00A0\u00A0\u00A0` : ''}
              {parsedDate.monthName}
              {parsedDate.year ? `\u00A0\u00A0\u00A0${parsedDate.year}` : ''}
            </span>
          ) : (
            <>
              <span className="memo-date-picker-group no-print-inline-only">
                <select
                  className="memo-inline-select memo-select-day"
                  value={parsedDate.day}
                  onChange={(e) => handleDatePartChange('day', e.target.value)}
                  aria-label="วันที่"
                >
                  <option value="">-</option>
                  {DAY_OPTIONS.map((d) => (
                    <option key={d} value={String(d)}>
                      {d}
                    </option>
                  ))}
                </select>
                <select
                  className="memo-inline-select memo-select-month"
                  value={parsedDate.monthName}
                  onChange={(e) => handleDatePartChange('monthName', e.target.value)}
                  aria-label="เดือนของวันที่เอกสาร"
                >
                  {THAI_MONTHS.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
                <select
                  className="memo-inline-select memo-select-year"
                  value={parsedDate.year}
                  onChange={(e) => handleDatePartChange('year', e.target.value)}
                  aria-label="พ.ศ. ของวันที่เอกสาร"
                >
                  {YEAR_OPTIONS.map((y) => (
                    <option key={y} value={String(y)}>
                      {y}
                    </option>
                  ))}
                </select>
                <input
                  type="date"
                  className="memo-calendar-btn no-print"
                  value={toIsoDateValue(parsedDate)}
                  onChange={handleCalendarPick}
                  title="เลือกวันที่จากปฏิทิน"
                  aria-label="เลือกวันที่จากปฏิทิน"
                />
              </span>
              <span className="memo-value memo-date-print-only">
                {parsedDate.day ? `${parsedDate.day}\u00A0\u00A0\u00A0` : ''}
                {parsedDate.monthName}
                {parsedDate.year ? `\u00A0\u00A0\u00A0${parsedDate.year}` : ''}
              </span>
            </>
          )}
        </div>
      </div>

      {/* Row 2: ที่ */}
      <div className="memo-row memo-row-docnum">
        <div className="memo-field">
          <span className="memo-label">ที่</span>
          {readOnly ? (
            <span className="memo-value">{header.docNumber || '\u00A0'}</span>
          ) : (
            <input
              type="text"
              className="memo-input memo-input-docnum"
              value={header.docNumber}
              onChange={(e) => updateField('docNumber', e.target.value)}
              placeholder="เลขที่หนังสือ (ถ้ามี)"
            />
          )}
        </div>
      </div>

      {/* Row 3: เรื่อง + 4 Checkboxes */}
      <div className="memo-row memo-row-subject">
        <div className="memo-field memo-field-subject">
          <span className="memo-label">เรื่อง</span>
          {readOnly ? (
            <span className="memo-value">{header.subject}</span>
          ) : (
            <input
              type="text"
              className="memo-input memo-input-subject"
              value={header.subject}
              onChange={(e) => updateField('subject', e.target.value)}
            />
          )}
        </div>
        <div className="memo-checkboxes">
          <MemoCheckbox
            checked={header.checkServiceRelated}
            label="เกี่ยวข้องกับงานบริการผู้ป่วย"
            onToggle={(v) => updateField('checkServiceRelated', v)}
            readOnly={readOnly}
          />
          <MemoCheckbox
            checked={header.checkNotServiceRelated}
            label="ไม่เกี่ยวข้องกับงานบริการผู้ป่วย"
            onToggle={(v) => updateField('checkNotServiceRelated', v)}
            readOnly={readOnly}
          />
          <MemoCheckbox
            checked={header.checkOvertimeType}
            label="ประเภทค่าตอบแทนนอกเวลา"
            onToggle={(v) => updateField('checkOvertimeType', v)}
            readOnly={readOnly}
          />
          <MemoCheckbox
            checked={header.checkEveningNightShift}
            label="ค่าเวร บ่าย / ดึก"
            onToggle={(v) => updateField('checkEveningNightShift', v)}
            readOnly={readOnly}
          />
        </div>
      </div>

      {/* Row 4: เรียน + Page X of Y */}
      <div className="memo-row memo-row-to">
        <div className="memo-field memo-field-grow">
          <span className="memo-label">เรียน</span>
          {readOnly ? (
            <span className="memo-value">{header.to}</span>
          ) : (
            <input
              type="text"
              className="memo-input memo-input-to"
              value={header.to}
              onChange={(e) => updateField('to', e.target.value)}
            />
          )}
        </div>
        <div className="memo-page-label">{pageLabel}</div>
      </div>

      {/* Row 5: ด้วย ... ประจำเดือน [dropdown] พ.ศ. [dropdown] ดังรายละเอียดต่อไปนี้ */}
      <div className="memo-row memo-row-body-intro">
        <span className="memo-label">ด้วย</span>
        {readOnly ? (
          <span className="memo-value memo-inline-pad">{header.unit}</span>
        ) : (
          <input
            type="text"
            className="memo-input memo-input-unit"
            value={header.unit}
            onChange={(e) => updateField('unit', e.target.value)}
          />
        )}
        {readOnly ? (
          <span className="memo-value memo-inline-pad">{header.roleGroup}</span>
        ) : (
          <input
            type="text"
            className="memo-input memo-input-rolegroup"
            value={header.roleGroup}
            onChange={(e) => updateField('roleGroup', e.target.value)}
          />
        )}
        <span className="memo-intro-text">
          มีความประสงค์ขออนุมัติให้เจ้าหน้าที่ปฏิบัติงานนอกเวลาราชการและวันหยุดราชการ
          โดยขออนุมัติเบิกเงิน ประจำเดือน{' '}
          {readOnly ? (
            <strong>{monthName}</strong>
          ) : (
            <>
              <select
                className="memo-inline-select memo-inline-select-bold no-print-inline-only"
                value={header.month}
                onChange={(e) => handleInlineMonthYear(e.target.value, header.buddhistYear)}
                aria-label="ประจำเดือน"
              >
                {THAI_MONTHS.map((m, idx) => (
                  <option key={m} value={idx + 1}>
                    {m}
                  </option>
                ))}
              </select>
              <strong className="memo-date-print-only">{monthName}</strong>
            </>
          )}{' '}
          พ.ศ.{' '}
          {readOnly ? (
            <strong>{thaiYear}</strong>
          ) : (
            <>
              <select
                className="memo-inline-select memo-inline-select-bold no-print-inline-only"
                value={header.buddhistYear}
                onChange={(e) => handleInlineMonthYear(header.month, e.target.value)}
                aria-label="ประจำปี พ.ศ."
              >
                {YEAR_OPTIONS.map((yr) => (
                  <option key={yr} value={yr}>
                    {toThaiDigits(yr)}
                  </option>
                ))}
              </select>
              <strong className="memo-date-print-only">{thaiYear}</strong>
            </>
          )}
        </span>
        <span className="memo-intro-tail">ดังรายละเอียดต่อไปนี้</span>
      </div>
    </header>
  );
}
