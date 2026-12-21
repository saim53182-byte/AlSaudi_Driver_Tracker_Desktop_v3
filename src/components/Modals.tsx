import React, { useEffect, useState } from 'react';
import { ARABIC_MONTHS } from '../data/seedData';
import { ComputedBranchSummary, ComputedDriverRow, MonthlyReportSettings } from '../types/tracker';

function useEscapeClose(onClose: () => void) {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);
}

interface DriverNoteModalProps {
  driver: ComputedDriverRow;
  onClose: () => void;
  onSave: (note: string) => void;
}

export const DriverNoteModal: React.FC<DriverNoteModalProps> = ({
  driver,
  onClose,
  onSave,
}) => {
  const [note, setNote] = useState(driver.note);
  useEscapeClose(onClose);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave(note.trim());
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <form
        onSubmit={handleSubmit}
        className="bg-white border border-[#DCE5DF] rounded-md shadow-xl w-full max-w-lg p-5 space-y-4"
      >
        <div className="flex items-center justify-between border-b border-[#DCE5DF] pb-2">
          <h3 className="text-sm font-bold text-[#0A683B]">
            ملاحظة السائق: {driver.name} ({driver.code})
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="text-xs font-bold text-[#64746A] hover:text-[#111315] cursor-pointer"
          >
            إغلاق
          </button>
        </div>

        <input
          type="text"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          dir="auto"
          autoFocus
          placeholder="أدخل ملاحظة المتابعة لهذا الشهر..."
          className="w-full border border-[#DCE5DF] rounded px-3 py-2 text-xs focus:outline-none focus:border-[#0E8A4E]"
        />

        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="bg-[#E2E8F0] hover:bg-[#CBD5E1] text-[#111315] text-xs font-bold px-4 py-2 rounded cursor-pointer"
          >
            إلغاء
          </button>
          <button
            type="submit"
            className="bg-[#0E8A4E] hover:bg-[#0A683B] text-white text-xs font-bold px-4 py-2 rounded cursor-pointer"
          >
            حفظ الملاحظة
          </button>
        </div>
      </form>
    </div>
  );
};

interface BranchVisitModalProps {
  branch: ComputedBranchSummary;
  defaultVisit: string;
  onClose: () => void;
  onSave: (visitDate: string) => void;
}

export const BranchVisitModal: React.FC<BranchVisitModalProps> = ({
  branch,
  defaultVisit,
  onClose,
  onSave,
}) => {
  const [visitDate, setVisitDate] = useState(branch.visit ?? defaultVisit);
  useEscapeClose(onClose);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave(visitDate);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <form
        onSubmit={handleSubmit}
        className="bg-white border border-[#DCE5DF] rounded-md shadow-xl w-full max-w-sm p-5 space-y-4"
      >
        <div className="flex items-center justify-between border-b border-[#DCE5DF] pb-2">
          <h3 className="text-sm font-bold text-[#0A683B]">
            تعديل تاريخ زيارة فرع {branch.branch}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="text-xs font-bold text-[#64746A] hover:text-[#111315] cursor-pointer"
          >
            إغلاق
          </button>
        </div>

        <div>
          <label className="block text-xs font-bold text-[#1F2421] mb-1.5">
            تاريخ الزيارة (YYYY-MM-DD):
          </label>
          <input
            type="date"
            value={visitDate}
            onChange={(e) => setVisitDate(e.target.value)}
            autoFocus
            className="w-full border border-[#DCE5DF] rounded px-3 py-2 text-xs font-bold text-center focus:outline-none focus:border-[#0E8A4E]"
          />
        </div>

        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="bg-[#E2E8F0] hover:bg-[#CBD5E1] text-[#111315] text-xs font-bold px-4 py-2 rounded cursor-pointer"
          >
            إلغاء
          </button>
          <button
            type="submit"
            className="bg-[#0E8A4E] hover:bg-[#0A683B] text-white text-xs font-bold px-4 py-2 rounded cursor-pointer"
          >
            حفظ وتحديث موعد المتابعة
          </button>
        </div>
      </form>
    </div>
  );
};

interface ReportSettingsModalProps {
  settings: MonthlyReportSettings;
  onClose: () => void;
  onSave: (next: MonthlyReportSettings) => void;
}

export const ReportSettingsModal: React.FC<ReportSettingsModalProps> = ({
  settings,
  onClose,
  onSave,
}) => {
  const [recipient, setRecipient] = useState(settings.recipient);
  const [preparer, setPreparer] = useState(settings.preparer);
  const [observations, setObservations] = useState(settings.observations);
  const [recommendations, setRecommendations] = useState(settings.recommendations);
  useEscapeClose(onClose);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave({
      ...settings,
      recipient: recipient.trim(),
      preparer: preparer.trim(),
      observations: observations.trim(),
      recommendations: recommendations.trim(),
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <form
        onSubmit={handleSubmit}
        className="bg-white border border-[#DCE5DF] rounded-md shadow-xl w-full max-w-2xl p-5 space-y-4 max-h-[90vh] overflow-y-auto"
      >
        <div className="flex items-center justify-between border-b border-[#DCE5DF] pb-2">
          <h3 className="text-base font-bold text-[#0A683B]">
            إعدادات تقرير {ARABIC_MONTHS[settings.month]} {settings.year}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="text-xs font-bold text-[#64746A] hover:text-[#111315] cursor-pointer"
          >
            إغلاق
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold text-[#1F2421] mb-1">موجّه إلى:</label>
            <input
              type="text"
              value={recipient}
              onChange={(e) => setRecipient(e.target.value)}
              dir="auto"
              autoFocus
              placeholder="مدير إدارة التوصيل والتشغيل"
              className="w-full border border-[#DCE5DF] rounded px-3 py-2 text-xs focus:outline-none focus:border-[#0E8A4E]"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#1F2421] mb-1">إعداد التقرير:</label>
            <input
              type="text"
              value={preparer}
              onChange={(e) => setPreparer(e.target.value)}
              dir="auto"
              placeholder="اسم معد التقرير"
              className="w-full border border-[#DCE5DF] rounded px-3 py-2 text-xs focus:outline-none focus:border-[#0E8A4E]"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold text-[#1F2421] mb-1">
            الملاحظات الميدانية العامة والتحديات التشغيلية:
          </label>
          <textarea
            rows={5}
            value={observations}
            onChange={(e) => setObservations(e.target.value)}
            dir="auto"
            className="w-full border border-[#DCE5DF] rounded px-3 py-2 text-xs focus:outline-none focus:border-[#0E8A4E]"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-[#1F2421] mb-1">
            التوصيات المقترحة للشهر التالي:
          </label>
          <textarea
            rows={5}
            value={recommendations}
            onChange={(e) => setRecommendations(e.target.value)}
            dir="auto"
            className="w-full border border-[#DCE5DF] rounded px-3 py-2 text-xs focus:outline-none focus:border-[#0E8A4E]"
          />
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="bg-[#E2E8F0] hover:bg-[#CBD5E1] text-[#111315] text-xs font-bold px-4 py-2 rounded cursor-pointer"
          >
            إلغاء
          </button>
          <button
            type="submit"
            className="bg-[#0E8A4E] hover:bg-[#0A683B] text-white text-xs font-bold px-5 py-2 rounded cursor-pointer"
          >
            حفظ إعدادات الشهر
          </button>
        </div>
      </form>
    </div>
  );
};

interface ConfirmModalProps {
  title: string;
  message: string;
  onCancel: () => void;
  onConfirm: () => void;
}

export const ConfirmModal: React.FC<ConfirmModalProps> = ({
  title,
  message,
  onCancel,
  onConfirm,
}) => {
  useEscapeClose(onCancel);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="bg-white border border-[#DCE5DF] rounded-md shadow-xl w-full max-w-md p-5 space-y-4">
        <h3 className="text-sm font-bold text-[#B91C1C]">{title}</h3>
        <p className="text-xs text-[#1F2421] whitespace-pre-line leading-relaxed">{message}</p>
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="bg-[#E2E8F0] hover:bg-[#CBD5E1] text-[#111315] text-xs font-bold px-4 py-2 rounded cursor-pointer"
          >
            إلغاء
          </button>
          <button
            type="button"
            autoFocus
            onClick={onConfirm}
            className="bg-[#B91C1C] hover:bg-[#991B1B] text-white text-xs font-bold px-4 py-2 rounded cursor-pointer"
          >
            تأكيد
          </button>
        </div>
      </div>
    </div>
  );
};
