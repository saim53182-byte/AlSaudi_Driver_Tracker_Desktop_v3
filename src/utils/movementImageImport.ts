import { Driver } from '../types/tracker';

export type MovementBranchSource = 'header' | 'drivers' | 'location' | 'fallback';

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
  branchSource: MovementBranchSource;
  date: string;
  dateFound: boolean;
  entries: ExtractedMovementDraftRow[];
}

function normalizeArabicText(value: string): string {
  return value
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '') // Strip diacritics & tatweel
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

function compactArabicName(value: string): string {
  return normalizeArabicText(value).replace(/\s+/g, '');
}

function matchOfficialBranch(rawBranch: string, branches: string[]): string | null {
  const cleaned = normalizeArabicText(rawBranch).replace(/^فرع\s+/, '').trim();
  if (!cleaned) return null;
  for (const b of branches) {
    const nb = normalizeArabicText(b);
    if (nb === cleaned) return b;
  }
  const strippedCleaned = cleaned.replace(/^ال/, '');
  for (const b of branches) {
    const nb = normalizeArabicText(b).replace(/^ال/, '');
    if (nb && nb === strippedCleaned) return b;
  }
  for (const b of branches) {
    const nb = normalizeArabicText(b);
    if (nb.length >= 3 && (cleaned.includes(nb) || nb.includes(cleaned))) {
      return b;
    }
  }
  return null;
}

function findUnambiguousDriverByName(
  rawName: string,
  candidates: Driver[]
): Driver | null {
  const norm = normalizeArabicText(rawName);
  const compact = compactArabicName(rawName);
  if (compact.length < 3) return null;

  // 1) Exact normalized full-name match
  const exactMatches = candidates.filter((d) => compactArabicName(d.name) === compact);
  if (exactMatches.length === 1) return exactMatches[0];
  if (exactMatches.length > 1) return null;

  // 2) Multi-word compact containment (e.g., "عبد الباسط" -> "عبد الباسط الشميري", "عبد العليم" -> "عبد العليم العربي")
  const containsMatches = candidates.filter((d) => {
    const dCompact = compactArabicName(d.name);
    return dCompact.includes(compact);
  });
  if (containsMatches.length === 1) return containsMatches[0];

  // 3) Single token match (e.g., "وسيم", "مهند", "ماجد", "العربي")
  const rawTokens = norm.split(' ').filter((t) => t.length >= 3);
  if (rawTokens.length === 1) {
    const token = rawTokens[0];
    const tokenNoAl = token.replace(/^ال/, '');
    const tokenMatches = candidates.filter((d) => {
      const dTokens = normalizeArabicText(d.name).split(' ');
      return dTokens.some(
        (dt) => dt === token || (tokenNoAl.length >= 3 && dt.replace(/^ال/, '') === tokenNoAl)
      );
    });
    if (tokenMatches.length === 1) return tokenMatches[0];
  }

  return null;
}

function inferBranchFromDrivers(
  entries: ExtractedMovementDraftRow[],
  drivers: Driver[],
  branches: string[]
): string | null {
  const branchSet = new Set(branches);
  const driversByCode = new Map(drivers.map((d) => [d.code.toLowerCase(), d]));
  const counts = new Map<string, number>();

  const addVote = (branch: string, weight: number) => {
    if (!branchSet.has(branch)) return;
    counts.set(branch, (counts.get(branch) ?? 0) + weight);
  };

  for (const row of entries) {
    const code = row.driverCode.toLowerCase();
    const matchedByCode = code ? driversByCode.get(code) : undefined;
    if (matchedByCode) {
      addVote(matchedByCode.branch, 2);
      continue;
    }
    if (row.driverName.trim()) {
      const matchedByName = findUnambiguousDriverByName(row.driverName, drivers);
      if (matchedByName) {
        addVote(matchedByName.branch, 1);
      }
    }
  }

  let bestBranch: string | null = null;
  let bestScore = 0;
  let secondScore = 0;

  for (const [b, score] of counts.entries()) {
    if (score > bestScore) {
      secondScore = bestScore;
      bestScore = score;
      bestBranch = b;
    } else if (score > secondScore) {
      secondScore = score;
    }
  }

  if (bestBranch && bestScore > 0 && bestScore > secondScore) {
    return bestBranch;
  }
  return null;
}

function inferBranchFromLocations(
  entries: ExtractedMovementDraftRow[],
  branches: string[]
): string | null {
  const counts = new Map<string, number>();
  for (const row of entries) {
    const loc = normalizeArabicText(row.location);
    if (!loc) continue;
    for (const b of branches) {
      const nb = normalizeArabicText(b);
      if (nb.length >= 3 && loc.includes(nb)) {
        counts.set(b, (counts.get(b) ?? 0) + 1);
      }
    }
  }

  let bestBranch: string | null = null;
  let bestCount = 0;
  let secondCount = 0;
  for (const [b, count] of counts.entries()) {
    if (count > bestCount) {
      secondCount = bestCount;
      bestCount = count;
      bestBranch = b;
    } else if (count > secondCount) {
      secondCount = count;
    }
  }

  if (bestBranch && bestCount >= 2 && bestCount > secondCount) {
    return bestBranch;
  }
  return null;
}

/**
 * When multiple movement log sheets are uploaded together (e.g., page 1 & page 2 of the same day),
 * propagate any confidently detected branch or written date to sibling sheets that lacked one.
 */
export function applyBatchBranchAndDateConsistency(
  sheets: ExtractedMovementSheet[]
): ExtractedMovementSheet[] {
  if (sheets.length <= 1) return sheets;

  // Determine a dominant confidently detected branch if any sheet lacked a header/driver branch
  const branchVotes = new Map<string, number>();
  for (const s of sheets) {
    if (s.branchSource === 'header' || s.branchSource === 'drivers') {
      const weight = s.branchSource === 'header' ? 3 : 2;
      branchVotes.set(s.branch, (branchVotes.get(s.branch) ?? 0) + weight);
    }
  }
  let dominantBranch = '';
  let maxVote = 0;
  for (const [b, v] of branchVotes.entries()) {
    if (v > maxVote) {
      maxVote = v;
      dominantBranch = b;
    }
  }

  // If exactly one written date exists across the batch, share it with sheets without a written date
  const writtenDates = Array.from(new Set(sheets.filter((s) => s.dateFound && s.date).map((s) => s.date)));
  const sharedDate = writtenDates.length === 1 ? writtenDates[0] : '';

  return sheets.map((s) => ({
    ...s,
    branch: s.branchSource === 'fallback' && dominantBranch ? dominantBranch : s.branch,
    date: !s.dateFound && sharedDate ? sharedDate : s.date,
  }));
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(new Error(`تعذر قراءة الملف: ${file.name}`));
    reader.readAsDataURL(file);
  });
}

export class MovementServerUnreachableError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'MovementServerUnreachableError';
  }
}

async function isLocalServerReachable(): Promise<boolean> {
  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), 2500);
  try {
    const res = await fetch('/api/system/status', {
      cache: 'no-store',
      signal: controller.signal,
    });
    return res.ok;
  } catch {
    return false;
  } finally {
    window.clearTimeout(timeoutId);
  }
}

async function prepareImagePayload(
  file: File
): Promise<{ base64: string; mimeType: string; previewUrl: string }> {
  const dataUrl = await readFileAsDataUrl(file);

  // Compress/resize very large phone photos while keeping crisp handwriting legibility
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const maxDim = 1800;
      const w = img.naturalWidth || img.width;
      const h = img.naturalHeight || img.height;
      if (w <= maxDim && h <= maxDim && file.size <= 2_500_000) {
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
      const outUrl = canvas.toDataURL('image/jpeg', 0.86);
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

  let response: Response;
  try {
    response = await fetch('/api/movement-log/extract', {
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
  } catch (err) {
    const serverUp = await isLocalServerReachable();
    if (!serverUp) {
      throw new MovementServerUnreachableError(
        'تعذر الاتصال بخادم البرنامج المحلي (localhost:3000). يبدو أن الخادم توقف في الخلفية — أعد تشغيل البرنامج من أيقونة سطح المكتب أو ملف تشغيل_النظام.bat ثم حاول مجدداً.'
      );
    }
    const detail =
      err instanceof Error && err.message && err.message !== 'Failed to fetch'
        ? ` (${err.message})`
        : '';
    throw new Error(
      `انقطع الاتصال أثناء إرسال الصورة "${file.name}". تأكد أن الصورة بصيغة JPEG أو PNG وبحجم مناسب ثم حاول مجدداً.${detail}`
    );
  }

  const payload = (await response.json().catch(() => ({}))) as {
    error?: string;
    branch?: string;
    branchSource?: 'header' | 'drivers' | 'location' | 'unknown';
    date?: string;
    dateFound?: boolean;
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

  if (response.status === 413) {
    throw new Error(
      payload.error || `حجم الصورة "${file.name}" كبير جداً. يرجى تقليل حجمها والمحاولة مجدداً.`
    );
  }

  if (response.status === 503 || response.status === 401 || response.status === 403) {
    throw new MovementServerUnreachableError(
      payload.error || 'مفتاح خدمة قراءة الصور غير مهيأ أو غير صالح (GEMINI_API_KEY).'
    );
  }

  if (!response.ok) {
    throw new Error(payload.error || `تعذر استخراج البيانات من صورة الورقة (${file.name}).`);
  }

  const driversByCode = new Map(drivers.map((d) => [d.code.toLowerCase(), d]));

  const initialEntries: ExtractedMovementDraftRow[] = (payload.entries ?? []).map((row, idx) => {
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

  // Determine the sheet branch deterministically:
  // 1) Explicit official branch written in the sheet header
  // 2) Majority vote from driver codes / unambiguous Arabic driver names
  // 3) Repeated official branch name inside order locations
  // 4) Any valid branch returned by the model
  // 5) Current selected filter branch (or first branch)
  const matchedModelBranch = payload.branch ? matchOfficialBranch(payload.branch, branches) : null;
  const driverBranch = inferBranchFromDrivers(initialEntries, drivers, branches);
  const locationBranch = inferBranchFromLocations(initialEntries, branches);

  let extractedBranch = '';
  let branchSource: MovementBranchSource = 'fallback';

  if (payload.branchSource === 'header' && matchedModelBranch) {
    extractedBranch = matchedModelBranch;
    branchSource = 'header';
  } else if (driverBranch) {
    extractedBranch = driverBranch;
    branchSource = 'drivers';
  } else if (locationBranch) {
    extractedBranch = locationBranch;
    branchSource = 'location';
  } else if (matchedModelBranch) {
    extractedBranch = matchedModelBranch;
    branchSource =
      payload.branchSource === 'drivers' || payload.branchSource === 'location'
        ? payload.branchSource
        : 'fallback';
  } else if (fallbackBranch !== 'جميع الفروع' && branches.includes(fallbackBranch)) {
    extractedBranch = fallbackBranch;
    branchSource = 'fallback';
  } else {
    extractedBranch = branches[0] ?? '';
    branchSource = 'fallback';
  }

  // After deciding the branch, auto-link any remaining unmatched driver names unambiguously within that branch
  const branchDrivers = drivers.filter((d) => d.branch === extractedBranch);
  const entries = initialEntries.map((row) => {
    if (row.driverCode || !row.driverName.trim()) return row;
    const matchedInBranch = findUnambiguousDriverByName(row.driverName, branchDrivers);
    if (!matchedInBranch) return row;
    return {
      ...row,
      driverCode: matchedInBranch.code,
    };
  });

  const hasValidDate = Boolean(
    payload.dateFound !== false && payload.date && /^\d{4}-\d{2}-\d{2}$/.test(payload.date)
  );
  const extractedDate = hasValidDate ? String(payload.date) : fallbackDate;

  return {
    fileName: file.name,
    previewUrl,
    branch: extractedBranch,
    branchSource,
    date: extractedDate,
    dateFound: hasValidDate,
    entries,
  };
}
