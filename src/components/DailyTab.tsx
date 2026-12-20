import React, { useEffect, useRef, useState } from 'react';
import { Driver } from '../types/tracker';
import { getArabicWeekdayInfo, parseDailyOrderClipboard } from '../utils/trackerLogic';

interface DailyTabProps {
  selectedDate: string;
  dayList: string[];
  drivers: Driver[];
  ordersMap: Record<string, number>;
  leaveCodesForDay: Set<string>;
  onChangeDate: (date: string) => void;
  onSaveDailyOrders: (records: Array<[string, string, number]>) => void;
  onImportExcelFiles: (files: FileList) => Promise<void>;
  onImportPdfFiles: (files: FileList) => Promise<void>;
  onNotify: (type: 'success' | 'error' | 'warn', message: string) => void;
}

export const DailyTab: React.FC<DailyTabProps> = ({
  selectedDate,
  dayList,
  drivers,
  ordersMap,
  leaveCodesForDay,
  onChangeDate,
  onSaveDailyOrders,
  onImportExcelFiles,
  onImportPdfFiles,
  onNotify,
}) => {
  const [draftCounts, setDraftCounts] = useState<Record<string, number>>({});
  const [selectedCode, setSelectedCode] = useState<string | null>(null);
  const [pasteStatus, setPasteStatus] = useState<string>('');
  const [hasUnsaved, setHasUnsaved] = useState(false);
  const inputRefs = useRef<Record<string, HTMLInputElement | null>>({});
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const pdfInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const initial: Record<string, number> = {};
    for (const d of drivers) {
      initial[d.code] = ordersMap[`${d.code}|${selectedDate}`] ?? 0;
    }
    setDraftCounts(initial);
    setPasteStatus('');
    setHasUnsaved(false);
  }, [selectedDate, drivers, ordersMap]);

  const weekdayInfo = getArabicWeekdayInfo(selectedDate);

  const handleCountChange = (code: string, rawVal: string) => {
    if (rawVal.trim() === '') {
      setDraftCounts((prev) => ({ ...prev, [code]: 0 }));
      setHasUnsaved(true);
      return;
    }
    const parsed = Number.parseInt(rawVal, 10);
    if (Number.isNaN(parsed)) return;
    if (parsed > 150) {
      onNotify('warn', 'الحد الأقصى لعدد الطلبات هو 150.');
      return;
    }
    setDraftCounts((prev) => ({ ...prev, [code]: Math.max(0, parsed) }));
    setHasUnsaved(true);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>, idx: number) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      const nextDriver = drivers[idx + 1];
      if (nextDriver && inputRefs.current[nextDriver.code]) {
        const nextEl = inputRefs.current[nextDriver.code];
        nextEl?.focus();
        nextEl?.select();
        setSelectedCode(nextDriver.code);
      }
    }
  };

  const applyClipboardText = (text: string) => {
    try {
      const updates = parseDailyOrderClipboard(
        text,
        drivers.map((d) => d.code),
        selectedCode
      );
      setDraftCounts((prev) => {
        const next = { ...prev };
        for (const [code, count] of updates) {
          next[code] = count;
        }
        return next;
      });
      setHasUnsaved(true);
      setPasteStatus(`تم لصق الطلبات لـ ${updates.length} سائقاً — اضغط «حفظ طلبات هذا اليوم» للحفظ.`);
    } catch (err) {
      onNotify('warn', err instanceof Error ? err.message : 'تعذر لصق الطلبات.');
    }
  };

  const handlePasteFromButton = async () => {
    try {
      const text = await navigator.clipboard.readText();
      applyClipboardText(text);
    } catch {
      onNotify('warn', 'يرجى استخدام Ctrl+V داخل الجدول للصق البيانات من الحافظة.');
    }
  };

  const handleTablePaste = (e: React.ClipboardEvent) => {
    const text = e.clipboardData.getData('text/plain');
    if (text && (text.includes('\n') || text.includes('\t'))) {
      e.preventDefault();
      applyClipboardText(text);
    }
  };

  const handleSave = () => {
    const records: Array<[string, string, number]> = drivers.map((d) => [
      d.code,
      selectedDate,
      draftCounts[d.code] ?? 0,
    ]);
    onSaveDailyOrders(records);
    setHasUnsaved(false);
    setPasteStatus('');
  };

  const handleExcelUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    try {
      await onImportExcelFiles(files);
    } finally {
      e.target.value = '';
    }
  };

  const handlePdfUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    try {
      await onImportPdfFiles(files);
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="space-y-3" onPaste={handleTablePaste}>
      {/* Controls Bar */}
      <div className="bg-white border border-[#DCE5DF] rounded-md p-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <label className="text-xs font-bold text-[#111315]">اختر تاريخ اليوم للرصد:</label>
          <select
            value={selectedDate}
            onChange={(e) => onChangeDate(e.target.value)}
            className="border border-[#DCE5DF] rounded px-3 py-1.5 text-xs font-bold bg-white focus:outline-none focus:border-[#0E8A4E]"
          >
            {dayList.map((day) => (
              <option key={day} value={day}>
                {day}
              </option>
            ))}
          </select>

          {weekdayInfo.name && (
            <span
              className={`text-xs font-bold ${
                weekdayInfo.isFriday ? 'text-[#B91C1C]' : 'text-[#0A683B]'
              }`}
            >
              {weekdayInfo.isFriday
                ? `يوم ${weekdayInfo.name} (السائقون على رأس العمل)`
                : `يوم ${weekdayInfo.name}`}
            </span>
          )}

          {pasteStatus && (
            <span className="text-xs font-semibold text-[#0A683B] bg-[#E8F6EF] px-2.5 py-1 rounded">
              {pasteStatus}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handlePasteFromButton}
            className="bg-[#E2E8F0] hover:bg-[#CBD5E1] text-[#111315] text-xs font-bold px-3 py-2 rounded transition cursor-pointer"
          >
            لصق من الحافظة
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept=".xlsx,.xlsm"
            multiple
            className="hidden"
            onChange={handleExcelUpload}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="bg-[#1F2421] hover:bg-[#111315] text-white text-xs font-bold px-3.5 py-2 rounded transition cursor-pointer"
          >
            استيراد يوم من ملف Excel
          </button>

          <input
            ref={pdfInputRef}
            type="file"
            accept=".pdf,application/pdf"
            multiple
            className="hidden"
            onChange={handlePdfUpload}
          />
          <button
            type="button"
            onClick={() => pdfInputRef.current?.click()}
            className="bg-[#1F2421] hover:bg-[#111315] text-white text-xs font-bold px-3.5 py-2 rounded transition cursor-pointer"
          >
            استيراد تقرير السائقين PDF
          </button>

          <button
            type="button"
            onClick={handleSave}
            className={`text-white text-xs font-bold px-4 py-2 rounded transition cursor-pointer ${
              hasUnsaved
                ? 'bg-[#C7A34B] hover:bg-[#b5913d]'
                : 'bg-[#0E8A4E] hover:bg-[#0A683B]'
            }`}
          >
            {hasUnsaved
              ? 'حفظ طلبات هذا اليوم (تعديلات غير محفوظة)'
              : 'حفظ طلبات هذا اليوم في قاعدة البيانات'}
          </button>
        </div>
      </div>

      <p className="text-xs text-[#1F2421] px-1">
        عدّل الطلبات مباشرة في خانة كل سائق (اضغط Enter للانتقال للسائق التالي) أو الصق عمود الطلبات من Excel؛ وتظهر أيام الإجازة السنوية بحالة مستقلة. اضغط حفظ بعد التعديل.
      </p>

      {/* Daily Entry Table */}
      <div className="bg-white border border-[#DCE5DF] rounded-md overflow-hidden">
        <div className="overflow-x-auto max-h-[600px]">
          <table className="w-full text-xs text-center border-collapse">
            <thead className="sticky top-0 z-10">
              <tr className="bg-[#0A683B] text-white font-bold">
                <th className="py-2.5 px-2">م</th>
                <th className="py-2.5 px-3">الكود</th>
                <th className="py-2.5 px-3">الفرع</th>
                <th className="py-2.5 px-3 text-right">اسم السائق</th>
                <th className="py-2.5 px-3">المركبة</th>
                <th className="py-2.5 px-3">طلبات اليوم (اضغط للتعديل)</th>
                <th className="py-2.5 px-3">تقييم اليوم (المستهدف 13)</th>
              </tr>
            </thead>
            <tbody>
              {drivers.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-[#64746A]">
                    لا يوجد سائقون نشطون في نطاق الفلترة الحالي
                  </td>
                </tr>
              ) : (
                drivers.map((drv, idx) => {
                  const count = draftCounts[drv.code] ?? 0;
                  const onLeave = leaveCodesForDay.has(drv.code);

                  let statusText = '0 (غير مرصود)';
                  let rowBg = 'bg-white';
                  if (onLeave) {
                    statusText = count > 0 ? 'طلبات مسجلة أثناء الإجازة' : 'إجازة سنوية';
                    rowBg = count > 0 ? 'bg-[#FDE7C7]' : 'bg-[#F7F1DE]';
                  } else if (count >= 13) {
                    statusText = 'محقق للمستهدف (13+)';
                    rowBg = 'bg-[#E8F6EF]';
                  } else if (count > 0) {
                    statusText = `أقل بـ ${13 - count} طلب`;
                    rowBg = 'bg-[#FEF2F2]';
                  }

                  return (
                    <tr
                      key={drv.code}
                      onClick={() => setSelectedCode(drv.code)}
                      className={`border-b border-[#DCE5DF] ${rowBg} ${
                        selectedCode === drv.code ? 'ring-1 ring-inset ring-[#0A683B]' : ''
                      }`}
                    >
                      <td className="py-1.5 px-2 tabular-nums">{idx + 1}</td>
                      <td className="py-1.5 px-3 font-mono text-[11px]">{drv.code}</td>
                      <td className="py-1.5 px-3">{drv.branch}</td>
                      <td className="py-1.5 px-3 text-right font-semibold">{drv.name}</td>
                      <td className="py-1.5 px-3">{drv.vehicle}</td>
                      <td className="py-1.5 px-3">
                        <input
                          ref={(el) => {
                            inputRefs.current[drv.code] = el;
                          }}
                          type="number"
                          min={0}
                          max={150}
                          value={count}
                          onFocus={(e) => {
                            setSelectedCode(drv.code);
                            e.currentTarget.select();
                          }}
                          onChange={(e) => handleCountChange(drv.code, e.target.value)}
                          onKeyDown={(e) => handleKeyDown(e, idx)}
                          className="w-24 text-center font-bold border border-[#CBD5E1] rounded py-1 px-2 bg-[#FEF9C3] focus:outline-none focus:border-[#0E8A4E] tabular-nums"
                        />
                      </td>
                      <td className="py-1.5 px-3 font-medium">{statusText}</td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
