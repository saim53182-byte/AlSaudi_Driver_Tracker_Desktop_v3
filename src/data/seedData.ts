import { TrackerDatabase, VehicleType } from '../types/tracker';

export const TARGET_PER_DAY = 13;

export const ARABIC_MONTHS: Record<number, string> = {
  1: 'يناير',
  2: 'فبراير',
  3: 'مارس',
  4: 'أبريل',
  5: 'مايو',
  6: 'يونيو',
  7: 'يوليو',
  8: 'أغسطس',
  9: 'سبتمبر',
  10: 'أكتوبر',
  11: 'نوفمبر',
  12: 'ديسمبر',
};

export const ARABIC_WEEKDAYS = [
  'الأحد',
  'الإثنين',
  'الثلاثاء',
  'الأربعاء',
  'الخميس',
  'الجمعة',
  'السبت',
];

export const INITIAL_BRANCHES: Array<[string, number]> = [
  ['الضباب', 1],
  ['التخصصي', 2],
  ['الملقا', 3],
  ['نجم الدين', 4],
  ['الرمال', 5],
  ['النسيم', 6],
  ['خنشليلة', 7],
];

export const INITIAL_DRIVERS: Array<[string, string, string, VehicleType]> = [
  // الضباب (7)
  ['em-0132', 'الضباب', 'محمد سليم', 'دراجة نارية'],
  ['em-0160', 'الضباب', 'فؤاد خالد', 'سيارة'],
  ['em-0130', 'الضباب', 'يونس المحمودي', 'سيارة'],
  ['em-0131', 'الضباب', 'عبد الله الحذيفي', 'سيارة'],
  ['em-0171', 'الضباب', 'احمد البرعي', 'سيارة'],
  ['em-0122', 'الضباب', 'علي مهدي', 'سيارة'],
  ['em-0172', 'الضباب', 'محمد قاسم', 'دراجة نارية'],
  // التخصصي (5)
  ['em-0112', 'التخصصي', 'هارون فيصل', 'دراجة نارية'],
  ['em-0149', 'التخصصي', 'شاه الم', 'دراجة نارية'],
  ['em-0108', 'التخصصي', 'جمال العامري', 'سيارة'],
  ['em-0110', 'التخصصي', 'نزار حسين شفاعة', 'سيارة'],
  ['em-0133', 'التخصصي', 'محمد المشرقي', 'سيارة'],
  // الملقا (7)
  ['em-0126', 'الملقا', 'اعتصام', 'دراجة نارية'],
  ['em-0163', 'الملقا', 'مراد العاقل', 'سيارة'],
  ['em-0147', 'الملقا', 'حماده المصري', 'سيارة'],
  ['em-0148', 'الملقا', 'وليد غالب', 'سيارة'],
  ['em-0121', 'الملقا', 'ياسر الشراعي', 'سيارة'],
  ['em-0088', 'الملقا', 'جابر المليكي', 'سيارة'],
  ['em-0123', 'الملقا', 'عبد الواحد المشرقي', 'سيارة'],
  // نجم الدين (5)
  ['em-0185', 'نجم الدين', 'عبدو عيسي', 'سيارة'],
  ['em-0094', 'نجم الدين', 'علي الحسين', 'دراجة نارية'],
  ['em-0090', 'نجم الدين', 'ابوبكر', 'سيارة'],
  ['em-0106', 'نجم الدين', 'برهان الجعفري', 'سيارة'],
  ['em-0092', 'نجم الدين', 'احمد سنان', 'سيارة'],
  // الرمال (5)
  ['em-0137', 'الرمال', 'عبد العليم العربي', 'سيارة'],
  ['em-0138', 'الرمال', 'عبد الباسط الشميري', 'سيارة'],
  ['em-0111', 'الرمال', 'ماجد الصرماح', 'سيارة'],
  ['em-0114', 'الرمال', 'مهند الأشعري', 'سيارة'],
  ['em-0136', 'الرمال', 'وسيم أمين', 'سيارة'],
  // النسيم (5)
  ['em-0174', 'النسيم', 'محمد عبد الله محمد', 'سيارة'],
  ['em-0173', 'النسيم', 'نجم الدين', 'سيارة'],
  ['em-0146', 'النسيم', 'نايف زيد', 'سيارة'],
  ['em-0128', 'النسيم', 'ريدان', 'سيارة'],
  ['em-0113', 'النسيم', 'جوس', 'دراجة نارية'],
  // خنشليلة (4)
  ['em-0118', 'خنشليلة', 'نصرالدين', 'سيارة'],
  ['em-0189', 'خنشليلة', 'محمد عبد الله سفيان', 'سيارة'],
  ['em-0116', 'خنشليلة', 'امين أشرف', 'سيارة'],
  ['em-0117', 'خنشليلة', 'شمسان المشرقي', 'سيارة'],
];

export const DEC_2026_VISITS: Record<string, string> = {
  'الضباب': '2026-12-01',
  'التخصصي': '2026-12-02',
  'الملقا': '2026-12-02',
  'نجم الدين': '2026-12-03',
  'الرمال': '2026-12-05',
  'النسيم': '2026-12-06',
  'خنشليلة': '2026-12-07',
};

export function createInitialDatabase(): TrackerDatabase {
  const defaultHistoryStart = '2026-01-01';
  const nowIso = new Date().toISOString();

  const branches = INITIAL_BRANCHES.map(([name, sortOrder]) => ({
    name,
    sortOrder,
    active: true,
    createdAt: nowIso,
  }));

  const drivers = INITIAL_DRIVERS.map(([code, branch, name, vehicle]) => ({
    code,
    branch,
    name,
    vehicle,
    active: true,
    createdAt: nowIso,
  }));

  const driverBranchHistory = drivers.map((driver, idx) => ({
    id: idx + 1,
    driverCode: driver.code,
    branch: driver.branch,
    validFrom: defaultHistoryStart,
    validTo: null,
  }));

  const monthlyBranchVisits = Object.entries(DEC_2026_VISITS).map(([branch, visitDate]) => ({
    year: 2026,
    month: 12,
    branch,
    visitDate,
    notes: '',
  }));

  return {
    version: 2,
    branches,
    drivers,
    driverBranchHistory,
    dailyOrders: {},
    monthlyBranchVisits,
    driverMonthlyNotes: [],
    driverLeaves: [],
    monthlyReportSettings: [],
    driverMovementLogs: [],
    nextHistoryId: driverBranchHistory.length + 1,
    nextLeaveId: 1,
    nextMovementId: 1,
  };
}
