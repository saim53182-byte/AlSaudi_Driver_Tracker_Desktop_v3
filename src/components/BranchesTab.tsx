import React from 'react';
import { ComputedBranchSummary } from '../types/tracker';

interface BranchesTabProps {
  branches: ComputedBranchSummary[];
  totalTarget: number;
  totalOrders: number;
  companyAverage: number;
  onEditVisit: (branch: ComputedBranchSummary) => void;
}

export const BranchesTab: React.FC<BranchesTabProps> = ({
  branches,
  totalTarget,
  totalOrders,
  companyAverage,
  onEditVisit,
}) => {
  const totalDrivers = branches.reduce((s, b) => s + b.driversCount, 0);
  const totalLeaveDays = branches.reduce((s, b) => s + b.leaveDays, 0);
  const totalRem = Math.max(0, totalTarget - totalOrders);
  const totalPct = totalTarget > 0 ? (totalOrders / totalTarget) * 100 : 0;

  return (
    <div className="space-y-3">
      <div className="bg-white border border-[#DCE5DF] rounded-md px-4 py-2.5 text-xs text-[#1F2421]">
        لتعديل تاريخ الزيارة، انقر نقراً مزدوجاً على صف الفرع (أو اضغط على تاريخ الزيارة). تُحسب المتابعة بعد 7 أيام مع تجاوز الجمعة تلقائياً.
      </div>

      <div className="bg-white border border-[#DCE5DF] rounded-md overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-center border-collapse">
            <thead>
              <tr className="bg-[#0A683B] text-white font-bold">
                <th className="py-2.5 px-2">م</th>
                <th className="py-2.5 px-3">الفرع</th>
                <th className="py-2.5 px-2">عدد السائقين</th>
                <th className="py-2.5 px-2">أيام الإجازة</th>
                <th className="py-2.5 px-3">تاريخ الزيارة</th>
                <th className="py-2.5 px-3">تاريخ المتابعة (+7 أيام)</th>
                <th className="py-2.5 px-2.5">المستهدف الشهري</th>
                <th className="py-2.5 px-2.5">إجمالي الطلبات</th>
                <th className="py-2.5 px-2">المعدل اليومي</th>
                <th className="py-2.5 px-2">المتبقي</th>
                <th className="py-2.5 px-2.5">نسبة التحقيق %</th>
                <th className="py-2.5 px-3">تقييم الفرع</th>
              </tr>
            </thead>
            <tbody>
              {branches.map((b, idx) => (
                <tr
                  key={b.branch}
                  onDoubleClick={() => onEditVisit(b)}
                  className={`border-b border-[#DCE5DF] cursor-pointer hover:brightness-95 transition ${
                    b.isGood ? 'bg-[#E8F6EF]' : 'bg-white'
                  }`}
                >
                  <td className="py-2.5 px-2 tabular-nums">{idx + 1}</td>
                  <td className="py-2.5 px-3 font-bold">{b.branch}</td>
                  <td className="py-2.5 px-2 tabular-nums">{b.driversCount}</td>
                  <td className="py-2.5 px-2 tabular-nums">{b.leaveDays}</td>
                  <td
                    onClick={() => onEditVisit(b)}
                    className="py-2.5 px-3 font-mono text-[#0A683B] font-semibold underline-offset-2 hover:underline"
                    title="انقر لتعديل تاريخ الزيارة"
                  >
                    {b.visit ?? '-'}
                  </td>
                  <td className="py-2.5 px-3 font-mono">{b.followup ?? '-'}</td>
                  <td className="py-2.5 px-2.5 tabular-nums font-semibold">
                    {b.target.toLocaleString('en-US')}
                  </td>
                  <td className="py-2.5 px-2.5 font-bold tabular-nums">
                    {b.total.toLocaleString('en-US')}
                  </td>
                  <td className="py-2.5 px-2 tabular-nums">{b.average.toFixed(2)}</td>
                  <td className="py-2.5 px-2 tabular-nums">
                    {b.remaining.toLocaleString('en-US')}
                  </td>
                  <td className="py-2.5 px-2.5 font-bold tabular-nums">
                    {(b.achievement * 100).toFixed(1)}%
                  </td>
                  <td className="py-2.5 px-3 font-medium">{b.status}</td>
                </tr>
              ))}
              <tr className="bg-[#1F2421] text-white font-bold">
                <td className="py-2.5 px-2">-</td>
                <td className="py-2.5 px-3">الإجمالي العام</td>
                <td className="py-2.5 px-2 tabular-nums">{totalDrivers}</td>
                <td className="py-2.5 px-2 tabular-nums">{totalLeaveDays}</td>
                <td className="py-2.5 px-3">-</td>
                <td className="py-2.5 px-3">-</td>
                <td className="py-2.5 px-2.5 tabular-nums">
                  {totalTarget.toLocaleString('en-US')}
                </td>
                <td className="py-2.5 px-2.5 tabular-nums">
                  {totalOrders.toLocaleString('en-US')}
                </td>
                <td className="py-2.5 px-2 tabular-nums">{companyAverage.toFixed(2)}</td>
                <td className="py-2.5 px-2 tabular-nums">
                  {totalRem.toLocaleString('en-US')}
                </td>
                <td className="py-2.5 px-2.5 tabular-nums">{totalPct.toFixed(1)}%</td>
                <td className="py-2.5 px-3">ملخص الشركة</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
