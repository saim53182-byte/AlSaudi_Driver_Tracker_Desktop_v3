import { jsPDF } from 'jspdf';
import { TARGET_PER_DAY } from '../data/seedData';
import { MonthlyReportData, TrackerDatabase } from '../types/tracker';
import {
  loadLogoImage,
  pngBufferToImage,
  renderBranchChartPng,
  renderDriverChartPng,
} from './chartImages';
import { calcMovementDurationMinutes, collectMonthData } from './trackerLogic';

const PAGE_W = 1122;
const PAGE_H = 794;
const SCALE = 2;
const MARGIN_X = 28;
const CONTENT_W = PAGE_W - MARGIN_X * 2; // 1066
const CONTENT_TOP = 96;
const MAX_Y = PAGE_H - 42; // 752

const COLORS = {
  darkGreen: '#0A3B2A',
  green: '#0E8A4E',
  greenDark: '#0A683B',
  greenSoft: '#E8F6EF',
  gold: '#C7A34B',
  goldDark: '#927022',
  black: '#111315',
  charcoal: '#1F2421',
  muted: '#46534B',
  white: '#FFFFFF',
  border: '#D6DDD8',
  warnSoft: '#FFFBEB',
  warnText: '#92400E',
  redSoft: '#FEF2F2',
  redText: '#B91C1C',
  pageBg: '#FFFFFF',
};

interface PageSurface {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
}

interface TableColumn {
  label: string;
  width: number;
  align?: 'center' | 'right';
  ltr?: boolean;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function drawText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  options: {
    font?: string;
    color?: string;
    align?: CanvasTextAlign;
    baseline?: CanvasTextBaseline;
    rtl?: boolean;
    maxWidth?: number;
  } = {}
) {
  ctx.save();
  ctx.direction = options.rtl === false ? 'ltr' : 'rtl';
  ctx.font = options.font ?? '11px Tahoma, Arial, sans-serif';
  ctx.fillStyle = options.color ?? COLORS.black;
  ctx.textAlign = options.align ?? 'right';
  ctx.textBaseline = options.baseline ?? 'middle';
  if (options.maxWidth !== undefined) {
    ctx.fillText(text, x, y, options.maxWidth);
  } else {
    ctx.fillText(text, x, y);
  }
  ctx.restore();
}

function wrapArabicLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  font: string
): string[] {
  ctx.save();
  ctx.font = font;
  const paragraphs = (text.trim() || 'لم تُسجل ملاحظات.').split(/\r?\n/);
  const lines: string[] = [];

  for (const para of paragraphs) {
    const trimmed = para.trim();
    if (!trimmed) {
      lines.push('');
      continue;
    }
    const words = trimmed.split(/\s+/);
    let current = '';
    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (ctx.measureText(candidate).width <= maxWidth) {
        current = candidate;
      } else {
        if (current) lines.push(current);
        if (ctx.measureText(word).width <= maxWidth) {
          current = word;
        } else {
          // Break oversized token
          let chunk = '';
          for (const ch of word) {
            if (ctx.measureText(chunk + ch).width <= maxWidth) {
              chunk += ch;
            } else {
              if (chunk) lines.push(chunk);
              chunk = ch;
            }
          }
          current = chunk;
        }
      }
    }
    if (current) lines.push(current);
  }

  ctx.restore();
  return lines.length > 0 ? lines : ['لم تُسجل ملاحظات.'];
}

function createPage(
  report: MonthlyReportData,
  logoImg: HTMLImageElement | null,
  uniqueDriversCount: number,
  reportTitle: string
): PageSurface {
  const canvas = document.createElement('canvas');
  canvas.width = PAGE_W * SCALE;
  canvas.height = PAGE_H * SCALE;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable');

  ctx.scale(SCALE, SCALE);

  // Page white background
  ctx.fillStyle = COLORS.pageBg;
  ctx.fillRect(0, 0, PAGE_W, PAGE_H);

  // Top dark header banner
  ctx.fillStyle = COLORS.black;
  ctx.fillRect(0, 0, PAGE_W, 54);
  ctx.fillStyle = COLORS.gold;
  ctx.fillRect(0, 52, PAGE_W, 3);

  // Company logo inside a clean white rounded badge on right of header
  const badgeW = 102;
  const badgeH = 40;
  if (logoImg) {
    const badgeX = PAGE_W - MARGIN_X - badgeW;
    const badgeY = (52 - badgeH) / 2;

    ctx.fillStyle = COLORS.white;
    drawRoundedRect(ctx, badgeX, badgeY, badgeW, badgeH, 5);
    ctx.fill();

    ctx.strokeStyle = COLORS.gold;
    ctx.lineWidth = 1;
    ctx.stroke();

    const maxInnerW = badgeW - 10;
    const maxInnerH = badgeH - 6;
    const ratio = logoImg.naturalWidth / Math.max(1, logoImg.naturalHeight);
    let drawW = maxInnerW;
    let drawH = drawW / ratio;
    if (drawH > maxInnerH) {
      drawH = maxInnerH;
      drawW = drawH * ratio;
    }

    ctx.drawImage(
      logoImg,
      badgeX + (badgeW - drawW) / 2,
      badgeY + (badgeH - drawH) / 2,
      drawW,
      drawH
    );
  }

  // Main title
  drawText(
    ctx,
    `شركة المطعم السعودي (AL SAUDI) — ${reportTitle} (${report.monthName} ${report.year}م)`,
    logoImg ? PAGE_W - MARGIN_X - badgeW - 14 : PAGE_W - MARGIN_X,
    27,
    {
      font: 'bold 15px Tahoma, Arial, sans-serif',
      color: COLORS.white,
      align: 'right',
      maxWidth: CONTENT_W - (logoImg ? badgeW + 20 : 12),
    }
  );

  // Metadata strip below header
  ctx.fillStyle = COLORS.greenSoft;
  ctx.fillRect(0, 55, PAGE_W, 27);
  ctx.strokeStyle = COLORS.border;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, 82);
  ctx.lineTo(PAGE_W, 82);
  ctx.stroke();

  const recipient = report.settings.recipient || 'مدير إدارة التوصيل والتشغيل';
  const preparer = report.settings.preparer || 'غير محدد';
  const metaRight = `مرفوع إلى: ${recipient}   |   إعداد: ${preparer}   |   النطاق: ${report.branches.length} فروع (${uniqueDriversCount} سائقاً معتمداً)`;
  drawText(ctx, metaRight, PAGE_W - MARGIN_X, 68.5, {
    font: 'bold 10.5px Tahoma, Arial, sans-serif',
    color: COLORS.charcoal,
    align: 'right',
    maxWidth: CONTENT_W - 220,
  });

  drawText(ctx, `الفترة: ${report.start} إلى ${report.end}`, MARGIN_X, 68.5, {
    font: 'bold 10.5px Tahoma, Arial, sans-serif',
    color: COLORS.greenDark,
    align: 'left',
  });

  return { canvas, ctx };
}

function stampFooters(
  pages: PageSurface[],
  report: MonthlyReportData,
  footerLabel: string
) {
  const total = pages.length;
  const nowStr = new Date().toLocaleDateString('en-GB');
  pages.forEach((page, idx) => {
    const { ctx } = page;
    ctx.strokeStyle = COLORS.border;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(MARGIN_X, PAGE_H - 32);
    ctx.lineTo(PAGE_W - MARGIN_X, PAGE_H - 32);
    ctx.stroke();

    drawText(
      ctx,
      `شركة المطعم السعودي (AL SAUDI) • ${footerLabel} ${report.monthName} ${report.year}م • تاريخ الإصدار: ${nowStr}`,
      PAGE_W - MARGIN_X,
      PAGE_H - 18,
      {
        font: '9.5px Tahoma, Arial, sans-serif',
        color: COLORS.muted,
        align: 'right',
      }
    );
    drawText(ctx, `صفحة ${idx + 1} من ${total}`, MARGIN_X, PAGE_H - 18, {
      font: 'bold 9.5px Tahoma, Arial, sans-serif',
      color: COLORS.charcoal,
      align: 'left',
    });
  });
}

function drawSectionBanner(ctx: CanvasRenderingContext2D, y: number, title: string): number {
  const h = 26;
  ctx.fillStyle = COLORS.charcoal;
  ctx.fillRect(MARGIN_X, y, CONTENT_W, h);
  ctx.fillStyle = COLORS.gold;
  ctx.fillRect(PAGE_W - MARGIN_X - 5, y, 5, h);

  drawText(ctx, title, PAGE_W - MARGIN_X - 14, y + h / 2, {
    font: 'bold 11.5px Tahoma, Arial, sans-serif',
    color: COLORS.white,
    align: 'right',
  });
  return y + h;
}

function drawTableHeader(
  ctx: CanvasRenderingContext2D,
  y: number,
  columns: TableColumn[],
  rowH = 30,
  options: { fontSize?: number; highlightIndices?: Set<number>; highlightFill?: string } = {}
): number {
  const fontSize = options.fontSize ?? 9.5;
  let cursorRight = PAGE_W - MARGIN_X;
  columns.forEach((col, idx) => {
    const x = cursorRight - col.width;
    const isHighlighted = options.highlightIndices?.has(idx);
    ctx.fillStyle = isHighlighted ? (options.highlightFill ?? COLORS.redText) : COLORS.darkGreen;
    ctx.fillRect(x, y, col.width, rowH);

    ctx.strokeStyle = COLORS.border;
    ctx.lineWidth = 0.75;
    ctx.strokeRect(x, y, col.width, rowH);

    // Gold bottom rule
    ctx.fillStyle = COLORS.gold;
    ctx.fillRect(x, y + rowH - 2, col.width, 2);

    drawText(ctx, col.label, x + col.width / 2, y + (rowH - 2) / 2, {
      font: `bold ${fontSize}px Tahoma, Arial, sans-serif`,
      color: COLORS.white,
      align: 'center',
      maxWidth: col.width - 4,
    });

    cursorRight = x;
  });
  return y + rowH;
}

function drawTableRow(
  ctx: CanvasRenderingContext2D,
  y: number,
  columns: TableColumn[],
  values: Array<string | number>,
  options: {
    rowH?: number;
    fill?: string;
    textColor?: string;
    bold?: boolean;
    fontSize?: number;
  } = {}
): number {
  const rowH = options.rowH ?? 24;
  const fill = options.fill ?? COLORS.white;
  const textColor = options.textColor ?? COLORS.black;
  const fontSize = options.fontSize ?? 9.5;
  const font = `${options.bold ? 'bold ' : ''}${fontSize}px Tahoma, Arial, sans-serif`;

  let cursorRight = PAGE_W - MARGIN_X;
  columns.forEach((col, idx) => {
    const x = cursorRight - col.width;
    ctx.fillStyle = fill;
    ctx.fillRect(x, y, col.width, rowH);

    ctx.strokeStyle = COLORS.border;
    ctx.lineWidth = 0.75;
    ctx.strokeRect(x, y, col.width, rowH);

    const valText = String(values[idx] ?? '-');
    const hasArabic = /[\u0600-\u06FF]/.test(valText);
    const isRight = col.align === 'right';
    drawText(
      ctx,
      valText,
      isRight ? cursorRight - 7 : x + col.width / 2,
      y + rowH / 2,
      {
        font,
        color: textColor,
        align: isRight ? 'right' : 'center',
        rtl: col.ltr && !hasArabic ? false : true,
        maxWidth: col.width - 10,
      }
    );

    cursorRight = x;
  });

  return y + rowH;
}

function drawKpiRow(
  ctx: CanvasRenderingContext2D,
  y: number,
  report: MonthlyReportData,
  uniqueDriversCount: number
): number {
  const gap = 12;
  const cardW = (CONTENT_W - gap * 4) / 5;
  const cardH = 68;
  const achievement = report.totalTarget ? report.totalOrders / report.totalTarget : 0;
  const achPct = `${(achievement * 100).toFixed(1)}%`;

  const cards = [
    {
      label: `إجمالي طلبات ${report.monthName}`,
      value: report.totalOrders.toLocaleString('en-US'),
      sub: `المتبقي: ${Math.max(0, report.totalTarget - report.totalOrders).toLocaleString('en-US')}`,
      accent: COLORS.green,
      valueColor: COLORS.greenDark,
    },
    {
      label: 'المستهدف الشهري',
      value: report.totalTarget.toLocaleString('en-US'),
      sub: `معيار السائق: ${TARGET_PER_DAY} طلب/يوم`,
      accent: COLORS.gold,
      valueColor: COLORS.black,
    },
    {
      label: 'نسبة تحقيق المستهدف',
      value: achPct,
      sub: achievement >= 1 ? 'محقق للمستهدف' : achievement >= 0.85 ? 'قريب من المستهدف' : 'تحت المستهدف',
      accent: achievement >= 1 ? COLORS.green : achievement >= 0.85 ? COLORS.gold : COLORS.redText,
      valueColor: achievement >= 1 ? COLORS.greenDark : achievement >= 0.85 ? COLORS.goldDark : COLORS.redText,
    },
    {
      label: 'المعدل اليومي الفعلي',
      value: report.companyAverage.toFixed(2),
      sub: 'طلب / سائق يومياً',
      accent: report.companyAverage >= TARGET_PER_DAY ? COLORS.green : COLORS.gold,
      valueColor: COLORS.black,
    },
    {
      label: 'الفروع والسائقون',
      value: `${report.branches.length} فروع`,
      sub: `${uniqueDriversCount} سائقاً معتمداً`,
      accent: COLORS.charcoal,
      valueColor: COLORS.black,
    },
  ];

  // Draw cards RTL: index 0 on the right, index 4 on the left
  cards.forEach((card, idx) => {
    const x = PAGE_W - MARGIN_X - (idx + 1) * cardW - idx * gap;

    ctx.fillStyle = COLORS.white;
    drawRoundedRect(ctx, x, y, cardW, cardH, 6);
    ctx.fill();

    ctx.strokeStyle = COLORS.border;
    ctx.lineWidth = 1;
    ctx.stroke();

    // Top accent bar
    ctx.fillStyle = card.accent;
    ctx.fillRect(x + 1, y + 1, cardW - 2, 4);

    drawText(ctx, card.label, x + cardW / 2, y + 18, {
      font: 'bold 10px Tahoma, Arial, sans-serif',
      color: COLORS.muted,
      align: 'center',
      maxWidth: cardW - 14,
    });

    drawText(ctx, card.value, x + cardW / 2, y + 40, {
      font: 'bold 17px Tahoma, Arial, sans-serif',
      color: card.valueColor,
      align: 'center',
      maxWidth: cardW - 14,
    });

    drawText(ctx, card.sub, x + cardW / 2, y + 57, {
      font: '9px Tahoma, Arial, sans-serif',
      color: COLORS.muted,
      align: 'center',
      maxWidth: cardW - 14,
    });
  });

  return y + cardH;
}

async function appendChartsPages(
  report: MonthlyReportData,
  startNewPage: () => { page: PageSurface; y: number },
  branchChartTitle: string
) {
  let { page: currentPage, y } = startNewPage();
  y = drawSectionBanner(currentPage.ctx, y, branchChartTitle);
  y += 12;

  const branchChart = await renderBranchChartPng(report.branches);
  const branchChartImg = await pngBufferToImage(branchChart.buffer);
  const maxChartH = MAX_Y - y - 10;
  const branchScale = Math.min(CONTENT_W / branchChart.width, maxChartH / branchChart.height);
  const drawBranchW = branchChart.width * branchScale;
  const drawBranchH = branchChart.height * branchScale;
  currentPage.ctx.drawImage(
    branchChartImg,
    MARGIN_X + (CONTENT_W - drawBranchW) / 2,
    y,
    drawBranchW,
    drawBranchH
  );

  if (report.drivers.length > 0) {
    const chunkSize = 18;
    const totalChartChunks = Math.ceil(report.drivers.length / chunkSize);

    for (let chunkIdx = 0; chunkIdx < totalChartChunks; chunkIdx++) {
      const slice = report.drivers.slice(chunkIdx * chunkSize, (chunkIdx + 1) * chunkSize);
      ({ page: currentPage, y } = startNewPage());
      const suffix = totalChartChunks > 1 ? ` (${chunkIdx + 1} / ${totalChartChunks})` : '';
      y = drawSectionBanner(
        currentPage.ctx,
        y,
        `الرسوم البيانية لأداء السائقين مقابل المستهدف${suffix}`
      );
      y += 10;

      const driverChart = await renderDriverChartPng(slice, suffix);
      const driverChartImg = await pngBufferToImage(driverChart.buffer);
      const availH = MAX_Y - y - 6;
      const scale = Math.min(CONTENT_W / driverChart.width, availH / driverChart.height);
      const drawW = driverChart.width * scale;
      const drawH = driverChart.height * scale;

      currentPage.ctx.drawImage(
        driverChartImg,
        MARGIN_X + (CONTENT_W - drawW) / 2,
        y,
        drawW,
        drawH
      );
    }
  }
}

function appendDriverDetailPages(
  report: MonthlyReportData,
  uniqueDriversCount: number,
  startNewPage: () => { page: PageSurface; y: number },
  sectionTitle: string,
  contTitle: string
) {
  const driverCols: TableColumn[] = [
    { label: 'م', width: 32 },
    { label: 'الكود', width: 66, ltr: true },
    { label: 'اسم السائق المعتمد', width: 142, align: 'right' },
    { label: 'المركبة', width: 76 },
    { label: 'الإسناد', width: 50 },
    { label: 'الإجازة', width: 50 },
    { label: 'المستهدف', width: 66 },
    { label: 'الطلبات', width: 66 },
    { label: 'المرصود', width: 54 },
    { label: 'المعدل', width: 58 },
    { label: 'المتبقي', width: 58 },
    { label: 'التحقيق %', width: 64 },
    { label: 'تقييم الحالة', width: 132, align: 'right' },
    { label: 'الملاحظات الميدانية', width: 152, align: 'right' },
  ];

  const first = startNewPage();
  let currentPage: PageSurface = first.page;
  let y: number = drawSectionBanner(currentPage.ctx, first.y, sectionTitle);
  y = drawTableHeader(currentPage.ctx, y, driverCols, 28);

  const startDriverDetailPage = (isContinuation: boolean) => {
    ({ page: currentPage, y } = startNewPage());
    y = drawSectionBanner(currentPage.ctx, y, isContinuation ? contTitle : sectionTitle);
    y = drawTableHeader(currentPage.ctx, y, driverCols, 28);
  };
  let seq = 1;
  const overallAch = report.totalTarget ? report.totalOrders / report.totalTarget : 0;

  for (const branch of report.branches) {
    if (y + 22 + 22 > MAX_Y) {
      startDriverDetailPage(true);
    }

    currentPage.ctx.fillStyle = COLORS.charcoal;
    currentPage.ctx.fillRect(MARGIN_X, y, CONTENT_W, 22);
    drawText(
      currentPage.ctx,
      `▸ فرع ${branch.branch} (${branch.driversCount} سائقين معتمدين)`,
      PAGE_W - MARGIN_X - 10,
      y + 11,
      {
        font: 'bold 10px Tahoma, Arial, sans-serif',
        color: COLORS.white,
        align: 'right',
      }
    );
    y += 22;

    for (const drv of branch.rows) {
      if (y + 22 > MAX_Y) {
        startDriverDetailPage(true);
      }

      const rowFill =
        drv.average >= TARGET_PER_DAY
          ? COLORS.greenSoft
          : drv.average >= 11
            ? COLORS.warnSoft
            : COLORS.redSoft;

      y = drawTableRow(
        currentPage.ctx,
        y,
        driverCols,
        [
          seq,
          drv.code,
          drv.name,
          drv.vehicle,
          drv.assignedDays,
          drv.leaveDays,
          drv.target.toLocaleString('en-US'),
          drv.total.toLocaleString('en-US'),
          drv.observedDays,
          drv.average.toFixed(2),
          drv.remaining.toLocaleString('en-US'),
          `${(drv.achievement * 100).toFixed(1)}%`,
          drv.status,
          drv.note || '-',
        ],
        { rowH: 21, fill: rowFill, fontSize: 9 }
      );
      seq++;
    }

    if (y + 22 > MAX_Y) {
      startDriverDetailPage(true);
    }
    y = drawTableRow(
      currentPage.ctx,
      y,
      driverCols,
      [
        '-',
        `إجمالي ${branch.branch}`,
        `${branch.driversCount} سائقين`,
        '-',
        branch.rows.reduce((s, r) => s + r.assignedDays, 0),
        branch.leaveDays,
        branch.target.toLocaleString('en-US'),
        branch.total.toLocaleString('en-US'),
        branch.rows.reduce((s, r) => s + r.observedDays, 0),
        branch.average.toFixed(2),
        branch.remaining.toLocaleString('en-US'),
        `${(branch.achievement * 100).toFixed(1)}%`,
        branch.status,
        '-',
      ],
      {
        rowH: 22,
        fill: COLORS.greenSoft,
        textColor: COLORS.darkGreen,
        bold: true,
        fontSize: 9,
      }
    );
  }

  if (y + 24 > MAX_Y) {
    startDriverDetailPage(true);
  }
  drawTableRow(
    currentPage.ctx,
    y,
    driverCols,
    [
      '-',
      'الإجمالي العام',
      `${uniqueDriversCount} سائقاً`,
      `${report.branches.length} فروع`,
      report.drivers.reduce((s, r) => s + r.assignedDays, 0),
      report.drivers.reduce((s, r) => s + r.leaveDays, 0),
      report.totalTarget.toLocaleString('en-US'),
      report.totalOrders.toLocaleString('en-US'),
      report.drivers.reduce((s, r) => s + r.observedDays, 0),
      report.companyAverage.toFixed(2),
      Math.max(0, report.totalTarget - report.totalOrders).toLocaleString('en-US'),
      `${(overallAch * 100).toFixed(1)}%`,
      'ملخص الشركة',
      '-',
    ],
    {
      rowH: 24,
      fill: COLORS.charcoal,
      textColor: COLORS.white,
      bold: true,
      fontSize: 9.2,
    }
  );
}

function savePagesAsPdf(pages: PageSurface[], fileName: string) {
  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  pages.forEach((p, idx) => {
    if (idx > 0) doc.addPage('a4', 'landscape');
    const dataUrl = p.canvas.toDataURL('image/png');
    doc.addImage(dataUrl, 'PNG', 0, 0, 297, 210, undefined, 'FAST');
  });

  doc.save(fileName);
}

function drawMovementKpiRow(
  ctx: CanvasRenderingContext2D,
  y: number,
  totalTrips: number,
  branchCount: number,
  driverCount: number,
  avgDuration: number | null,
  scopeLabel: string
): number {
  const gap = 12;
  const cardW = (CONTENT_W - gap * 3) / 4;
  const cardH = 62;

  const cards = [
    {
      label: 'إجمالي الحركات المسجلة',
      value: totalTrips.toLocaleString('en-US'),
      sub: scopeLabel,
      accent: COLORS.green,
      valueColor: COLORS.greenDark,
    },
    {
      label: 'الفروع المسجلة',
      value: String(branchCount),
      sub: 'فروع لديها حركات',
      accent: COLORS.gold,
      valueColor: COLORS.black,
    },
    {
      label: 'السائقون المشاركون',
      value: String(driverCount),
      sub: 'سائق مسجل بالحركات',
      accent: COLORS.charcoal,
      valueColor: COLORS.black,
    },
    {
      label: 'متوسط زمن الرحلة',
      value: avgDuration !== null ? `${avgDuration} د` : '-',
      sub: 'من الخروج حتى العودة',
      accent: COLORS.greenDark,
      valueColor: COLORS.greenDark,
    },
  ];

  cards.forEach((card, idx) => {
    const x = PAGE_W - MARGIN_X - (idx + 1) * cardW - idx * gap;
    ctx.fillStyle = COLORS.white;
    drawRoundedRect(ctx, x, y, cardW, cardH, 6);
    ctx.fill();
    ctx.strokeStyle = COLORS.border;
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = card.accent;
    ctx.fillRect(x + 1, y + 1, cardW - 2, 4);

    drawText(ctx, card.label, x + cardW / 2, y + 16, {
      font: 'bold 10px Tahoma, Arial, sans-serif',
      color: COLORS.muted,
      align: 'center',
      maxWidth: cardW - 14,
    });
    drawText(ctx, card.value, x + cardW / 2, y + 37, {
      font: 'bold 16px Tahoma, Arial, sans-serif',
      color: card.valueColor,
      align: 'center',
      maxWidth: cardW - 14,
    });
    drawText(ctx, card.sub, x + cardW / 2, y + 53, {
      font: '9px Tahoma, Arial, sans-serif',
      color: COLORS.muted,
      align: 'center',
      maxWidth: cardW - 14,
    });
  });

  return y + cardH;
}

export async function exportMovementLogPdf(
  db: TrackerDatabase,
  year: number,
  month: number,
  branchFilter = 'جميع الفروع'
): Promise<void> {
  const report = collectMonthData(db, year, month);
  const logoImg = await loadLogoImage();
  const uniqueDriversCount = new Set(report.drivers.map((d) => d.code)).size;

  const scopedLogs =
    branchFilter && branchFilter !== 'جميع الفروع'
      ? report.movementLogs.filter((l) => l.branch === branchFilter)
      : report.movementLogs;

  const branchSet = new Set(scopedLogs.map((l) => l.branch).filter(Boolean));
  const driverSet = new Set(
    scopedLogs.map((l) => (l.driverCode ? l.driverCode : l.driverName)).filter(Boolean)
  );
  const durations = scopedLogs
    .map((l) => calcMovementDurationMinutes(l.exitTime, l.returnTime))
    .filter((d): d is number => d !== null);
  const avgDuration = durations.length
    ? Math.round(durations.reduce((s, d) => s + d, 0) / durations.length)
    : null;

  const scopeLabel =
    branchFilter && branchFilter !== 'جميع الفروع' ? `فرع ${branchFilter}` : 'جميع الفروع';

  const pages: PageSurface[] = [];
  const startNewPage = (): { page: PageSurface; y: number } => {
    const page = createPage(
      report,
      logoImg,
      uniqueDriversCount,
      `تقرير سجل حركة السائقين الميداني (${scopeLabel})`
    );
    pages.push(page);
    return { page, y: CONTENT_TOP };
  };

  const movementCols: TableColumn[] = [
    { label: 'م', width: 30 },
    { label: 'التاريخ', width: 80, ltr: true },
    { label: 'الفرع', width: 88, align: 'right' },
    { label: 'اسم السائق', width: 140, align: 'right' },
    { label: 'الكود', width: 62, ltr: true },
    { label: 'رقم الفاتورة', width: 96, ltr: true },
    { label: 'وقت الطلب', width: 68, ltr: true },
    { label: 'مكان الطلب', width: 166, align: 'right' },
    { label: 'وقت الخروج', width: 70, ltr: true },
    { label: 'وقت العودة', width: 70, ltr: true },
    { label: 'المدة', width: 56 },
    { label: 'حالة الطلب', width: 140, align: 'right' },
  ];

  let { page: currentPage, y } = startNewPage();
  y = drawMovementKpiRow(
    currentPage.ctx,
    y,
    scopedLogs.length,
    branchSet.size,
    driverSet.size,
    avgDuration,
    scopeLabel
  );
  y += 14;

  const sectionTitle = `سجل حركة السائقين الميداني — ${scopeLabel} (${report.monthName} ${report.year}م)`;
  const contTitle = `تتمة سجل حركة السائقين الميداني — ${scopeLabel} (${report.monthName} ${report.year}م)`;

  y = drawSectionBanner(currentPage.ctx, y, sectionTitle);
  y = drawTableHeader(currentPage.ctx, y, movementCols, 28);

  if (scopedLogs.length === 0) {
    currentPage.ctx.fillStyle = COLORS.white;
    currentPage.ctx.fillRect(MARGIN_X, y, CONTENT_W, 44);
    currentPage.ctx.strokeStyle = COLORS.border;
    currentPage.ctx.lineWidth = 1;
    currentPage.ctx.strokeRect(MARGIN_X, y, CONTENT_W, 44);
    drawText(
      currentPage.ctx,
      'لا توجد سجلات حركة سائقين مسجلة في هذا النطاق.',
      PAGE_W / 2,
      y + 22,
      { font: 'bold 11px Tahoma, Arial, sans-serif', color: COLORS.muted, align: 'center' }
    );
  } else {
    scopedLogs.forEach((log, idx) => {
      if (y + 22 > MAX_Y) {
        ({ page: currentPage, y } = startNewPage());
        y = drawSectionBanner(currentPage.ctx, y, contTitle);
        y = drawTableHeader(currentPage.ctx, y, movementCols, 28);
      }
      const duration = calcMovementDurationMinutes(log.exitTime, log.returnTime);
      y = drawTableRow(
        currentPage.ctx,
        y,
        movementCols,
        [
          idx + 1,
          log.date,
          log.branch,
          log.driverName || '-',
          log.driverCode || '-',
          log.invoiceNumber || '-',
          log.orderTime || '-',
          log.location || '-',
          log.exitTime || '-',
          log.returnTime || '-',
          duration !== null ? `${duration} د` : '-',
          log.orderStatus || '-',
        ],
        {
          rowH: 21,
          fill: idx % 2 === 0 ? COLORS.white : COLORS.greenSoft,
          fontSize: 9,
        }
      );
    });
  }

  stampFooters(pages, report, `تقرير سجل حركة السائقين (${scopeLabel})`);
  const branchSuffix =
    branchFilter && branchFilter !== 'جميع الفروع'
      ? `_${branchFilter.replace(/\s+/g, '_')}`
      : '';
  savePagesAsPdf(
    pages,
    `AlSaudi_Movement_Log_${year}_${String(month).padStart(2, '0')}${branchSuffix}.pdf`
  );
}

export async function exportExecutivePdf(
  db: TrackerDatabase,
  year: number,
  month: number
): Promise<void> {
  const report = collectMonthData(db, year, month);
  const logoImg = await loadLogoImage();
  const uniqueDriversCount = new Set(report.drivers.map((d) => d.code)).size;

  const pages: PageSurface[] = [];
  const startNewPage = (): { page: PageSurface; y: number } => {
    const page = createPage(
      report,
      logoImg,
      uniqueDriversCount,
      'التقرير التنفيذي لأداء التوصيل والسائقين'
    );
    pages.push(page);
    return { page, y: CONTENT_TOP };
  };

  let { page: currentPage, y } = startNewPage();
  y = drawKpiRow(currentPage.ctx, y, report, uniqueDriversCount);
  y += 14;

  const branchCols: TableColumn[] = [
    { label: 'م', width: 34 },
    { label: 'الفرع', width: 102, align: 'right' },
    { label: 'السائقون', width: 66 },
    { label: 'تاريخ الزيارة', width: 92, ltr: true },
    { label: 'أيام الإجازة', width: 74 },
    { label: 'المستهدف', width: 88 },
    { label: `طلبات ${report.monthName}`, width: 96 },
    { label: 'المعدل اليومي', width: 88 },
    { label: 'المتبقي', width: 80 },
    { label: 'التحقيق %', width: 86 },
    { label: 'تقييم الأداء', width: 260, align: 'right' },
  ];

  y = drawSectionBanner(
    currentPage.ctx,
    y,
    `أولاً: ملخص الأداء الشهري للفروع (${report.monthName} ${report.year}م)`
  );
  y = drawTableHeader(currentPage.ctx, y, branchCols, 28);

  report.branches.forEach((b, idx) => {
    if (y + 24 > MAX_Y) {
      ({ page: currentPage, y } = startNewPage());
      y = drawSectionBanner(
        currentPage.ctx,
        y,
        `تتمة ملخص الأداء الشهري للفروع (${report.monthName} ${report.year}م)`
      );
      y = drawTableHeader(currentPage.ctx, y, branchCols, 28);
    }

    const fill =
      b.average >= TARGET_PER_DAY
        ? COLORS.greenSoft
        : b.average >= 11
          ? COLORS.warnSoft
          : COLORS.redSoft;

    y = drawTableRow(
      currentPage.ctx,
      y,
      branchCols,
      [
        idx + 1,
        b.branch,
        b.driversCount,
        b.visit ?? '-',
        b.leaveDays,
        b.target.toLocaleString('en-US'),
        b.total.toLocaleString('en-US'),
        b.average.toFixed(2),
        b.remaining.toLocaleString('en-US'),
        `${(b.achievement * 100).toFixed(1)}%`,
        b.status,
      ],
      { rowH: 23, fill }
    );
  });

  if (y + 26 > MAX_Y) {
    ({ page: currentPage, y } = startNewPage());
    y = drawTableHeader(currentPage.ctx, y, branchCols, 28);
  }
  const totalLeaves = report.branches.reduce((s, b) => s + b.leaveDays, 0);
  const overallAch = report.totalTarget ? report.totalOrders / report.totalTarget : 0;
  y = drawTableRow(
    currentPage.ctx,
    y,
    branchCols,
    [
      '-',
      'الإجمالي / المتوسط العام',
      uniqueDriversCount,
      '-',
      totalLeaves,
      report.totalTarget.toLocaleString('en-US'),
      report.totalOrders.toLocaleString('en-US'),
      report.companyAverage.toFixed(2),
      Math.max(0, report.totalTarget - report.totalOrders).toLocaleString('en-US'),
      `${(overallAch * 100).toFixed(1)}%`,
      'ملخص الشركة العام',
    ],
    {
      rowH: 25,
      fill: COLORS.charcoal,
      textColor: COLORS.white,
      bold: true,
    }
  );
  y += 14;

  const drawTextBlock = (title: string, body: string) => {
    const textFont = '10.5px Tahoma, Arial, sans-serif';
    const lines = wrapArabicLines(currentPage.ctx, body, CONTENT_W - 28, textFont);
    const lineH = 19;

    if (y + 26 + lineH * Math.min(2, lines.length) + 12 > MAX_Y) {
      ({ page: currentPage, y } = startNewPage());
    }

    y = drawSectionBanner(currentPage.ctx, y, title);
    let lineIdx = 0;
    while (lineIdx < lines.length) {
      const availableRows = Math.max(1, Math.floor((MAX_Y - y - 10) / lineH));
      const chunk = lines.slice(lineIdx, lineIdx + availableRows);
      const boxH = chunk.length * lineH + 10;

      currentPage.ctx.fillStyle = COLORS.white;
      currentPage.ctx.fillRect(MARGIN_X, y, CONTENT_W, boxH);
      currentPage.ctx.strokeStyle = COLORS.border;
      currentPage.ctx.lineWidth = 1;
      currentPage.ctx.strokeRect(MARGIN_X, y, CONTENT_W, boxH);

      chunk.forEach((line, i) => {
        if (i % 2 === 1) {
          currentPage.ctx.fillStyle = '#F8FAF9';
          currentPage.ctx.fillRect(MARGIN_X + 1, y + 5 + i * lineH, CONTENT_W - 2, lineH);
        }
        drawText(
          currentPage.ctx,
          line,
          PAGE_W - MARGIN_X - 12,
          y + 5 + i * lineH + lineH / 2,
          {
            font: textFont,
            color: COLORS.black,
            align: 'right',
          }
        );
      });

      y += boxH;
      lineIdx += chunk.length;

      if (lineIdx < lines.length) {
        ({ page: currentPage, y } = startNewPage());
        y = drawSectionBanner(currentPage.ctx, y, `${title} (تتمة)`);
      }
    }
    y += 12;
  };

  drawTextBlock(
    'ثانياً: الملاحظات الميدانية العامة والتحديات التشغيلية',
    report.settings.observations
  );
  drawTextBlock(
    'ثالثاً: التوصيات المقترحة للشهر التالي',
    report.settings.recommendations
  );

  await appendChartsPages(
    report,
    startNewPage,
    `رابعاً: الرسوم البيانية لأداء الفروع (${report.monthName} ${report.year}م)`
  );

  appendDriverDetailPages(
    report,
    uniqueDriversCount,
    startNewPage,
    `خامساً: البيان التفصيلي لأداء السائقين (${report.monthName} ${report.year}م)`,
    `تتمة البيان التفصيلي لأداء السائقين (${report.monthName} ${report.year}م)`
  );

  stampFooters(pages, report, 'التقرير التنفيذي الشهري');
  savePagesAsPdf(
    pages,
    `AlSaudi_Executive_Report_${year}_${String(month).padStart(2, '0')}.pdf`
  );
}

export async function exportTrackerPdf(
  db: TrackerDatabase,
  year: number,
  month: number
): Promise<void> {
  const report = collectMonthData(db, year, month);
  const logoImg = await loadLogoImage();
  const uniqueDriversCount = new Set(report.drivers.map((d) => d.code)).size;

  const pages: PageSurface[] = [];
  const startNewPage = (): { page: PageSurface; y: number } => {
    const page = createPage(
      report,
      logoImg,
      uniqueDriversCount,
      'المتابعة الشهرية لأداء السائقين والفروع'
    );
    pages.push(page);
    return { page, y: CONTENT_TOP };
  };

  let { page: currentPage, y } = startNewPage();
  y = drawKpiRow(currentPage.ctx, y, report, uniqueDriversCount);
  y += 14;

  const mgmtCols: TableColumn[] = [
    { label: 'م', width: 32 },
    { label: 'الفرع', width: 96, align: 'right' },
    { label: 'السائقون', width: 62 },
    { label: 'تاريخ الزيارة', width: 88, ltr: true },
    { label: 'أيام الإجازة', width: 72 },
    { label: 'تاريخ المتابعة', width: 88, ltr: true },
    { label: 'المستهدف', width: 84 },
    { label: 'الطلبات', width: 84 },
    { label: 'المعدل اليومي', width: 80 },
    { label: 'المتبقي', width: 78 },
    { label: 'التحقيق %', width: 78 },
    { label: 'تقييم أداء الفرع', width: 224, align: 'right' },
  ];

  y = drawSectionBanner(
    currentPage.ctx,
    y,
    `أولاً: تقرير الإدارة وملخص الفروع (${report.monthName} ${report.year}م)`
  );
  y = drawTableHeader(currentPage.ctx, y, mgmtCols, 28);

  report.branches.forEach((b, idx) => {
    if (y + 24 > MAX_Y) {
      ({ page: currentPage, y } = startNewPage());
      y = drawSectionBanner(
        currentPage.ctx,
        y,
        `تتمة تقرير الإدارة وملخص الفروع (${report.monthName} ${report.year}م)`
      );
      y = drawTableHeader(currentPage.ctx, y, mgmtCols, 28);
    }

    y = drawTableRow(
      currentPage.ctx,
      y,
      mgmtCols,
      [
        idx + 1,
        b.branch,
        b.driversCount,
        b.visit ?? '-',
        b.leaveDays,
        b.followup ?? '-',
        b.target.toLocaleString('en-US'),
        b.total.toLocaleString('en-US'),
        b.average.toFixed(2),
        b.remaining.toLocaleString('en-US'),
        `${(b.achievement * 100).toFixed(1)}%`,
        b.status,
      ],
      { rowH: 23, fill: b.average >= 11 ? COLORS.greenSoft : COLORS.warnSoft }
    );
  });

  if (y + 26 > MAX_Y) {
    ({ page: currentPage, y } = startNewPage());
    y = drawTableHeader(currentPage.ctx, y, mgmtCols, 28);
  }
  const totalLeaves = report.branches.reduce((s, b) => s + b.leaveDays, 0);
  const overallAch = report.totalTarget ? report.totalOrders / report.totalTarget : 0;
  y = drawTableRow(
    currentPage.ctx,
    y,
    mgmtCols,
    [
      '-',
      'الإجمالي العام',
      uniqueDriversCount,
      '-',
      totalLeaves,
      '-',
      report.totalTarget.toLocaleString('en-US'),
      report.totalOrders.toLocaleString('en-US'),
      report.companyAverage.toFixed(2),
      Math.max(0, report.totalTarget - report.totalOrders).toLocaleString('en-US'),
      `${(overallAch * 100).toFixed(1)}%`,
      'ملخص الشركة',
    ],
    { rowH: 25, fill: COLORS.charcoal, textColor: COLORS.white, bold: true }
  );

  appendDriverDetailPages(
    report,
    uniqueDriversCount,
    startNewPage,
    `ثانياً: المتابعة الشهرية لأداء السائقين (${report.monthName} ${report.year}م)`,
    `تتمة المتابعة الشهرية لأداء السائقين (${report.monthName} ${report.year}م)`
  );

  const dayW = 22;
  const nameColW = 116 + (31 - report.days.length) * dayW;
  const dailyCols: TableColumn[] = [
    { label: 'م', width: 24 },
    { label: 'الكود', width: 50, ltr: true },
    { label: 'اسم السائق', width: nameColW, align: 'right' },
    ...report.days.map((d) => ({ label: d.slice(8), width: dayW })),
    { label: 'الإجمالي', width: 48 },
    { label: 'المستهدف', width: 52 },
    { label: 'المعدل', width: 44 },
    { label: 'التحقيق %', width: 50 },
  ];

  const fridayHighlightSet = new Set<number>();
  report.days.forEach((dayStr, idx) => {
    const dt = new Date(`${dayStr}T00:00:00Z`);
    if (dt.getUTCDay() === 5) {
      fridayHighlightSet.add(3 + idx);
    }
  });

  const startDailyPage = (isContinuation: boolean) => {
    ({ page: currentPage, y } = startNewPage());
    y = drawSectionBanner(
      currentPage.ctx,
      y,
      isContinuation
        ? `تتمة الرصد اليومي للطلبات (1-${report.days.length} ${report.monthName})`
        : `ثالثاً: الرصد اليومي للطلبات (1-${report.days.length} ${report.monthName} — الأحمر: الجمعة | إ: إجازة)`
    );
    y = drawTableHeader(currentPage.ctx, y, dailyCols, 26, {
      fontSize: 8,
      highlightIndices: fridayHighlightSet,
      highlightFill: COLORS.redText,
    });
  };

  startDailyPage(false);
  let seq = 1;

  for (const branch of report.branches) {
    if (y + 20 + 20 > MAX_Y) {
      startDailyPage(true);
    }

    currentPage.ctx.fillStyle = COLORS.charcoal;
    currentPage.ctx.fillRect(MARGIN_X, y, CONTENT_W, 20);
    drawText(
      currentPage.ctx,
      `▸ فرع ${branch.branch} (${branch.driversCount} سائقين)`,
      PAGE_W - MARGIN_X - 10,
      y + 10,
      { font: 'bold 9.5px Tahoma, Arial, sans-serif', color: COLORS.white, align: 'right' }
    );
    y += 20;

    for (const drv of branch.rows) {
      if (y + 20 > MAX_Y) {
        startDailyPage(true);
      }
      const leaveSet = new Set(drv.leaveDates);
      const dayCells = report.days.map((day) => {
        const val = drv.ordersByDay[day] ?? 0;
        if (leaveSet.has(day)) return val > 0 ? `${val}إ` : 'إ';
        return val;
      });
      y = drawTableRow(
        currentPage.ctx,
        y,
        dailyCols,
        [
          seq,
          drv.code,
          drv.name,
          ...dayCells,
          drv.total,
          drv.target,
          drv.average.toFixed(2),
          `${(drv.achievement * 100).toFixed(1)}%`,
        ],
        { rowH: 19.5, fill: COLORS.white, fontSize: 7.8 }
      );
      seq++;
    }

    if (y + 21 > MAX_Y) {
      startDailyPage(true);
    }
    const branchDaySums = report.days.map((day) =>
      branch.rows.reduce((sum, d) => sum + (d.ordersByDay[day] ?? 0), 0)
    );
    y = drawTableRow(
      currentPage.ctx,
      y,
      dailyCols,
      [
        '-',
        branch.branch,
        `إجمالي (${branch.driversCount})`,
        ...branchDaySums,
        branch.total,
        branch.target,
        branch.average.toFixed(2),
        `${(branch.achievement * 100).toFixed(1)}%`,
      ],
      {
        rowH: 20.5,
        fill: COLORS.greenSoft,
        textColor: COLORS.darkGreen,
        bold: true,
        fontSize: 7.8,
      }
    );
  }

  if (y + 23 > MAX_Y) {
    startDailyPage(true);
  }
  const grandDaySums = report.days.map((day) =>
    report.drivers.reduce((sum, d) => sum + (d.ordersByDay[day] ?? 0), 0)
  );
  drawTableRow(
    currentPage.ctx,
    y,
    dailyCols,
    [
      '-',
      'الإجمالي',
      `${uniqueDriversCount} سائقاً`,
      ...grandDaySums,
      report.totalOrders,
      report.totalTarget,
      report.companyAverage.toFixed(2),
      `${(overallAch * 100).toFixed(1)}%`,
    ],
    {
      rowH: 22.5,
      fill: COLORS.charcoal,
      textColor: COLORS.white,
      bold: true,
      fontSize: 8,
    }
  );

  await appendChartsPages(
    report,
    startNewPage,
    `رابعاً: الرسوم البيانية لأداء الفروع (${report.monthName} ${report.year}م)`
  );

  stampFooters(pages, report, 'تقرير المتابعة الشهرية');
  savePagesAsPdf(
    pages,
    `AlSaudi_Monthly_Tracker_${year}_${String(month).padStart(2, '0')}.pdf`
  );
}
