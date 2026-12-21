import {
  ARABIC_MONTHS,
  ARABIC_WEEKDAYS,
  TARGET_PER_DAY,
  createInitialDatabase,
} from '../data/seedData';
import {
  ComputedBranchSummary,
  ComputedDriverRow,
  DriverMovementLog,
  MonthlyBranchVisit,
  MonthlyReportData,
  MonthlyReportSettings,
  TrackerDatabase,
  VehicleType,
} from '../types/tracker';

const STORAGE_KEY = 'alsaudi_tracker_v2_db';

export function loadDatabase(): TrackerDatabase {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const initial = createInitialDatabase();
      saveDatabase(initial);
      return initial;
    }
    const parsed = JSON.parse(raw) as Partial<TrackerDatabase>;
    if (!parsed || !Array.isArray(parsed.branches) || !Array.isArray(parsed.drivers)) {
      const initial = createInitialDatabase();
      saveDatabase(initial);
      return initial;
    }
    return {
      version: parsed.version ?? 2,
      branches: parsed.branches,
      drivers: parsed.drivers,
      driverBranchHistory: Array.isArray(parsed.driverBranchHistory) ? parsed.driverBranchHistory : [],
      dailyOrders: parsed.dailyOrders ?? {},
      monthlyBranchVisits: Array.isArray(parsed.monthlyBranchVisits) ? parsed.monthlyBranchVisits : [],
      driverMonthlyNotes: Array.isArray(parsed.driverMonthlyNotes) ? parsed.driverMonthlyNotes : [],
      driverLeaves: Array.isArray(parsed.driverLeaves) ? parsed.driverLeaves : [],
      monthlyReportSettings: Array.isArray(parsed.monthlyReportSettings) ? parsed.monthlyReportSettings : [],
      driverMovementLogs: Array.isArray(parsed.driverMovementLogs) ? parsed.driverMovementLogs : [],
      nextHistoryId: parsed.nextHistoryId ?? 1000,
      nextLeaveId: parsed.nextLeaveId ?? 1,
      nextMovementId: parsed.nextMovementId ?? 1,
    };
  } catch {
    return createInitialDatabase();
  }
}

export function saveDatabase(db: TrackerDatabase): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function parseIsoDate(dateStr: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return null;
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (
    dt.getUTCFullYear() !== y ||
    dt.getUTCMonth() !== m - 1 ||
    dt.getUTCDate() !== d
  ) {
    return null;
  }
  return dt;
}

export function formatIsoDate(dt: Date): string {
  const y = dt.getUTCFullYear();
  const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const d = String(dt.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDaysIso(dateStr: string, days: number): string {
  const dt = parseIsoDate(dateStr);
  if (!dt) return '';
  dt.setUTCDate(dt.getUTCDate() + days);
  return formatIsoDate(dt);
}

export function diffDaysInclusive(startStr: string, endStr: string): number {
  const start = parseIsoDate(startStr);
  const end = parseIsoDate(endStr);
  if (!start || !end) return 0;
  return Math.floor((end.getTime() - start.getTime()) / 86400000) + 1;
}

export function getDaysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

export function getMonthDaysList(year: number, month: number): string[] {
  const total = getDaysInMonth(year, month);
  const mStr = String(month).padStart(2, '0');
  return Array.from({ length: total }, (_, idx) => {
    const dStr = String(idx + 1).padStart(2, '0');
    return `${year}-${mStr}-${dStr}`;
  });
}

export function getArabicWeekdayInfo(dateStr: string): { name: string; isFriday: boolean } {
  const dt = parseIsoDate(dateStr);
  if (!dt) return { name: '', isFriday: false };
  const dayIdx = dt.getUTCDay(); // 0=Sun..5=Fri..6=Sat
  return {
    name: ARABIC_WEEKDAYS[dayIdx] ?? '',
    isFriday: dayIdx === 5,
  };
}

export function calcFollowupDate(visitDateStr: string, clampToMonthEnd?: string): string {
  if (!visitDateStr) return '';
  const dt = parseIsoDate(visitDateStr.trim());
  if (!dt) return '';
  dt.setUTCDate(dt.getUTCDate() + 7);
  if (dt.getUTCDay() === 5) {
    // Friday -> skip to Saturday
    dt.setUTCDate(dt.getUTCDate() + 1);
  }
  const result = formatIsoDate(dt);
  if (clampToMonthEnd && result > clampToMonthEnd) {
    return clampToMonthEnd;
  }
  return result;
}

export function todayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getActiveBranches(db: TrackerDatabase) {
  return db.branches
    .filter((b) => b.active)
    .sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name, 'ar'));
}

export function getActiveDrivers(db: TrackerDatabase, branchFilter = 'جميع الفروع') {
  const activeBranchNames = getActiveBranches(db).map((b) => b.name);
  return db.drivers
    .filter((d) => d.active && (branchFilter === 'جميع الفروع' || d.branch === branchFilter))
    .sort((a, b) => {
      const idxA = activeBranchNames.indexOf(a.branch);
      const idxB = activeBranchNames.indexOf(b.branch);
      const rankA = idxA === -1 ? 999 : idxA;
      const rankB = idxB === -1 ? 999 : idxB;
      if (rankA !== rankB) return rankA - rankB;
      return a.code.localeCompare(b.code);
    });
}

export function getDriverLeaveMap(
  db: TrackerDatabase,
  startDate: string,
  endDate: string
): Record<string, Set<string>> {
  const map: Record<string, Set<string>> = {};
  for (const leave of db.driverLeaves) {
    if (leave.startDate <= endDate && leave.endDate >= startDate) {
      const first = leave.startDate > startDate ? leave.startDate : startDate;
      const last = leave.endDate < endDate ? leave.endDate : endDate;
      if (!map[leave.driverCode]) {
        map[leave.driverCode] = new Set<string>();
      }
      let cursor = first;
      while (cursor && cursor <= last) {
        map[leave.driverCode].add(cursor);
        cursor = addDaysIso(cursor, 1);
      }
    }
  }
  return map;
}

export function getMonthReportSettings(
  db: TrackerDatabase,
  year: number,
  month: number
): MonthlyReportSettings {
  const found = db.monthlyReportSettings.find((s) => s.year === year && s.month === month);
  return (
    found ?? {
      year,
      month,
      recipient: '',
      preparer: '',
      observations: '',
      recommendations: '',
    }
  );
}

export function collectMonthData(
  db: TrackerDatabase,
  year: number,
  month: number,
  targetPerDay = TARGET_PER_DAY
): MonthlyReportData {
  const days = getMonthDaysList(year, month);
  const start = days[0];
  const end = days[days.length - 1];
  const monthName = ARABIC_MONTHS[month] ?? '';

  const visitsMap = new Map<string, MonthlyBranchVisit>();
  for (const v of db.monthlyBranchVisits) {
    if (v.year === year && v.month === month) {
      visitsMap.set(v.branch, v);
    }
  }

  const notesMap = new Map<string, string>();
  for (const n of db.driverMonthlyNotes) {
    if (n.year === year && n.month === month) {
      notesMap.set(n.driverCode, n.note);
    }
  }

  const leaveMap = getDriverLeaveMap(db, start, end);
  const settings = getMonthReportSettings(db, year, month);

  const branchOrderMap = new Map<string, number>();
  for (const b of getActiveBranches(db)) {
    branchOrderMap.set(b.name, b.sortOrder);
  }
  for (const h of db.driverBranchHistory) {
    if (h.validFrom <= end && (h.validTo === null || h.validTo >= start)) {
      if (!branchOrderMap.has(h.branch)) {
        branchOrderMap.set(h.branch, 1000);
      }
    }
  }

  const branchNames = Array.from(branchOrderMap.keys()).sort((a, b) => {
    const orderA = branchOrderMap.get(a) ?? 1000;
    const orderB = branchOrderMap.get(b) ?? 1000;
    if (orderA !== orderB) return orderA - orderB;
    return a.localeCompare(b, 'ar');
  });

  // Find drivers with assignments overlapping this month
  const driversInMonth = db.drivers
    .filter((d) =>
      db.driverBranchHistory.some(
        (h) =>
          h.driverCode === d.code &&
          h.validFrom <= end &&
          (h.validTo === null || h.validTo >= start)
      )
    )
    .sort((a, b) => a.code.localeCompare(b.code));

  const branchRows = new Map<string, ComputedDriverRow[]>();
  for (const b of branchNames) {
    branchRows.set(b, []);
  }

  const driverRows: ComputedDriverRow[] = [];

  for (const driver of driversInMonth) {
    const assignments = db.driverBranchHistory
      .filter(
        (h) =>
          h.driverCode === driver.code &&
          h.validFrom <= end &&
          (h.validTo === null || h.validTo >= start)
      )
      .sort((a, b) => a.validFrom.localeCompare(b.validFrom));

    for (const assignment of assignments) {
      const assignedFrom = assignment.validFrom > start ? assignment.validFrom : start;
      const assignedTo =
        assignment.validTo && assignment.validTo < end ? assignment.validTo : end;
      if (assignedFrom > assignedTo) continue;

      const branch = assignment.branch;
      if (!branchRows.has(branch)) {
        branchRows.set(branch, []);
        branchNames.push(branch);
      }

      const ordersByDay: Record<string, number> = {};
      let total = 0;
      let observedDays = 0;

      for (const day of days) {
        const count =
          day >= assignedFrom && day <= assignedTo
            ? db.dailyOrders[`${driver.code}|${day}`] ?? 0
            : 0;
        ordersByDay[day] = count;
        total += count;
        if (count > 0) observedDays += 1;
      }

      const assignedDays = diffDaysInclusive(assignedFrom, assignedTo);
      const driverLeaves = leaveMap[driver.code];
      const leaveDates = days.filter(
        (day) => day >= assignedFrom && day <= assignedTo && driverLeaves?.has(day)
      );
      const leaveDays = leaveDates.length;
      const workingDays = Math.max(0, assignedDays - leaveDays);
      const fullTarget = assignedDays * targetPerDay;
      const target = workingDays * targetPerDay;

      const visitRaw = visitsMap.get(branch)?.visitDate ?? null;
      const visit = visitRaw && visitRaw >= start && visitRaw <= end ? visitRaw : null;
      const followup = visit ? calcFollowupDate(visit, end) : null;

      const average = observedDays > 0 ? total / observedDays : 0;
      const remaining = Math.max(0, target - total);
      const achievement = target > 0 ? total / target : 0;

      let status = 'بانتظار الإدخال';
      let statusTag: ComputedDriverRow['statusTag'] = 'idle';
      if (total === 0) {
        if (leaveDays > 0) {
          status = target === 0 ? 'إجازة سنوية طوال الفترة' : 'في إجازة سنوية';
          statusTag = 'leave';
        } else {
          status = 'بانتظار الإدخال';
          statusTag = 'idle';
        }
      } else if (average >= targetPerDay) {
        status = 'حقق 13+ طلب/يوم';
        statusTag = 'good';
      } else if (average >= 11) {
        status = 'قريب من المستهدف';
        statusTag = 'warn';
      } else {
        status = 'يحتاج متابعة';
        statusTag = 'low';
      }

      const row: ComputedDriverRow = {
        code: driver.code,
        name: driver.name,
        vehicle: driver.vehicle,
        branch,
        visit,
        followup,
        assignedFrom,
        assignedTo,
        assignedDays,
        leaveDays,
        leaveDates,
        ordersByDay,
        total,
        observedDays,
        fullTarget,
        target,
        average,
        remaining,
        achievement,
        note: notesMap.get(driver.code) ?? '',
        status,
        statusTag,
      };

      branchRows.get(branch)!.push(row);
      driverRows.push(row);
    }
  }

  // Sort driverRows by branch order then code
  driverRows.sort((a, b) => {
    const orderA = branchOrderMap.get(a.branch) ?? 999;
    const orderB = branchOrderMap.get(b.branch) ?? 999;
    if (orderA !== orderB) return orderA - orderB;
    return a.code.localeCompare(b.code);
  });

  const branchSummaries: ComputedBranchSummary[] = branchNames.map((branch) => {
    const rows = branchRows.get(branch) ?? [];
    const fullTarget = rows.reduce((sum, r) => sum + r.fullTarget, 0);
    const target = rows.reduce((sum, r) => sum + r.target, 0);
    const total = rows.reduce((sum, r) => sum + r.total, 0);
    const observedRows = rows.filter((r) => r.observedDays > 0);
    const average = observedRows.length
      ? observedRows.reduce((sum, r) => sum + r.average, 0) / observedRows.length
      : 0;
    const observedDays = observedRows.length
      ? observedRows.reduce((sum, r) => sum + r.observedDays, 0) / observedRows.length
      : 0;
    const assignedDays = rows.length
      ? rows.reduce((sum, r) => sum + r.assignedDays, 0) / rows.length
      : 0;

    const visitRaw = visitsMap.get(branch)?.visitDate ?? null;
    const visit = visitRaw && visitRaw >= start && visitRaw <= end ? visitRaw : null;
    const followup = visit ? calcFollowupDate(visit, end) : null;

    const assignedFrom = rows.length
      ? rows.reduce((min, r) => (r.assignedFrom < min ? r.assignedFrom : min), rows[0].assignedFrom)
      : null;
    const assignedTo = rows.length
      ? rows.reduce((max, r) => (r.assignedTo > max ? r.assignedTo : max), rows[0].assignedTo)
      : null;

    let status = 'بانتظار الإدخال';
    if (total === 0) status = 'بانتظار الإدخال';
    else if (average >= targetPerDay) status = 'فرع محقق للمستهدف (13+)';
    else if (average >= 11) status = 'أداء جيد جداً';
    else status = 'يحتاج متابعة وتكثيف';

    return {
      branch,
      driversCount: new Set(rows.map((r) => r.code)).size,
      visit,
      followup,
      assignedFrom,
      assignedTo,
      leaveDays: rows.reduce((sum, r) => sum + r.leaveDays, 0),
      fullTarget,
      target,
      total,
      average,
      assignedDays,
      observedDays,
      remaining: Math.max(0, target - total),
      achievement: target > 0 ? total / target : 0,
      status,
      isGood: total > 0 && average >= targetPerDay,
      rows,
    };
  });

  const totalFullTarget = branchSummaries.reduce((sum, b) => sum + b.fullTarget, 0);
  const totalTarget = branchSummaries.reduce((sum, b) => sum + b.target, 0);
  const totalOrders = branchSummaries.reduce((sum, b) => sum + b.total, 0);
  const observedBranches = branchSummaries.filter((b) => b.average > 0);
  const companyAverage = observedBranches.length
    ? observedBranches.reduce((sum, b) => sum + b.average, 0) / observedBranches.length
    : 0;

  const movementLogs = (db.driverMovementLogs ?? [])
    .filter((log) => log.date >= start && log.date <= end)
    .sort((a, b) => {
      if (a.date !== b.date) return a.date.localeCompare(b.date);
      const orderA = branchOrderMap.get(a.branch) ?? 999;
      const orderB = branchOrderMap.get(b.branch) ?? 999;
      if (orderA !== orderB) return orderA - orderB;
      if (a.orderTime !== b.orderTime) return a.orderTime.localeCompare(b.orderTime);
      return a.id - b.id;
    });

  return {
    year,
    month,
    monthName,
    start,
    end,
    days,
    branches: branchSummaries,
    drivers: driverRows,
    totalFullTarget,
    totalTarget,
    totalOrders,
    companyAverage,
    settings,
    movementLogs,
  };
}

// ---------------- Mutations ----------------

export function addOrUpdateBranch(
  db: TrackerDatabase,
  name: string,
  sortOrder: number,
  oldName?: string | null
): TrackerDatabase {
  const cleanName = name.trim();
  if (!cleanName) throw new Error('اسم الفرع مطلوب.');
  if (!Number.isInteger(sortOrder)) throw new Error('ترتيب الفرع يجب أن يكون رقماً.');

  const next: TrackerDatabase = structuredClone(db);
  if (oldName && oldName !== cleanName) {
    if (next.branches.some((b) => b.name === cleanName)) {
      throw new Error(`الفرع (${cleanName}) موجود بالفعل.`);
    }
    const target = next.branches.find((b) => b.name === oldName);
    if (target) {
      target.name = cleanName;
      target.sortOrder = sortOrder;
      target.active = true;
    } else {
      next.branches.push({
        name: cleanName,
        sortOrder,
        active: true,
        createdAt: new Date().toISOString(),
      });
    }
    for (const d of next.drivers) {
      if (d.branch === oldName) d.branch = cleanName;
    }
    for (const h of next.driverBranchHistory) {
      if (h.branch === oldName) h.branch = cleanName;
    }
    // Remove conflicts before renaming visits
    const oldVisitPeriods = new Set(
      next.monthlyBranchVisits
        .filter((v) => v.branch === oldName)
        .map((v) => `${v.year}-${v.month}`)
    );
    next.monthlyBranchVisits = next.monthlyBranchVisits.filter(
      (v) => !(v.branch === cleanName && oldVisitPeriods.has(`${v.year}-${v.month}`))
    );
    for (const v of next.monthlyBranchVisits) {
      if (v.branch === oldName) v.branch = cleanName;
    }
  } else {
    const existing = next.branches.find((b) => b.name === cleanName);
    if (existing) {
      existing.sortOrder = sortOrder;
      existing.active = true;
    } else {
      next.branches.push({
        name: cleanName,
        sortOrder,
        active: true,
        createdAt: new Date().toISOString(),
      });
    }
  }
  return next;
}

export function deactivateBranch(db: TrackerDatabase, name: string): TrackerDatabase {
  const activeCount = db.drivers.filter((d) => d.active && d.branch === name).length;
  if (activeCount > 0) {
    throw new Error(
      `يوجد حالياً (${activeCount}) سائق نشط مسجل على فرع (${name}). يرجى نقل السائقين أو أرشفتهم قبل حذف الفرع.`
    );
  }
  const next: TrackerDatabase = structuredClone(db);
  const branch = next.branches.find((b) => b.name === name);
  if (branch) branch.active = false;
  return next;
}

export function addOrUpdateDriver(
  db: TrackerDatabase,
  codeInput: string,
  branchInput: string,
  nameInput: string,
  vehicleInput: VehicleType,
  effectiveDate?: string
): TrackerDatabase {
  const code = codeInput.trim().toLowerCase();
  const name = nameInput.trim();
  const branch = branchInput.trim();
  const effective = effectiveDate || todayIso();

  if (!/^em-\d{4}$/.test(code)) {
    throw new Error('صيغة الكود يجب أن تكون em- متبوعة بأربع أرقام، مثل em-0195.');
  }
  if (!name) throw new Error('اسم السائق مطلوب.');
  if (!getActiveBranches(db).some((b) => b.name === branch)) {
    throw new Error('يرجى اختيار فرع نشط.');
  }
  if (vehicleInput !== 'سيارة' && vehicleInput !== 'دراجة نارية') {
    throw new Error('نوع المركبة غير صحيح.');
  }
  if (!parseIsoDate(effective)) {
    throw new Error('التاريخ يجب أن يكون بصيغة YYYY-MM-DD.');
  }

  const next: TrackerDatabase = structuredClone(db);
  const previous = next.drivers.find((d) => d.code === code);
  const prevBranch = previous?.branch;
  const wasActive = previous?.active ?? false;

  if (previous) {
    previous.branch = branch;
    previous.name = name;
    previous.vehicle = vehicleInput;
    previous.active = true;
  } else {
    next.drivers.push({
      code,
      branch,
      name,
      vehicle: vehicleInput,
      active: true,
      createdAt: new Date().toISOString(),
    });
  }

  if (!previous) {
    next.driverBranchHistory.push({
      id: next.nextHistoryId++,
      driverCode: code,
      branch,
      validFrom: effective,
      validTo: null,
    });
  } else if (!wasActive) {
    const driverHistory = next.driverBranchHistory
      .filter((h) => h.driverCode === code)
      .sort((a, b) => b.validFrom.localeCompare(a.validFrom));
    const latest = driverHistory[0];
    let reuseLatest = false;
    if (latest) {
      if (latest.validTo === null && effective === latest.validFrom) {
        latest.branch = branch;
        reuseLatest = true;
      } else if (
        effective <= latest.validFrom ||
        (latest.validTo && effective <= latest.validTo)
      ) {
        throw new Error('تاريخ إعادة تفعيل السائق يجب أن يكون بعد آخر فترة إسناد محفوظة.');
      } else if (latest.validTo === null) {
        latest.validTo = addDaysIso(effective, -1);
      }
    }
    if (!reuseLatest) {
      next.driverBranchHistory.push({
        id: next.nextHistoryId++,
        driverCode: code,
        branch,
        validFrom: effective,
        validTo: null,
      });
    }
  } else if (prevBranch !== branch) {
    const openAssignments = next.driverBranchHistory
      .filter((h) => h.driverCode === code && h.validTo === null)
      .sort((a, b) => b.validFrom.localeCompare(a.validFrom));
    const assignment = openAssignments[0];
    if (assignment) {
      if (effective < assignment.validFrom) {
        throw new Error('تاريخ النقل لا يمكن أن يسبق بداية الإسناد الحالي.');
      }
      if (next.driverBranchHistory.some((h) => h.driverCode === code && h.validFrom > effective)) {
        throw new Error('تاريخ النقل يتعارض مع إسناد تاريخي لاحق محفوظ.');
      }
      if (assignment.validFrom === effective) {
        assignment.branch = branch;
      } else {
        assignment.validTo = addDaysIso(effective, -1);
        next.driverBranchHistory.push({
          id: next.nextHistoryId++,
          driverCode: code,
          branch,
          validFrom: effective,
          validTo: null,
        });
      }
    } else {
      next.driverBranchHistory.push({
        id: next.nextHistoryId++,
        driverCode: code,
        branch,
        validFrom: effective,
        validTo: null,
      });
    }
  }

  return next;
}

export function deactivateDriver(
  db: TrackerDatabase,
  code: string,
  effectiveDate?: string
): TrackerDatabase {
  const effective = effectiveDate || todayIso();
  if (!parseIsoDate(effective)) {
    throw new Error('التاريخ يجب أن يكون بصيغة YYYY-MM-DD.');
  }
  const next: TrackerDatabase = structuredClone(db);
  const driver = next.drivers.find((d) => d.code === code);
  if (driver) driver.active = false;

  const lastActiveDay = addDaysIso(effective, -1);
  next.driverBranchHistory = next.driverBranchHistory.filter((h) => {
    if (h.driverCode === code && h.validTo === null) {
      if (effective > h.validFrom) {
        h.validTo = lastActiveDay;
        return true;
      }
      return false;
    }
    return true;
  });

  return next;
}

export function saveDailyOrdersBulk(
  db: TrackerDatabase,
  records: Array<[string, string, number]>
): TrackerDatabase {
  const next: TrackerDatabase = structuredClone(db);
  for (const [code, orderDate, count] of records) {
    const cleanCount = Math.max(0, Math.min(150, Math.trunc(count)));
    next.dailyOrders[`${code}|${orderDate}`] = cleanCount;
  }
  return next;
}

export function saveBranchVisit(
  db: TrackerDatabase,
  year: number,
  month: number,
  branch: string,
  visitDate: string,
  notes = ''
): TrackerDatabase {
  if (!parseIsoDate(visitDate)) {
    throw new Error('يرجى إدخال التاريخ بصيغة YYYY-MM-DD مثل: 2026-12-05');
  }
  const next: TrackerDatabase = structuredClone(db);
  const existing = next.monthlyBranchVisits.find(
    (v) => v.year === year && v.month === month && v.branch === branch
  );
  if (existing) {
    existing.visitDate = visitDate;
    existing.notes = notes;
  } else {
    next.monthlyBranchVisits.push({ year, month, branch, visitDate, notes });
  }
  return next;
}

export function saveDriverNote(
  db: TrackerDatabase,
  year: number,
  month: number,
  driverCode: string,
  note: string
): TrackerDatabase {
  const next: TrackerDatabase = structuredClone(db);
  const existing = next.driverMonthlyNotes.find(
    (n) => n.year === year && n.month === month && n.driverCode === driverCode
  );
  if (existing) {
    existing.note = note;
  } else {
    next.driverMonthlyNotes.push({ year, month, driverCode, note });
  }
  return next;
}

export function addDriverLeave(
  db: TrackerDatabase,
  driverCodeInput: string,
  startDate: string,
  endDate: string,
  note = ''
): TrackerDatabase {
  const driverCode = driverCodeInput.trim().toLowerCase();
  const start = parseIsoDate(startDate);
  const end = parseIsoDate(endDate);
  if (!start || !end) {
    throw new Error('التاريخ يجب أن يكون بصيغة YYYY-MM-DD.');
  }
  if (endDate < startDate) {
    throw new Error('تاريخ نهاية الإجازة يجب أن يكون في يوم البداية أو بعده.');
  }
  if (!db.drivers.some((d) => d.code === driverCode)) {
    throw new Error(`السائق غير موجود: ${driverCode}`);
  }
  if (
    db.driverLeaves.some(
      (l) => l.driverCode === driverCode && l.startDate <= endDate && l.endDate >= startDate
    )
  ) {
    throw new Error('تتداخل هذه الفترة مع إجازة مسجلة للسائق نفسه.');
  }

  const next: TrackerDatabase = structuredClone(db);
  next.driverLeaves.push({
    id: next.nextLeaveId++,
    driverCode,
    startDate,
    endDate,
    note: note.trim(),
    createdAt: new Date().toISOString(),
  });
  return next;
}

export function updateDriverLeave(
  db: TrackerDatabase,
  leaveId: number,
  driverCodeInput: string,
  startDate: string,
  endDate: string,
  note = ''
): TrackerDatabase {
  const driverCode = driverCodeInput.trim().toLowerCase();
  const start = parseIsoDate(startDate);
  const end = parseIsoDate(endDate);
  if (!start || !end) {
    throw new Error('التاريخ يجب أن يكون بصيغة YYYY-MM-DD.');
  }
  if (endDate < startDate) {
    throw new Error('تاريخ نهاية الإجازة يجب أن يكون في يوم البداية أو بعده.');
  }
  if (!db.drivers.some((d) => d.code === driverCode)) {
    throw new Error(`السائق غير موجود: ${driverCode}`);
  }
  const existing = db.driverLeaves.find((l) => l.id === leaveId);
  if (!existing) {
    throw new Error('الإجازة المحددة غير موجودة.');
  }
  if (
    db.driverLeaves.some(
      (l) =>
        l.id !== leaveId &&
        l.driverCode === driverCode &&
        l.startDate <= endDate &&
        l.endDate >= startDate
    )
  ) {
    throw new Error('تتداخل هذه الفترة مع إجازة أخرى مسجلة للسائق نفسه.');
  }

  const next: TrackerDatabase = structuredClone(db);
  const target = next.driverLeaves.find((l) => l.id === leaveId);
  if (target) {
    target.driverCode = driverCode;
    target.startDate = startDate;
    target.endDate = endDate;
    target.note = note.trim();
  }
  return next;
}

export function deleteDriverLeave(db: TrackerDatabase, leaveId: number): TrackerDatabase {
  const next: TrackerDatabase = structuredClone(db);
  const before = next.driverLeaves.length;
  next.driverLeaves = next.driverLeaves.filter((l) => l.id !== leaveId);
  if (next.driverLeaves.length === before) {
    throw new Error('الإجازة المحددة غير موجودة.');
  }
  return next;
}

export function saveMonthReportSettings(
  db: TrackerDatabase,
  settings: MonthlyReportSettings
): TrackerDatabase {
  const next: TrackerDatabase = structuredClone(db);
  const existing = next.monthlyReportSettings.find(
    (s) => s.year === settings.year && s.month === settings.month
  );
  if (existing) {
    existing.recipient = settings.recipient;
    existing.preparer = settings.preparer;
    existing.observations = settings.observations;
    existing.recommendations = settings.recommendations;
  } else {
    next.monthlyReportSettings.push({ ...settings });
  }
  return next;
}

// ---------------- Driver Movement Logs ----------------

export function calcMovementDurationMinutes(startTime: string, endTime: string): number | null {
  const parse = (raw: string): number | null => {
    const clean = normalizeArabicDigits(raw).replace(/[.,،]/g, ':').trim();
    const match = /^(\d{1,2}):(\d{1,2})$/.exec(clean);
    if (!match) return null;
    const h = Number(match[1]);
    const m = Number(match[2]);
    if (h < 0 || h > 23 || m < 0 || m > 59) return null;
    return h * 60 + m;
  };
  const s = parse(startTime);
  const e = parse(endTime);
  if (s === null || e === null) return null;
  let diff = e - s;
  if (diff < 0 && diff >= -240) {
    diff += 24 * 60;
  }
  return diff >= 0 && diff <= 480 ? diff : null;
}

export function addMovementLogsBulk(
  db: TrackerDatabase,
  entries: Array<Omit<DriverMovementLog, 'id' | 'createdAt'>>
): TrackerDatabase {
  const next: TrackerDatabase = structuredClone(db);
  if (!Array.isArray(next.driverMovementLogs)) {
    next.driverMovementLogs = [];
  }
  let nextId = next.nextMovementId ?? 1;
  const nowIso = new Date().toISOString();

  for (const item of entries) {
    if (!parseIsoDate(item.date)) {
      throw new Error(`صيغة التاريخ غير صحيحة: ${item.date}`);
    }
    if (!item.branch.trim()) {
      throw new Error('اسم الفرع مطلوب في سجل الحركة.');
    }
    next.driverMovementLogs.push({
      ...item,
      id: nextId++,
      branch: item.branch.trim(),
      driverCode: item.driverCode.trim().toLowerCase(),
      driverName: item.driverName.trim(),
      invoiceNumber: item.invoiceNumber.trim(),
      orderTime: item.orderTime.trim(),
      location: item.location.trim(),
      exitTime: item.exitTime.trim(),
      returnTime: item.returnTime.trim(),
      orderStatus: item.orderStatus.trim(),
      createdAt: nowIso,
    });
  }
  next.nextMovementId = nextId;
  return next;
}

export function updateMovementLog(
  db: TrackerDatabase,
  updated: DriverMovementLog
): TrackerDatabase {
  if (!parseIsoDate(updated.date)) {
    throw new Error('صيغة التاريخ غير صحيحة.');
  }
  const next: TrackerDatabase = structuredClone(db);
  const idx = next.driverMovementLogs.findIndex((item) => item.id === updated.id);
  if (idx === -1) {
    throw new Error('سجل الحركة المحدد غير موجود.');
  }
  next.driverMovementLogs[idx] = {
    ...updated,
    branch: updated.branch.trim(),
    driverCode: updated.driverCode.trim().toLowerCase(),
    driverName: updated.driverName.trim(),
    invoiceNumber: updated.invoiceNumber.trim(),
    orderTime: updated.orderTime.trim(),
    location: updated.location.trim(),
    exitTime: updated.exitTime.trim(),
    returnTime: updated.returnTime.trim(),
    orderStatus: updated.orderStatus.trim(),
  };
  return next;
}

export function deleteMovementLog(db: TrackerDatabase, id: number): TrackerDatabase {
  const next: TrackerDatabase = structuredClone(db);
  next.driverMovementLogs = (next.driverMovementLogs ?? []).filter((item) => item.id !== id);
  return next;
}

export function deleteMovementLogsBulk(db: TrackerDatabase, ids: number[]): TrackerDatabase {
  if (ids.length === 0) return db;
  const idSet = new Set(ids);
  const next: TrackerDatabase = structuredClone(db);
  next.driverMovementLogs = (next.driverMovementLogs ?? []).filter((item) => !idSet.has(item.id));
  return next;
}

// ---------------- Clipboard Parsing ----------------

function normalizeArabicDigits(value: string): string {
  return value
    .trim()
    .replace(/[\u0660-\u0669]/g, (ch) => String(ch.charCodeAt(0) - 0x0660))
    .replace(/[\u06F0-\u06F9]/g, (ch) => String(ch.charCodeAt(0) - 0x06f0));
}

function parseClipboardOrderCount(value: string): number {
  const normalized = normalizeArabicDigits(value);
  if (!/^\d+$/.test(normalized)) {
    throw new Error(`عدد الطلبات غير صحيح: ${value}`);
  }
  const count = Number.parseInt(normalized, 10);
  if (count < 0 || count > 150) {
    throw new Error(`عدد الطلبات يجب أن يكون بين 0 و150: ${value}`);
  }
  return count;
}

export function parseDailyOrderClipboard(
  text: string,
  visibleCodes: string[],
  selectedCode?: string | null
): Array<[string, number]> {
  const lines = String(text)
    .split(/\r?\n/)
    .filter((line) => line.trim().length > 0);
  if (lines.length === 0) {
    throw new Error('لا توجد بيانات في الحافظة.');
  }

  let rows = lines.map((line) => line.split('\t').map((cell) => cell.trim()));
  if (
    rows[0].length === 1 &&
    (rows[0][0].toLowerCase().includes('order') || rows[0][0].includes('طلب'))
  ) {
    rows = rows.slice(1);
  }
  if (rows.length === 0) {
    throw new Error('الحافظة تحتوي على العناوين فقط ولا توجد طلبات.');
  }

  const codeMap = new Map<string, string>();
  for (const c of visibleCodes) {
    codeMap.set(c.toLowerCase(), c);
  }

  const firstRow = rows[0].map((c) => c.toLowerCase());
  const hasHeader =
    firstRow.length >= 2 &&
    firstRow.some((c) => c.includes('code') || c.includes('كود')) &&
    firstRow.some((c) => c.includes('order') || c.includes('طلب'));
  if (hasHeader) {
    rows = rows.slice(1);
  }
  if (rows.length === 0) {
    throw new Error('الحافظة تحتوي على العناوين فقط ولا توجد طلبات.');
  }

  if (rows.every((r) => r.length === 1)) {
    const startIndex =
      selectedCode && visibleCodes.includes(selectedCode)
        ? visibleCodes.indexOf(selectedCode)
        : 0;
    if (startIndex + rows.length > visibleCodes.length) {
      throw new Error('عدد القيم الملصقة يتجاوز عدد السائقين الظاهرين في الجدول.');
    }
    return rows.map((row, offset) => [
      visibleCodes[startIndex + offset],
      parseClipboardOrderCount(row[0]),
    ]);
  }

  const pastedOrders: Array<[string, number]> = [];
  const seenCodes = new Set<string>();
  for (const row of rows) {
    if (row.length !== 2) {
      throw new Error('الصق عمود الطلبات فقط، أو عمودَي كود السائق والطلبات.');
    }
    const matchedCode = codeMap.get(row[0].toLowerCase());
    if (!matchedCode) {
      throw new Error(`كود السائق غير موجود في الجدول الحالي: ${row[0]}`);
    }
    if (seenCodes.has(matchedCode)) {
      throw new Error(`كود السائق مكرر في البيانات الملصقة: ${matchedCode}`);
    }
    seenCodes.add(matchedCode);
    pastedOrders.push([matchedCode, parseClipboardOrderCount(row[1])]);
  }
  return pastedOrders;
}
