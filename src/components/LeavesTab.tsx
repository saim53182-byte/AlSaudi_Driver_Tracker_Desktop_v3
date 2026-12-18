import React, { useEffect, useState } from 'react';
import { Driver, DriverLeave } from '../types/tracker';
import { todayIso } from '../utils/trackerLogic';

interface LeavesTabProps {
  drivers: Driver[];
  allDriversMap: Record<string, Driver>;
  leaves: DriverLeave[];
  onAddLeave: (driverCode: string, startDate: string, endDate: string, note: string) => void;
  onDeleteLeave: (leave: DriverLeave) => void;
}

export const LeavesTab: React.FC<LeavesTabProps> = ({
  drivers,
  allDriversMap,
  leaves,
  onAddLeave,
  onDeleteLeave,
}) => {
  const [driverCode, setDriverCode] = useState(drivers[0]?.code ?? '');
  const [startDate, setStartDate] = useState(todayIso());
  const [endDate, setEndDate] = useState(todayIso());
  const [note, setNote] = useState('');
  const [selectedLeaveId, setSelectedLeaveId] = useState<number | null>(null);

  useEffect(() => {
    if (drivers.length > 0 && !drivers.some((d) => d.code === driverCode)) {
      setDriverCode(drivers[0].code);
    }
  }, [drivers, driverCode]);

  const sortedLeaves = [...leaves].sort(
    (a, b) => b.startDate.localeCompare(a.startDate) || a.driverCode.localeCompare(b.driverCode)
  );

  const selectedLeave = sortedLeaves.find((l) => l.id === selectedLeaveId) ?? null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onAddLeave(driverCode, startDate, endDate, note);
    setNote('');
  };

  return (
    <div className="space-y-3">
      <form
        onSubmit={handleSubmit}
        className="bg-white border border-[#DCE5DF] rounded-md p-4 space-y-3"
      >
        <div className="text-xs font-bold text-[#0A683B]">تسجيل إجازة سنوية</div>
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <label className="block text-[11px] font-bold text-[#1F2421] mb-1">السائق:</label>
            <select
              value={driverCode}
              onChange={(e) => setDriverCode(e.target.value)}
              className="border border-[#DCE5DF] rounded px-3 py-1.5 text-xs bg-white w-72 focus:outline-none focus:border-[#0E8A4E]"
            >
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

          <button
            type="submit"
            className="bg-[#0E8A4E] hover:bg-[#0A683B] text-white text-xs font-bold px-4 py-2 rounded transition cursor-pointer"
          >
            حفظ الإجازة
          </button>
        </div>
      </form>

      <p className="text-xs text-[#1F2421] px-1">
        تُعرض الإجازة للتعريف بحالة السائق في الرصد اليومي والتقارير فقط دون التأثير على المستهدف الشهري أو عدد الطلبات. تاريخا البداية والنهاية مشمولان.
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
                <th className="py-2.5 px-3 text-right">ملاحظة</th>
              </tr>
            </thead>
            <tbody>
              {sortedLeaves.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-[#64746A]">
                    لا توجد إجازات سنوية مسجلة حالياً
                  </td>
                </tr>
              ) : (
                sortedLeaves.map((leave) => {
                  const drv = allDriversMap[leave.driverCode];
                  const isSelected = selectedLeaveId === leave.id;
                  return (
                    <tr
                      key={leave.id}
                      onClick={() => setSelectedLeaveId(leave.id)}
                      className={`border-b border-[#DCE5DF] cursor-pointer transition ${
                        isSelected
                          ? 'bg-[#0A683B] text-white'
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
                      <td className="py-2 px-3 text-right">{leave.note || '—'}</td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="flex justify-end">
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
