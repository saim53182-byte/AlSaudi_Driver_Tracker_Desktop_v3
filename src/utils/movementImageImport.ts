import { Driver } from '../types/tracker';

export interface ExtractedMovementDraftRow {
  tempId: string;
  driverCode: string;
  driverName: string;
  invoiceNumber: string;
  orderTime: string;
  location: string;
  exitTime: string;
  returnTime: string;
  orderStatus: string;
}

export interface ExtractedMovementSheet {
  fileName: string;
  previewUrl: string;
  branch: string;
  date: string;
  entries: ExtractedMovementDraftRow[];
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(new Error(`تعذر قراءة الملف: ${file.name}`));
    reader.readAsDataURL(file);
  });
}

async function prepareImagePayload(
  file: File
): Promise<{ base64: string; mimeType: string; previewUrl: string }> {
  const dataUrl = await readFileAsDataUrl(file);

  // Compress/resize very large phone photos while keeping crisp handwriting legibility
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const maxDim = 2000;
      const w = img.naturalWidth || img.width;
      const h = img.naturalHeight || img.height;
      if (w <= maxDim && h <= maxDim && file.size <= 3_500_000) {
        const commaIdx = dataUrl.indexOf(',');
        const mimeMatch = /^data:([^;]+);base64,/i.exec(dataUrl);
        resolve({
          base64: commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl,
          mimeType: mimeMatch?.[1] || file.type || 'image/jpeg',
          previewUrl: dataUrl,
        });
        return;
      }

      const scale = Math.min(1, maxDim / Math.max(w, h));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(w * scale);
      canvas.height = Math.round(h * scale);
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        const commaIdx = dataUrl.indexOf(',');
        resolve({
          base64: commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl,
          mimeType: file.type || 'image/jpeg',
          previewUrl: dataUrl,
        });
        return;
      }
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      const outUrl = canvas.toDataURL('image/jpeg', 0.9);
      const commaIdx = outUrl.indexOf(',');
      resolve({
        base64: commaIdx >= 0 ? outUrl.slice(commaIdx + 1) : outUrl,
        mimeType: 'image/jpeg',
        previewUrl: outUrl,
      });
    };
    img.onerror = () => {
      const commaIdx = dataUrl.indexOf(',');
      resolve({
        base64: commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl,
        mimeType: file.type || 'image/jpeg',
        previewUrl: dataUrl,
      });
    };
    img.src = dataUrl;
  });
}

export async function extractMovementSheetFromImage(
  file: File,
  branches: string[],
  drivers: Driver[],
  fallbackBranch: string,
  fallbackDate: string
): Promise<ExtractedMovementSheet> {
  const { base64, mimeType, previewUrl } = await prepareImagePayload(file);

  const response = await fetch('/api/movement-log/extract', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      imageBase64: base64,
      mimeType,
      branches,
      drivers: drivers.map((d) => ({
        code: d.code,
        name: d.name,
        branch: d.branch,
      })),
    }),
  });

  const payload = (await response.json().catch(() => ({}))) as {
    error?: string;
    branch?: string;
    date?: string;
    entries?: Array<{
      driverName?: string;
      matchedDriverCode?: string;
      invoiceNumber?: string;
      orderTime?: string;
      location?: string;
      exitTime?: string;
      returnTime?: string;
      orderStatus?: string;
    }>;
  };

  if (!response.ok) {
    throw new Error(payload.error || 'تعذر استخراج البيانات من صورة الورقة.');
  }

  const driversByCode = new Map(drivers.map((d) => [d.code.toLowerCase(), d]));
  const extractedBranch =
    payload.branch && branches.includes(payload.branch)
      ? payload.branch
      : payload.branch || (fallbackBranch !== 'جميع الفروع' ? fallbackBranch : branches[0] ?? '');

  const extractedDate =
    payload.date && /^\d{4}-\d{2}-\d{2}$/.test(payload.date)
      ? payload.date
      : fallbackDate;

  const entries: ExtractedMovementDraftRow[] = (payload.entries ?? []).map((row, idx) => {
    const code = (row.matchedDriverCode ?? '').toLowerCase();
    const matchedDriver = code ? driversByCode.get(code) : undefined;
    return {
      tempId: `${Date.now()}_${idx}`,
      driverCode: matchedDriver ? matchedDriver.code : '',
      driverName: (row.driverName ?? '').trim() || matchedDriver?.name || '',
      invoiceNumber: (row.invoiceNumber ?? '').trim(),
      orderTime: (row.orderTime ?? '').trim(),
      location: (row.location ?? '').trim(),
      exitTime: (row.exitTime ?? '').trim(),
      returnTime: (row.returnTime ?? '').trim(),
      orderStatus: (row.orderStatus ?? '').trim(),
    };
  });

  return {
    fileName: file.name,
    previewUrl,
    branch: extractedBranch,
    date: extractedDate,
    entries,
  };
}
