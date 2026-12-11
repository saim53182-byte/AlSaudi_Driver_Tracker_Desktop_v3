import React, { useEffect, useState } from 'react';
import { Driver, VehicleType } from '../types/tracker';

interface DriversTabProps {
  drivers: Driver[];
  branchNames: string[];
  onSaveDriver: (
    code: string,
    branch: string,
    name: string,
    vehicle: VehicleType
  ) => void;
  onDeleteDriver: (driver: Driver) => void;
}

export const DriversTab: React.FC<DriversTabProps> = ({
  drivers,
  branchNames,
  onSaveDriver,
  onDeleteDriver,
}) => {
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [branch, setBranch] = useState(branchNames[0] ?? '');
  const [vehicle, setVehicle] = useState<VehicleType>('سيارة');
  const [selectedCode, setSelectedCode] = useState<string | null>(null);

  useEffect(() => {
    if (branchNames.length > 0 && !branchNames.includes(branch)) {
      setBranch(branchNames[0]);
    }
  }, [branchNames, branch]);

  const handleSelectRow = (drv: Driver) => {
    setSelectedCode(drv.code);
    setCode(drv.code);
    setName(drv.name);
    setBranch(drv.branch);
    setVehicle(drv.vehicle);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveDriver(code, branch, name, vehicle);
  };

  const selectedDriver = drivers.find((d) => d.code === selectedCode) ?? null;

  return (
    <div className="space-y-3">
      {/* Form */}
      <form
        onSubmit={handleSubmit}
        className="bg-white border border-[#DCE5DF] rounded-md p-4 space-y-3"
      >
        <div className="text-xs font-bold text-[#0A683B]">
          إضافة سائق جديد أو تعديل / نقل سائق حالي
        </div>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="flex flex-wrap items-end gap-3">
            <div>
              <label className="block text-[11px] font-bold text-[#1F2421] mb-1">
                الكود (مثل em-0195):
              </label>
              <input
                type="text"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="em-0195"
                className="border border-[#DCE5DF] rounded px-3 py-1.5 text-xs text-center w-32 focus:outline-none focus:border-[#0E8A4E] font-mono"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-[#1F2421] mb-1">
                اسم السائق:
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="الاسم الكامل"
                className="border border-[#DCE5DF] rounded px-3 py-1.5 text-xs text-right w-52 focus:outline-none focus:border-[#0E8A4E]"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-[#1F2421] mb-1">
                الفرع:
              </label>
              <select
                value={branch}
                onChange={(e) => setBranch(e.target.value)}
                className="border border-[#DCE5DF] rounded px-3 py-1.5 text-xs bg-white w-36 focus:outline-none focus:border-[#0E8A4E]"
              >
                {branchNames.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-[#1F2421] mb-1">
                نوع المركبة:
              </label>
              <select
                value={vehicle}
                onChange={(e) => setVehicle(e.target.value as VehicleType)}
                className="border border-[#DCE5DF] rounded px-3 py-1.5 text-xs bg-white w-32 focus:outline-none focus:border-[#0E8A4E]"
              >
                <option value="سيارة">سيارة</option>
                <option value="دراجة نارية">دراجة نارية</option>
              </select>
            </div>

            <button
              type="submit"
              className="bg-[#0E8A4E] hover:bg-[#0A683B] text-white text-xs font-bold px-4 py-2 rounded transition cursor-pointer"
            >
              حفظ السائق
            </button>
          </div>

          <button
            type="button"
            disabled={!selectedDriver}
            onClick={() => selectedDriver && onDeleteDriver(selectedDriver)}
            className="bg-[#B91C1C] hover:bg-[#991B1B] disabled:opacity-40 text-white text-xs font-bold px-4 py-2 rounded transition cursor-pointer"
          >
            حذف / أرشفة السائق المحدد
          </button>
        </div>
      </form>

      {/* Drivers Table */}
      <div className="bg-white border border-[#DCE5DF] rounded-md overflow-hidden">
        <div className="overflow-x-auto max-h-[580px]">
          <table className="w-full text-xs text-center border-collapse">
            <thead className="sticky top-0 z-10">
              <tr className="bg-[#0A683B] text-white font-bold">
                <th className="py-2.5 px-2">م</th>
                <th className="py-2.5 px-3">الكود</th>
                <th className="py-2.5 px-3">الفرع</th>
                <th className="py-2.5 px-4 text-right">اسم السائق المعتمد</th>
                <th className="py-2.5 px-3">نوع المركبة</th>
              </tr>
            </thead>
            <tbody>
              {drivers.map((drv, idx) => (
                <tr
                  key={drv.code}
                  onClick={() => handleSelectRow(drv)}
                  className={`border-b border-[#DCE5DF] cursor-pointer transition ${
                    selectedCode === drv.code
                      ? 'bg-[#0A683B] text-white'
                      : idx % 2 === 0
                        ? 'bg-white hover:bg-[#F4F8F5]'
                        : 'bg-[#F8FAF9] hover:bg-[#E8F6EF]'
                  }`}
                >
                  <td className="py-2 px-2 tabular-nums">{idx + 1}</td>
                  <td className="py-2 px-3 font-mono text-[11px]">{drv.code}</td>
                  <td className="py-2 px-3">{drv.branch}</td>
                  <td className="py-2 px-4 text-right font-semibold">{drv.name}</td>
                  <td className="py-2 px-3">{drv.vehicle}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
