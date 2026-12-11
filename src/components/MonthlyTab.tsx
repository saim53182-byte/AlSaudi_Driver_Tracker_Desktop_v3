import React from 'react';
import { ComputedDriverRow } from '../types/tracker';

interface MonthlyTabProps {
  drivers: ComputedDriverRow[];
  onEditDriverNote: (driver: ComputedDriverRow) => void;
}

const ROW_BG: Record<ComputedDriverRow['statusTag'], string> = {
  good: 'bg-[#E8F6EF]',
  warn: 'bg-[#FFFBEB]',
  low: 'bg-[#FEF2F2]',
  leave: 'bg-[#F7F1DE]',
  idle: 'bg-white',
};

export const MonthlyTab: React.FC<MonthlyTabProps> = ({ drivers, onEditDriverNote }) => {
  return (
    <div className="space-y-3">
      <div className="bg-white border border-[#DCE5DF] rounded-md px-4 py-2.5 text-xs text-[#1F2421]">
        لإضافة أو تعديل ملاحظة متابعة لسائق، انقر نقراً مزدوجاً على صفه (أو اضغط على عمود الملاحظات). تُحفظ الملاحظة تلقائياً لهذا الشهر فقط.
      </div>

      <div className="bg-white border border-[#DCE5DF] rounded-md overflow-hidden">
        <div className="overflow-x-auto max-h-[640px]">
          <table className="w-full text-xs text-center border-collapse">
            <thead className="sticky top-0 z-10">
              <tr className="bg-[#0A683B] text-white font-bold">
                <th className="py-2.5 px-2">م</th>
                <th className="py-2.5 px-2.5">الكود</th>
                <th className="py-2.5 px-2.5">الفرع</th>
                <th className="py-2.5 px-3 text-right">اسم السائق المعتمد</th>
                <th className="py-2.5 px-2.5">المركبة</th>
                <th className="py-2.5 px-2.5">المستهدف الشهري</th>
                <th className="py-2.5 px-2.5">إجمالي الطلبات</th>
                <th className="py-2.5 px-2">أيام الإجازة</th>
                <th className="py-2.5 px-2">أيام العمل</th>
                <th className="py-2.5 px-2.5">المعدل اليومي</th>
                <th className="py-2.5 px-2">المتبقي</th>
                <th className="py-2.5 px-2">التحقيق %</th>
                <th className="py-2.5 px-3">حالة الأداء</th>
                <th className="py-2.5 px-3 text-right min-w-[180px]">ملاحظات المتابعة</th>
              </tr>
            </thead>
            <tbody>
              {drivers.length === 0 ? (
                <tr>
                  <td colSpan={14} className="py-10 text-[#64746A]">
                    لا يوجد سائقون ضمن نطاق الفلترة الحالي
                  </td>
                </tr>
              ) : (
                drivers.map((drv, idx) => (
                  <tr
                    key={`${drv.code}-${drv.branch}-${drv.assignedFrom}`}
                    onDoubleClick={() => onEditDriverNote(drv)}
                    className={`border-b border-[#DCE5DF] cursor-pointer hover:brightness-95 transition ${ROW_BG[drv.statusTag]}`}
                  >
                    <td className="py-2 px-2 tabular-nums">{idx + 1}</td>
                    <td className="py-2 px-2.5 font-mono text-[11px]">{drv.code}</td>
                    <td className="py-2 px-2.5 font-medium">{drv.branch}</td>
                    <td className="py-2 px-3 text-right font-semibold">{drv.name}</td>
                    <td className="py-2 px-2.5">{drv.vehicle}</td>
                    <td className="py-2 px-2.5 tabular-nums">
                      {drv.target.toLocaleString('en-US')}
                    </td>
                    <td className="py-2 px-2.5 font-bold tabular-nums">
                      {drv.total.toLocaleString('en-US')}
                    </td>
                    <td className="py-2 px-2 tabular-nums">{drv.leaveDays}</td>
                    <td className="py-2 px-2 tabular-nums">{drv.observedDays}</td>
                    <td className="py-2 px-2.5 tabular-nums">{drv.average.toFixed(2)}</td>
                    <td className="py-2 px-2 tabular-nums">
                      {drv.remaining.toLocaleString('en-US')}
                    </td>
                    <td className="py-2 px-2 font-bold tabular-nums">
                      {(drv.achievement * 100).toFixed(1)}%
                    </td>
                    <td className="py-2 px-3 font-medium">{drv.status}</td>
                    <td
                      onClick={() => onEditDriverNote(drv)}
                      className="py-2 px-3 text-right text-[#1F2421] underline-offset-2 hover:underline"
                      title="انقر لتعديل الملاحظة"
                    >
                      {drv.note || <span className="text-[#94A3B8]">إضافة ملاحظة...</span>}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
