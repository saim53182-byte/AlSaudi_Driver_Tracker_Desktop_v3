import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf.mjs';
import * as pdfjsWorker from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs';

const globalForPdf = globalThis as typeof globalThis & {
  pdfjsWorker?: typeof pdfjsWorker;
};
if (!globalForPdf.pdfjsWorker) {
  globalForPdf.pdfjsWorker = pdfjsWorker;
}

interface TextItemPos {
  str: string;
  x: number;
  y: number;
}

export interface PdfImportResult {
  reportIsoDate: string | null;
  matched: Record<string, number>;
  missingCodes: string[];
  fileCount: number;
}

const CODE_REGEX = /(?<![A-Za-z0-9])em-\d{4}(?!\d)/i;
const DATE_REGEX = /\b(\d{2}-\d{2}-\d{4})\b/g;

function normalizeDigits(text: string): string {
  return text
    .replace(/[\u0660-\u0669]/g, (ch) => String(ch.charCodeAt(0) - 0x0660))
    .replace(/[\u06F0-\u06F9]/g, (ch) => String(ch.charCodeAt(0) - 0x06f0));
}

function parseDdMmYyyyToIso(dateStr: string): string | null {
  const parts = dateStr.split('-').map(Number);
  if (parts.length !== 3) return null;
  const [day, month, year] = parts;
  if (!day || !month || !year) return null;
  const dt = new Date(Date.UTC(year, month - 1, day));
  if (
    dt.getUTCFullYear() !== year ||
    dt.getUTCMonth() !== month - 1 ||
    dt.getUTCDate() !== day
  ) {
    return null;
  }
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function groupItemsByRow(items: TextItemPos[]): TextItemPos[][] {
  const sorted = [...items].sort((a, b) => b.y - a.y || b.x - a.x);
  const rows: Array<{ y: number; items: TextItemPos[] }> = [];

  for (const item of sorted) {
    const existing = rows.find((r) => Math.abs(r.y - item.y) <= 4);
    if (existing) {
      existing.items.push(item);
    } else {
      rows.push({ y: item.y, items: [item] });
    }
  }

  return rows.map((row) => row.items.sort((a, b) => b.x - a.x));
}

function extractReportDateFromRows(rows: TextItemPos[][]): string | null {
  const foundDates = new Set<string>();
  for (const row of rows) {
    const joined = normalizeDigits(row.map((i) => i.str).join(' '));
    const matches = joined.match(DATE_REGEX);
    if (matches) {
      for (const m of matches) {
        foundDates.add(m);
      }
    }
  }
  if (foundDates.size === 1) {
    return Array.from(foundDates)[0];
  }
  return null;
}

function normalizeArabicForMatch(text: string): string {
  return text
    .normalize('NFKC')
    .replace(/[\u064B-\u065F\u0640]/g, '')
    .replace(/[\u06BE\u06C1\u06C0\u06D5\u0629]/g, 'ه')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/\s+/g, '');
}

function isExcludedNonDeliveryRow(row: TextItemPos[]): boolean {
  const normalized = normalizeArabicForMatch(row.map((i) => i.str).join(''));
  return (
    normalized.includes('حجزهاتف') ||
    normalized.includes('طلباتملغاه') ||
    normalized.includes('طلبملغي') ||
    normalized.includes('طلباتملغيه')
  );
}

function extractOrdersFromPageRows(rows: TextItemPos[][]): Record<string, number> {
  const records: Record<string, number> = {};

  for (const row of rows) {
    if (isExcludedNonDeliveryRow(row)) {
      continue;
    }

    // Check if row has an em-XXXX item
    const codeItemIndex = row.findIndex((item) => CODE_REGEX.test(item.str));
    let code: string | null = null;
    let searchItems: TextItemPos[] = [];

    if (codeItemIndex !== -1) {
      const match = row[codeItemIndex].str.match(CODE_REGEX);
      if (match) {
        code = match[0].toLowerCase();
        // Items to the left of the code in RTL table (or after it in sorted right-to-left order)
        searchItems = row.slice(codeItemIndex + 1);
      }
    } else {
      // Fallback: check concatenated row text in case code was split across items
      const rowText = row.map((i) => i.str).join('');
      const match = rowText.match(CODE_REGEX);
      if (match) {
        code = match[0].toLowerCase();
        searchItems = row;
      }
    }

    if (!code) continue;

    // Look for the first standalone integer token (0..150) before any decimal amount column
    let count: number | null = null;
    for (const item of searchItems) {
      const token = normalizeDigits(item.str).trim();
      if (!token) continue;
      if (/^\d+\.\d+$/.test(token)) {
        // Reached the currency total column; stop searching further left
        break;
      }
      if (/^\d{1,3}$/.test(token)) {
        const val = Number.parseInt(token, 10);
        if (val >= 0 && val <= 150) {
          count = val;
          break;
        }
      }
    }

    if (count !== null) {
      records[code] = count;
    }
  }

  return records;
}

export async function importDailyOrdersFromPdfFiles(
  files: FileList,
  activeDriverCodes: string[]
): Promise<PdfImportResult> {
  const activeMap = new Map<string, string>();
  for (const c of activeDriverCodes) {
    activeMap.set(c.toLowerCase(), c);
  }

  const reportDates: Array<string | null> = [];
  const combined: Record<string, number> = {};

  for (const file of Array.from(files)) {
    const buffer = await file.arrayBuffer();
    const loadingTask = pdfjsLib.getDocument({
      data: new Uint8Array(buffer),
      disableWorkerRendering: true,
    });
    const doc = await loadingTask.promise;

    try {
      const allRows: TextItemPos[][] = [];
      const fileRecords: Record<string, number> = {};

      for (let pageNum = 1; pageNum <= doc.numPages; pageNum++) {
        const page = await doc.getPage(pageNum);
        const content = await page.getTextContent();
        const items: TextItemPos[] = [];
        for (const rawItem of content.items) {
          if (typeof rawItem.str === 'string' && rawItem.str.trim().length > 0) {
            items.push({
              str: rawItem.str,
              x: rawItem.transform[4],
              y: rawItem.transform[5],
            });
          }
        }
        const pageRows = groupItemsByRow(items);
        allRows.push(...pageRows);
        const pageRecords = extractOrdersFromPageRows(pageRows);
        Object.assign(fileRecords, pageRecords);
      }

      if (Object.keys(fileRecords).length === 0) {
        throw new Error(`لم يتم العثور على بيانات سائقين في الملف: ${file.name}`);
      }

      reportDates.push(extractReportDateFromRows(allRows));
      for (const [code, count] of Object.entries(fileRecords)) {
        combined[code] = (combined[code] ?? 0) + count;
      }
    } finally {
      await loadingTask.destroy();
    }
  }

  const distinctDates = new Set(reportDates);
  if (distinctDates.size > 1) {
    throw new Error('تواريخ تقارير PDF المختارة غير متطابقة. اختر ملفات اليوم نفسه.');
  }

  const matched: Record<string, number> = {};
  const missingCodes: string[] = [];
  for (const [codeKey, count] of Object.entries(combined)) {
    const activeCode = activeMap.get(codeKey);
    if (activeCode) {
      matched[activeCode] = count;
    } else {
      missingCodes.push(codeKey);
    }
  }

  if (Object.keys(matched).length === 0) {
    throw new Error('لا يطابق أي كود في التقرير السائقين النشطين الحاليين.');
  }

  const rawDate = Array.from(distinctDates)[0];
  const reportIsoDate = rawDate ? parseDdMmYyyyToIso(rawDate) : null;

  return {
    reportIsoDate,
    matched,
    missingCodes,
    fileCount: files.length,
  };
}
