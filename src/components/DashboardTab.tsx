import React from 'react';
import { ComputedBranchSummary, ComputedDriverRow } from '../types/tracker';

interface DashboardTabProps {
  totalOrders: number;
  totalTarget: number;
  driverCount: number;
  observedDriverDays: number;
  branchRows: ComputedBranchSummary[];
  driverRows: ComputedDriverRow[];
}

export const DashboardTab: React.FC<DashboardTabProps> = ({
  totalOrders,
  totalTarget,
  driverCount,
  observedDriverDays,
  branchRows,
  driverRows,
}) => {
  const achievement = totalTarget > 0 ? (totalOrders / totalTarget) * 100 : 0;
  const dailyAverage = observedDriverDays > 0 ? totalOrders / observedDriverDays : 0;

  const leaders = [...driverRows]
    .filter((r) => r.total > 0)
    .sort((a, b) => b.total - a.total || b.average - a.average || b.code.localeCompare(a.code))
    .slice(0, 10);

  return (
    <div className="space-y-4">
      {/* 4 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white border border-[#DCE5DF] rounded-md overflow-hidden shadow-xs">
          <div className="h-1 bg-[#0E8A4E]" />
          <div className="p-3.5 text-right">
            <div className="text-xs font-bold text-[#1F2421]">الطلبات المسجلة</div>
            <div className="text-2xl font-bold text-[#0A683B] mt-1 tabular-nums">
              {totalOrders.toLocaleString('en-US')}
            </div>
            <div className="text-[11px] text-[#64746A] mt-0.5 tabular-nums">
              من {totalTarget.toLocaleString('en-US')} مستهدف
            </div>
          </div>
        </div>

        <div className="bg-white border border-[#DCE5DF] rounded-md overflow-hidden shadow-xs">
          <div className="h-1 bg-[#C7A34B]" />
          <div className="p-3.5 text-right">
            <div className="text-xs font-bold text-[#1F2421]">تحقيق المستهدف</div>
            <div className="text-2xl font-bold text-[#0A683B] mt-1 tabular-nums">
              {achievement.toFixed(1)}%
            </div>
            <div className="text-[11px] text-[#64746A] mt-0.5">
              {branchRows.length} فروع ضمن النطاق
            </div>
          </div>
        </div>

        <div className="bg-white border border-[#DCE5DF] rounded-md overflow-hidden shadow-xs">
          <div className="h-1 bg-[#0E8A4E]" />
          <div className="p-3.5 text-right">
            <div className="text-xs font-bold text-[#1F2421]">متوسط الطلبات اليومي</div>
            <div className="text-2xl font-bold text-[#0A683B] mt-1 tabular-nums">
              {dailyAverage.toFixed(2)}
            </div>
            <div className="text-[11px] text-[#64746A] mt-0.5 tabular-nums">
              {observedDriverDays.toLocaleString('en-US')} يوم عمل مرصود
            </div>
          </div>
        </div>

        <div className="bg-white border border-[#DCE5DF] rounded-md overflow-hidden shadow-xs">
          <div className="h-1 bg-[#0E8A4E]" />
          <div className="p-3.5 text-right">
            <div className="text-xs font-bold text-[#1F2421]">السائقون النشطون</div>
            <div className="text-2xl font-bold text-[#0A683B] mt-1 tabular-nums">
              {driverCount.toLocaleString('en-US')}
            </div>
            <div className="text-[11px] text-[#64746A] mt-0.5">
              {branchRows.length} فروع ضمن النطاق
            </div>
          </div>
        </div>
      </div>

      {/* Horizontal Bar Chart */}
      <div className="bg-white border border-[#DCE5DF] rounded-md p-4">
        <h3 className="text-sm font-bold text-[#0A683B] mb-3">
          مقارنة الطلبات الفعلية بالمستهدف حسب الفرع
        </h3>
        {branchRows.length === 0 ? (
          <div className="py-10 text-center text-sm text-[#64746A]">
            لا توجد فروع ضمن الفلترة الحالية
          </div>
        ) : (
          <div className="space-y-2.5">
            {branchRows.map((b) => {
              const ratio = b.target > 0 ? b.total / b.target : 0;
              const widthPct = Math.min(Math.max(ratio * 100, 0), 100);
              return (
                <div key={b.branch} className="grid grid-cols-12 items-center gap-3 text-xs">
                  <div className="col-span-3 sm:col-span-2 font-bold text-[#1F2421] text-right truncate">
                    {b.branch}
                  </div>
                  <div className="col-span-5 sm:col-span-7">
                    <div className="h-3.5 w-full bg-[#E8EEE9] rounded-xs overflow-hidden">
                      <div
                        className="h-full transition-all duration-300"
                        style={{
                          width: `${widthPct}%`,
                          backgroundColor: ratio >= 1 ? '#0E8A4E' : '#C7A34B',
                        }}
                      />
                    </div>
                  </div>
                  <div className="col-span-4 sm:col-span-3 text-left font-medium text-[#1F2421] tabular-nums">
                    {b.total.toLocaleString('en-US')} / {b.target.toLocaleString('en-US')} (
                    {(ratio * 100).toFixed(1)}%)
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Side-by-side Summary Tables */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        {/* Branch Summary Table */}
        <div className="bg-white border border-[#DCE5DF] rounded-md overflow-hidden">
          <div className="px-4 py-2.5 border-b border-[#DCE5DF] bg-[#F8FAF9]">
            <h3 className="text-sm font-bold text-[#0A683B]">ملخص الفروع</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-center border-collapse">
              <thead>
                <tr className="bg-[#0A683B] text-white font-bold">
                  <th className="py-2.5 px-3 text-right">الفرع</th>
                  <th className="py-2.5 px-2">السائقون</th>
                  <th className="py-2.5 px-2">أيام الإجازة</th>
                  <th className="py-2.5 px-2">المستهدف</th>
                  <th className="py-2.5 px-2">الطلبات</th>
                  <th className="py-2.5 px-2">المعدل اليومي</th>
                  <th className="py-2.5 px-2">التحقيق %</th>
                </tr>
              </thead>
              <tbody>
                {branchRows.map((row, idx) => (
                  <tr
                    key={row.branch}
                    className={`border-b border-[#EDF2EE] ${
                      idx % 2 === 0 ? 'bg-[#F4F8F5]' : 'bg-white'
                    }`}
                  >
                    <td className="py-2 px-3 text-right font-semibold text-[#111315]">
                      {row.branch}
                    </td>
                    <td className="py-2 px-2 tabular-nums">{row.driversCount}</td>
                    <td className="py-2 px-2 tabular-nums">{row.leaveDays}</td>
                    <td className="py-2 px-2 tabular-nums">
                      {row.target.toLocaleString('en-US')}
                    </td>
                    <td className="py-2 px-2 font-bold tabular-nums">
                      {row.total.toLocaleString('en-US')}
                    </td>
                    <td className="py-2 px-2 tabular-nums">{row.average.toFixed(2)}</td>
                    <td className="py-2 px-2 font-bold tabular-nums">
                      {(row.achievement * 100).toFixed(1)}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Top 10 Drivers Table */}
        <div className="bg-white border border-[#DCE5DF] rounded-md overflow-hidden">
          <div className="px-4 py-2.5 border-b border-[#DCE5DF] bg-[#F8FAF9]">
            <h3 className="text-sm font-bold text-[#0A683B]">أعلى السائقين بالطلبات</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-center border-collapse">
              <thead>
                <tr className="bg-[#0A683B] text-white font-bold">
                  <th className="py-2.5 px-2">م</th>
                  <th className="py-2.5 px-2">الكود</th>
                  <th className="py-2.5 px-3 text-right">السائق</th>
                  <th className="py-2.5 px-2 text-right">الفرع</th>
                  <th className="py-2.5 px-2">الطلبات</th>
                  <th className="py-2.5 px-2">المعدل اليومي</th>
                </tr>
              </thead>
              <tbody>
                {leaders.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-[#64746A]">
                      لم تُرصد طلبات خلال هذه الفترة بعد
                    </td>
                  </tr>
                ) : (
                  leaders.map((row, idx) => (
                    <tr
                      key={`${row.code}-${row.branch}`}
                      className={`border-b border-[#EDF2EE] ${
                        idx % 2 === 1 ? 'bg-[#F4F8F5]' : 'bg-white'
                      }`}
                    >
                      <td className="py-2 px-2 tabular-nums">{idx + 1}</td>
                      <td className="py-2 px-2 font-mono text-[11px]">{row.code}</td>
                      <td className="py-2 px-3 text-right font-semibold">{row.name}</td>
                      <td className="py-2 px-2 text-right">{row.branch}</td>
                      <td className="py-2 px-2 font-bold tabular-nums">
                        {row.total.toLocaleString('en-US')}
                      </td>
                      <td className="py-2 px-2 tabular-nums">{row.average.toFixed(2)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};
