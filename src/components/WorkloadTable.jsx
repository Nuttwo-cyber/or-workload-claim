import React, { useEffect, useMemo, useRef } from 'react';
import {
  SHIFTS,
  FIELDS,
  DEFAULT_STAFF_LIST,
  getDaysInMonth,
} from '../data/defaultData';

const COMMON_POSITIONS = [
  'RNชำนาญการ',
  'RNปฏิบัติการ',
  'ผู้ช่วยพยาบาล',
  'พนักงานเปล พกส.',
  'ผู้ช่วยเหลือคนไข้ พกส.',
  'ผู้ช่วยเหลือคนไข้ ลจป.',
  'ผู้ช่วยเหลือคนไข้ พรก.',
  'พนง. ทำความสะอาด พกส.',
  'ผู้ตรวจการพยาบาล',
  'หัวหน้ากลุ่มงานการพยาบาลผู้ป่วยห้องผ่าตัด',
];

export function parseNumericValue(val) {
  if (val === '' || val === null || val === undefined) return 0;
  const n = Number(val);
  return Number.isFinite(n) ? n : 0;
}

export function formatMoney(amount) {
  const n = Number(amount) || 0;
  return n.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function calcShiftTotal(staffMember, shiftKey, allDays) {
  const shiftEntries = staffMember?.entries?.[shiftKey] || {};
  let sum = 0;
  for (const d of allDays) {
    const cell = shiftEntries[String(d.day)];
    if (cell) {
      sum +=
        parseNumericValue(cell.ot) +
        parseNumericValue(cell.work) +
        parseNumericValue(cell.oncall);
    }
  }
  return sum;
}

export function calcStaffTotal(staffMember, allDays) {
  return SHIFTS.reduce(
    (acc, shift) => acc + calcShiftTotal(staffMember, shift.key, allDays),
    0
  );
}

const SHIFT_ROW_CLASS = {
  morning: 'wt-shift-morning',
  afternoon: 'wt-shift-afternoon',
  night: 'wt-shift-night',
};

const FIELD_COL_CLASS = {
  ot: 'wt-col-ot',
  work: 'wt-col-work',
  oncall: 'wt-col-oncall',
};

// Percentage column widths totaling exactly 100.0% for <= 16 days (Page 1: 1-16, Page 2: 17-30/31)
export const FIT_COL_PCT = {
  idx: 2.3,
  name: 10.6,
  pos: 5.1,
  shift: 5.0,
  daysTotal: 65.8,
  shiftTotal: 4.0,
  moneyTotal: 4.3,
  signature: 2.9,
};

// Scrollable full-month (>16 days) fixed pixel widths (only used in "แสดงทั้งหมด 1-31" edit mode)
const SCROLL_LEFT_RIGHT_WIDTH = 29 + 150 + 74 + 60 + 58 + 62 + 48; // 481px
const SCROLL_DAY_WIDTH = 19 + 19 + 19; // 57px (equal 1:1:1 sub-columns)

export default function WorkloadTable({
  doc,
  onUpdateCell,
  onToggleHighlight,
  onToggleHoliday,
  onUpdateStaff,
  selectedFontKeys = [],
  onSelectFontKeys,
  customFontSizes,
  dayRange = null,
  readOnly = false,
  compact = false,
  highlightMode = false,
  staffStartIndex = 0,
  showGrandTotal = true,
  grandTotalStaff = null,
}) {
  const tableRef = useRef(null);
  const dragAnchorRef = useRef(null);
  const isDraggingRef = useRef(false);

  const effectiveFontSizes = customFontSizes || doc?.customFontSizes || {};

  const selectedSet = useMemo(() => {
    if (selectedFontKeys instanceof Set) return selectedFontKeys;
    return new Set(Array.isArray(selectedFontKeys) ? selectedFontKeys : []);
  }, [selectedFontKeys]);

  useEffect(() => {
    const handleMouseUp = () => {
      isDraggingRef.current = false;
    };
    window.addEventListener('mouseup', handleMouseUp);
    return () => window.removeEventListener('mouseup', handleMouseUp);
  }, []);

  const month = doc?.header?.month || 6;
  const buddhistYear = doc?.header?.buddhistYear || 2569;
  const holidays = doc?.header?.holidays || [];
  const staffList = doc?.staff || [];

  const allDays = useMemo(
    () => getDaysInMonth(month, buddhistYear),
    [month, buddhistYear]
  );

  const visibleDays = useMemo(() => {
    if (!dayRange) return allDays;
    const startIdx = Math.max(0, (dayRange.start || 1) - 1);
    const endIdx = Math.min(allDays.length, dayRange.end || allDays.length);
    return allDays.slice(startIdx, endIdx);
  }, [allDays, dayRange]);

  const holidaySet = useMemo(() => new Set(holidays), [holidays]);

  const directoryPosMap = useMemo(() => {
    const map = new Map();
    for (const item of DEFAULT_STAFF_LIST || []) {
      if (item && item.name) {
        map.set(item.name.trim(), item.position || '');
      }
    }
    return map;
  }, []);

  const grandTotal = useMemo(() => {
    const source = Array.isArray(grandTotalStaff) ? grandTotalStaff : staffList;
    return source.reduce((acc, s) => acc + calcStaffTotal(s, allDays), 0);
  }, [grandTotalStaff, staffList, allDays]);

  const focusCell = (sIdx, shIdx, dIdx, fIdx) => {
    if (!tableRef.current) return;
    const selector = `input[data-cell-id="${sIdx}-${shIdx}-${dIdx}-${fIdx}"]`;
    const el = tableRef.current.querySelector(selector);
    if (el) {
      el.focus();
      el.select();
    }
  };

  const handleKeyDown = (e, staffIdx, shiftIdx, dayIdx, fieldIdx) => {
    const numStaff = staffList.length;
    const numShifts = SHIFTS.length;
    const numDays = visibleDays.length;
    const numFields = FIELDS.length;

    if (e.key === 'ArrowRight') {
      e.preventDefault();
      let nextF = fieldIdx + 1;
      let nextD = dayIdx;
      if (nextF >= numFields) {
        nextF = 0;
        nextD += 1;
      }
      if (nextD < numDays) {
        focusCell(staffIdx, shiftIdx, nextD, nextF);
      }
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      let prevF = fieldIdx - 1;
      let prevD = dayIdx;
      if (prevF < 0) {
        prevF = numFields - 1;
        prevD -= 1;
      }
      if (prevD >= 0) {
        focusCell(staffIdx, shiftIdx, prevD, prevF);
      }
    } else if (e.key === 'ArrowDown' || e.key === 'Enter') {
      e.preventDefault();
      let nextSh = shiftIdx + 1;
      let nextS = staffIdx;
      if (nextSh >= numShifts) {
        nextSh = 0;
        nextS += 1;
      }
      if (nextS < numStaff) {
        focusCell(nextS, nextSh, dayIdx, fieldIdx);
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      let prevSh = shiftIdx - 1;
      let prevS = staffIdx;
      if (prevSh < 0) {
        prevSh = numShifts - 1;
        prevS -= 1;
      }
      if (prevS >= 0) {
        focusCell(prevS, prevSh, dayIdx, fieldIdx);
      }
    }
  };

  const handleInputChange = (staffId, shiftKey, dayNum, fieldKey, rawValue) => {
    if (readOnly || !onUpdateCell) return;
    const cleaned = rawValue.replace(/,/g, '').trim();
    if (cleaned === '') {
      onUpdateCell(staffId, shiftKey, dayNum, fieldKey, '');
      return;
    }
    if (!/^\d*\.?\d*$/.test(cleaned)) {
      return;
    }
    if (cleaned.endsWith('.')) {
      onUpdateCell(staffId, shiftKey, dayNum, fieldKey, cleaned);
    } else {
      onUpdateCell(staffId, shiftKey, dayNum, fieldKey, Number(cleaned));
    }
  };

  const handleCellContextMenu = (e, staffId, shiftKey, dayNum, fieldKey) => {
    if (readOnly || !onToggleHighlight) return;
    e.preventDefault();
    onToggleHighlight(staffId, shiftKey, dayNum, fieldKey);
  };

  const handleCellClick = (staffId, shiftKey, dayNum, fieldKey) => {
    if (readOnly || !highlightMode || !onToggleHighlight) return;
    onToggleHighlight(staffId, shiftKey, dayNum, fieldKey);
  };

  const handleDayHeaderClick = (dayNum) => {
    if (readOnly || !onToggleHoliday) return;
    onToggleHoliday(dayNum);
  };

  const handleStaffNameChange = (staffId, nextName) => {
    if (readOnly || !onUpdateStaff) return;
    const matchedPos = directoryPosMap.get(nextName.trim());
    if (matchedPos) {
      onUpdateStaff(staffId, { name: nextName, position: matchedPos });
    } else {
      onUpdateStaff(staffId, { name: nextName });
    }
  };

  const handleStaffPosChange = (staffId, nextPos) => {
    if (readOnly || !onUpdateStaff) return;
    onUpdateStaff(staffId, { position: nextPos });
  };

  const computeRectKeys = (anchor, target) => {
    const rMin = Math.min(anchor.rowIdx, target.rowIdx);
    const rMax = Math.max(anchor.rowIdx, target.rowIdx);
    const cMin = Math.min(anchor.colIdx, target.colIdx);
    const cMax = Math.max(anchor.colIdx, target.colIdx);
    const keys = [];
    for (let r = rMin; r <= rMax; r++) {
      const sIdx = Math.floor(r / SHIFTS.length);
      const shIdx = r % SHIFTS.length;
      const staff = staffList[sIdx];
      const shift = SHIFTS[shIdx];
      if (!staff || !shift) continue;
      for (let c = cMin; c <= cMax; c++) {
        const dIdx = Math.floor(c / FIELDS.length);
        const fIdx = c % FIELDS.length;
        const dayObj = visibleDays[dIdx];
        const field = FIELDS[fIdx];
        if (!dayObj || !field) continue;
        keys.push(`cell:${staff.id}:${shift.key}:${dayObj.day}:${field.key}`);
      }
    }
    return keys;
  };

  const handleCellMouseDown = (e, rowIdx, colIdx, cellKey) => {
    if (readOnly || highlightMode || e.button !== 0 || !onSelectFontKeys) return;
    if (e.shiftKey && dragAnchorRef.current) {
      e.preventDefault();
      const keys = computeRectKeys(dragAnchorRef.current, { rowIdx, colIdx });
      onSelectFontKeys(
        keys,
        keys.length === 1 ? 'ช่องเงิน 1 ช่อง' : `ช่องเงิน ${keys.length} ช่อง`
      );
      return;
    }
    dragAnchorRef.current = { rowIdx, colIdx };
    isDraggingRef.current = true;
    onSelectFontKeys([cellKey], 'ช่องเงิน 1 ช่อง');
  };

  const handleCellMouseEnter = (rowIdx, colIdx) => {
    if (
      !isDraggingRef.current ||
      !dragAnchorRef.current ||
      readOnly ||
      highlightMode ||
      !onSelectFontKeys
    ) {
      return;
    }
    const keys = computeRectKeys(dragAnchorRef.current, { rowIdx, colIdx });
    if (keys.length > 0) {
      onSelectFontKeys(
        keys,
        keys.length === 1 ? 'ช่องเงิน 1 ช่อง' : `ช่องเงิน ${keys.length} ช่อง`
      );
    }
  };

  const selectPart = (partKey, label) => {
    if (readOnly || !onSelectFontKeys) return;
    onSelectFontKeys([partKey], label);
  };

  const tablePartVars = useMemo(() => {
    const vars = {};
    if (effectiveFontSizes['part:table-header']) {
      vars['--part-table-header-fs'] = `${effectiveFontSizes['part:table-header']}px`;
    }
    if (effectiveFontSizes['part:staff-name']) {
      vars['--part-staff-name-fs'] = `${effectiveFontSizes['part:staff-name']}px`;
    }
    if (effectiveFontSizes['part:staff-pos']) {
      vars['--part-staff-pos-fs'] = `${effectiveFontSizes['part:staff-pos']}px`;
    }
    if (effectiveFontSizes['part:shift-label']) {
      vars['--part-shift-label-fs'] = `${effectiveFontSizes['part:shift-label']}px`;
    }
    if (effectiveFontSizes['part:shift-total']) {
      vars['--part-shift-total-fs'] = `${effectiveFontSizes['part:shift-total']}px`;
    }
    if (effectiveFontSizes['part:money-total']) {
      vars['--part-money-total-fs'] = `${effectiveFontSizes['part:money-total']}px`;
    }
    return vars;
  }, [effectiveFontSizes]);

  const totalDaySubCols = visibleDays.length * FIELDS.length;
  const grandTotalColSpan = 4 + totalDaySubCols + 1;
  const isEditable = !readOnly && !compact;
  // Only enable horizontal scroll + sticky columns when showing > 16 days in edit mode
  const useScrollMode = isEditable && visibleDays.length > 16;
  const scrollTableWidth =
    SCROLL_LEFT_RIGHT_WIDTH + visibleDays.length * SCROLL_DAY_WIDTH;

  // Dynamic EQUAL 1:1:1 percentage widths for <= 16 days (or any print/compact mode) totaling 100.0%
  const subColCount = Math.max(1, visibleDays.length * FIELDS.length);
  const equalSubColPct = `${(FIT_COL_PCT.daysTotal / subColCount).toFixed(4)}%`;

  const tableClasses = [
    'wt-table',
    compact ? 'wt-table--compact' : '',
    isEditable ? 'wt-table--editable' : '',
    useScrollMode ? 'wt-table--scrollable' : 'wt-table--fit',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div
      className={`wt-scroll-wrapper ${
        useScrollMode
          ? 'wt-scroll-wrapper--scrollable'
          : 'wt-scroll-wrapper--fit wt-scroll-container--fit'
      }`}
    >
      {!readOnly && onUpdateStaff && (
        <>
          <datalist id="or-staff-directory-datalist">
            {(DEFAULT_STAFF_LIST || []).map((person) => (
              <option key={person.id} value={person.name}>
                {person.position}
              </option>
            ))}
          </datalist>
          <datalist id="or-position-datalist">
            {COMMON_POSITIONS.map((pos) => (
              <option key={pos} value={pos} />
            ))}
          </datalist>
        </>
      )}

      <table
        ref={tableRef}
        className={tableClasses}
        style={{
          ...tablePartVars,
          ...(useScrollMode ? { width: `${scrollTableWidth}px` } : {}),
        }}
      >
        <colgroup>
          <col
            className="wt-col-idx"
            style={useScrollMode ? undefined : { width: `${FIT_COL_PCT.idx}%` }}
          />
          <col
            className="wt-col-name"
            style={useScrollMode ? undefined : { width: `${FIT_COL_PCT.name}%` }}
          />
          <col
            className="wt-col-pos"
            style={useScrollMode ? undefined : { width: `${FIT_COL_PCT.pos}%` }}
          />
          <col
            className="wt-col-shift"
            style={useScrollMode ? undefined : { width: `${FIT_COL_PCT.shift}%` }}
          />
          {visibleDays.map((dayObj) =>
            FIELDS.map((field) => (
              <col
                key={`col-${dayObj.day}-${field.key}`}
                className={FIELD_COL_CLASS[field.key] || 'wt-col-sub'}
                style={useScrollMode ? undefined : { width: equalSubColPct }}
              />
            ))
          )}
          <col
            className="wt-col-shift-total"
            style={
              useScrollMode ? undefined : { width: `${FIT_COL_PCT.shiftTotal}%` }
            }
          />
          <col
            className="wt-col-money-total"
            style={
              useScrollMode ? undefined : { width: `${FIT_COL_PCT.moneyTotal}%` }
            }
          />
          <col
            className="wt-col-signature"
            style={
              useScrollMode ? undefined : { width: `${FIT_COL_PCT.signature}%` }
            }
          />
        </colgroup>

        <thead>
          {/* Header Row 1: Identity columns + Day Numbers + Summary columns */}
          <tr className="wt-hdr-row-1">
            <th
              rowSpan={3}
              className={`wt-col-idx wt-sticky-idx${
                !readOnly && selectedSet.has('part:table-header')
                  ? ' wt-part-selected'
                  : ''
              }`}
              onClick={() => selectPart('part:table-header', 'หัวตาราง')}
            >
              ลำดับ
            </th>
            <th
              rowSpan={3}
              className={`wt-col-name wt-sticky-name${
                !readOnly && selectedSet.has('part:table-header')
                  ? ' wt-part-selected'
                  : ''
              }`}
              onClick={() => selectPart('part:table-header', 'หัวตาราง')}
            >
              ชื่อ - สกุล
            </th>
            <th
              rowSpan={3}
              className={`wt-col-pos wt-sticky-pos${
                !readOnly && selectedSet.has('part:table-header')
                  ? ' wt-part-selected'
                  : ''
              }`}
              onClick={() => selectPart('part:table-header', 'หัวตาราง')}
            >
              ตำแหน่ง
            </th>
            <th
              rowSpan={3}
              className={`wt-col-shift wt-sticky-shift${
                !readOnly && selectedSet.has('part:table-header')
                  ? ' wt-part-selected'
                  : ''
              }`}
              onClick={() => selectPart('part:table-header', 'หัวตาราง')}
            >
              เวร
            </th>

            {visibleDays.map((dayObj) => {
              const isHoliday =
                dayObj.isWeekend || holidaySet.has(dayObj.day);
              return (
                <th
                  key={`d1-${dayObj.day}`}
                  colSpan={FIELDS.length}
                  onClick={() => handleDayHeaderClick(dayObj.day)}
                  title={
                    readOnly
                      ? undefined
                      : 'คลิกเพื่อกำหนด/ยกเลิกวันหยุดราชการ (สีแดง)'
                  }
                  className={[
                    'wt-day-first',
                    'wt-day-last',
                    isHoliday ? 'wt-holiday-cell' : '',
                    !readOnly ? 'wt-day-clickable' : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                >
                  {dayObj.day}
                </th>
              );
            })}

            <th
              rowSpan={3}
              className={`wt-col-shift-total wt-sticky-shift-total${
                !readOnly && selectedSet.has('part:table-header')
                  ? ' wt-part-selected'
                  : ''
              }`}
              onClick={() => selectPart('part:table-header', 'หัวตาราง')}
            >
              รวมรายเวร
            </th>
            <th
              rowSpan={3}
              className={`wt-col-money-total wt-sticky-money-total wt-hdr-money${
                !readOnly && selectedSet.has('part:table-header')
                  ? ' wt-part-selected'
                  : ''
              }`}
              onClick={() => selectPart('part:table-header', 'หัวตาราง')}
            >
              รวมเงิน
            </th>
            <th
              rowSpan={3}
              className={`wt-col-signature wt-sticky-sig${
                !readOnly && selectedSet.has('part:table-header')
                  ? ' wt-part-selected'
                  : ''
              }`}
              onClick={() => selectPart('part:table-header', 'หัวตาราง')}
            >
              ลายมือชื่อ
            </th>
          </tr>

          {/* Header Row 2: Thai Weekdays */}
          <tr className="wt-hdr-row-2">
            {visibleDays.map((dayObj) => {
              const isHoliday =
                dayObj.isWeekend || holidaySet.has(dayObj.day);
              return (
                <th
                  key={`d2-${dayObj.day}`}
                  colSpan={FIELDS.length}
                  onClick={() => handleDayHeaderClick(dayObj.day)}
                  title={
                    readOnly
                      ? undefined
                      : 'คลิกเพื่อกำหนด/ยกเลิกวันหยุดราชการ (สีแดง)'
                  }
                  className={[
                    'wt-day-first',
                    'wt-day-last',
                    isHoliday ? 'wt-holiday-cell' : '',
                    !readOnly ? 'wt-day-clickable' : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                >
                  {dayObj.weekday}
                </th>
              );
            })}
          </tr>

          {/* Header Row 3: OT | work | on call */}
          <tr className="wt-hdr-row-3">
            {visibleDays.map((dayObj) => {
              const isHoliday =
                dayObj.isWeekend || holidaySet.has(dayObj.day);
              return FIELDS.map((field, fIdx) => (
                <th
                  key={`d3-${dayObj.day}-${field.key}`}
                  className={[
                    'wt-col-sub',
                    FIELD_COL_CLASS[field.key] || '',
                    fIdx === 0 ? 'wt-day-first' : '',
                    fIdx === FIELDS.length - 1 ? 'wt-day-last' : '',
                    isHoliday ? 'wt-holiday-cell' : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                >
                  {field.label}
                </th>
              ));
            })}
          </tr>
        </thead>

        <tbody>
          {staffList.length === 0 ? (
            <tr>
              <td
                colSpan={grandTotalColSpan + 2}
                style={{ padding: '16px', color: '#64748b' }}
              >
                ยังไม่มีรายชื่อเจ้าหน้าที่ กรุณาเพิ่มรายชื่อจากปุ่ม &quot;จัดการรายชื่อเจ้าหน้าที่&quot;
              </td>
            </tr>
          ) : (
            staffList.map((staff, staffIdx) => {
              const staffTotal = calcStaffTotal(staff, allDays);
              const displayIndex = staffStartIndex + staffIdx + 1;

              return SHIFTS.map((shift, shiftIdx) => {
                const isFirstShift = shiftIdx === 0;
                const isLastShift = shiftIdx === SHIFTS.length - 1;
                const shiftClass = SHIFT_ROW_CLASS[shift.key] || '';
                const shiftTotal = calcShiftTotal(staff, shift.key, allDays);

                return (
                  <tr
                    key={`${staff.id}-${shift.key}`}
                    className={isLastShift ? 'wt-staff-last' : ''}
                  >
                    {isFirstShift && (
                      <>
                        <td
                          rowSpan={SHIFTS.length}
                          className="wt-col-idx wt-sticky-idx wt-staff-span-cell"
                        >
                          {displayIndex}
                        </td>
                        <td
                          rowSpan={SHIFTS.length}
                          className={`wt-col-name wt-sticky-name wt-staff-span-cell${
                            !readOnly && selectedSet.has('part:staff-name')
                              ? ' wt-part-selected'
                              : ''
                          }`}
                          title={staff.name}
                          onClick={() => selectPart('part:staff-name', 'ชื่อ - สกุล')}
                        >
                          {!readOnly && onUpdateStaff ? (
                            <input
                              type="text"
                              list="or-staff-directory-datalist"
                              className="wt-staff-name-input"
                              value={staff.name || ''}
                              onFocus={() =>
                                selectPart('part:staff-name', 'ชื่อ - สกุล')
                              }
                              onChange={(e) =>
                                handleStaffNameChange(staff.id, e.target.value)
                              }
                              aria-label={`ชื่อ - สกุล ลำดับที่ ${displayIndex}`}
                            />
                          ) : (
                            staff.name
                          )}
                        </td>
                        <td
                          rowSpan={SHIFTS.length}
                          className={`wt-col-pos wt-sticky-pos wt-staff-span-cell${
                            !readOnly && selectedSet.has('part:staff-pos')
                              ? ' wt-part-selected'
                              : ''
                          }`}
                          title={staff.position}
                          onClick={() => selectPart('part:staff-pos', 'ตำแหน่ง')}
                        >
                          {!readOnly && onUpdateStaff ? (
                            <input
                              type="text"
                              list="or-position-datalist"
                              className="wt-staff-pos-input"
                              value={staff.position || ''}
                              onFocus={() =>
                                selectPart('part:staff-pos', 'ตำแหน่ง')
                              }
                              onChange={(e) =>
                                handleStaffPosChange(staff.id, e.target.value)
                              }
                              aria-label={`ตำแหน่ง ลำดับที่ ${displayIndex}`}
                            />
                          ) : (
                            staff.position
                          )}
                        </td>
                      </>
                    )}

                    <td
                      className={`wt-col-shift wt-sticky-shift wt-shift-label ${shiftClass}${
                        !readOnly && selectedSet.has('part:shift-label')
                          ? ' wt-part-selected'
                          : ''
                      }`}
                      onClick={() => selectPart('part:shift-label', 'ช่องเวร')}
                    >
                      {shift.label}
                    </td>

                    {visibleDays.map((dayObj, dayIdx) => {
                      const isHoliday =
                        dayObj.isWeekend || holidaySet.has(dayObj.day);
                      const dayEntry =
                        staff.entries?.[shift.key]?.[String(dayObj.day)] || {};
                      const rowIdx = staffIdx * SHIFTS.length + shiftIdx;

                      return FIELDS.map((field, fieldIdx) => {
                        const rawVal = dayEntry[field.key];
                        const displayVal =
                          rawVal === undefined || rawVal === null ? '' : rawVal;
                        const valLen = String(displayVal).length;
                        const digitClass =
                          valLen >= 5
                            ? ' wt-cell--5plus'
                            : valLen === 4
                            ? ' wt-cell--4plus'
                            : '';
                        const hlKey = `${shift.key}-${dayObj.day}-${field.key}`;
                        const isHighlighted = Boolean(
                          staff.highlights?.[hlKey]
                        );
                        const cellKey = `cell:${staff.id}:${shift.key}:${dayObj.day}:${field.key}`;
                        const colIdx = dayIdx * FIELDS.length + fieldIdx;
                        const isSelected =
                          !readOnly &&
                          (selectedSet.has(cellKey) ||
                            selectedSet.has('part:money-all'));
                        const customSz =
                          effectiveFontSizes[cellKey] ??
                          effectiveFontSizes['part:money-all'];
                        const cellFontStyle = customSz
                          ? { '--cell-fs': `${customSz}px`, fontSize: `${customSz}px` }
                          : undefined;

                        const cellClass = [
                          'wt-data-cell',
                          'wt-col-sub',
                          FIELD_COL_CLASS[field.key] || '',
                          shiftClass,
                          fieldIdx === 0 ? 'wt-day-first' : '',
                          fieldIdx === FIELDS.length - 1 ? 'wt-day-last' : '',
                          isHoliday ? 'wt-holiday-cell' : '',
                          isHighlighted ? 'wt-highlighted' : '',
                          isSelected ? 'wt-cell-selected' : '',
                          !readOnly && highlightMode
                            ? 'wt-data-cell--hl-mode'
                            : '',
                        ]
                          .filter(Boolean)
                          .join(' ');

                        return (
                          <td
                            key={`${staff.id}-${shift.key}-${dayObj.day}-${field.key}`}
                            className={cellClass}
                            onMouseDown={(e) =>
                              handleCellMouseDown(e, rowIdx, colIdx, cellKey)
                            }
                            onMouseEnter={() =>
                              handleCellMouseEnter(rowIdx, colIdx)
                            }
                            onContextMenu={(e) =>
                              handleCellContextMenu(
                                e,
                                staff.id,
                                shift.key,
                                dayObj.day,
                                field.key
                              )
                            }
                            onClick={() =>
                              handleCellClick(
                                staff.id,
                                shift.key,
                                dayObj.day,
                                field.key
                              )
                            }
                            title={
                              readOnly
                                ? undefined
                                : highlightMode
                                ? 'คลิกเพื่อไฮไลต์สีเหลือง'
                                : 'ลากคลุมเพื่อเลือกปรับขนาดตัวอักษร • คลิกขวาเพื่อไฮไลต์สีเหลือง'
                            }
                          >
                            {readOnly ? (
                              <span
                                className={`wt-cell-value${digitClass}`}
                                style={cellFontStyle}
                              >
                                {displayVal !== '' ? displayVal : ''}
                              </span>
                            ) : (
                              <input
                                type="text"
                                inputMode="decimal"
                                className={`wt-cell-input${digitClass}`}
                                style={cellFontStyle}
                                value={displayVal}
                                readOnly={highlightMode}
                                tabIndex={highlightMode ? -1 : 0}
                                data-cell-id={`${staffIdx}-${shiftIdx}-${dayIdx}-${fieldIdx}`}
                                onFocus={() => {
                                  if (
                                    !isDraggingRef.current &&
                                    onSelectFontKeys &&
                                    !selectedSet.has(cellKey)
                                  ) {
                                    dragAnchorRef.current = { rowIdx, colIdx };
                                    onSelectFontKeys(
                                      [cellKey],
                                      'ช่องเงิน 1 ช่อง'
                                    );
                                  }
                                }}
                                onChange={(e) =>
                                  handleInputChange(
                                    staff.id,
                                    shift.key,
                                    dayObj.day,
                                    field.key,
                                    e.target.value
                                  )
                                }
                                onKeyDown={(e) =>
                                  handleKeyDown(
                                    e,
                                    staffIdx,
                                    shiftIdx,
                                    dayIdx,
                                    fieldIdx
                                  )
                                }
                              />
                            )}
                          </td>
                        );
                      });
                    })}

                    <td
                      className={`wt-col-shift-total wt-sticky-shift-total ${shiftClass} ${
                        shiftTotal === 0 ? 'wt-zero-muted' : ''
                      }${
                        !readOnly && selectedSet.has('part:shift-total')
                          ? ' wt-part-selected'
                          : ''
                      }`}
                      onClick={() =>
                        selectPart('part:shift-total', 'รวมรายเวร')
                      }
                    >
                      {formatMoney(shiftTotal)}
                    </td>

                    {isFirstShift && (
                      <>
                        <td
                          rowSpan={SHIFTS.length}
                          className={`wt-col-money-total wt-sticky-money-total${
                            !readOnly && selectedSet.has('part:money-total')
                              ? ' wt-part-selected'
                              : ''
                          }`}
                          onClick={() =>
                            selectPart('part:money-total', 'รวมเงิน')
                          }
                        >
                          {formatMoney(staffTotal)}
                        </td>
                        <td
                          rowSpan={SHIFTS.length}
                          className="wt-col-signature wt-sticky-sig"
                        />
                      </>
                    )}
                  </tr>
                );
              });
            })
          )}
        </tbody>

        {showGrandTotal && staffList.length > 0 && (
          <tfoot>
            <tr className="wt-grand-total-row">
              <td
                colSpan={grandTotalColSpan}
                className="wt-grand-total-label"
              >
                รวมทั้งสิ้น
                {Array.isArray(grandTotalStaff) &&
                grandTotalStaff.length > staffList.length
                  ? ` (ทั้งหมด ${grandTotalStaff.length} คน)`
                  : ''}
              </td>
              <td className="wt-grand-total-amount wt-sticky-money-total">
                {formatMoney(grandTotal)}
              </td>
              <td className="wt-col-signature wt-sticky-sig" />
            </tr>
          </tfoot>
        )}
      </table>
    </div>
  );
}
