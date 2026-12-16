import { ComputedBranchSummary, ComputedDriverRow } from '../types/tracker';
import logoDataUrl from '../assets/alsaudilogo.png?inline';

export interface RenderedChartImage {
  buffer: ArrayBuffer;
  width: number;
  height: number;
}

function canvasToBuffer(canvas: HTMLCanvasElement): Promise<ArrayBuffer> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (!blob) {
        reject(new Error('تعذر تحويل الرسم البياني إلى صورة.'));
        return;
      }
      blob.arrayBuffer().then(resolve, reject);
    }, 'image/png');
  });
}

function niceMax(value: number): number {
  if (value <= 0) return 100;
  const magnitude = Math.pow(10, Math.floor(Math.log10(value)));
  const norm = value / magnitude;
  if (norm <= 1) return magnitude;
  if (norm <= 2) return 2 * magnitude;
  if (norm <= 5) return 5 * magnitude;
  return 10 * magnitude;
}

export async function renderBranchChartPng(
  branches: ComputedBranchSummary[]
): Promise<RenderedChartImage> {
  const width = 940;
  const height = 450;
  const scale = 2;

  const canvas = document.createElement('canvas');
  canvas.width = width * scale;
  canvas.height = height * scale;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable');

  ctx.scale(scale, scale);

  // Background & border
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, width, height);
  ctx.strokeStyle = '#DCE5DF';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(1, 1, width - 2, height - 2);

  // Header strip
  ctx.fillStyle = '#0A3B2A';
  ctx.fillRect(0, 0, width, 46);
  ctx.fillStyle = '#C7A34B';
  ctx.fillRect(0, 44, width, 3);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 16px Tahoma, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('المستهدف والطلبات الفعلية حسب الفرع', width / 2, 23);

  // Legend
  const legendY = 66;
  ctx.font = 'bold 12px Tahoma, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillStyle = '#C7A34B';
  ctx.fillRect(width - 140, legendY - 6, 14, 12);
  ctx.fillStyle = '#1F2421';
  ctx.fillText('المستهدف الشهري', width - 148, legendY);

  ctx.fillStyle = '#0E8A4E';
  ctx.fillRect(width - 290, legendY - 6, 14, 12);
  ctx.fillStyle = '#1F2421';
  ctx.fillText('الطلبات الفعلية', width - 298, legendY);

  if (branches.length === 0) {
    ctx.fillStyle = '#64746A';
    ctx.font = '14px Tahoma, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('لا توجد بيانات فروع للعرض', width / 2, height / 2);
    return { buffer: await canvasToBuffer(canvas), width, height };
  }

  const padLeft = 72;
  const padRight = 32;
  const padTop = 94;
  const padBottom = 64;
  const chartW = width - padLeft - padRight;
  const chartH = height - padTop - padBottom;

  const rawMax = Math.max(
    10,
    ...branches.map((b) => Math.max(b.target, b.total))
  );
  const maxVal = niceMax(rawMax * 1.1);

  // Gridlines & Y-axis ticks
  const ticks = 5;
  ctx.font = '11px Tahoma, sans-serif';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  for (let i = 0; i <= ticks; i++) {
    const ratio = i / ticks;
    const y = padTop + chartH - ratio * chartH;
    const tickVal = Math.round(ratio * maxVal);

    ctx.strokeStyle = i === 0 ? '#94A3B8' : '#E2E8F0';
    ctx.lineWidth = i === 0 ? 1.5 : 1;
    ctx.beginPath();
    ctx.moveTo(padLeft, y);
    ctx.lineTo(padLeft + chartW, y);
    ctx.stroke();

    ctx.fillStyle = '#475569';
    ctx.fillText(tickVal.toLocaleString('en-US'), padLeft - 8, y);
  }

  // Draw branches from right to left (RTL)
  const groupW = chartW / branches.length;
  const barW = Math.min(34, Math.max(12, groupW * 0.28));
  const gap = Math.min(8, Math.max(3, groupW * 0.06));

  branches.forEach((b, idx) => {
    const centerX = padLeft + chartW - (idx + 0.5) * groupW;
    const targetH = (b.target / maxVal) * chartH;
    const actualH = (b.total / maxVal) * chartH;

    // Target bar (right bar of pair)
    const targetX = centerX + gap / 2;
    const targetY = padTop + chartH - targetH;
    ctx.fillStyle = '#C7A34B';
    ctx.fillRect(targetX, targetY, barW, targetH);

    // Actual bar (left bar of pair)
    const actualX = centerX - gap / 2 - barW;
    const actualY = padTop + chartH - actualH;
    ctx.fillStyle = '#0E8A4E';
    ctx.fillRect(actualX, actualY, barW, actualH);

    // Value labels above bars
    ctx.font = 'bold 10px Tahoma, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillStyle = '#927022';
    ctx.fillText(b.target.toLocaleString('en-US'), targetX + barW / 2, targetY - 3);

    ctx.fillStyle = '#0A3B2A';
    ctx.fillText(b.total.toLocaleString('en-US'), actualX + barW / 2, actualY - 3);

    // Branch name below axis
    ctx.fillStyle = '#111315';
    ctx.font = 'bold 12px Tahoma, sans-serif';
    ctx.textBaseline = 'top';
    ctx.fillText(b.branch, centerX, padTop + chartH + 10);

    // Achievement % below branch name
    ctx.fillStyle = '#0A683B';
    ctx.font = '10px Tahoma, sans-serif';
    ctx.fillText(`${(b.achievement * 100).toFixed(1)}%`, centerX, padTop + chartH + 28);
  });

  return {
    buffer: await canvasToBuffer(canvas),
    width,
    height,
  };
}

export async function renderDriverChartPng(
  drivers: ComputedDriverRow[],
  titleSuffix = ''
): Promise<RenderedChartImage> {
  const rowHeight = 28;
  const headerH = 92;
  const footerH = 44;
  const width = 940;
  const height = Math.max(420, headerH + drivers.length * rowHeight + footerH);
  const scale = 2;

  const canvas = document.createElement('canvas');
  canvas.width = width * scale;
  canvas.height = height * scale;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable');

  ctx.scale(scale, scale);

  // Background & border
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, width, height);
  ctx.strokeStyle = '#DCE5DF';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(1, 1, width - 2, height - 2);

  // Header strip
  ctx.fillStyle = '#0A3B2A';
  ctx.fillRect(0, 0, width, 46);
  ctx.fillStyle = '#C7A34B';
  ctx.fillRect(0, 44, width, 3);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 16px Tahoma, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`أداء السائقين مقابل المستهدف الشهري${titleSuffix}`, width / 2, 23);

  // Legend
  const legendY = 66;
  ctx.font = 'bold 12px Tahoma, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillStyle = '#C7A34B';
  ctx.fillRect(width - 140, legendY - 6, 14, 12);
  ctx.fillStyle = '#1F2421';
  ctx.fillText('المستهدف الشهري', width - 148, legendY);

  ctx.fillStyle = '#0E8A4E';
  ctx.fillRect(width - 290, legendY - 6, 14, 12);
  ctx.fillStyle = '#1F2421';
  ctx.fillText('الطلبات الفعلية', width - 298, legendY);

  if (drivers.length === 0) {
    ctx.fillStyle = '#64746A';
    ctx.font = '14px Tahoma, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('لا توجد بيانات سائقين للعرض', width / 2, height / 2);
    return { buffer: await canvasToBuffer(canvas), width, height };
  }

  const padLeft = 64;
  const padRight = 230; // Space for driver name & code on right (RTL)
  const chartW = width - padLeft - padRight;
  const chartH = drivers.length * rowHeight;

  const rawMax = Math.max(
    10,
    ...drivers.map((d) => Math.max(d.target, d.total))
  );
  const maxVal = niceMax(rawMax * 1.12);

  // Vertical gridlines (drawn RTL: 0 on right, maxVal on left)
  const ticks = 5;
  ctx.font = '10px Tahoma, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  for (let i = 0; i <= ticks; i++) {
    const ratio = i / ticks;
    const x = padLeft + chartW - ratio * chartW;
    const tickVal = Math.round(ratio * maxVal);

    ctx.strokeStyle = i === 0 ? '#94A3B8' : '#E2E8F0';
    ctx.lineWidth = i === 0 ? 1.5 : 1;
    ctx.beginPath();
    ctx.moveTo(x, headerH);
    ctx.lineTo(x, headerH + chartH);
    ctx.stroke();

    ctx.fillStyle = '#475569';
    ctx.fillText(tickVal.toLocaleString('en-US'), x, headerH + chartH + 8);
  }

  const axisRight = padLeft + chartW;
  const singleBarH = 9;

  drivers.forEach((drv, idx) => {
    const rowTop = headerH + idx * rowHeight;
    if (idx % 2 === 0) {
      ctx.fillStyle = '#F8FAF9';
      ctx.fillRect(padLeft, rowTop, chartW, rowHeight);
    }

    // Driver label on right
    ctx.fillStyle = '#111315';
    ctx.font = '11px Tahoma, sans-serif';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    const label = `${drv.name} (${drv.code})`;
    ctx.fillText(label, width - 14, rowTop + rowHeight / 2, padRight - 22);

    // Target horizontal bar (top bar in row)
    const targetW = (drv.target / maxVal) * chartW;
    ctx.fillStyle = '#C7A34B';
    ctx.fillRect(axisRight - targetW, rowTop + 4, targetW, singleBarH);

    // Actual horizontal bar (bottom bar in row)
    const actualW = (drv.total / maxVal) * chartW;
    ctx.fillStyle = '#0E8A4E';
    ctx.fillRect(axisRight - actualW, rowTop + 4 + singleBarH + 2, actualW, singleBarH);

    // Numeric label to the left of the longer bar
    const maxBarW = Math.max(targetW, actualW);
    ctx.fillStyle = '#1F2421';
    ctx.font = 'bold 10px Tahoma, sans-serif';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      `${drv.total} / ${drv.target}`,
      axisRight - maxBarW - 6,
      rowTop + rowHeight / 2
    );
  });

  return {
    buffer: await canvasToBuffer(canvas),
    width,
    height,
  };
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(new Error('تعذر قراءة ملف الشعار.'));
    reader.readAsDataURL(blob);
  });
}

export async function loadLogoPngBuffer(): Promise<ArrayBuffer | null> {
  try {
    const res = await fetch(logoDataUrl.startsWith('data:') ? logoDataUrl : '/alsaudilogo.png');
    if (!res.ok) return null;
    return await res.arrayBuffer();
  } catch {
    return null;
  }
}

export async function loadLogoBase64(): Promise<string | null> {
  if (logoDataUrl && logoDataUrl.startsWith('data:image/')) {
    return logoDataUrl;
  }
  try {
    const res = await fetch('/alsaudilogo.png');
    if (!res.ok) return null;
    const blob = await res.blob();
    const dataUrl = await blobToDataUrl(blob);
    return dataUrl.startsWith('data:image/') ? dataUrl : null;
  } catch {
    return null;
  }
}

export function loadImageFromUrl(url: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    if (/^https?:\/\//i.test(url) && !url.startsWith(window.location.origin)) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = async () => {
      try {
        if (typeof img.decode === 'function') {
          await img.decode();
        }
      } catch {
        // Ignore decode warning if image dimensions are already available
      }
      resolve(img.naturalWidth > 0 ? img : null);
    };
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

export async function loadLogoImage(): Promise<HTMLImageElement | null> {
  const dataUrl = await loadLogoBase64();
  if (dataUrl) {
    const fromData = await loadImageFromUrl(dataUrl);
    if (fromData) return fromData;
  }
  return loadImageFromUrl('/alsaudilogo.png');
}

export function pngBufferToImage(buffer: ArrayBuffer): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const blob = new Blob([buffer], { type: 'image/png' });
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('تعذر تحميل صورة الرسم البياني.'));
    };
    img.src = url;
  });
}

