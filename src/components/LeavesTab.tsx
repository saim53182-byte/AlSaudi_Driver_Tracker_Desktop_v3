import React, { useEffect, useState } from 'react';
import { Pencil } from 'lucide-react';
import { Driver, DriverLeave } from '../types/tracker';
import { diffDaysInclusive, todayIso } from '../utils/trackerLogic';

interface LeavesTabProps {
  drivers: Driver[];
  allDriversMap: Record<string, Driver>;
  leaves: DriverLeave[];
  onAddLeave: (driverCode: string, startDate: string, endDate: string, note: string) => void;
  onUpdateLeave: (
    leaveId: number,
    driverCode: string,
    startDate: string,
    endDate: string,
    note: string
  ) => boolean;
  onDeleteLeave: (leave: DriverLeave) => void;
}

export const LeavesTab: React.FC<LeavesTabProps> = ({
  drivers,
  allDriversMap,
  leaves,
  onAddLeave,
  onUpdateLeave,
  onDeleteLeave,
}) => {
  const [driverCode, setDriverCode] = useState(drivers[0]?.code ?? '');
  const [startDate, setStartDate] = useState(todayIso());
  const [endDate, setEndDate] = useState(todayIso());
  const [note, setNote] = useState('');
  const [selectedLeaveId, setSelectedLeaveId] = useState<number | null>(null);
  const [editingLeaveId, setEditingLeaveId] = useState<number | null>(null);

  useEffect(() => {
    if (editingLeaveId !== null && !leaves.some((l) => l.id === editingLeaveId)) {
      setEditingLeaveId(null);
      setStartDate(todayIso());
      setEndDate(todayIso());
      setNote('');
      if (drivers.length > 0) setDriverCode(drivers[0].code);
    }
  }, [leaves, editingLeaveId, drivers]);

  useEffect(() => {
    if (selectedLeaveId !== null && !leaves.some((l) => l.id === selectedLeaveId)) {
      setSelectedLeaveId(null);
    }
  }, [leaves, selectedLeaveId]);

  useEffect(() => {
    if (
      editingLeaveId === null &&
      drivers.length > 0 &&
      !drivers.some((d) => d.code === driverCode)
    ) {
      setDriverCode(drivers[0].code);
    }
  }, [drivers, driverCode, editingLeaveId]);

  const sortedLeaves = [...leaves].sort(
    (a, b) => b.startDate.localeCompare(a.startDate) || a.driverCode.localeCompare(b.driverCode)
  );

  const selectedLeave = sortedLeaves.find((l) => l.id === selectedLeaveId) ?? null;
  const isEditing = editingLeaveId !== null;
  const editingArchivedDriver =
    isEditing && driverCode && !drivers.some((d) => d.code === driverCode)
      ? allDriversMap[driverCode]
      : undefined;

  const startEditLeave = (leave: DriverLeave) => {
    setSelectedLeaveId(leave.id);
    setEditingLeaveId(leave.id);
    setDriverCode(leave.driverCode);
    setStartDate(leave.startDate);
    setEndDate(leave.endDate);
    setNote(leave.note || '');
  };

  const cancelEdit = () => {
    setEditingLeaveId(null);
    setDriverCode(drivers[0]?.code ?? '');
    setStartDate(todayIso());
    setEndDate(todayIso());
    setNote('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (editingLeaveId !== null) {
      const ok = onUpdateLeave(editingLeaveId, driverCode, startDate, endDate, note);
      if (ok) {
        cancelEdit();
      }
      return;
    }
    onAddLeave(driverCode, startDate, endDate, note);
    setNote('');
  };

  return (
    <div className="space-y-3">
      <form
        onSubmit={handleSubmit}
        className={`bg-white rounded-md p-4 space-y-3 border transition ${
          isEditing ? 'border-[#C7A34B] ring-1 ring-[#C7A34B]/40' : 'border-[#DCE5DF]'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className={`text-xs font-bold ${isEditing ? 'text-[#92400E]' : 'text-[#0A683B]'}`}>
            {isEditing
              ? `تعديل الإجازة السنوية للسائق (${driverCode})`
              : 'تسجيل إجازة سنوية'}
          </div>
          {isEditing && (
            <button
              type="button"
              onClick={cancelEdit}
              className="text-[11px] font-bold text-[#46534B] hover:text-[#111315] underline cursor-pointer"
            >
              إلغاء التعديل والعودة لإضافة جديدة
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-end gap-3">
          <div>
            <label className="block text-[11px] font-bold text-[#1F2421] mb-1">السائق:</label>
            <select
              value={driverCode}
              onChange={(e) => setDriverCode(e.target.value)}
              className="border border-[#DCE5DF] rounded px-3 py-1.5 text-xs bg-white w-72 focus:outline-none focus:border-[#0E8A4E]"
            >
              {editingArchivedDriver && (
                <option value={editingArchivedDriver.code}>
                  {editingArchivedDriver.code} | {editingArchivedDriver.name} |{' '}
                  {editingArchivedDriver.branch} (مؤرشف)
                </option>
              )}
              {isEditing && !editingArchivedDriver && !drivers.some((d) => d.code === driverCode) && (
                <option value={driverCode}>{driverCode}</option>
              )}
              {drivers.map((d) => (
                <option key={d.code} value={d.code}>
                  {d.code} | {d.name} | {d.branch}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-[#1F2421] mb-1">من تاريخ:</label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="border border-[#DCE5DF] rounded px-3 py-1.5 text-xs focus:outline-none focus:border-[#0E8A4E]"
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold text-[#1F2421] mb-1">إلى تاريخ:</label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="border border-[#DCE5DF] rounded px-3 py-1.5 text-xs focus:outline-none focus:border-[#0E8A4E]"
            />
          </div>

          <div className="flex-1 min-w-[180px]">
            <label className="block text-[11px] font-bold text-[#1F2421] mb-1">ملاحظة:</label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="ملاحظة اختيارية"
              className="w-full border border-[#DCE5DF] rounded px-3 py-1.5 text-xs text-right focus:outline-none focus:border-[#0E8A4E]"
            />
          </div>

          <div className="flex items-center gap-2">
            <button
              type="submit"
              className={`text-white text-xs font-bold px-4 py-2 rounded transition cursor-pointer ${
                isEditing
                  ? 'bg-[#C7A34B] hover:bg-[#A68432]'
                  : 'bg-[#0E8A4E] hover:bg-[#0A683B]'
              }`}
            >
              {isEditing ? 'حفظ التعديل' : 'حفظ الإجازة'}
            </button>
            {isEditing && (
              <button
                type="button"
                onClick={cancelEdit}
                className="bg-[#E5ECE7] hover:bg-[#D4DFD7] text-[#1F2421] text-xs font-bold px-3.5 py-2 rounded transition cursor-pointer"
              >
                إلغاء
              </button>
            )}
          </div>
        </div>
      </form>

      <p className="text-xs text-[#1F2421] px-1">
        تُخصم أيام الإجازة المعتمدة من المستهدف لتقييم السائقين والفروع بعدالة. تاريخا البداية والنهاية مشمولان — يمكنك تعديل أي إجازة مسجلة بالضغط على زر «تعديل» أو النقر المزدوج على الصف.
      </p>

      <div className="bg-white border border-[#DCE5DF] rounded-md overflow-hidden">
        <div className="overflow-x-auto max-h-[500px]">
          <table className="w-full text-xs text-center border-collapse">
            <thead className="sticky top-0 z-10">
              <tr className="bg-[#0A683B] text-white font-bold">
                <th className="py-2.5 px-3">الكود</th>
                <th className="py-2.5 px-3 text-right">اسم السائق</th>
                <th className="py-2.5 px-3 text-right">الفرع</th>
                <th className="py-2.5 px-3">من تاريخ</th>
                <th className="py-2.5 px-3">إلى تاريخ</th>
                <th className="py-2.5 px-2.5">المدة (أيام)</th>
                <th className="py-2.5 px-3 text-right">ملاحظة</th>
                <th className="py-2.5 px-3">إجراء</th>
              </tr>
            </thead>
            <tbody>
              {sortedLeaves.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 text-[#64746A]">
                    لا توجد إجازات سنوية مسجلة حالياً
                  </td>
                </tr>
              ) : (
                sortedLeaves.map((leave) => {
                  const drv = allDriversMap[leave.driverCode];
                  const isSelected = selectedLeaveId === leave.id;
                  const isBeingEdited = editingLeaveId === leave.id;
                  const daysCount = Math.max(0, diffDaysInclusive(leave.startDate, leave.endDate));
                  return (
                    <tr
                      key={leave.id}
                      onClick={() => setSelectedLeaveId(leave.id)}
                      onDoubleClick={() => startEditLeave(leave)}
                      className={`border-b border-[#DCE5DF] cursor-pointer transition ${
                        isSelected
                          ? 'bg-[#0A683B] text-white'
                          : isBeingEdited
                            ? 'bg-[#FFFBEB]'
                            : 'bg-white hover:bg-[#F4F8F5]'
                      }`}
                    >
                      <td className="py-2 px-3 font-mono text-[11px]">{leave.driverCode}</td>
                      <td className="py-2 px-3 text-right font-semibold">
                        {drv?.name ?? 'سائق مؤرشف'}
                      </td>
                      <td className="py-2 px-3 text-right">{drv?.branch ?? '—'}</td>
                      <td className="py-2 px-3 font-mono">{leave.startDate}</td>
                      <td className="py-2 px-3 font-mono">{leave.endDate}</td>
                      <td className="py-2 px-2.5 tabular-nums font-bold">{daysCount}</td>
                      <td className="py-2 px-3 text-right">{leave.note || '—'}</td>
                      <td className="py-2 px-3">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            startEditLeave(leave);
                          }}
                          className={`inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded transition cursor-pointer ${
                            isSelected
                              ? 'bg-white/20 hover:bg-white/30 text-white'
                              : 'bg-[#FFFBEB] hover:bg-[#FEF3C7] text-[#92400E] border border-[#C7A34B]/50'
                          }`}
                        >
                          <Pencil className="w-3 h-3" />
                          <span>تعديل</span>
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-end gap-2">
        <button
          type="button"
          disabled={!selectedLeave}
          onClick={() => selectedLeave && startEditLeave(selectedLeave)}
          className="bg-[#C7A34B] hover:bg-[#A68432] disabled:opacity-40 text-white text-xs font-bold px-4 py-2 rounded transition cursor-pointer inline-flex items-center gap-1.5"
        >
          <Pencil className="w-3.5 h-3.5" />
          <span>تعديل الإجازة المحددة</span>
        </button>
        <button
          type="button"
          disabled={!selectedLeave}
          onClick={() => selectedLeave && onDeleteLeave(selectedLeave)}
          className="bg-[#B91C1C] hover:bg-[#991B1B] disabled:opacity-40 text-white text-xs font-bold px-4 py-2 rounded transition cursor-pointer"
        >
          إلغاء الإجازة المحددة
        </button>
      </div>
    </div>
  );
};
