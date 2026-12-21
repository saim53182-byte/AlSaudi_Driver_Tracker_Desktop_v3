import React, { useEffect, useMemo, useState } from 'react';
import { Plus, Trash2, X } from 'lucide-react';
import { Driver, DriverMovementLog } from '../types/tracker';
import {
  ExtractedMovementDraftRow,
  ExtractedMovementSheet,
  MovementBranchSource,
} from '../utils/movementImageImport';

interface SheetDraft {
  id: string;
  fileName: string;
  previewUrl: string;
  branch: string;
  branchSource: MovementBranchSource;
  date: string;
  dateFound: boolean;
  rows: ExtractedMovementDraftRow[];
}

const BRANCH_SOURCE_META: Record<
  MovementBranchSource,
  { label: string; className: string }
> = {
  header: {
    label: 'من رأس الورقة',
    className: 'bg-[#E8F6EF] text-[#0A683B] border-[#0E8A4E]/40',
  },
  drivers: {
    label: 'من أسماء السائقين',
    className: 'bg-[#E8F6EF] text-[#0A683B] border-[#0E8A4E]/40',
  },
  location: {
    label: 'من مكان الطلب',
    className: 'bg-[#FFFBEB] text-[#92400E] border-[#C7A34B]',
  },
  fallback: {
    label: 'لم يُحدد بالورقة — تأكد من الفرع',
    className: 'bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]',
  },
};

interface MovementImportModalProps {
  sheets: ExtractedMovementSheet[];
  branches: string[];
  drivers: Driver[];
  onClose: () => void;
  onConfirmSave: (
    entries: Array<Omit<DriverMovementLog, 'id' | 'createdAt'>>
  ) => void;
}

function createEmptyRow(): ExtractedMovementDraftRow {
  return {
    tempId: `empty_${Date.now()}_${Math.random()}`,
    driverCode: '',
    driverName: '',
    invoiceNumber: '',
    orderTime: '',
    location: '',
    exitTime: '',
    returnTime: '',
    orderStatus: '',
  };
}

function isRowValid(r: ExtractedMovementDraftRow): boolean {
  return Boolean(
    r.driverName.trim() ||
      r.invoiceNumber.trim() ||
      r.location.trim() ||
      r.orderTime.trim()
  );
}

export const MovementImportModal: React.FC<MovementImportModalProps> = ({
  sheets,
  branches,
  drivers,
  onClose,
  onConfirmSave,
}) => {
  const [draftSheets, setDraftSheets] = useState<SheetDraft[]>(() =>
    sheets.map((s, idx) => ({
      id: `sheet_${idx}_${Date.now()}`,
      fileName: s.fileName,
      previewUrl: s.previewUrl,
      branch: s.branch,
      branchSource: s.branchSource,
      date: s.date,
      dateFound: s.dateFound,
      rows: s.entries.length > 0 ? s.entries : [createEmptyRow()],
    }))
  );
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const safeIndex = Math.min(activeIndex, Math.max(0, draftSheets.length - 1));
  const currentSheet = draftSheets[safeIndex];

  const branchDrivers = useMemo(() => {
    if (!currentSheet) return drivers;
    const inBranch = drivers.filter((d) => d.branch === currentSheet.branch);
    return inBranch.length > 0 ? inBranch : drivers;
  }, [drivers, currentSheet]);

  const totalValidRows = useMemo(
    () => draftSheets.reduce((sum, s) => sum + s.rows.filter(isRowValid).length, 0),
    [draftSheets]
  );

  if (!currentSheet) return null;

  const updateCurrentSheet = (updater: (sheet: SheetDraft) => SheetDraft) => {
    setDraftSheets((prev) => prev.map((s, idx) => (idx === safeIndex ? updater(s) : s)));
  };

  const updateRow = (
    tempId: string,
    field: keyof ExtractedMovementDraftRow,
    value: string
  ) => {
    updateCurrentSheet((s) => ({
      ...s,
      rows: s.rows.map((row) => (row.tempId === tempId ? { ...row, [field]: value } : row)),
    }));
  };

  const handleLinkDriver = (tempId: string, code: string) => {
    const drv = drivers.find((d) => d.code === code);
    updateCurrentSheet((s) => ({
      ...s,
      rows: s.rows.map((row) =>
        row.tempId === tempId
          ? {
              ...row,
              driverCode: code,
              driverName: drv ? drv.name : row.driverName,
            }
          : row
      ),
    }));
  };

  const handleAddRow = () => {
    updateCurrentSheet((s) => ({
      ...s,
      rows: [...s.rows, createEmptyRow()],
    }));
  };

  const handleDeleteRow = (tempId: string) => {
    updateCurrentSheet((s) => ({
      ...s,
      rows: s.rows.filter((r) => r.tempId !== tempId),
    }));
  };

  const handleApplyBranchAndDateToAll = () => {
    const targetBranch = currentSheet.branch;
    const targetDate = currentSheet.date;
    setDraftSheets((prev) =>
      prev.map((s) => ({
        ...s,
        branch: targetBranch,
        date: targetDate,
      }))
    );
  };

  const handleRemoveSheet = (idxToRemove: number) => {
    setDraftSheets((prev) => {
      if (prev.length <= 1) return prev;
      const next = prev.filter((_, idx) => idx !== idxToRemove);
      setActiveIndex((cur) => {
        if (cur >= next.length) return next.length - 1;
        if (idxToRemove < cur) return cur - 1;
        return cur;
      });
      return next;
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const entries: Array<Omit<DriverMovementLog, 'id' | 'createdAt'>> = [];
    for (const s of draftSheets) {
      for (const r of s.rows) {
        if (!isRowValid(r)) continue;
        entries.push({
          date: s.date,
          branch: s.branch,
          driverCode: r.driverCode,
          driverName: r.driverName,
          invoiceNumber: r.invoiceNumber,
          orderTime: r.orderTime,
          location: r.location,
          exitTime: r.exitTime,
          returnTime: r.returnTime,
          orderStatus: r.orderStatus,
          sourceImageName: s.fileName,
        });
      }
    }
    if (entries.length === 0) return;
    onConfirmSave(entries);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-3">
      <div className="bg-white rounded-lg shadow-2xl w-full max-w-6xl max-h-[92vh] flex flex-col overflow-hidden border border-[#DCE5DF]">
        <div className="bg-[#111315] text-white px-4 py-3 flex items-center justify-between border-b-2 border-[#C7A34B]">
          <div>
            <h3 className="text-sm font-bold">
              {draftSheets.length > 1
                ? `مراجعة واعتماد سجلات حركة السائقين (${draftSheets.length} أوراق)`
                : 'مراجعة واعتماد سجل حركة السائقين المستخرج من الصورة'}
            </h3>
            <p className="text-[11px] text-[#A7F3D0] mt-0.5">
              {currentSheet.fileName} — يمكنك تعديل أي خانة أو ربط اسم السائق بالكود المعتمد قبل الحفظ
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-white/80 hover:text-white p-1 cursor-pointer"
            title="إغلاق"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Sheet Tabs when multiple images are uploaded */}
        {draftSheets.length > 1 && (
          <div className="bg-[#F4F7F5] border-b border-[#DCE5DF] px-4 py-2 flex items-center gap-2 overflow-x-auto">
            {draftSheets.map((s, idx) => {
              const isActive = idx === safeIndex;
              const validCount = s.rows.filter(isRowValid).length;
              return (
                <div
                  key={s.id}
                  className={`inline-flex items-center rounded border text-xs font-bold whitespace-nowrap transition ${
                    isActive
                      ? 'bg-[#0A3B2A] text-white border-[#0A3B2A]'
                      : 'bg-white text-[#1F2421] border-[#DCE5DF] hover:bg-[#E8F6EF]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setActiveIndex(idx)}
                    className="px-3 py-1.5 cursor-pointer inline-flex items-center gap-1.5"
                  >
                    <span>
                      ورقة {idx + 1}: {s.fileName}
                    </span>
                    <span
                      className={`px-1.5 py-0.5 rounded text-[10px] tabular-nums ${
                        isActive ? 'bg-[#0E8A4E] text-white' : 'bg-[#E8F6EF] text-[#0A683B]'
                      }`}
                    >
                      {validCount}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRemoveSheet(idx)}
                    className={`pl-2 pr-1 py-1.5 cursor-pointer ${
                      isActive
                        ? 'text-white/75 hover:text-white'
                        : 'text-[#64746A] hover:text-[#B91C1C]'
                    }`}
                    title="إزالة هذه الورقة من المراجعة"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        )}

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-4 space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {/* Image preview */}
            {currentSheet.previewUrl && (
              <div className="lg:col-span-1 bg-[#F4F7F5] border border-[#DCE5DF] rounded-md p-2 flex flex-col">
                <span className="text-[11px] font-bold text-[#0A683B] mb-1.5">
                  صورة الورقة المرفقة ({safeIndex + 1} / {draftSheets.length}):
                </span>
                <div className="overflow-auto max-h-[420px] rounded border border-[#DCE5DF] bg-white">
                  <img
                    src={currentSheet.previewUrl}
                    alt={`ورقة سجل حركة السائقين ${safeIndex + 1}`}
                    className="w-full h-auto object-contain"
                  />
                </div>
              </div>
            )}

            {/* Extracted form + table */}
            <div
              className={`${
                currentSheet.previewUrl ? 'lg:col-span-2' : 'lg:col-span-3'
              } space-y-3 min-w-0`}
            >
              <div className="bg-[#E8F6EF] border border-[#0E8A4E]/40 rounded-md p-3 space-y-2.5">
                <div className="flex flex-wrap items-center gap-3">
                  <div className="flex items-center gap-2">
                    <label className="text-xs font-bold">الفرع:</label>
                    <select
                      value={branches.includes(currentSheet.branch) ? currentSheet.branch : '__custom__'}
                      onChange={(e) => {
                        if (e.target.value !== '__custom__') {
                          updateCurrentSheet((s) => ({ ...s, branch: e.target.value }));
                        }
                      }}
                      className="border border-[#DCE5DF] rounded px-2.5 py-1.5 text-xs font-bold bg-white focus:outline-none focus:border-[#0E8A4E]"
                    >
                      {branches.map((b) => (
                        <option key={b} value={b}>
                          {b}
                        </option>
                      ))}
                      {!branches.includes(currentSheet.branch) && (
                        <option value="__custom__">{currentSheet.branch || 'اختر الفرع'}</option>
                      )}
                    </select>
                  </div>

                  <div className="flex items-center gap-2">
                    <label className="text-xs font-bold">التاريخ:</label>
                    <input
                      type="date"
                      value={currentSheet.date}
                      onChange={(e) =>
                        updateCurrentSheet((s) => ({ ...s, date: e.target.value }))
                      }
                      required
                      className="border border-[#DCE5DF] rounded px-2.5 py-1.5 text-xs font-bold bg-white focus:outline-none focus:border-[#0E8A4E]"
                    />
                  </div>

                  {draftSheets.length > 1 && (
                    <button
                      type="button"
                      onClick={handleApplyBranchAndDateToAll}
                      className="bg-white hover:bg-[#F4F7F5] text-[#0A683B] border border-[#0E8A4E]/50 text-xs font-bold px-3 py-1.5 rounded cursor-pointer"
                    >
                      تطبيق الفرع والتاريخ على جميع الأوراق
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={handleAddRow}
                    className="mr-auto bg-[#1F2421] hover:bg-[#111315] text-white text-xs font-bold px-3 py-1.5 rounded inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>إضافة صف</span>
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
                  <span
                    className={`px-2 py-0.5 rounded border ${
                      BRANCH_SOURCE_META[currentSheet.branchSource].className
                    }`}
                  >
                    الفرع: {BRANCH_SOURCE_META[currentSheet.branchSource].label}
                  </span>
                  {currentSheet.dateFound ? (
                    <span className="px-2 py-0.5 rounded border bg-[#E8F6EF] text-[#0A683B] border-[#0E8A4E]/40">
                      التاريخ: من الورقة
                    </span>
                  ) : (
                    <span className="px-2 py-0.5 rounded border bg-[#FFFBEB] text-[#92400E] border-[#C7A34B]">
                      التاريخ: غير مكتوب في الورقة — يرجى التأكد قبل الحفظ
                    </span>
                  )}
                </div>
              </div>

              <div className="border border-[#DCE5DF] rounded-md overflow-x-auto">
                <table className="w-full text-xs text-center border-collapse min-w-[740px]">
                  <thead>
                    <tr className="bg-[#0A3B2A] text-white font-bold">
                      <th className="py-2 px-2">م</th>
                      <th className="py-2 px-2">ربط بكود السائق</th>
                      <th className="py-2 px-2">اسم السائق</th>
                      <th className="py-2 px-2">رقم الفاتورة</th>
                      <th className="py-2 px-2">وقت الطلب</th>
                      <th className="py-2 px-2">مكان الطلب</th>
                      <th className="py-2 px-2">وقت خروج السائق</th>
                      <th className="py-2 px-2">وقت العودة</th>
                      <th className="py-2 px-2">حالة الطلب</th>
                      <th className="py-2 px-2">حذف</th>
                    </tr>
                  </thead>
                  <tbody>
                    {currentSheet.rows.map((row, idx) => (
                      <tr key={row.tempId} className="border-b border-[#DCE5DF] bg-white">
                        <td className="py-1.5 px-1.5 tabular-nums font-bold">{idx + 1}</td>
                        <td className="py-1.5 px-1.5">
                          <select
                            value={row.driverCode}
                            onChange={(e) => handleLinkDriver(row.tempId, e.target.value)}
                            className="w-28 border border-[#DCE5DF] rounded px-1.5 py-1 text-[11px] bg-white"
                          >
                            <option value="">غير مربوط</option>
                            {branchDrivers.map((d) => (
                              <option key={d.code} value={d.code}>
                                {d.code} - {d.name}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="py-1.5 px-1.5">
                          <input
                            type="text"
                            value={row.driverName}
                            onChange={(e) => updateRow(row.tempId, 'driverName', e.target.value)}
                            placeholder="اسم السائق"
                            className="w-28 border border-[#DCE5DF] rounded px-2 py-1 text-xs"
                          />
                        </td>
                        <td className="py-1.5 px-1.5">
                          <input
                            type="text"
                            value={row.invoiceNumber}
                            onChange={(e) => updateRow(row.tempId, 'invoiceNumber', e.target.value)}
                            placeholder="رقم الفاتورة"
                            className="w-24 border border-[#DCE5DF] rounded px-2 py-1 text-xs text-center tabular-nums"
                          />
                        </td>
                        <td className="py-1.5 px-1.5">
                          <input
                            type="text"
                            value={row.orderTime}
                            onChange={(e) => updateRow(row.tempId, 'orderTime', e.target.value)}
                            placeholder="12:05"
                            className="w-16 border border-[#DCE5DF] rounded px-1.5 py-1 text-xs text-center tabular-nums"
                          />
                        </td>
                        <td className="py-1.5 px-1.5">
                          <input
                            type="text"
                            value={row.location}
                            onChange={(e) => updateRow(row.tempId, 'location', e.target.value)}
                            placeholder="مكان الطلب"
                            className="w-28 border border-[#DCE5DF] rounded px-2 py-1 text-xs"
                          />
                        </td>
                        <td className="py-1.5 px-1.5">
                          <input
                            type="text"
                            value={row.exitTime}
                            onChange={(e) => updateRow(row.tempId, 'exitTime', e.target.value)}
                            placeholder="12:20"
                            className="w-16 border border-[#DCE5DF] rounded px-1.5 py-1 text-xs text-center tabular-nums"
                          />
                        </td>
                        <td className="py-1.5 px-1.5">
                          <input
                            type="text"
                            value={row.returnTime}
                            onChange={(e) => updateRow(row.tempId, 'returnTime', e.target.value)}
                            placeholder="12:28"
                            className="w-16 border border-[#DCE5DF] rounded px-1.5 py-1 text-xs text-center tabular-nums"
                          />
                        </td>
                        <td className="py-1.5 px-1.5">
                          <input
                            type="text"
                            value={row.orderStatus}
                            onChange={(e) => updateRow(row.tempId, 'orderStatus', e.target.value)}
                            placeholder="تم التوصيل..."
                            className="w-24 border border-[#DCE5DF] rounded px-2 py-1 text-xs"
                          />
                        </td>
                        <td className="py-1.5 px-1.5">
                          <button
                            type="button"
                            onClick={() => handleDeleteRow(row.tempId)}
                            className="text-[#B91C1C] hover:bg-[#FEF2F2] p-1 rounded cursor-pointer"
                            title="حذف الصف"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-[#DCE5DF]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-bold rounded border border-[#DCE5DF] bg-white hover:bg-[#F4F7F5] cursor-pointer"
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={totalValidRows === 0}
              className="px-5 py-2 text-xs font-bold rounded bg-[#0E8A4E] hover:bg-[#0A683B] disabled:opacity-50 text-white cursor-pointer"
            >
              {draftSheets.length > 1
                ? `اعتماد وحفظ جميع الأوراق (${totalValidRows})`
                : `اعتماد وحفظ في سجل حركة السائقين (${totalValidRows})`}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
