import React, { useMemo, useState } from 'react';
import { Plus, Trash2, X } from 'lucide-react';
import { Driver, DriverMovementLog } from '../types/tracker';
import {
  ExtractedMovementDraftRow,
  ExtractedMovementSheet,
} from '../utils/movementImageImport';

interface MovementImportModalProps {
  sheet: ExtractedMovementSheet;
  branches: string[];
  drivers: Driver[];
  onClose: () => void;
  onConfirmSave: (
    entries: Array<Omit<DriverMovementLog, 'id' | 'createdAt'>>
  ) => void;
}

export const MovementImportModal: React.FC<MovementImportModalProps> = ({
  sheet,
  branches,
  drivers,
  onClose,
  onConfirmSave,
}) => {
  const [branch, setBranch] = useState(sheet.branch);
  const [date, setDate] = useState(sheet.date);
  const [rows, setRows] = useState<ExtractedMovementDraftRow[]>(
    sheet.entries.length > 0
      ? sheet.entries
      : [
          {
            tempId: `empty_${Date.now()}`,
            driverCode: '',
            driverName: '',
            invoiceNumber: '',
            orderTime: '',
            location: '',
            exitTime: '',
            returnTime: '',
            orderStatus: '',
          },
        ]
  );

  const branchDrivers = useMemo(() => {
    const inBranch = drivers.filter((d) => d.branch === branch);
    return inBranch.length > 0 ? inBranch : drivers;
  }, [drivers, branch]);

  const updateRow = (
    tempId: string,
    field: keyof ExtractedMovementDraftRow,
    value: string
  ) => {
    setRows((prev) =>
      prev.map((row) => (row.tempId === tempId ? { ...row, [field]: value } : row))
    );
  };

  const handleLinkDriver = (tempId: string, code: string) => {
    const drv = drivers.find((d) => d.code === code);
    setRows((prev) =>
      prev.map((row) =>
        row.tempId === tempId
          ? {
              ...row,
              driverCode: code,
              driverName: drv ? drv.name : row.driverName,
            }
          : row
      )
    );
  };

  const handleAddRow = () => {
    setRows((prev) => [
      ...prev,
      {
        tempId: `manual_${Date.now()}_${Math.random()}`,
        driverCode: '',
        driverName: '',
        invoiceNumber: '',
        orderTime: '',
        location: '',
        exitTime: '',
        returnTime: '',
        orderStatus: '',
      },
    ]);
  };

  const handleDeleteRow = (tempId: string) => {
    setRows((prev) => prev.filter((r) => r.tempId !== tempId));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const validRows = rows.filter(
      (r) =>
        r.driverName.trim() ||
        r.invoiceNumber.trim() ||
        r.location.trim() ||
        r.orderTime.trim()
    );
    if (validRows.length === 0) return;
    onConfirmSave(
      validRows.map((r) => ({
        date,
        branch,
        driverCode: r.driverCode,
        driverName: r.driverName,
        invoiceNumber: r.invoiceNumber,
        orderTime: r.orderTime,
        location: r.location,
        exitTime: r.exitTime,
        returnTime: r.returnTime,
        orderStatus: r.orderStatus,
        sourceImageName: sheet.fileName,
      }))
    );
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-3">
      <div className="bg-white rounded-lg shadow-2xl w-full max-w-6xl max-h-[92vh] flex flex-col overflow-hidden border border-[#DCE5DF]">
        <div className="bg-[#111315] text-white px-4 py-3 flex items-center justify-between border-b-2 border-[#C7A34B]">
          <div>
            <h3 className="text-sm font-bold">
              مراجعة واعتماد سجل حركة السائقين المستخرج من الصورة
            </h3>
            <p className="text-[11px] text-[#A7F3D0] mt-0.5">
              {sheet.fileName} — يمكنك تعديل أي خانة أو ربط اسم السائق بالكود المعتمد قبل الحفظ
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-white/80 hover:text-white p-1 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-4 space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {/* Image preview */}
            {sheet.previewUrl && (
              <div className="lg:col-span-1 bg-[#F4F7F5] border border-[#DCE5DF] rounded-md p-2 flex flex-col">
                <span className="text-[11px] font-bold text-[#0A683B] mb-1.5">
                  صورة الورقة المرفقة:
                </span>
                <div className="overflow-auto max-h-[420px] rounded border border-[#DCE5DF] bg-white">
                  <img
                    src={sheet.previewUrl}
                    alt="ورقة سجل حركة السائقين"
                    className="w-full h-auto object-contain"
                  />
                </div>
              </div>
            )}

            {/* Extracted form + table */}
            <div
              className={`${
                sheet.previewUrl ? 'lg:col-span-2' : 'lg:col-span-3'
              } space-y-3 min-w-0`}
            >
              <div className="bg-[#E8F6EF] border border-[#0E8A4E]/40 rounded-md p-3 flex flex-wrap items-center gap-4">
                <div className="flex items-center gap-2">
                  <label className="text-xs font-bold">الفرع:</label>
                  <select
                    value={branches.includes(branch) ? branch : '__custom__'}
                    onChange={(e) => {
                      if (e.target.value !== '__custom__') setBranch(e.target.value);
                    }}
                    className="border border-[#DCE5DF] rounded px-2.5 py-1.5 text-xs font-bold bg-white focus:outline-none focus:border-[#0E8A4E]"
                  >
                    {branches.map((b) => (
                      <option key={b} value={b}>
                        {b}
                      </option>
                    ))}
                    {!branches.includes(branch) && (
                      <option value="__custom__">{branch || 'اختر الفرع'}</option>
                    )}
                  </select>
                </div>

                <div className="flex items-center gap-2">
                  <label className="text-xs font-bold">التاريخ:</label>
                  <input
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    required
                    className="border border-[#DCE5DF] rounded px-2.5 py-1.5 text-xs font-bold bg-white focus:outline-none focus:border-[#0E8A4E]"
                  />
                </div>

                <button
                  type="button"
                  onClick={handleAddRow}
                  className="mr-auto bg-[#1F2421] hover:bg-[#111315] text-white text-xs font-bold px-3 py-1.5 rounded inline-flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>إضافة صف</span>
                </button>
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
                    {rows.map((row, idx) => (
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
              className="px-5 py-2 text-xs font-bold rounded bg-[#0E8A4E] hover:bg-[#0A683B] text-white cursor-pointer"
            >
              اعتماد وحفظ في سجل حركة السائقين ({rows.length})
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
