import React, { useMemo, useRef, useState } from 'react';
import { Camera, Pencil, Plus, Trash2 } from 'lucide-react';
import { Driver, DriverMovementLog } from '../types/tracker';
import { calcMovementDurationMinutes } from '../utils/trackerLogic';

interface MovementsTabProps {
  logs: DriverMovementLog[];
  dayList: string[];
  branches: string[];
  drivers: Driver[];
  selectedBranch: string;
  defaultDate: string;
  isExtractingImage: boolean;
  extractProgress?: { current: number; total: number } | null;
  onImportMovementImages: (files: File[]) => Promise<void>;
  onAddManualLog: (entry: Omit<DriverMovementLog, 'id' | 'createdAt'>) => void;
  onUpdateLog: (entry: DriverMovementLog) => void;
  onDeleteLog: (entry: DriverMovementLog) => void;
  onDeleteLogsBulk: (ids: number[], scopeLabel: string, onSuccess?: () => void) => void;
}

export const MovementsTab: React.FC<MovementsTabProps> = ({
  logs,
  dayList,
  branches,
  drivers,
  selectedBranch,
  defaultDate,
  isExtractingImage,
  extractProgress,
  onImportMovementImages,
  onAddManualLog,
  onUpdateLog,
  onDeleteLog,
  onDeleteLogsBulk,
}) => {
  const [dateFilter, setDateFilter] = useState<string>('ALL');
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [showAddForm, setShowAddForm] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editDraft, setEditDraft] = useState<DriverMovementLog | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<number>>(() => new Set());

  const [newBranch, setNewBranch] = useState<string>(
    selectedBranch !== 'جميع الفروع' ? selectedBranch : branches[0] ?? ''
  );
  const [newDate, setNewDate] = useState<string>(defaultDate);
  const [newDriverCode, setNewDriverCode] = useState<string>('');
  const [newDriverName, setNewDriverName] = useState<string>('');
  const [newInvoice, setNewInvoice] = useState<string>('');
  const [newOrderTime, setNewOrderTime] = useState<string>('');
  const [newLocation, setNewLocation] = useState<string>('');
  const [newExitTime, setNewExitTime] = useState<string>('');
  const [newReturnTime, setNewReturnTime] = useState<string>('');
  const [newStatus, setNewStatus] = useState<string>('');

  const imageInputRef = useRef<HTMLInputElement | null>(null);

  const filteredLogs = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return logs.filter((log) => {
      if (selectedBranch !== 'جميع الفروع' && log.branch !== selectedBranch) return false;
      if (dateFilter !== 'ALL' && log.date !== dateFilter) return false;
      if (q) {
        const hay = `${log.driverName} ${log.driverCode} ${log.invoiceNumber} ${log.location} ${log.orderStatus} ${log.branch}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [logs, selectedBranch, dateFilter, searchTerm]);

  const stats = useMemo(() => {
    const branchSet = new Set(filteredLogs.map((l) => l.branch));
    const driverSet = new Set(
      filteredLogs.map((l) => (l.driverCode ? l.driverCode : l.driverName)).filter(Boolean)
    );
    const durations = filteredLogs
      .map((l) => calcMovementDurationMinutes(l.exitTime, l.returnTime))
      .filter((d): d is number => d !== null);
    const avgDuration = durations.length
      ? Math.round(durations.reduce((s, d) => s + d, 0) / durations.length)
      : null;

    return {
      totalTrips: filteredLogs.length,
      branchCount: branchSet.size,
      driverCount: driverSet.size,
      avgDuration,
    };
  }, [filteredLogs]);

  const visibleSelectedIds = useMemo(
    () => filteredLogs.filter((l) => selectedIds.has(l.id)).map((l) => l.id),
    [filteredLogs, selectedIds]
  );

  const allVisibleSelected =
    filteredLogs.length > 0 && visibleSelectedIds.length === filteredLogs.length;

  const toggleSelectAllVisible = () => {
    if (allVisibleSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(filteredLogs.map((l) => l.id)));
    }
  };

  const toggleSelectRow = (id: number) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const handleBulkDeleteClick = () => {
    const targetIds =
      visibleSelectedIds.length > 0
        ? visibleSelectedIds
        : filteredLogs.map((l) => l.id);
    if (targetIds.length === 0) return;

    const branchLabel = selectedBranch === 'جميع الفروع' ? 'جميع الفروع' : selectedBranch;
    const dateLabel = dateFilter === 'ALL' ? 'جميع أيام الشهر' : dateFilter;
    const searchNote = searchTerm.trim() ? ` | البحث: "${searchTerm.trim()}"` : '';
    const scopeLabel =
      visibleSelectedIds.length > 0
        ? `السجلات المحددة (${targetIds.length}) — الفرع: ${branchLabel} | اليوم: ${dateLabel}`
        : `جميع السجلات المعروضة (${targetIds.length}) — الفرع: ${branchLabel} | اليوم: ${dateLabel}${searchNote}`;

    onDeleteLogsBulk(targetIds, scopeLabel, () => {
      setSelectedIds(new Set());
    });
  };

  const handleImageChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files ? Array.from(e.target.files) : [];
    e.target.value = '';
    if (files.length === 0) return;
    await onImportMovementImages(files);
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDriverName.trim() && !newInvoice.trim()) return;
    onAddManualLog({
      date: newDate,
      branch: newBranch || branches[0] || '',
      driverCode: newDriverCode,
      driverName: newDriverName,
      invoiceNumber: newInvoice,
      orderTime: newOrderTime,
      location: newLocation,
      exitTime: newExitTime,
      returnTime: newReturnTime,
      orderStatus: newStatus,
    });
    setNewDriverCode('');
    setNewDriverName('');
    setNewInvoice('');
    setNewOrderTime('');
    setNewLocation('');
    setNewExitTime('');
    setNewReturnTime('');
    setNewStatus('');
    setShowAddForm(false);
  };

  const beginEdit = (row: DriverMovementLog) => {
    setEditingId(row.id);
    setEditDraft({ ...row });
  };

  const saveEdit = () => {
    if (!editDraft) return;
    onUpdateLog(editDraft);
    setEditingId(null);
    setEditDraft(null);
  };

  const handleEditKeyDown = (e: React.KeyboardEvent<HTMLInputElement | HTMLSelectElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      saveEdit();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setEditingId(null);
      setEditDraft(null);
    }
  };

  return (
    <div className="space-y-3">
      {/* Controls Bar */}
      <div className="bg-white border border-[#DCE5DF] rounded-md p-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <label className="text-xs font-bold text-[#111315]">تصفية باليوم:</label>
            <select
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              className="border border-[#DCE5DF] rounded px-2.5 py-1.5 text-xs font-bold bg-white focus:outline-none focus:border-[#0E8A4E]"
            >
              <option value="ALL">جميع أيام الشهر</option>
              {dayList.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>

          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="ابحث باسم السائق، رقم الفاتورة، مكان الطلب..."
            className="border border-[#DCE5DF] rounded px-3 py-1.5 text-xs w-64 bg-white focus:outline-none focus:border-[#0E8A4E]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={imageInputRef}
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            onChange={handleImageChange}
          />
          <button
            type="button"
            disabled={isExtractingImage}
            onClick={() => imageInputRef.current?.click()}
            title="يمكنك اختيار صورة واحدة أو أكثر دفعة واحدة"
            className="bg-[#0E8A4E] hover:bg-[#0A683B] disabled:opacity-60 text-white text-xs font-bold px-3.5 py-2 rounded transition cursor-pointer inline-flex items-center gap-1.5"
          >
            <Camera className="w-4 h-4" />
            <span>
              {isExtractingImage
                ? extractProgress && extractProgress.total > 1
                  ? `جارٍ قراءة الورقة (${extractProgress.current} / ${extractProgress.total})...`
                  : 'جارٍ قراءة الورقة...'
                : 'استيراد صور سجل الحركة'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setNewBranch(selectedBranch !== 'جميع الفروع' ? selectedBranch : branches[0] ?? '');
              setNewDate(dateFilter !== 'ALL' ? dateFilter : defaultDate);
              setShowAddForm((cur) => !cur);
            }}
            className="bg-[#1F2421] hover:bg-[#111315] text-white text-xs font-bold px-3.5 py-2 rounded transition cursor-pointer inline-flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            <span>إضافة حركة يدوياً</span>
          </button>

          {filteredLogs.length > 0 && (
            <button
              type="button"
              onClick={handleBulkDeleteClick}
              className="bg-[#FEF2F2] hover:bg-[#FEE2E2] text-[#B91C1C] border border-[#FECACA] text-xs font-bold px-3.5 py-2 rounded transition cursor-pointer inline-flex items-center gap-1.5"
              title={
                visibleSelectedIds.length > 0
                  ? 'حذف الصفوف المحددة فقط'
                  : 'حذف جميع السجلات الظاهرة حسب الفرع واليوم والبحث'
              }
            >
              <Trash2 className="w-4 h-4" />
              <span>
                {visibleSelectedIds.length > 0
                  ? `حذف المحدد (${visibleSelectedIds.length})`
                  : `حذف السجل المعروض (${filteredLogs.length})`}
              </span>
            </button>
          )}
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white border border-[#DCE5DF] rounded-md p-3 border-r-4 border-r-[#0E8A4E]">
          <div className="text-[11px] font-bold text-[#46534B]">إجمالي الحركات المسجلة</div>
          <div className="text-xl font-bold text-[#0A683B] mt-1 tabular-nums">
            {stats.totalTrips}
          </div>
        </div>
        <div className="bg-white border border-[#DCE5DF] rounded-md p-3 border-r-4 border-r-[#C7A34B]">
          <div className="text-[11px] font-bold text-[#46534B]">الفروع المسجلة</div>
          <div className="text-xl font-bold text-[#111315] mt-1 tabular-nums">
            {stats.branchCount}
          </div>
        </div>
        <div className="bg-white border border-[#DCE5DF] rounded-md p-3 border-r-4 border-r-[#1F2421]">
          <div className="text-[11px] font-bold text-[#46534B]">السائقون المشاركون</div>
          <div className="text-xl font-bold text-[#111315] mt-1 tabular-nums">
            {stats.driverCount}
          </div>
        </div>
        <div className="bg-white border border-[#DCE5DF] rounded-md p-3 border-r-4 border-r-[#0A683B]">
          <div className="text-[11px] font-bold text-[#46534B]">متوسط زمن الرحلة (دقيقة)</div>
          <div className="text-xl font-bold text-[#0A683B] mt-1 tabular-nums">
            {stats.avgDuration !== null ? `${stats.avgDuration} د` : '-'}
          </div>
        </div>
      </div>

      {/* Manual Entry Form */}
      {showAddForm && (
        <form
          onSubmit={handleManualSubmit}
          className="bg-[#E8F6EF] border border-[#0E8A4E]/40 rounded-md p-3 space-y-3"
        >
          <div className="text-xs font-bold text-[#0A3B2A]">إضافة سجل حركة سائق يدوياً:</div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
            <select
              value={newBranch}
              onChange={(e) => setNewBranch(e.target.value)}
              className="border border-[#DCE5DF] rounded px-2.5 py-1.5 text-xs bg-white font-bold"
            >
              {branches.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>

            <input
              type="date"
              value={newDate}
              onChange={(e) => setNewDate(e.target.value)}
              required
              className="border border-[#DCE5DF] rounded px-2.5 py-1.5 text-xs bg-white font-bold"
            />

            <select
              value={newDriverCode}
              onChange={(e) => {
                const code = e.target.value;
                setNewDriverCode(code);
                const found = drivers.find((d) => d.code === code);
                if (found) setNewDriverName(found.name);
              }}
              className="border border-[#DCE5DF] rounded px-2.5 py-1.5 text-xs bg-white"
            >
              <option value="">اختر سائقاً (اختياري)</option>
              {drivers
                .filter((d) => !newBranch || d.branch === newBranch)
                .map((d) => (
                  <option key={d.code} value={d.code}>
                    {d.name} ({d.code})
                  </option>
                ))}
            </select>

            <input
              type="text"
              value={newDriverName}
              onChange={(e) => setNewDriverName(e.target.value)}
              placeholder="اسم السائق *"
              required
              className="border border-[#DCE5DF] rounded px-2.5 py-1.5 text-xs bg-white"
            />

            <input
              type="text"
              value={newInvoice}
              onChange={(e) => setNewInvoice(e.target.value)}
              placeholder="رقم الفاتورة"
              className="border border-[#DCE5DF] rounded px-2.5 py-1.5 text-xs bg-white"
            />

            <input
              type="text"
              value={newOrderTime}
              onChange={(e) => setNewOrderTime(e.target.value)}
              placeholder="وقت الطلب (12:05)"
              className="border border-[#DCE5DF] rounded px-2.5 py-1.5 text-xs bg-white"
            />

            <input
              type="text"
              value={newLocation}
              onChange={(e) => setNewLocation(e.target.value)}
              placeholder="مكان الطلب (العليا...)"
              className="border border-[#DCE5DF] rounded px-2.5 py-1.5 text-xs bg-white"
            />

            <input
              type="text"
              value={newExitTime}
              onChange={(e) => setNewExitTime(e.target.value)}
              placeholder="وقت خروج السائق"
              className="border border-[#DCE5DF] rounded px-2.5 py-1.5 text-xs bg-white"
            />

            <input
              type="text"
              value={newReturnTime}
              onChange={(e) => setNewReturnTime(e.target.value)}
              placeholder="وقت العودة"
              className="border border-[#DCE5DF] rounded px-2.5 py-1.5 text-xs bg-white"
            />

            <input
              type="text"
              value={newStatus}
              onChange={(e) => setNewStatus(e.target.value)}
              placeholder="حالة الطلب"
              className="border border-[#DCE5DF] rounded px-2.5 py-1.5 text-xs bg-white"
            />
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="px-3 py-1.5 text-xs font-bold rounded border border-[#DCE5DF] bg-white cursor-pointer"
            >
              إلغاء
            </button>
            <button
              type="submit"
              className="px-4 py-1.5 text-xs font-bold rounded bg-[#0E8A4E] hover:bg-[#0A683B] text-white cursor-pointer"
            >
              حفظ الحركة
            </button>
          </div>
        </form>
      )}

      {/* Movement Log Table */}
      <div className="bg-white border border-[#DCE5DF] rounded-md overflow-hidden">
        <div className="overflow-x-auto max-h-[600px]">
          <table className="w-full text-xs text-center border-collapse">
            <thead className="sticky top-0 z-10">
              <tr className="bg-[#0A3B2A] text-white font-bold">
                <th className="py-2.5 px-2 w-8">
                  <input
                    type="checkbox"
                    checked={allVisibleSelected}
                    disabled={filteredLogs.length === 0}
                    onChange={toggleSelectAllVisible}
                    title="تحديد / إلغاء تحديد الكل"
                    className="cursor-pointer accent-[#0E8A4E]"
                  />
                </th>
                <th className="py-2.5 px-2">م</th>
                <th className="py-2.5 px-2.5">التاريخ</th>
                <th className="py-2.5 px-2.5">الفرع</th>
                <th className="py-2.5 px-3 text-right">اسم السائق</th>
                <th className="py-2.5 px-2.5">رقم الفاتورة</th>
                <th className="py-2.5 px-2.5">وقت الطلب</th>
                <th className="py-2.5 px-3 text-right">مكان الطلب</th>
                <th className="py-2.5 px-2.5">وقت خروج السائق</th>
                <th className="py-2.5 px-2.5">وقت العودة</th>
                <th className="py-2.5 px-2">المدة</th>
                <th className="py-2.5 px-2.5">حالة الطلب</th>
                <th className="py-2.5 px-2">إجراءات</th>
              </tr>
            </thead>
            <tbody>
              {filteredLogs.length === 0 ? (
                <tr>
                  <td colSpan={13} className="py-12 text-[#64746A]">
                    لا توجد سجلات حركة في هذا النطاق. اضغط «استيراد صور سجل الحركة» لقراءة ورقة أو أكثر تلقائياً أو أضف صفاً يدوياً.
                  </td>
                </tr>
              ) : (
                filteredLogs.map((row, idx) => {
                  const isEditing = editingId === row.id && editDraft;
                  const duration = calcMovementDurationMinutes(row.exitTime, row.returnTime);

                  if (isEditing && editDraft) {
                    return (
                      <tr key={row.id} className="border-b border-[#DCE5DF] bg-[#FFFBEB]">
                        <td className="py-1.5 px-1.5">-</td>
                        <td className="py-1.5 px-1.5 tabular-nums">{idx + 1}</td>
                        <td className="py-1.5 px-1.5">
                          <input
                            type="date"
                            value={editDraft.date}
                            onChange={(e) => setEditDraft({ ...editDraft, date: e.target.value })}
                            onKeyDown={handleEditKeyDown}
                            className="border border-[#DCE5DF] rounded px-1.5 py-1 text-xs bg-white"
                          />
                        </td>
                        <td className="py-1.5 px-1.5">
                          <select
                            value={editDraft.branch}
                            onChange={(e) => setEditDraft({ ...editDraft, branch: e.target.value })}
                            onKeyDown={handleEditKeyDown}
                            className="border border-[#DCE5DF] rounded px-1.5 py-1 text-xs bg-white"
                          >
                            {branches.map((b) => (
                              <option key={b} value={b}>
                                {b}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="py-1.5 px-1.5">
                          <input
                            type="text"
                            value={editDraft.driverName}
                            onChange={(e) =>
                              setEditDraft({ ...editDraft, driverName: e.target.value })
                            }
                            onKeyDown={handleEditKeyDown}
                            className="w-28 border border-[#DCE5DF] rounded px-2 py-1 text-xs bg-white"
                          />
                        </td>
                        <td className="py-1.5 px-1.5">
                          <input
                            type="text"
                            value={editDraft.invoiceNumber}
                            onChange={(e) =>
                              setEditDraft({ ...editDraft, invoiceNumber: e.target.value })
                            }
                            onKeyDown={handleEditKeyDown}
                            className="w-20 border border-[#DCE5DF] rounded px-1.5 py-1 text-xs text-center bg-white"
                          />
                        </td>
                        <td className="py-1.5 px-1.5">
                          <input
                            type="text"
                            value={editDraft.orderTime}
                            onChange={(e) =>
                              setEditDraft({ ...editDraft, orderTime: e.target.value })
                            }
                            onKeyDown={handleEditKeyDown}
                            className="w-16 border border-[#DCE5DF] rounded px-1.5 py-1 text-xs text-center bg-white"
                          />
                        </td>
                        <td className="py-1.5 px-1.5">
                          <input
                            type="text"
                            value={editDraft.location}
                            onChange={(e) =>
                              setEditDraft({ ...editDraft, location: e.target.value })
                            }
                            onKeyDown={handleEditKeyDown}
                            className="w-28 border border-[#DCE5DF] rounded px-2 py-1 text-xs bg-white"
                          />
                        </td>
                        <td className="py-1.5 px-1.5">
                          <input
                            type="text"
                            value={editDraft.exitTime}
                            onChange={(e) =>
                              setEditDraft({ ...editDraft, exitTime: e.target.value })
                            }
                            onKeyDown={handleEditKeyDown}
                            className="w-16 border border-[#DCE5DF] rounded px-1.5 py-1 text-xs text-center bg-white"
                          />
                        </td>
                        <td className="py-1.5 px-1.5">
                          <input
                            type="text"
                            value={editDraft.returnTime}
                            onChange={(e) =>
                              setEditDraft({ ...editDraft, returnTime: e.target.value })
                            }
                            onKeyDown={handleEditKeyDown}
                            className="w-16 border border-[#DCE5DF] rounded px-1.5 py-1 text-xs text-center bg-white"
                          />
                        </td>
                        <td className="py-1.5 px-1.5">-</td>
                        <td className="py-1.5 px-1.5">
                          <input
                            type="text"
                            value={editDraft.orderStatus}
                            onChange={(e) =>
                              setEditDraft({ ...editDraft, orderStatus: e.target.value })
                            }
                            onKeyDown={handleEditKeyDown}
                            className="w-24 border border-[#DCE5DF] rounded px-2 py-1 text-xs bg-white"
                          />
                        </td>
                        <td className="py-1.5 px-1.5">
                          <div className="flex items-center justify-center gap-1">
                            <button
                              type="button"
                              onClick={saveEdit}
                              className="bg-[#0E8A4E] text-white px-2 py-1 rounded text-[11px] font-bold cursor-pointer"
                            >
                              حفظ
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingId(null);
                                setEditDraft(null);
                              }}
                              className="bg-white border border-[#DCE5DF] px-2 py-1 rounded text-[11px] cursor-pointer"
                            >
                              إلغاء
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  }

                  return (
                    <tr
                      key={row.id}
                      className={`border-b border-[#DCE5DF] ${
                        selectedIds.has(row.id)
                          ? 'bg-[#FEF2F2]'
                          : idx % 2 === 0
                            ? 'bg-white'
                            : 'bg-[#F8FAF9]'
                      }`}
                    >
                      <td className="py-2 px-2">
                        <input
                          type="checkbox"
                          checked={selectedIds.has(row.id)}
                          onChange={() => toggleSelectRow(row.id)}
                          className="cursor-pointer accent-[#B91C1C]"
                        />
                      </td>
                      <td className="py-2 px-2 tabular-nums font-bold">{idx + 1}</td>
                      <td className="py-2 px-2.5 tabular-nums font-mono text-[11px]">
                        {row.date}
                      </td>
                      <td className="py-2 px-2.5 font-semibold">{row.branch}</td>
                      <td className="py-2 px-3 text-right font-bold">
                        <span>{row.driverName || '-'}</span>
                        {row.driverCode && (
                          <span className="mr-1.5 text-[10px] font-mono text-[#0A683B] bg-[#E8F6EF] px-1.5 py-0.5 rounded">
                            {row.driverCode}
                          </span>
                        )}
                      </td>
                      <td className="py-2 px-2.5 tabular-nums font-semibold" dir="ltr">
                        {row.invoiceNumber || '-'}
                      </td>
                      <td className="py-2 px-2.5 tabular-nums" dir="ltr">
                        {row.orderTime || '-'}
                      </td>
                      <td className="py-2 px-3 text-right">{row.location || '-'}</td>
                      <td className="py-2 px-2.5 tabular-nums" dir="ltr">
                        {row.exitTime || '-'}
                      </td>
                      <td className="py-2 px-2.5 tabular-nums" dir="ltr">
                        {row.returnTime || '-'}
                      </td>
                      <td className="py-2 px-2 tabular-nums font-semibold text-[#0A683B]">
                        {duration !== null ? `${duration} د` : '-'}
                      </td>
                      <td className="py-2 px-2.5">{row.orderStatus || '-'}</td>
                      <td className="py-2 px-2">
                        <div className="flex items-center justify-center gap-1">
                          <button
                            type="button"
                            onClick={() => beginEdit(row)}
                            className="text-[#0A683B] hover:bg-[#E8F6EF] p-1 rounded cursor-pointer"
                            title="تعديل"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteLog(row)}
                            className="text-[#B91C1C] hover:bg-[#FEF2F2] p-1 rounded cursor-pointer"
                            title="حذف"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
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
