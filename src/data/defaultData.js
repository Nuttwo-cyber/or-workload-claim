/**
 * Thai month names (0-indexed: index 0 = มกราคม (month 1), index 11 = ธันวาคม (month 12))
 */
export const THAI_MONTHS = [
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

export const THAI_WEEKDAYS = ['อา.', 'จ.', 'อ.', 'พ.', 'พฤ.', 'ศ.', 'ส.'];

export const SHIFTS = [
  { key: 'morning', label: '8.00-16.00น.' },
  { key: 'afternoon', label: '16.00-24.00น.' },
  { key: 'night', label: '00.00-8.00น.' },
];

export const FIELDS = [
  { key: 'ot', label: 'OT' },
  { key: 'work', label: 'work' },
  { key: 'oncall', label: 'on call' },
];

/**
 * Official Thai Garuda emblem PNG (base64 data URI from existing or-workload-form app)
 */
export const GARUDA_DATA_URI =
  'data:image/png;base64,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';

/**
 * Full 48-person staff directory from existing OR workload app (staff.json)
 */
export const DEFAULT_STAFF_LIST = [
  { id: 'staff-1', name: 'นางสาลินี พุทธขิน', position: 'หัวหน้ากลุ่มงานการพยาบาลผู้ป่วยห้องผ่าตัด' },
  { id: 'staff-2', name: 'น.ส.พัชรีภรณ์ พงศ์วศิน', position: 'RNชำนาญการ' },
  { id: 'staff-3', name: 'นางประไพ ใจเติบ', position: 'RNชำนาญการ' },
  { id: 'staff-4', name: 'นางขัตติยา บุณยรัตพันธุ์', position: 'RNชำนาญการ' },
  { id: 'staff-5', name: 'นายฤทธิ์ วงศ์ละคร', position: 'RNชำนาญการ' },
  { id: 'staff-6', name: 'นางประภาพร พลงาม', position: 'RNชำนาญการ' },
  { id: 'staff-7', name: 'น.ส.มินตรา สุภาจันทร์', position: 'RNปฏิบัติการ' },
  { id: 'staff-8', name: 'นางผกามาศ สายตา', position: 'RNชำนาญการ' },
  { id: 'staff-9', name: 'นางพัชนี หลอดคำ', position: 'RNชำนาญการ' },
  { id: 'staff-10', name: 'นางวรรณสุฎา พาประจง', position: 'RNชำนาญการ' },
  { id: 'staff-11', name: 'นางทัศนีย์ ณุวงษ์ศรี', position: 'RNชำนาญการ' },
  { id: 'staff-12', name: 'นางสมใจ จันทวงศ์', position: 'RNชำนาญการ' },
  { id: 'staff-13', name: 'นายโกวิท สายตา', position: 'RNชำนาญการ' },
  { id: 'staff-14', name: 'นายทศพล โพธิ์พระทอง', position: 'RNชำนาญการ' },
  { id: 'staff-15', name: 'น.ส.เทียนทิพย์ กังวานตระกูล', position: 'RNชำนาญการ' },
  { id: 'staff-16', name: 'น.ส.พัทรภรณ์ นาศรี', position: 'RNชำนาญการ' },
  { id: 'staff-17', name: 'น.ส.เจนจิรา สินเติม', position: 'RNชำนาญการ' },
  { id: 'staff-18', name: 'น.ส.วิภาดา แก่นสาร', position: 'RNชำนาญการ' },
  { id: 'staff-19', name: 'น.ส.เพ็ญวิไล กันยุตะ', position: 'RNชำนาญการ' },
  { id: 'staff-20', name: 'น.ส.กำไลทิพย์ กันภัย', position: 'RNปฏิบัติการ' },
  { id: 'staff-21', name: 'นายพิพัฒน์ วรศาสตร์', position: 'RNปฏิบัติการ' },
  { id: 'staff-22', name: 'น.ส.ศิรดา ห้วยทราย', position: 'RNปฏิบัติการ' },
  { id: 'staff-23', name: 'น.ส.ศิริประภา พรมโสภา', position: 'RNปฏิบัติการ' },
  { id: 'staff-24', name: 'น.ส.สิริยากร มีทองแสน', position: 'RNปฏิบัติการ' },
  { id: 'staff-25', name: 'น.ส.กริษฐา พวงพันธ์', position: 'ผู้ช่วยพยาบาล' },
  { id: 'staff-26', name: 'นางสาวชริสรา ธุมาสิงห์', position: 'ผู้ช่วยพยาบาล' },
  { id: 'staff-27', name: 'นายทรงศักดิ์ ธรรมจักร์', position: 'ผู้ช่วยพยาบาล' },
  { id: 'staff-28', name: 'นายอภินัน เรืองมนตรี', position: 'พนักงานเปล พกส.' },
  { id: 'staff-29', name: 'นายวรพล สร้างสุข', position: 'พนักงานเปล พกส.' },
  { id: 'staff-30', name: 'นายวัชรพล ไชยวงค์', position: 'พนักงานเปล พกส.' },
  { id: 'staff-31', name: 'นายธเนตร งานดี', position: 'พนักงานเปล พกส.' },
  { id: 'staff-32', name: 'นายวินัย แผนมะหิงษ์', position: 'พนักงานเปล พกส.' },
  { id: 'staff-33', name: 'นางประชาพร บุญภา', position: 'ผู้ช่วยเหลือคนไข้ ลจป.' },
  { id: 'staff-34', name: 'นางแสนสุข สิมมา', position: 'ผู้ช่วยเหลือคนไข้ พรก.' },
  { id: 'staff-35', name: 'น.ส.พยอม สามารถ', position: 'ผู้ช่วยเหลือคนไข้ พกส.' },
  { id: 'staff-36', name: 'นางสาวกัลยกร นิยมศรี', position: 'พนง. ทำความสะอาด พกส.' },
  { id: 'staff-37', name: 'นางสาวนิภาพร จงฟุ้งกลาง', position: 'ผู้ช่วยเหลือคนไข้ พกส.' },
  { id: 'staff-38', name: 'นางสาวจตุพร สิทธิธรรม', position: 'ผู้ช่วยเหลือคนไข้ พกส.' },
  { id: 'staff-39', name: 'นางเมธินันท์ ผิวขำ', position: 'ผู้ตรวจการพยาบาล' },
  { id: 'staff-40', name: 'นางนงนุช ศรีแก้ว', position: 'ผู้ตรวจการพยาบาล' },
  { id: 'staff-41', name: 'นางธิดารัตน์ พรหมกสิกร', position: 'ผู้ตรวจการพยาบาล' },
  { id: 'staff-42', name: 'นางจันทิมา ช่วงโชติ', position: 'ผู้ตรวจการพยาบาล' },
  { id: 'staff-43', name: 'นางมาลัย ลือนาม', position: 'ผู้ตรวจการพยาบาล' },
  { id: 'staff-44', name: 'นางอัญชลี ประสีระตา', position: 'ผู้ตรวจการพยาบาล' },
  { id: 'staff-45', name: 'นางสุนันท์ ลาผ่าน', position: 'ผู้ตรวจการพยาบาล' },
  { id: 'staff-46', name: 'นางจารุวรรณ บุญอารีย์รักษ์', position: 'ผู้ตรวจการพยาบาล' },
  { id: 'staff-47', name: 'นางนวมเทวี บุญมี', position: 'ผู้ตรวจการพยาบาล' },
  { id: 'staff-48', name: 'นางยุวรี ขุมทอง', position: 'ผู้ตรวจการพยาบาล' },
];

export const STAFF_ROLE_PRESETS = [
  { key: 'all', label: 'ทั้งหมด (48 คน)', filter: () => true },
  {
    key: 'rn',
    label: 'พยาบาลวิชาชีพ / RN (23 คน)',
    filter: (s) => s.position === 'RNชำนาญการ' || s.position === 'RNปฏิบัติการ',
  },
  {
    key: 'pn',
    label: 'ผู้ช่วยพยาบาล (3 คน)',
    filter: (s) => s.position === 'ผู้ช่วยพยาบาล',
  },
  {
    key: 'stretcher',
    label: 'พนักงานเปล (5 คน)',
    filter: (s) => s.position.includes('พนักงานเปล'),
  },
  {
    key: 'aid',
    label: 'ผู้ช่วยเหลือคนไข้/ทำความสะอาด (6 คน)',
    filter: (s) => s.position.includes('ผู้ช่วยเหลือคนไข้') || s.position.includes('ทำความสะอาด'),
  },
  {
    key: 'supervisor',
    label: 'ผู้ตรวจการพยาบาล (10 คน)',
    filter: (s) => s.position === 'ผู้ตรวจการพยาบาล',
  },
];

export const DEFAULT_SIGNATURES = [
  { roleLabel: 'ผู้ขอเบิก', name: '(นางประไพ ใจเติบ)', title: 'หัวหน้างานห้องผ่าตัด' },
  {
    roleLabel: 'ผู้ตรวจสอบ',
    name: '(นางสาลินี พุทธขิน)',
    title: 'หัวหน้ากลุ่มงานการพยาบาลผู้ป่วยห้องผ่าตัด',
  },
  { roleLabel: 'ผู้ตรวจสอบ', name: '', title: '' },
  { roleLabel: 'ผู้เห็นชอบ', name: '', title: '' },
  { roleLabel: 'ผู้ขออนุมัติจ่าย', name: '', title: '' },
];

export const RN_PRACTITIONER_NAMES = [
  'น.ส.มินตรา สุภาจันทร์',
  'น.ส.กำไลทิพย์ กันภัย',
  'นายพิพัฒน์ วรศาสตร์',
  'น.ส.ศิรดา ห้วยทราย',
  'น.ส.ศิริประภา พรมโสภา',
  'น.ส.สิริยากร มีทองแสน',
];

/**
 * Auto-migrates legacy nurse positions ('พว.ชำนาญการ' or 'พยาบาลวิชาชีพ')
 * saved in localStorage to 'RNชำนาญการ' / 'RNปฏิบัติการ'
 */
export function migrateDocumentPositions(doc) {
  if (!doc || !Array.isArray(doc.staff)) return doc;
  let changed = false;
  const nextStaff = doc.staff.map((member) => {
    const pos = (member.position || '').trim();
    if (pos === 'พว.ชำนาญการ' || pos === 'พยาบาลวิชาชีพ') {
      const targetPos = RN_PRACTITIONER_NAMES.includes((member.name || '').trim())
        ? 'RNปฏิบัติการ'
        : 'RNชำนาญการ';
      changed = true;
      return { ...member, position: targetPos };
    }
    return member;
  });

  let nextSignatures = doc.signatures;
  if (Array.isArray(doc.signatures)) {
    nextSignatures = doc.signatures.map((sig, idx) => {
      const n = (sig?.name || '').trim();
      if (idx === 0 && (n === 'นางประไพ ใจเติบ' || n === 'ประไพ ใจเติบ')) {
        changed = true;
        return { ...sig, name: '(นางประไพ ใจเติบ)' };
      }
      if (
        idx === 1 &&
        (n === 'นางสาลินี พุทธขิน' || n === 'นางสาลินี พุทธชิน' || n === 'สาลินี พุทธขิน')
      ) {
        changed = true;
        return { ...sig, name: '(นางสาลินี พุทธขิน)' };
      }
      return sig;
    });
  }

  return changed ? { ...doc, staff: nextStaff, signatures: nextSignatures } : doc;
}

/**
 * Returns Thai month name for a 1-indexed month (1..12)
 */
export function getThaiMonthName(month) {
  return THAI_MONTHS[(Number(month) || 1) - 1] || THAI_MONTHS[0];
}

/**
 * Returns monthKey e.g. "2569-06"
 */
export function getMonthKey(month, buddhistYear) {
  return `${buddhistYear}-${String(month).padStart(2, '0')}`;
}

/**
 * Converts Arabic digits (0-9) to Thai digits (๐-๙)
 */
export function toThaiDigits(value) {
  const thaiDigits = ['๐', '๑', '๒', '๓', '๔', '๕', '๖', '๗', '๘', '๙'];
  return String(value ?? '').replace(/[0-9]/g, (d) => thaiDigits[Number(d)]);
}

/**
 * Returns array of day descriptors for a given 1-indexed month and Buddhist Era year
 * e.g. getDaysInMonth(6, 2569) -> [{ day: 1, weekday: 'จ.', isWeekend: false }, ...]
 */
export function getDaysInMonth(month, buddhistYear) {
  const gregorianYear = Number(buddhistYear) - 543;
  const totalDays = new Date(gregorianYear, Number(month), 0).getDate();
  const days = [];
  for (let day = 1; day <= totalDays; day++) {
    const dow = new Date(gregorianYear, Number(month) - 1, day).getDay();
    days.push({
      day,
      weekday: THAI_WEEKDAYS[dow],
      isWeekend: dow === 0 || dow === 6,
    });
  }
  return days;
}

/**
 * Computes default document date (typically 3rd of the following month)
 */
function getDefaultDocDate(month, buddhistYear) {
  const nextMonth = month === 12 ? 1 : month + 1;
  const nextYear = month === 12 ? buddhistYear + 1 : buddhistYear;
  return `3 ${getThaiMonthName(nextMonth)} ${nextYear}`;
}

/**
 * Creates a fresh empty document for the specified month (1-12) and Buddhist year (e.g. 2569)
 */
export function createDefaultDocument(month = 6, buddhistYear = 2569, existingStaff = null) {
  const m = Number(month) || 6;
  const y = Number(buddhistYear) || 2569;
  const staffSource =
    Array.isArray(existingStaff) && existingStaff.length > 0
      ? existingStaff
      : DEFAULT_STAFF_LIST;

  return {
    id: getMonthKey(m, y),
    updatedAt: new Date().toISOString(),
    header: {
      department: 'โรงพยาบาลอำนาจเจริญ  กลุ่มงานการพยาบาลผู้ป่วยห้องผ่าตัด',
      docDate: getDefaultDocDate(m, y),
      docNumber: '',
      subject: 'ขออนุมัติเบิกเงินค่าตอบแทนนอกเวลาราชการ',
      checkServiceRelated: true,
      checkNotServiceRelated: false,
      checkOvertimeType: true,
      checkEveningNightShift: true,
      to: 'ผู้อำนวยการโรงพยาบาลอำนาจเจริญ',
      unit: 'งานห้องผ่าตัด',
      roleGroup: 'พยาบาล',
      month: m,
      buddhistYear: y,
      holidays: [],
    },
    staff: staffSource.map((s) => ({
      id: s.id,
      name: s.name,
      position: s.position,
      entries: { morning: {}, afternoon: {}, night: {} },
      highlights: {},
    })),
    signatures: DEFAULT_SIGNATURES.map((sig) => ({ ...sig })),
  };
}

/**
 * Populates realistic sample entries (matching the style of Image 2) into a copy of the given doc
 */
export function applySampleData(doc) {
  const samplePatterns = [
    {
      entries: {
        morning: { '5': { work: 250 }, '12': { work: 250 }, '19': { work: 636 } },
        afternoon: {
          '1': { work: 1125 },
          '3': { oncall: 136 },
          '5': { ot: 680 },
          '8': { ot: 680 },
          '14': { work: 1500 },
          '18': { work: 1125 },
          '22': { ot: 680 },
          '26': { work: 1989 },
        },
        night: {
          '1': { oncall: 136 },
          '5': { oncall: 136 },
          '8': { oncall: 136 },
          '15': { oncall: 136 },
          '21': { ot: 680 },
          '27': { oncall: 272 },
        },
      },
      highlights: { 'afternoon-3-oncall': true },
    },
    {
      entries: {
        morning: { '6': { oncall: 136 } },
        afternoon: {
          '2': { work: 1750 },
          '6': { work: 750 },
          '11': { work: 1750 },
          '16': { work: 1750 },
          '23': { work: 2441 },
        },
        night: {
          '2': { oncall: 136 },
          '11': { oncall: 136 },
          '19': { oncall: 136 },
          '25': { oncall: 136 },
        },
      },
      highlights: { 'morning-6-oncall': true, 'afternoon-6-work': true },
    },
    {
      entries: {
        morning: { '5': { work: 250 }, '13': { work: 750 }, '20': { work: 1452 } },
        afternoon: {
          '3': { ot: 680 },
          '5': { oncall: 136 },
          '7': { ot: 680 },
          '9': { ot: 680 },
          '11': { oncall: 136 },
          '17': { work: 1500 },
          '24': { work: 1750 },
        },
        night: { '3': { oncall: 136 }, '7': { oncall: 136 }, '15': { ot: 680 } },
      },
      highlights: {
        'morning-5-work': true,
        'afternoon-5-oncall': true,
        'afternoon-9-ot': true,
        'afternoon-11-oncall': true,
      },
    },
    {
      entries: {
        morning: { '12': { oncall: 136 }, '19': { oncall: 136 } },
        afternoon: {
          '4': { work: 1500 },
          '7': { oncall: 136 },
          '9': { work: 1250 },
          '16': { work: 1500 },
          '22': { work: 1500 },
        },
        night: {
          '4': { oncall: 136 },
          '9': { oncall: 136 },
          '18': { oncall: 136 },
          '24': { oncall: 136 },
        },
      },
      highlights: { 'afternoon-7-oncall': true },
    },
    {
      entries: {
        morning: { '6': { work: 750 }, '14': { work: 750 }, '21': { oncall: 202 } },
        afternoon: {
          '3': { ot: 680 },
          '6': { work: 1500 },
          '8': { ot: 680 },
          '10': { oncall: 136 },
          '18': { work: 1500 },
        },
        night: {
          '3': { oncall: 136 },
          '6': { ot: 680 },
          '8': { oncall: 136 },
          '20': { ot: 680 },
        },
      },
      highlights: { 'afternoon-10-oncall': true },
    },
  ];

  return {
    ...doc,
    updatedAt: new Date().toISOString(),
    staff: doc.staff.map((member, idx) => {
      const sample = samplePatterns[idx];
      if (!sample) return member;
      return {
        ...member,
        entries: {
          morning: { ...sample.entries.morning },
          afternoon: { ...sample.entries.afternoon },
          night: { ...sample.entries.night },
        },
        highlights: { ...sample.highlights },
      };
    }),
  };
}
