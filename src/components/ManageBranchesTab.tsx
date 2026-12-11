import React, { useState } from 'react';
import { Branch } from '../types/tracker';

interface ManageBranchesTabProps {
  branches: Branch[];
  driverCountsByBranch: Record<string, number>;
  onSaveBranch: (name: string, sortOrder: number, oldName: string | null) => void;
  onDeleteBranch: (branchName: string) => void;
}

export const ManageBranchesTab: React.FC<ManageBranchesTabProps> = ({
  branches,
  driverCountsByBranch,
  onSaveBranch,
  onDeleteBranch,
}) => {
  const [branchName, setBranchName] = useState('');
  const [sortOrder, setSortOrder] = useState<number>(branches.length + 1);
  const [editingOldName, setEditingOldName] = useState<string | null>(null);

  const handleSelectRow = (b: Branch) => {
    setEditingOldName(b.name);
    setBranchName(b.name);
    setSortOrder(b.sortOrder);
  };

  const handleClear = () => {
    setEditingOldName(null);
    setBranchName('');
    setSortOrder(branches.length + 1);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveBranch(branchName, sortOrder, editingOldName);
    setEditingOldName(null);
    setBranchName('');
    setSortOrder(branches.length + 1);
  };

  return (
    <div className="space-y-3">
      <form
        onSubmit={handleSubmit}
        className="bg-white border border-[#DCE5DF] rounded-md p-4 space-y-3"
      >
        <div className="text-xs font-bold text-[#0A683B]">
          إضافة فرع جديد أو تعديل فرع حالي
        </div>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="flex flex-wrap items-end gap-3">
            <div>
              <label className="block text-[11px] font-bold text-[#1F2421] mb-1">
                اسم الفرع:
              </label>
              <input
                type="text"
                value={branchName}
                onChange={(e) => setBranchName(e.target.value)}
                placeholder="اسم الفرع"
                className="border border-[#DCE5DF] rounded px-3 py-1.5 text-xs font-bold text-right w-52 focus:outline-none focus:border-[#0E8A4E]"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-[#1F2421] mb-1">
                ترتيب العرض:
              </label>
              <input
                type="number"
                min={1}
                max={999}
                value={sortOrder}
                onChange={(e) => setSortOrder(Number.parseInt(e.target.value, 10) || 1)}
                className="border border-[#DCE5DF] rounded px-3 py-1.5 text-xs text-center w-24 focus:outline-none focus:border-[#0E8A4E] tabular-nums"
              />
            </div>

            <button
              type="submit"
              className="bg-[#0E8A4E] hover:bg-[#0A683B] text-white text-xs font-bold px-4 py-2 rounded transition cursor-pointer"
            >
              حفظ الفرع
            </button>

            <button
              type="button"
              onClick={handleClear}
              className="bg-[#E2E8F0] hover:bg-[#CBD5E1] text-[#111315] text-xs font-medium px-3.5 py-2 rounded transition cursor-pointer"
            >
              تفريغ الحقول (لإضافة فرع جديد)
            </button>
          </div>

          <button
            type="button"
            disabled={!editingOldName}
            onClick={() => editingOldName && onDeleteBranch(editingOldName)}
            className="bg-[#B91C1C] hover:bg-[#991B1B] disabled:opacity-40 text-white text-xs font-bold px-4 py-2 rounded transition cursor-pointer"
          >
            حذف / أرشفة الفرع المحدد
          </button>
        </div>
      </form>

      <p className="text-xs text-[#1F2421] px-1">
        يظهر الفرع الجديد في القوائم والتقارير. حذف الفرع لا يمس سجلاته التاريخية.
      </p>

      <div className="bg-white border border-[#DCE5DF] rounded-md overflow-hidden">
        <div className="overflow-x-auto max-h-[540px]">
          <table className="w-full text-xs text-center border-collapse">
            <thead className="sticky top-0 z-10">
              <tr className="bg-[#0A683B] text-white font-bold">
                <th className="py-2.5 px-2">م</th>
                <th className="py-2.5 px-4 text-right">اسم الفرع المعتمد</th>
                <th className="py-2.5 px-3">ترتيب العرض في التقارير</th>
                <th className="py-2.5 px-3">عدد السائقين النشطين بالفرع</th>
              </tr>
            </thead>
            <tbody>
              {branches.map((b, idx) => (
                <tr
                  key={b.name}
                  onClick={() => handleSelectRow(b)}
                  className={`border-b border-[#DCE5DF] cursor-pointer transition ${
                    editingOldName === b.name
                      ? 'bg-[#0A683B] text-white'
                      : idx % 2 === 0
                        ? 'bg-white hover:bg-[#F4F8F5]'
                        : 'bg-[#F8FAF9] hover:bg-[#E8F6EF]'
                  }`}
                >
                  <td className="py-2.5 px-2 tabular-nums">{idx + 1}</td>
                  <td className="py-2.5 px-4 text-right font-bold">{b.name}</td>
                  <td className="py-2.5 px-3 tabular-nums">{b.sortOrder}</td>
                  <td className="py-2.5 px-3 tabular-nums">
                    {driverCountsByBranch[b.name] ?? 0}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
