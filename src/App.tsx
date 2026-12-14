import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, FileSpreadsheet, FileText } from 'lucide-react';
import { ARABIC_MONTHS } from './data/seedData';
import {
  ComputedBranchSummary,
  ComputedDriverRow,
  Driver,
  DriverLeave,
  MonthlyReportSettings,
  TabId,
  TrackerDatabase,
  VehicleType,
} from './types/tracker';
import {
  addDriverLeave,
  addOrUpdateBranch,
  addOrUpdateDriver,
  collectMonthData,
  deactivateBranch,
  deactivateDriver,
  deleteDriverLeave,
  getActiveBranches,
  getActiveDrivers,
  getDriverLeaveMap,
  getMonthDaysList,
  getMonthReportSettings,
  loadDatabase,
  saveBranchVisit,
  saveDailyOrdersBulk,
  saveDatabase,
  saveDriverNote,
  saveMonthReportSettings,
} from './utils/trackerLogic';
import {
  exportExecutiveWorkbook,
  exportTrackerWorkbook,
  importDailyOrdersFromExcelFiles,
} from './utils/excelExport';
import { importDailyOrdersFromPdfFiles } from './utils/pdfImport';
import { exportExecutivePdf, exportTrackerPdf } from './utils/pdfExport';
import { DashboardTab } from './components/DashboardTab';
import { MonthlyTab } from './components/MonthlyTab';
import { DailyTab } from './components/DailyTab';
import { BranchesTab } from './components/BranchesTab';
import { DriversTab } from './components/DriversTab';
import { LeavesTab } from './components/LeavesTab';
import { ManageBranchesTab } from './components/ManageBranchesTab';
import {
  BranchVisitModal,
  ConfirmModal,
  DriverNoteModal,
  ReportSettingsModal,
} from './components/Modals';

interface ToastState {
  id: number;
  type: 'success' | 'error' | 'warn';
  message: string;
}

const NAV_ITEMS: Array<{ id: TabId; label: string }> = [
  { id: 'dashboard', label: 'لوحة الملخص' },
  { id: 'monthly', label: 'المتابعة الشهرية' },
  { id: 'daily', label: 'الرصد اليومي' },
  { id: 'branches', label: 'الفروع والزيارات' },
  { id: 'drivers', label: 'إدارة السائقين' },
  { id: 'leaves', label: 'الإجازات السنوية' },
  { id: 'manage_branches', label: 'إدارة الفروع' },
];

export function App() {
  const [db, setDb] = useState<TrackerDatabase>(() => loadDatabase());
  const [selectedYear, setSelectedYear] = useState<number>(2026);
  const [selectedMonth, setSelectedMonth] = useState<number>(12);
  const [selectedBranch, setSelectedBranch] = useState<string>('جميع الفروع');
  const [dailyDate, setDailyDate] = useState<string>('2026-12-01');
  const [activeTab, setActiveTab] = useState<TabId>('dashboard');
  const [toast, setToast] = useState<ToastState | null>(null);

  const [editingNoteDriver, setEditingNoteDriver] = useState<ComputedDriverRow | null>(null);
  const [editingVisitBranch, setEditingVisitBranch] = useState<ComputedBranchSummary | null>(null);
  const [showReportSettings, setShowReportSettings] = useState(false);
  const [exportingType, setExportingType] = useState<'tracker-pdf' | 'executive-pdf' | null>(null);
  const [openExportMenu, setOpenExportMenu] = useState<'tracker' | 'executive' | null>(null);
  const [confirmState, setConfirmState] = useState<{
    title: string;
    message: string;
    onConfirm: () => void;
  } | null>(null);

  const restoreInputRef = useRef<HTMLInputElement | null>(null);
  const exportMenuContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    saveDatabase(db);
  }, [db]);

  useEffect(() => {
    if (!openExportMenu) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (
        exportMenuContainerRef.current &&
        !exportMenuContainerRef.current.contains(e.target as Node)
      ) {
        setOpenExportMenu(null);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenExportMenu(null);
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [openExportMenu]);

  const notify = (type: 'success' | 'error' | 'warn', message: string) => {
    setToast({ id: Date.now(), type, message });
  };

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => {
      setToast((current) => (current?.id === toast.id ? null : current));
    }, 4500);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const activeBranches = useMemo(() => getActiveBranches(db), [db]);
  const branchNames = useMemo(() => activeBranches.map((b) => b.name), [activeBranches]);
  const allActiveDrivers = useMemo(() => getActiveDrivers(db, 'جميع الفروع'), [db]);
  const filteredActiveDrivers = useMemo(
    () => getActiveDrivers(db, selectedBranch),
    [db, selectedBranch]
  );

  const dayList = useMemo(
    () => getMonthDaysList(selectedYear, selectedMonth),
    [selectedYear, selectedMonth]
  );

  useEffect(() => {
    if (!branchNames.includes(selectedBranch) && selectedBranch !== 'جميع الفروع') {
      setSelectedBranch('جميع الفروع');
    }
  }, [branchNames, selectedBranch]);

  useEffect(() => {
    if (!dayList.includes(dailyDate) && dayList.length > 0) {
      setDailyDate(dayList[0]);
    }
  }, [dayList, dailyDate]);

  const reportData = useMemo(
    () => collectMonthData(db, selectedYear, selectedMonth),
    [db, selectedYear, selectedMonth]
  );

  const filteredReportDrivers = useMemo(
    () =>
      selectedBranch === 'جميع الفروع'
        ? reportData.drivers
        : reportData.drivers.filter((d) => d.branch === selectedBranch),
    [reportData.drivers, selectedBranch]
  );

  const filteredReportBranches = useMemo(
    () =>
      selectedBranch === 'جميع الفروع'
        ? reportData.branches
        : reportData.branches.filter((b) => b.branch === selectedBranch),
    [reportData.branches, selectedBranch]
  );

  const scopedTotalOrders = useMemo(
    () => filteredReportDrivers.reduce((sum, d) => sum + d.total, 0),
    [filteredReportDrivers]
  );
  const scopedTotalTarget = useMemo(
    () => filteredReportDrivers.reduce((sum, d) => sum + d.target, 0),
    [filteredReportDrivers]
  );
  const scopedObservedDays = useMemo(
    () => filteredReportDrivers.reduce((sum, d) => sum + d.observedDays, 0),
    [filteredReportDrivers]
  );

  const leaveCodesForDay = useMemo(() => {
    const map = getDriverLeaveMap(db, dailyDate, dailyDate);
    const set = new Set<string>();
    for (const [code, dates] of Object.entries(map)) {
      if (dates.has(dailyDate)) set.add(code);
    }
    return set;
  }, [db, dailyDate]);

  const allDriversMap = useMemo(() => {
    const map: Record<string, Driver> = {};
    for (const d of db.drivers) {
      map[d.code] = d;
    }
    return map;
  }, [db.drivers]);

  const driverCountsByBranch = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const d of allActiveDrivers) {
      counts[d.branch] = (counts[d.branch] ?? 0) + 1;
    }
    return counts;
  }, [allActiveDrivers]);

  const currentMonthSettings = useMemo(
    () => getMonthReportSettings(db, selectedYear, selectedMonth),
    [db, selectedYear, selectedMonth]
  );

  // ---------------- Handlers ----------------

  const handleSaveDailyOrders = (records: Array<[string, string, number]>) => {
    setDb((prev) => saveDailyOrdersBulk(prev, records));
    notify(
      'success',
      `تم حفظ طلبات يوم (${dailyDate}) لعدد ${records.length} سائقاً في قاعدة البيانات.`
    );
  };

  const handleImportExcelFiles = async (files: FileList) => {
    try {
      const recordsMap = await importDailyOrdersFromExcelFiles(
        files,
        allActiveDrivers.map((d) => d.code)
      );
      const records: Array<[string, string, number]> = Object.entries(recordsMap).map(
        ([code, count]) => [code, dailyDate, count]
      );
      setDb((prev) => saveDailyOrdersBulk(prev, records));
      notify(
        'success',
        `تم استيراد ${files.length} ملف وحفظ بيانات ${records.length} سائقاً ليوم ${dailyDate}.`
      );
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'تعذر استيراد ملف Excel.');
    }
  };

  const handleImportPdfFiles = async (files: FileList) => {
    try {
      const result = await importDailyOrdersFromPdfFiles(
        files,
        allActiveDrivers.map((d) => d.code)
      );

      let targetDate = dailyDate;
      if (result.reportIsoDate) {
        targetDate = result.reportIsoDate;
        const [y, m] = targetDate.split('-').map(Number);
        if (y && m) {
          setSelectedYear(y);
          setSelectedMonth(m);
        }
        setDailyDate(targetDate);
      }

      const records: Array<[string, string, number]> = Object.entries(result.matched).map(
        ([code, count]) => [code, targetDate, count]
      );
      setDb((prev) => saveDailyOrdersBulk(prev, records));

      const extraNote =
        result.missingCodes.length > 0
          ? ` — أكواد غير مطابقة أو مؤرشفة: ${result.missingCodes.join('، ')}`
          : '';
      const dateNote = result.reportIsoDate
        ? ''
        : ' (لم يتضح تاريخ واحد في التقرير فتم الحفظ على التاريخ المحدد حالياً)';
      notify(
        'success',
        `تم استيراد ${result.fileCount} ملف PDF وحفظ بيانات ${records.length} سائقاً ليوم ${targetDate}${dateNote}${extraNote}`
      );
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'تعذر استيراد ملف PDF.');
    }
  };

  const handleSaveDriver = (
    code: string,
    branch: string,
    name: string,
    vehicle: VehicleType
  ) => {
    if (!code.trim() || !name.trim() || !branch.trim()) {
      notify('warn', 'يرجى إدخال كود السائق واسمه الكامل واختيار الفرع.');
      return;
    }
    try {
      setDb((prev) => addOrUpdateDriver(prev, code, branch, name, vehicle));
      notify('success', `تم حفظ بيانات السائق (${name.trim()} - ${code.trim().toLowerCase()}) في فرع ${branch}.`);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'تعذر حفظ السائق.');
    }
  };

  const handleDeleteDriver = (driver: Driver) => {
    setConfirmState({
      title: 'تأكيد الحذف',
      message: `هل تريد إزالة السائق (${driver.name} - ${driver.code}) من القائمة النشطة؟\n(ستبقى سجلاته التاريخية السابقة محفوظة في قاعدة البيانات)`,
      onConfirm: () => {
        try {
          setDb((prev) => deactivateDriver(prev, driver.code));
          notify('success', `تمت أرشفة السائق (${driver.name}) بنجاح.`);
        } catch (err) {
          notify('error', err instanceof Error ? err.message : 'تعذر أرشفة السائق.');
        } finally {
          setConfirmState(null);
        }
      },
    });
  };

  const handleSaveBranch = (name: string, sortOrder: number, oldName: string | null) => {
    try {
      setDb((prev) => addOrUpdateBranch(prev, name, sortOrder, oldName));
      notify('success', `تم حفظ فرع (${name.trim()}) وتحديث جميع القوائم والتقارير.`);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'تعذر حفظ الفرع.');
    }
  };

  const handleDeleteBranch = (branchName: string) => {
    const activeCount = driverCountsByBranch[branchName] ?? 0;
    if (activeCount > 0) {
      notify(
        'warn',
        `يوجد حالياً (${activeCount}) سائق نشط مسجل على فرع (${branchName}). يرجى نقل السائقين أو أرشفتهم قبل حذف الفرع.`
      );
      return;
    }
    setConfirmState({
      title: 'تأكيد حذف الفرع',
      message: `هل تريد حذف فرع (${branchName}) من القائمة النشطة؟\n(ستبقى سجلاته التاريخية السابقة محفوظة في قاعدة البيانات)`,
      onConfirm: () => {
        try {
          setDb((prev) => deactivateBranch(prev, branchName));
          notify('success', `تمت أرشفة فرع (${branchName}).`);
        } catch (err) {
          notify('error', err instanceof Error ? err.message : 'تعذر حذف الفرع.');
        } finally {
          setConfirmState(null);
        }
      },
    });
  };

  const handleAddLeave = (
    driverCode: string,
    startDate: string,
    endDate: string,
    note: string
  ) => {
    if (!driverCode) {
      notify('warn', 'اختر السائق الذي ستسجل له الإجازة.');
      return;
    }
    try {
      setDb((prev) => addDriverLeave(prev, driverCode, startDate, endDate, note));
      notify('success', `سُجلت الإجازة السنوية للسائق (${driverCode}) وتم تحديث المستهدفات.`);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'تعذر تسجيل الإجازة.');
    }
  };

  const handleDeleteLeave = (leave: DriverLeave) => {
    setConfirmState({
      title: 'تأكيد إلغاء الإجازة',
      message: `هل تريد إلغاء فترة الإجازة المسجلة للسائق (${leave.driverCode})؟`,
      onConfirm: () => {
        try {
          setDb((prev) => deleteDriverLeave(prev, leave.id));
          notify('success', 'تم إلغاء الإجازة وتحديث المستهدفات.');
        } catch (err) {
          notify('error', err instanceof Error ? err.message : 'تعذر إلغاء الإجازة.');
        } finally {
          setConfirmState(null);
        }
      },
    });
  };

  const handleExportTrackerExcel = async () => {
    setOpenExportMenu(null);
    try {
      await exportTrackerWorkbook(db, selectedYear, selectedMonth);
      notify(
        'success',
        `تم إنشاء المتابعة الشهرية (Excel) لشهر ${ARABIC_MONTHS[selectedMonth]} ${selectedYear} بنجاح.`
      );
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'تعذر تصدير تقرير المتابعة.');
    }
  };

  const handleExportTrackerPdf = async () => {
    setOpenExportMenu(null);
    if (exportingType) return;
    setExportingType('tracker-pdf');
    try {
      await exportTrackerPdf(db, selectedYear, selectedMonth);
      notify(
        'success',
        `تم إنشاء المتابعة الشهرية (PDF) لشهر ${ARABIC_MONTHS[selectedMonth]} ${selectedYear} بنجاح.`
      );
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'تعذر تصدير المتابعة الشهرية PDF.');
    } finally {
      setExportingType(null);
    }
  };

  const handleExportExecutiveExcel = async () => {
    setOpenExportMenu(null);
    try {
      await exportExecutiveWorkbook(db, selectedYear, selectedMonth);
      notify(
        'success',
        `تم إنشاء التقرير التنفيذي (Excel) لشهر ${ARABIC_MONTHS[selectedMonth]} ${selectedYear} بنجاح.`
      );
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'تعذر تصدير التقرير التنفيذي.');
    }
  };

  const handleExportExecutivePdf = async () => {
    setOpenExportMenu(null);
    if (exportingType) return;
    setExportingType('executive-pdf');
    try {
      await exportExecutivePdf(db, selectedYear, selectedMonth);
      notify(
        'success',
        `تم إنشاء التقرير التنفيذي (PDF) لشهر ${ARABIC_MONTHS[selectedMonth]} ${selectedYear} بنجاح.`
      );
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'تعذر تصدير التقرير التنفيذي PDF.');
    } finally {
      setExportingType(null);
    }
  };

  const handleBackupDownload = () => {
    const now = new Date();
    const ts = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(
      now.getDate()
    ).padStart(2, '0')}_${String(now.getHours()).padStart(2, '0')}${String(
      now.getMinutes()
    ).padStart(2, '0')}`;
    const blob = new Blob([JSON.stringify(db, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `alsaudi_tracker_backup_${ts}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    notify('success', 'تم تنزيل النسخة الاحتياطية بنجاح.');
  };

  const handleBackupRestore = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as TrackerDatabase;
      if (!parsed || !Array.isArray(parsed.branches) || !Array.isArray(parsed.drivers)) {
        throw new Error('ملف النسخة الاحتياطية غير صالح.');
      }
      setDb(parsed);
      notify('success', 'تمت استعادة النسخة الاحتياطية بنجاح.');
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'تعذر استعادة النسخة الاحتياطية.');
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F4F7F5] text-[#111315]">
      {/* Header */}
      <header className="bg-[#111315] text-white px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 shadow-sm">
        <div className="flex items-center gap-3">
          <img
            src="/alsaudilogo.png"
            alt="شعار المطعم السعودي"
            className="h-11 w-auto object-contain rounded-xs"
          />
          <div>
            <h1 className="text-sm sm:text-base font-bold leading-tight">
              شركة المطعم السعودي (AL SAUDI) — نظام المتابعة الميدانية لأداء السائقين والفروع
            </h1>
            <p className="text-[11px] text-[#A7F3D0] mt-0.5">
              حفظ تلقائي محلي لجميع الأيام والأشهر السابقة • إدارة مرنة للفروع والسائقين • تصدير تقارير Excel و PDF
            </p>
          </div>
        </div>

        <div ref={exportMenuContainerRef} className="flex flex-wrap items-center gap-2">
          {/* Monthly Tracker Export Dropdown */}
          <div className="relative">
            <button
              type="button"
              onClick={() =>
                setOpenExportMenu((cur) => (cur === 'tracker' ? null : 'tracker'))
              }
              disabled={exportingType === 'tracker-pdf'}
              className="bg-[#0E8A4E] hover:bg-[#0A683B] disabled:opacity-60 text-white text-xs font-bold px-3 py-2 rounded transition cursor-pointer inline-flex items-center gap-1.5"
            >
              <span>
                {exportingType === 'tracker-pdf'
                  ? 'جارٍ إنشاء PDF...'
                  : 'تصدير المتابعة الشهرية'}
              </span>
              <ChevronDown className="w-3.5 h-3.5" />
            </button>
            {openExportMenu === 'tracker' && (
              <div className="absolute right-0 mt-1.5 w-48 bg-white text-[#111315] rounded-md shadow-lg border border-[#DCE5DF] py-1 z-50">
                <button
                  type="button"
                  onClick={handleExportTrackerExcel}
                  className="w-full px-3 py-2 text-right text-xs font-bold hover:bg-[#E8F6EF] flex items-center gap-2 cursor-pointer transition"
                >
                  <FileSpreadsheet className="w-4 h-4 text-[#0E8A4E] shrink-0" />
                  <span>تصدير إكسل (Excel)</span>
                </button>
                <button
                  type="button"
                  onClick={handleExportTrackerPdf}
                  className="w-full px-3 py-2 text-right text-xs font-bold hover:bg-[#FFFBEB] flex items-center gap-2 cursor-pointer transition border-t border-[#EBF0EC]"
                >
                  <FileText className="w-4 h-4 text-[#B91C1C] shrink-0" />
                  <span>تصدير بي دي إف (PDF)</span>
                </button>
              </div>
            )}
          </div>

          {/* Executive Report Export Dropdown */}
          <div className="relative">
            <button
              type="button"
              onClick={() =>
                setOpenExportMenu((cur) => (cur === 'executive' ? null : 'executive'))
              }
              disabled={exportingType === 'executive-pdf'}
              className="bg-[#0A683B] hover:bg-[#08522E] disabled:opacity-60 text-white text-xs font-bold px-3 py-2 rounded transition cursor-pointer inline-flex items-center gap-1.5"
            >
              <span>
                {exportingType === 'executive-pdf'
                  ? 'جارٍ إنشاء PDF...'
                  : 'تصدير التقرير التنفيذي'}
              </span>
              <ChevronDown className="w-3.5 h-3.5" />
            </button>
            {openExportMenu === 'executive' && (
              <div className="absolute right-0 mt-1.5 w-48 bg-white text-[#111315] rounded-md shadow-lg border border-[#DCE5DF] py-1 z-50">
                <button
                  type="button"
                  onClick={handleExportExecutiveExcel}
                  className="w-full px-3 py-2 text-right text-xs font-bold hover:bg-[#E8F6EF] flex items-center gap-2 cursor-pointer transition"
                >
                  <FileSpreadsheet className="w-4 h-4 text-[#0E8A4E] shrink-0" />
                  <span>تصدير إكسل (Excel)</span>
                </button>
                <button
                  type="button"
                  onClick={handleExportExecutivePdf}
                  className="w-full px-3 py-2 text-right text-xs font-bold hover:bg-[#FFFBEB] flex items-center gap-2 cursor-pointer transition border-t border-[#EBF0EC]"
                >
                  <FileText className="w-4 h-4 text-[#B91C1C] shrink-0" />
                  <span>تصدير بي دي إف (PDF)</span>
                </button>
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={() => setShowReportSettings(true)}
            className="bg-[#46534B] hover:bg-[#38433D] text-white text-xs px-3 py-2 rounded transition cursor-pointer"
          >
            إعدادات التقرير
          </button>
          <button
            type="button"
            onClick={handleBackupDownload}
            className="bg-[#1F2421] hover:bg-[#2C332F] border border-[#38433D] text-white text-xs px-3 py-2 rounded transition cursor-pointer"
          >
            نسخة احتياطية
          </button>
          <input
            ref={restoreInputRef}
            type="file"
            accept=".json"
            className="hidden"
            onChange={handleBackupRestore}
          />
          <button
            type="button"
            onClick={() => restoreInputRef.current?.click()}
            className="bg-[#1F2421] hover:bg-[#2C332F] border border-[#38433D] text-[#A7F3D0] text-xs px-3 py-2 rounded transition cursor-pointer"
          >
            استعادة نسخة
          </button>
        </div>
      </header>

      {/* Toast Notification */}
      {toast && (
        <div className="mx-3 mt-2">
          <div
            className={`px-4 py-2.5 rounded border text-xs font-bold flex items-center justify-between ${
              toast.type === 'success'
                ? 'bg-[#E8F6EF] border-[#0E8A4E] text-[#0A683B]'
                : toast.type === 'warn'
                  ? 'bg-[#FFFBEB] border-[#C7A34B] text-[#92400E]'
                  : 'bg-[#FEF2F2] border-[#B91C1C] text-[#B91C1C]'
            }`}
          >
            <span>{toast.message}</span>
            <button
              type="button"
              onClick={() => setToast(null)}
              className="text-xs underline mr-4 cursor-pointer"
            >
              إغلاق
            </button>
          </div>
        </div>
      )}

      {/* Global Filter Bar */}
      <div className="mx-3 mt-2.5 bg-[#E8F6EF] border border-[#0E8A4E]/40 rounded px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-2">
            <label className="text-xs font-bold text-[#111315]">السنة:</label>
            <select
              value={selectedYear}
              onChange={(e) => setSelectedYear(Number(e.target.value))}
              className="border border-[#DCE5DF] rounded px-2.5 py-1 text-xs font-bold bg-white focus:outline-none focus:border-[#0E8A4E]"
            >
              {Array.from({ length: 11 }, (_, i) => 2025 + i).map((yr) => (
                <option key={yr} value={yr}>
                  {yr}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2">
            <label className="text-xs font-bold text-[#111315]">الشهر:</label>
            <select
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(Number(e.target.value))}
              className="border border-[#DCE5DF] rounded px-2.5 py-1 text-xs font-bold bg-white focus:outline-none focus:border-[#0E8A4E]"
            >
              {Object.entries(ARABIC_MONTHS).map(([num, label]) => (
                <option key={num} value={num}>
                  {num} - {label}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2">
            <label className="text-xs font-bold text-[#111315]">الفرع:</label>
            <select
              value={selectedBranch}
              onChange={(e) => setSelectedBranch(e.target.value)}
              className="border border-[#DCE5DF] rounded px-2.5 py-1 text-xs font-bold bg-white focus:outline-none focus:border-[#0E8A4E]"
            >
              <option value="جميع الفروع">جميع الفروع</option>
              {branchNames.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="text-xs font-bold text-[#0A683B] tabular-nums">
          الفروع: {filteredReportBranches.length} | السائقون: {filteredReportDrivers.length} | الطلبات:{' '}
          {scopedTotalOrders.toLocaleString('en-US')} من{' '}
          {scopedTotalTarget.toLocaleString('en-US')}
        </div>
      </div>

      {/* Main Workspace: Sidebar + Content */}
      <div className="flex-1 flex flex-col lg:flex-row gap-3 p-3">
        {/* RTL Sidebar */}
        <aside className="w-full lg:w-48 shrink-0 bg-[#1F2421] rounded-md overflow-hidden flex flex-col justify-between">
          <div>
            <div className="h-1 bg-[#C7A34B]" />
            <div className="px-3 pt-4 pb-2 text-xs font-bold text-white border-b border-white/10">
              القائمة الرئيسية
            </div>
            <nav className="p-2 flex flex-row lg:flex-col gap-1 overflow-x-auto">
              {NAV_ITEMS.map((item) => {
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveTab(item.id)}
                    className={`text-right text-xs font-bold px-3.5 py-2.5 rounded transition whitespace-nowrap cursor-pointer ${
                      active
                        ? 'bg-[#0A683B] text-white'
                        : 'text-[#E5ECE7] hover:bg-white/10'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </nav>
          </div>
          <div className="hidden lg:block px-3 py-3 text-[10px] font-bold text-[#A7F3D0] text-center border-t border-white/10">
            AL SAUDI • التوصيل
          </div>
        </aside>

        {/* Main View */}
        <main className="flex-1 min-w-0">
          {activeTab === 'dashboard' && (
            <DashboardTab
              totalOrders={scopedTotalOrders}
              totalTarget={scopedTotalTarget}
              driverCount={filteredReportDrivers.length}
              observedDriverDays={scopedObservedDays}
              branchRows={filteredReportBranches}
              driverRows={filteredReportDrivers}
            />
          )}

          {activeTab === 'monthly' && (
            <MonthlyTab
              drivers={filteredReportDrivers}
              onEditDriverNote={(drv) => setEditingNoteDriver(drv)}
            />
          )}

          {activeTab === 'daily' && (
            <DailyTab
              selectedDate={dailyDate}
              dayList={dayList}
              drivers={filteredActiveDrivers}
              ordersMap={db.dailyOrders}
              leaveCodesForDay={leaveCodesForDay}
              onChangeDate={setDailyDate}
              onSaveDailyOrders={handleSaveDailyOrders}
              onImportExcelFiles={handleImportExcelFiles}
              onImportPdfFiles={handleImportPdfFiles}
              onNotify={notify}
            />
          )}

          {activeTab === 'branches' && (
            <BranchesTab
              branches={reportData.branches}
              totalTarget={reportData.totalTarget}
              totalOrders={reportData.totalOrders}
              companyAverage={reportData.companyAverage}
              onEditVisit={(b) => setEditingVisitBranch(b)}
            />
          )}

          {activeTab === 'drivers' && (
            <DriversTab
              drivers={allActiveDrivers}
              branchNames={branchNames}
              onSaveDriver={handleSaveDriver}
              onDeleteDriver={handleDeleteDriver}
            />
          )}

          {activeTab === 'leaves' && (
            <LeavesTab
              drivers={allActiveDrivers}
              allDriversMap={allDriversMap}
              leaves={db.driverLeaves}
              onAddLeave={handleAddLeave}
              onDeleteLeave={handleDeleteLeave}
            />
          )}

          {activeTab === 'manage_branches' && (
            <ManageBranchesTab
              branches={activeBranches}
              driverCountsByBranch={driverCountsByBranch}
              onSaveBranch={handleSaveBranch}
              onDeleteBranch={handleDeleteBranch}
            />
          )}
        </main>
      </div>

      {/* Modals */}
      {editingNoteDriver && (
        <DriverNoteModal
          driver={editingNoteDriver}
          onClose={() => setEditingNoteDriver(null)}
          onSave={(note) => {
            setDb((prev) =>
              saveDriverNote(
                prev,
                selectedYear,
                selectedMonth,
                editingNoteDriver.code,
                note
              )
            );
            setEditingNoteDriver(null);
            notify('success', 'تم حفظ ملاحظة السائق لهذا الشهر.');
          }}
        />
      )}

      {editingVisitBranch && (
        <BranchVisitModal
          branch={editingVisitBranch}
          defaultVisit={`${selectedYear}-${String(selectedMonth).padStart(2, '0')}-01`}
          onClose={() => setEditingVisitBranch(null)}
          onSave={(visitDate) => {
            try {
              setDb((prev) =>
                saveBranchVisit(
                  prev,
                  selectedYear,
                  selectedMonth,
                  editingVisitBranch.branch,
                  visitDate
                )
              );
              setEditingVisitBranch(null);
              notify('success', `تم تحديث تاريخ زيارة فرع ${editingVisitBranch.branch}.`);
            } catch (err) {
              notify('error', err instanceof Error ? err.message : 'صيغة التاريخ غير صحيحة.');
            }
          }}
        />
      )}

      {showReportSettings && (
        <ReportSettingsModal
          settings={currentMonthSettings}
          onClose={() => setShowReportSettings(false)}
          onSave={(nextSettings: MonthlyReportSettings) => {
            setDb((prev) => saveMonthReportSettings(prev, nextSettings));
            setShowReportSettings(false);
            notify('success', 'تم حفظ إعدادات التقرير لهذا الشهر.');
          }}
        />
      )}

      {confirmState && (
        <ConfirmModal
          title={confirmState.title}
          message={confirmState.message}
          onCancel={() => setConfirmState(null)}
          onConfirm={confirmState.onConfirm}
        />
      )}
    </div>
  );
}

export default App;
