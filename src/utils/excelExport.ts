import ExcelJS from 'exceljs';
import { TARGET_PER_DAY } from '../data/seedData';
import { MonthlyReportData, TrackerDatabase } from '../types/tracker';
import { calcMovementDurationMinutes, collectMonthData } from './trackerLogic';
import {
  loadLogoBase64,
  renderBranchChartPng,
  renderDriverChartPng,
} from './chartImages';

const GREEN = 'FF0E8A4E';
const GREEN_SOFT = 'FFE8F6EF';
const DARK_GREEN = 'FF0A3B2A';
const GOLD = 'FFC7A34B';
const BLACK = 'FF111315';
const CHARCOAL = 'FF1F2421';
const WHITE = 'FFFFFFFF';
const RED_SOFT = 'FFFEF2F2';
const WARN_SOFT = 'FFFFFBEB';
const FRIDAY_RED = 'FFB91C1C';
const GRAY_BORDER = 'FFD6DDD8';

const THIN_BORDER: Partial<ExcelJS.Borders> = {
  top: { style: 'thin', color: { argb: GRAY_BORDER } },
  left: { style: 'thin', color: { argb: GRAY_BORDER } },
  bottom: { style: 'thin', color: { argb: GRAY_BORDER } },
  right: { style: 'thin', color: { argb: GRAY_BORDER } },
};

function styleSheetBase(ws: ExcelJS.Worksheet, widths: number[], freezeRow = 5, freezeCol = 1) {
  ws.views = [
    {
      rightToLeft: true,
      showGridLines: false,
      zoomScale: 85,
      state: 'frozen',
      ySplit: freezeRow - 1,
      xSplit: freezeCol - 1,
    },
  ];
  ws.pageSetup = {
    orientation: 'landscape',
    paperSize: 9, // A4
    fitToPage: true,
    fitToWidth: 1,
    fitToHeight: 0,
    margins: { left: 0.25, right: 0.25, top: 0.4, bottom: 0.4, header: 0.2, footer: 0.2 },
  };
  widths.forEach((w, idx) => {
    ws.getColumn(idx + 1).width = w;
  });
}

function addTitleBlock(
  ws: ExcelJS.Worksheet,
  title: string,
  subtitle: string,
  columnCount: number,
  logoColSpan = 2
) {
  const safeSpan = Math.max(1, Math.min(logoColSpan, columnCount - 1));

  // Dedicated white corporate logo box at top-right (A1:B2 in RTL)
  ws.mergeCells(1, 1, 2, safeSpan);
  const logoCell = ws.getCell(1, 1);
  logoCell.value = '';
  logoCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: WHITE } };
  logoCell.border = {
    top: { style: 'thin', color: { argb: GRAY_BORDER } },
    right: { style: 'thin', color: { argb: GRAY_BORDER } },
    left: { style: 'thin', color: { argb: GRAY_BORDER } },
    bottom: { style: 'medium', color: { argb: GOLD } },
  };

  ws.mergeCells(1, safeSpan + 1, 1, columnCount);
  const titleCell = ws.getCell(1, safeSpan + 1);
  titleCell.value = title;
  titleCell.font = { name: 'Tahoma', size: 13, bold: true, color: { argb: WHITE } };
  titleCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: DARK_GREEN } };
  titleCell.alignment = { horizontal: 'center', vertical: 'middle' };
  titleCell.border = { bottom: { style: 'medium', color: { argb: GOLD } } };
  ws.getRow(1).height = 34;

  ws.mergeCells(2, safeSpan + 1, 2, columnCount);
  const subCell = ws.getCell(2, safeSpan + 1);
  subCell.value = subtitle;
  subCell.font = { name: 'Tahoma', size: 9.5, color: { argb: CHARCOAL } };
  subCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: GREEN_SOFT } };
  subCell.alignment = { horizontal: 'right', vertical: 'middle', wrapText: true };
  subCell.border = { bottom: { style: 'medium', color: { argb: GOLD } } };
  ws.getRow(2).height = 26;
  ws.getRow(3).height = 10;
}

function addHeaderRow(ws: ExcelJS.Worksheet, rowNum: number, headers: string[]) {
  const row = ws.getRow(rowNum);
  row.height = 40;
  headers.forEach((text, idx) => {
    const cell = row.getCell(idx + 1);
    cell.value = text;
    cell.font = { name: 'Tahoma', size: 9, bold: true, color: { argb: WHITE } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: DARK_GREEN } };
    cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
    cell.border = {
      ...THIN_BORDER,
      bottom: { style: 'medium', color: { argb: GOLD } },
    };
  });
}

function addGroupRow(
  ws: ExcelJS.Worksheet,
  rowNum: number,
  branch: string,
  count: number,
  columnCount: number
) {
  ws.mergeCells(rowNum, 1, rowNum, columnCount);
  const cell = ws.getCell(rowNum, 1);
  cell.value = `▸ فرع ${branch} (${count} سائقين معتمدين)`;
  cell.font = { name: 'Tahoma', size: 10, bold: true, color: { argb: WHITE } };
  cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: CHARCOAL } };
  cell.alignment = { horizontal: 'right', vertical: 'middle' };
  ws.getRow(rowNum).height = 24;
}

function writeDataRow(
  ws: ExcelJS.Worksheet,
  rowNum: number,
  values: (string | number | null)[],
  options: { fill?: string; bold?: boolean; textColor?: string; alignRight?: number[] } = {}
) {
  const row = ws.getRow(rowNum);
  row.height = 22;
  values.forEach((val, idx) => {
    const col = idx + 1;
    const cell = row.getCell(col);
    cell.value = val ?? '-';
    cell.font = {
      name: 'Tahoma',
      size: 9,
      bold: Boolean(options.bold),
      color: { argb: options.textColor ?? BLACK },
    };
    if (options.fill) {
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: options.fill } };
    }
    cell.border = THIN_BORDER;
    cell.alignment = {
      horizontal: options.alignRight?.includes(col) ? 'right' : 'center',
      vertical: 'middle',
      wrapText: true,
    };
  });
}

function writeMonthlySheet(ws: ExcelJS.Worksheet, report: MonthlyReportData) {
  const headers = [
    'م',
    'الكود',
    'الفرع',
    'اسم السائق المعتمد',
    'نوع المركبة',
    'تاريخ زيارة الفرع',
    'تاريخ المتابعة (+7 أيام / بلا جمعة)',
    'بداية فترة الإسناد',
    'نهاية فترة الإسناد',
    'أيام الإسناد',
    'أيام الإجازة السنوية',
    'المستهدف للفترة',
    'إجمالي الطلبات',
    'الأيام المرصودة فعلياً',
    'المعدل اليومي الفعلي',
    'المتبقي',
    'نسبة التحقيق %',
    'حالة الأداء',
    'ملاحظات المتابعة / الإجراء التصحيحي',
  ];
  styleSheetBase(
    ws,
    [6, 12, 12, 22, 14, 14, 16, 14, 14, 11, 13, 14, 14, 14, 14, 12, 12, 24, 34]
  );
  addTitleBlock(
    ws,
    `شركة المطعم السعودي (AL SAUDI) - المتابعة الشهرية لأداء السائقين والفروع (${report.monthName} ${report.year}م)`,
    'يعرض أداء السائقين والفروع خلال الشهر بعد خصم أيام الإجازة السنوية من المستهدف.',
    headers.length
  );
  addHeaderRow(ws, 4, headers);

  let rowNum = 5;
  let seq = 1;

  for (const branch of report.branches) {
    addGroupRow(ws, rowNum, branch.branch, branch.driversCount, headers.length);
    rowNum++;

    for (const driver of branch.rows) {
      const fill =
        driver.average >= TARGET_PER_DAY
          ? GREEN_SOFT
          : driver.average >= 11
            ? WARN_SOFT
            : RED_SOFT;
      writeDataRow(
        ws,
        rowNum,
        [
          seq,
          driver.code,
          branch.branch,
          driver.name,
          driver.vehicle,
          driver.visit ?? '-',
          driver.followup ?? '-',
          driver.assignedFrom,
          driver.assignedTo,
          driver.assignedDays,
          driver.leaveDays,
          driver.target,
          driver.total,
          driver.observedDays,
          Number(driver.average.toFixed(2)),
          driver.remaining,
          driver.achievement,
          driver.status,
          driver.note || '-',
        ],
        { fill, alignRight: [4, 19] }
      );
      ws.getCell(rowNum, 12).numFmt = '#,##0';
      ws.getCell(rowNum, 15).numFmt = '0.00';
      ws.getCell(rowNum, 17).numFmt = '0.0%';
      seq++;
      rowNum++;
    }

    writeDataRow(
      ws,
      rowNum,
      [
        '-',
        `إجمالي فرع ${branch.branch}`,
        branch.branch,
        `${branch.driversCount} سائقين`,
        '-',
        branch.visit ?? '-',
        branch.followup ?? '-',
        branch.assignedFrom ?? '-',
        branch.assignedTo ?? '-',
        Number(branch.assignedDays.toFixed(2)),
        branch.leaveDays,
        branch.target,
        branch.total,
        Number(branch.observedDays.toFixed(2)),
        Number(branch.average.toFixed(2)),
        branch.remaining,
        branch.achievement,
        branch.status,
        '-',
      ],
      { fill: GREEN_SOFT, bold: true }
    );
    ws.getCell(rowNum, 10).numFmt = '0.00';
    ws.getCell(rowNum, 12).numFmt = '#,##0';
    ws.getCell(rowNum, 14).numFmt = '0.00';
    ws.getCell(rowNum, 15).numFmt = '0.00';
    ws.getCell(rowNum, 17).numFmt = '0.0%';
    rowNum++;
  }

  const uniqueDriversCount = new Set(report.drivers.map((d) => d.code)).size;
  const avgAssigned = uniqueDriversCount
    ? report.drivers.reduce((s, d) => s + d.assignedDays, 0) / uniqueDriversCount
    : 0;
  const totalLeaves = report.drivers.reduce((s, d) => s + d.leaveDays, 0);

  writeDataRow(
    ws,
    rowNum,
    [
      '-',
      'الإجمالي العام',
      `${report.branches.length} فروع`,
      `${uniqueDriversCount} سائقاً`,
      '-',
      '-',
      '-',
      report.start,
      report.end,
      Number(avgAssigned.toFixed(2)),
      totalLeaves,
      report.totalTarget,
      report.totalOrders,
      '',
      Number(report.companyAverage.toFixed(2)),
      Math.max(0, report.totalTarget - report.totalOrders),
      report.totalTarget ? report.totalOrders / report.totalTarget : 0,
      'ملخص الشركة',
      '-',
    ],
    { fill: CHARCOAL, bold: true, textColor: WHITE }
  );
  ws.getCell(rowNum, 10).numFmt = '0.00';
  ws.getCell(rowNum, 12).numFmt = '#,##0';
  ws.getCell(rowNum, 15).numFmt = '0.00';
  ws.getCell(rowNum, 17).numFmt = '0.0%';
}

function writeDailySheet(ws: ExcelJS.Worksheet, report: MonthlyReportData) {
  const fixedHeaders = ['م', 'الكود', 'الفرع', 'اسم السائق'];
  const dayHeaders = report.days.map((d) => d.slice(8));
  const endHeaders = ['إجمالي الشهر', 'المستهدف للفترة', 'المعدل اليومي الفعلي', 'نسبة التحقيق %'];
  const headers = [...fixedHeaders, ...dayHeaders, ...endHeaders];

  styleSheetBase(
    ws,
    [6, 12, 12, 22, ...dayHeaders.map(() => 6.5), 14, 14, 15, 13],
    5,
    5
  );
  addTitleBlock(
    ws,
    `شركة المطعم السعودي (AL SAUDI) - الرصد اليومي للطلبات (${report.monthName} ${report.year}م)`,
    'الأيام غير المرصودة تظهر صفراً، والحرف (إ) يحدد الإجازة السنوية. طلبات السائق المنقول تُنسب حسب تاريخ النقل.',
    headers.length
  );
  addHeaderRow(ws, 4, headers);

  report.days.forEach((dayStr, idx) => {
    const dt = new Date(`${dayStr}T00:00:00Z`);
    if (dt.getUTCDay() === 5) {
      ws.getCell(4, 5 + idx).fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: FRIDAY_RED },
      };
    }
  });

  let rowNum = 5;
  let seq = 1;

  for (const branch of report.branches) {
    addGroupRow(ws, rowNum, branch.branch, branch.driversCount, headers.length);
    rowNum++;

    for (const driver of branch.rows) {
      const leaveSet = new Set(driver.leaveDates);
      const dailyValues = report.days.map((day) => {
        const val = driver.ordersByDay[day] ?? 0;
        if (leaveSet.has(day)) {
          return val > 0 ? `${val} إ` : 'إ';
        }
        return val;
      });
      writeDataRow(
        ws,
        rowNum,
        [
          seq,
          driver.code,
          branch.branch,
          driver.name,
          ...dailyValues,
          driver.total,
          driver.target,
          Number(driver.average.toFixed(2)),
          driver.achievement,
        ],
        { fill: WHITE, alignRight: [4] }
      );
      ws.getCell(rowNum, headers.length - 1).numFmt = '0.00';
      ws.getCell(rowNum, headers.length).numFmt = '0.0%';
      seq++;
      rowNum++;
    }

    const branchSums = report.days.map((day) =>
      branch.rows.reduce((sum, d) => sum + (d.ordersByDay[day] ?? 0), 0)
    );
    writeDataRow(
      ws,
      rowNum,
      [
        '-',
        `إجمالي ${branch.branch}`,
        branch.branch,
        `${branch.driversCount} سائقين`,
        ...branchSums,
        branch.total,
        branch.target,
        Number(branch.average.toFixed(2)),
        branch.achievement,
      ],
      { fill: GREEN_SOFT, bold: true }
    );
    ws.getCell(rowNum, headers.length - 1).numFmt = '0.00';
    ws.getCell(rowNum, headers.length).numFmt = '0.0%';
    rowNum++;
  }

  const grandSums = report.days.map((day) =>
    report.drivers.reduce((sum, d) => sum + (d.ordersByDay[day] ?? 0), 0)
  );
  const uniqueDriversCount = new Set(report.drivers.map((d) => d.code)).size;
  writeDataRow(
    ws,
    rowNum,
    [
      '-',
      'الإجمالي العام',
      `${report.branches.length} فروع`,
      `${uniqueDriversCount} سائقاً`,
      ...grandSums,
      report.totalOrders,
      report.totalTarget,
      Number(report.companyAverage.toFixed(2)),
      report.totalTarget ? report.totalOrders / report.totalTarget : 0,
    ],
    { fill: CHARCOAL, bold: true, textColor: WHITE }
  );
  ws.getCell(rowNum, headers.length - 1).numFmt = '0.00';
  ws.getCell(rowNum, headers.length).numFmt = '0.0%';
}

function writeManagementSheet(ws: ExcelJS.Worksheet, report: MonthlyReportData) {
  const headers = [
    'م',
    'الفرع',
    'عدد السائقين',
    'تاريخ الزيارة المعتمد',
    'أيام الإجازة السنوية',
    'تاريخ المتابعة (+7 أيام)',
    'المستهدف الشهري/الفترة',
    'إجمالي طلبات الفرع',
    'المعدل اليومي الفعلي للفرع',
    'المتبقي للمستهدف',
    'نسبة تحقيق المستهدف %',
    'تقييم أداء الفرع',
  ];
  styleSheetBase(ws, [6, 16, 13, 16, 14, 16, 17, 16, 18, 16, 16, 25]);
  addTitleBlock(
    ws,
    `شركة المطعم السعودي (AL SAUDI) - تقرير الإدارة الشهري (${report.monthName} ${report.year}م)`,
    'يعرض أداء الفروع مقارنة بالمستهدف المحسوب بعد خصم أيام الإجازة السنوية (أيام العمل × 13 طلباً للسائق يومياً).',
    headers.length
  );
  addHeaderRow(ws, 4, headers);

  let rowNum = 5;
  report.branches.forEach((branch, idx) => {
    writeDataRow(
      ws,
      rowNum,
      [
        idx + 1,
        branch.branch,
        branch.driversCount,
        branch.visit ?? '-',
        branch.leaveDays,
        branch.followup ?? '-',
        branch.target,
        branch.total,
        Number(branch.average.toFixed(2)),
        branch.remaining,
        branch.achievement,
        branch.status,
      ],
      { fill: branch.average >= 11 ? GREEN_SOFT : WARN_SOFT }
    );
    ws.getCell(rowNum, 7).numFmt = '#,##0';
    ws.getCell(rowNum, 8).numFmt = '#,##0';
    ws.getCell(rowNum, 9).numFmt = '0.00';
    ws.getCell(rowNum, 10).numFmt = '#,##0';
    ws.getCell(rowNum, 11).numFmt = '0.0%';
    rowNum++;
  });

  const uniqueDriversCount = new Set(report.drivers.map((d) => d.code)).size;
  const totalLeaves = report.branches.reduce((s, b) => s + b.leaveDays, 0);
  writeDataRow(
    ws,
    rowNum,
    [
      '-',
      'الإجمالي العام',
      uniqueDriversCount,
      '-',
      totalLeaves,
      '-',
      report.totalTarget,
      report.totalOrders,
      Number(report.companyAverage.toFixed(2)),
      Math.max(0, report.totalTarget - report.totalOrders),
      report.totalTarget ? report.totalOrders / report.totalTarget : 0,
      'ملخص الشركة',
    ],
    { fill: CHARCOAL, bold: true, textColor: WHITE }
  );
  ws.getCell(rowNum, 7).numFmt = '#,##0';
  ws.getCell(rowNum, 8).numFmt = '#,##0';
  ws.getCell(rowNum, 9).numFmt = '0.00';
  ws.getCell(rowNum, 10).numFmt = '#,##0';
  ws.getCell(rowNum, 11).numFmt = '0.0%';
}

function writeExecutiveSheet(ws: ExcelJS.Worksheet, report: MonthlyReportData) {
  styleSheetBase(ws, [7, 18, 15, 16, 17, 17, 17, 17, 18, 20], 8, 1);
  const uniqueDriversCount = new Set(report.drivers.map((d) => d.code)).size;
  addTitleBlock(
    ws,
    `شركة المطعم السعودي (AL SAUDI) - التقرير التنفيذي لأداء التوصيل والسائقين (${report.monthName} ${report.year}م)`,
    `مرفوع إلى: ${report.settings.recipient || 'مدير إدارة التوصيل والتشغيل'}  |  إعداد: ${report.settings.preparer || 'غير محدد'}  |  النطاق: ${report.branches.length} فروع (${uniqueDriversCount} سائقاً)`,
    10
  );

  const metrics: Array<string | number> = [
    `إجمالي طلبات ${report.monthName}`,
    report.totalOrders,
    'عدد الفروع والسائقين',
    `${report.branches.length} فروع (${uniqueDriversCount} سائقاً)`,
    'المستهدف الشهري',
    report.totalTarget,
    'المعدل اليومي الفعلي',
    Number(report.companyAverage.toFixed(2)),
    'نسبة تحقيق المستهدف',
    report.totalTarget ? report.totalOrders / report.totalTarget : 0,
  ];
  ws.getRow(4).height = 34;
  metrics.forEach((val, idx) => {
    const col = idx + 1;
    const cell = ws.getCell(4, col);
    cell.value = val;
    cell.border = THIN_BORDER;
    cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
    const isLabel = col % 2 === 1;
    cell.font = {
      name: 'Tahoma',
      size: 9,
      bold: isLabel,
      color: { argb: isLabel ? WHITE : BLACK },
    };
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: isLabel ? GREEN : GREEN_SOFT },
    };
  });
  ws.getCell(4, 2).numFmt = '#,##0';
  ws.getCell(4, 6).numFmt = '#,##0';
  ws.getCell(4, 8).numFmt = '0.00';
  ws.getCell(4, 10).numFmt = '0.0%';

  ws.mergeCells(6, 1, 6, 10);
  const sec1 = ws.getCell(6, 1);
  sec1.value = `أولاً: ملخص الأداء الشهري للفروع (${report.monthName} ${report.year}م)`;
  sec1.font = { name: 'Tahoma', size: 10, bold: true, color: { argb: WHITE } };
  sec1.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: CHARCOAL } };
  sec1.alignment = { horizontal: 'right', vertical: 'middle' };
  ws.getRow(6).height = 24;

  const headers = [
    'م',
    'الفرع',
    'عدد السائقين',
    'تاريخ الزيارة',
    'المستهدف الشهري',
    `إجمالي طلبات ${report.monthName}`,
    'المعدل اليومي الفعلي',
    'المتبقي للمستهدف',
    'نسبة تحقيق المستهدف %',
    'تقييم الأداء',
  ];
  addHeaderRow(ws, 7, headers);

  let rowNum = 8;
  report.branches.forEach((branch, idx) => {
    writeDataRow(
      ws,
      rowNum,
      [
        idx + 1,
        branch.branch,
        branch.driversCount,
        branch.visit ?? '-',
        branch.target,
        branch.total,
        Number(branch.average.toFixed(2)),
        branch.remaining,
        branch.achievement,
        branch.status,
      ],
      { fill: branch.average >= TARGET_PER_DAY ? GREEN_SOFT : WARN_SOFT }
    );
    ws.getCell(rowNum, 5).numFmt = '#,##0';
    ws.getCell(rowNum, 6).numFmt = '#,##0';
    ws.getCell(rowNum, 8).numFmt = '#,##0';
    ws.getCell(rowNum, 7).numFmt = '0.00';
    ws.getCell(rowNum, 9).numFmt = '0.0%';
    rowNum++;
  });

  writeDataRow(
    ws,
    rowNum,
    [
      '-',
      'الإجمالي / المتوسط العام',
      uniqueDriversCount,
      '-',
      report.totalTarget,
      report.totalOrders,
      Number(report.companyAverage.toFixed(2)),
      Math.max(0, report.totalTarget - report.totalOrders),
      report.totalTarget ? report.totalOrders / report.totalTarget : 0,
      'ملخص الشركة',
    ],
    { fill: CHARCOAL, bold: true, textColor: WHITE }
  );
  ws.getCell(rowNum, 5).numFmt = '#,##0';
  ws.getCell(rowNum, 6).numFmt = '#,##0';
  ws.getCell(rowNum, 8).numFmt = '#,##0';
  ws.getCell(rowNum, 7).numFmt = '0.00';
  ws.getCell(rowNum, 9).numFmt = '0.0%';

  rowNum += 2;
  const writeTextSection = (title: string, text: string) => {
    ws.mergeCells(rowNum, 1, rowNum, 10);
    const hdr = ws.getCell(rowNum, 1);
    hdr.value = title;
    hdr.font = { name: 'Tahoma', size: 10, bold: true, color: { argb: WHITE } };
    hdr.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: CHARCOAL } };
    hdr.alignment = { horizontal: 'right', vertical: 'middle' };
    ws.getRow(rowNum).height = 24;

    const lines = text.trim() ? text.split(/\r?\n/) : ['لم تُسجل ملاحظات.'];
    lines.forEach((line, idx) => {
      const r = rowNum + idx + 1;
      ws.mergeCells(r, 1, r, 10);
      const cell = ws.getCell(r, 1);
      cell.value = line;
      cell.font = { name: 'Tahoma', size: 9, color: { argb: BLACK } };
      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: idx % 2 === 0 ? WHITE : GREEN_SOFT },
      };
      cell.border = THIN_BORDER;
      cell.alignment = { horizontal: 'right', vertical: 'middle', wrapText: true };
      ws.getRow(r).height = Math.max(24, Math.min(55, 18 + Math.floor(line.length / 90) * 15));
    });
    rowNum += lines.length + 2;
  };

  writeTextSection(
    'ثانياً: الملاحظات الميدانية العامة والتحديات التشغيلية',
    report.settings.observations
  );
  writeTextSection('ثالثاً: التوصيات المقترحة للشهر التالي', report.settings.recommendations);
}

function writeDriverDetailSheet(ws: ExcelJS.Worksheet, report: MonthlyReportData) {
  const headers = [
    'م',
    'الكود',
    'الفرع',
    'اسم السائق المعتمد',
    'نوع المركبة',
    'تاريخ الزيارة',
    'أيام الإسناد',
    'أيام الإجازة السنوية',
    'المستهدف الشهري',
    `إجمالي طلبات ${report.monthName}`,
    'الأيام المرصودة فعلياً',
    'المعدل اليومي الفعلي',
    'المتبقي للمستهدف',
    'نسبة التحقيق %',
    'تقييم الحالة',
    'الملاحظات الميدانية',
  ];
  styleSheetBase(
    ws,
    [6, 12, 13, 22, 14, 14, 13, 14, 15, 16, 15, 16, 15, 13, 22, 40],
    5,
    4
  );
  addTitleBlock(
    ws,
    `شركة المطعم السعودي (AL SAUDI) - البيان التفصيلي لأداء السائقين (${report.monthName} ${report.year}م)`,
    'يعرض أداء السائق حسب فترة الإسناد خلال الشهر بعد خصم أيام الإجازة السنوية من المستهدف.',
    headers.length
  );
  addHeaderRow(ws, 4, headers);

  let rowNum = 5;
  let seq = 1;
  for (const branch of report.branches) {
    addGroupRow(ws, rowNum, branch.branch, branch.driversCount, headers.length);
    rowNum++;
    for (const driver of branch.rows) {
      writeDataRow(
        ws,
        rowNum,
        [
          seq,
          driver.code,
          branch.branch,
          driver.name,
          driver.vehicle,
          driver.visit ?? '-',
          driver.assignedDays,
          driver.leaveDays,
          driver.target,
          driver.total,
          driver.observedDays,
          Number(driver.average.toFixed(2)),
          driver.remaining,
          driver.achievement,
          driver.status,
          driver.note || '-',
        ],
        {
          fill: driver.average >= TARGET_PER_DAY ? GREEN_SOFT : WARN_SOFT,
          alignRight: [4, 16],
        }
      );
      ws.getCell(rowNum, 9).numFmt = '#,##0';
      ws.getCell(rowNum, 10).numFmt = '#,##0';
      ws.getCell(rowNum, 13).numFmt = '#,##0';
      ws.getCell(rowNum, 12).numFmt = '0.00';
      ws.getCell(rowNum, 14).numFmt = '0.0%';
      seq++;
      rowNum++;
    }

    writeDataRow(
      ws,
      rowNum,
      [
        '-',
        `إجمالي ${branch.branch}`,
        branch.branch,
        `${branch.driversCount} سائقين`,
        '-',
        branch.visit ?? '-',
        branch.rows.reduce((s, r) => s + r.assignedDays, 0),
        branch.leaveDays,
        branch.target,
        branch.total,
        branch.rows.reduce((s, r) => s + r.observedDays, 0),
        Number(branch.average.toFixed(2)),
        branch.remaining,
        branch.achievement,
        branch.status,
        '-',
      ],
      { fill: GREEN_SOFT, bold: true }
    );
    ws.getCell(rowNum, 9).numFmt = '#,##0';
    ws.getCell(rowNum, 10).numFmt = '#,##0';
    ws.getCell(rowNum, 13).numFmt = '#,##0';
    ws.getCell(rowNum, 12).numFmt = '0.00';
    ws.getCell(rowNum, 14).numFmt = '0.0%';
    rowNum++;
  }

  const uniqueDriversCount = new Set(report.drivers.map((d) => d.code)).size;
  writeDataRow(
    ws,
    rowNum,
    [
      '-',
      'الإجمالي العام',
      `${report.branches.length} فروع`,
      `${uniqueDriversCount} سائقاً`,
      '-',
      '-',
      report.drivers.reduce((s, r) => s + r.assignedDays, 0),
      report.drivers.reduce((s, r) => s + r.leaveDays, 0),
      report.totalTarget,
      report.totalOrders,
      report.drivers.reduce((s, r) => s + r.observedDays, 0),
      Number(report.companyAverage.toFixed(2)),
      Math.max(0, report.totalTarget - report.totalOrders),
      report.totalTarget ? report.totalOrders / report.totalTarget : 0,
      'ملخص الشركة',
      '-',
    ],
    { fill: CHARCOAL, bold: true, textColor: WHITE }
  );
  ws.getCell(rowNum, 9).numFmt = '#,##0';
  ws.getCell(rowNum, 10).numFmt = '#,##0';
  ws.getCell(rowNum, 13).numFmt = '#,##0';
  ws.getCell(rowNum, 12).numFmt = '0.00';
  ws.getCell(rowNum, 14).numFmt = '0.0%';
}

async function writeChartsSheet(
  wb: ExcelJS.Workbook,
  ws: ExcelJS.Worksheet,
  report: MonthlyReportData
) {
  styleSheetBase(ws, [24, 15, 15, 13, 4, 24, 24, 24, 24], 5, 1);
  addTitleBlock(
    ws,
    `شركة المطعم السعودي (AL SAUDI) - الرسوم البيانية (${report.monthName} ${report.year}م)`,
    'مقارنة الطلبات الفعلية بالمستهدف الشهري على مستوى الفروع والسائقين.',
    9,
    1
  );

  // Branch summary table in Columns A-D starting at row 4
  addHeaderRow(ws, 4, ['الفرع', 'المستهدف الشهري', 'إجمالي الطلبات', 'التحقيق %']);
  let rowNum = 5;
  report.branches.forEach((branch, idx) => {
    writeDataRow(
      ws,
      rowNum,
      [branch.branch, branch.target, branch.total, branch.achievement],
      { fill: idx % 2 === 0 ? WHITE : GREEN_SOFT, alignRight: [1] }
    );
    ws.getCell(rowNum, 2).numFmt = '#,##0';
    ws.getCell(rowNum, 3).numFmt = '#,##0';
    ws.getCell(rowNum, 4).numFmt = '0.0%';
    rowNum++;
  });

  // Render & embed Branch Chart in Columns F-I (right next to Branch table)
  const branchChart = await renderBranchChartPng(report.branches);
  const branchImageId = wb.addImage({
    buffer: branchChart.buffer,
    extension: 'png',
  });
  ws.addImage(branchImageId, {
    tl: { col: 5, row: 3 },
    ext: { width: 740, height: 354 },
  });

  // Driver summary table starting below both the branch table and branch chart
  const driverStartRow = Math.max(rowNum + 2, 23);
  addHeaderRow(ws, driverStartRow, ['السائق', 'المستهدف الشهري', 'إجمالي الطلبات', 'التحقيق %']);
  let drvRow = driverStartRow + 1;
  report.drivers.forEach((driver, idx) => {
    writeDataRow(
      ws,
      drvRow,
      [`${driver.name} (${driver.code})`, driver.target, driver.total, driver.achievement],
      { fill: idx % 2 === 0 ? WHITE : GREEN_SOFT, alignRight: [1] }
    );
    ws.getCell(drvRow, 2).numFmt = '#,##0';
    ws.getCell(drvRow, 3).numFmt = '#,##0';
    ws.getCell(drvRow, 4).numFmt = '0.0%';
    drvRow++;
  });

  // Render & embed Driver Chart beside the Driver table
  const driverChart = await renderDriverChartPng(report.drivers);
  const driverImageId = wb.addImage({
    buffer: driverChart.buffer,
    extension: 'png',
  });
  const scaledDriverHeight = Math.round((driverChart.height / driverChart.width) * 740);
  ws.addImage(driverImageId, {
    tl: { col: 5, row: driverStartRow - 1 },
    ext: { width: 740, height: scaledDriverHeight },
  });
}

function addLogoToAllSheets(wb: ExcelJS.Workbook, logoBase64: string | null) {
  if (!logoBase64) return;
  const logoId = wb.addImage({
    base64: logoBase64,
    extension: 'png',
  });
  for (const ws of wb.worksheets) {
    ws.addImage(logoId, {
      tl: { col: 0.14, row: 0.16 },
      ext: { width: 112, height: 48 },
    });
  }
}

function triggerDownload(buffer: ArrayBuffer, filename: string) {
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function writeMovementLogSheet(
  ws: ExcelJS.Worksheet,
  report: MonthlyReportData,
  branchFilter = 'جميع الفروع'
) {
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

  const headers = [
    'م',
    'التاريخ',
    'الفرع',
    'كود السائق',
    'اسم السائق',
    'رقم الفاتورة',
    'وقت الطلب',
    'مكان الطلب',
    'وقت خروج السائق',
    'وقت العودة',
    'مدة الرحلة (دقيقة)',
    'حالة الطلب',
  ];
  const scopeLabel =
    branchFilter && branchFilter !== 'جميع الفروع' ? `فرع ${branchFilter}` : 'جميع الفروع';
  styleSheetBase(ws, [6, 14, 14, 12, 22, 16, 13, 24, 15, 13, 15, 22], 6, 1);
  addTitleBlock(
    ws,
    `شركة المطعم السعودي (AL SAUDI) - تقرير سجل حركة السائقين الميداني (${report.monthName} ${report.year}م)`,
    `النطاق: ${scopeLabel}  |  إجمالي الحركات: ${scopedLogs.length}  |  السائقون المشاركون: ${driverSet.size}  |  الفروع: ${branchSet.size}  |  متوسط زمن الرحلة: ${avgDuration !== null ? `${avgDuration} دقيقة` : '-'}`,
    headers.length
  );
  addHeaderRow(ws, 4, headers);

  if (scopedLogs.length === 0) {
    ws.mergeCells(5, 1, 5, headers.length);
    const emptyCell = ws.getCell(5, 1);
    emptyCell.value = 'لا توجد سجلات حركة سائقين مسجلة في هذا النطاق.';
    emptyCell.font = { name: 'Tahoma', size: 10, color: { argb: CHARCOAL } };
    emptyCell.alignment = { horizontal: 'center', vertical: 'middle' };
    emptyCell.border = THIN_BORDER;
    ws.getRow(5).height = 28;
    return;
  }

  let rowNum = 5;
  scopedLogs.forEach((log, idx) => {
    const duration = calcMovementDurationMinutes(log.exitTime, log.returnTime);
    writeDataRow(
      ws,
      rowNum,
      [
        idx + 1,
        log.date,
        log.branch,
        log.driverCode || '-',
        log.driverName || '-',
        log.invoiceNumber || '-',
        log.orderTime || '-',
        log.location || '-',
        log.exitTime || '-',
        log.returnTime || '-',
        duration !== null ? duration : '-',
        log.orderStatus || '-',
      ],
      {
        fill: idx % 2 === 0 ? WHITE : GREEN_SOFT,
        alignRight: [5, 8, 12],
      }
    );
    rowNum++;
  });
}

export async function exportTrackerWorkbook(
  db: TrackerDatabase,
  year: number,
  month: number
): Promise<void> {
  const report = collectMonthData(db, year, month);
  const wb = new ExcelJS.Workbook();
  const monthlyWs = wb.addWorksheet(`المتابعة الشهرية (${report.monthName})`);
  writeMonthlySheet(monthlyWs, report);
  const dailyWs = wb.addWorksheet(`الرصد اليومي (1-${report.days.length} ${report.monthName})`);
  writeDailySheet(dailyWs, report);
  const mgmtWs = wb.addWorksheet('تقرير الإدارة (نهاية الشهر)');
  writeManagementSheet(mgmtWs, report);
  const chartsWs = wb.addWorksheet(`الرسوم البيانية (${report.monthName})`);
  await writeChartsSheet(wb, chartsWs, report);

  const logoBase64 = await loadLogoBase64();
  addLogoToAllSheets(wb, logoBase64);

  const buffer = await wb.xlsx.writeBuffer();
  triggerDownload(
    buffer as ArrayBuffer,
    `AlSaudi_Monthly_Tracker_${year}_${String(month).padStart(2, '0')}.xlsx`
  );
}

export async function exportExecutiveWorkbook(
  db: TrackerDatabase,
  year: number,
  month: number
): Promise<void> {
  const report = collectMonthData(db, year, month);
  const wb = new ExcelJS.Workbook();
  const execWs = wb.addWorksheet('التقرير التنفيذي والملاحظات');
  writeExecutiveSheet(execWs, report);
  const detailWs = wb.addWorksheet(`تفاصيل أداء السائقين (${report.monthName})`);
  writeDriverDetailSheet(detailWs, report);
  const chartsWs = wb.addWorksheet(`الرسوم البيانية (${report.monthName})`);
  await writeChartsSheet(wb, chartsWs, report);

  const logoBase64 = await loadLogoBase64();
  addLogoToAllSheets(wb, logoBase64);

  const buffer = await wb.xlsx.writeBuffer();
  triggerDownload(
    buffer as ArrayBuffer,
    `AlSaudi_Executive_Report_${year}_${String(month).padStart(2, '0')}.xlsx`
  );
}

export async function exportMovementLogWorkbook(
  db: TrackerDatabase,
  year: number,
  month: number,
  branchFilter = 'جميع الفروع'
): Promise<void> {
  const report = collectMonthData(db, year, month);
  const wb = new ExcelJS.Workbook();
  const movementWs = wb.addWorksheet(`سجل حركة السائقين (${report.monthName})`);
  writeMovementLogSheet(movementWs, report, branchFilter);

  const logoBase64 = await loadLogoBase64();
  addLogoToAllSheets(wb, logoBase64);

  const branchSuffix =
    branchFilter && branchFilter !== 'جميع الفروع'
      ? `_${branchFilter.replace(/\s+/g, '_')}`
      : '';
  const buffer = await wb.xlsx.writeBuffer();
  triggerDownload(
    buffer as ArrayBuffer,
    `AlSaudi_Movement_Log_${year}_${String(month).padStart(2, '0')}${branchSuffix}.xlsx`
  );
}

export async function importDailyOrdersFromExcelFiles(
  files: FileList,
  activeDriverCodes: string[]
): Promise<Record<string, number>> {
  const driverMap = new Map<string, string>();
  for (const c of activeDriverCodes) {
    driverMap.set(c.toLowerCase(), c);
  }
  const combined: Record<string, number> = {};

  for (const file of Array.from(files)) {
    const buffer = await file.arrayBuffer();
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(buffer);
    const ws = wb.worksheets[0];
    if (!ws) {
      throw new Error(`الملف ${file.name} لا يحتوي على أي ورقة عمل.`);
    }

    const fileRecords: Record<string, number> = {};
    let codeCol: number | null = null;
    let ordersCol: number | null = null;

    const firstRow = ws.getRow(1);
    for (let c = 1; c <= ws.columnCount; c++) {
      const header = String(firstRow.getCell(c).value ?? '').trim().toLowerCase();
      if (header.includes('code') || header.includes('كود')) codeCol = c;
      if (header.includes('order') || header.includes('طلب')) ordersCol = c;
    }

    if (codeCol !== null && ordersCol !== null) {
      for (let r = 2; r <= ws.rowCount; r++) {
        const row = ws.getRow(r);
        const codeVal = row.getCell(codeCol).value;
        if (typeof codeVal !== 'string') continue;
        const foundCode = driverMap.get(codeVal.trim().toLowerCase());
        if (!foundCode) continue;
        const rawOrder = row.getCell(ordersCol).value;
        const num = typeof rawOrder === 'number' ? rawOrder : Number(rawOrder);
        if (Number.isFinite(num) && num >= 0 && num <= 150) {
          fileRecords[foundCode] = (fileRecords[foundCode] ?? 0) + Math.trunc(num);
        }
      }
    } else {
      for (let r = 1; r <= ws.rowCount; r++) {
        const row = ws.getRow(r);
        const vals: unknown[] = [];
        for (let c = 1; c <= Math.min(15, ws.columnCount); c++) {
          vals.push(row.getCell(c).value);
        }
        let foundCode: string | null = null;
        for (const v of vals) {
          if (typeof v === 'string') {
            const match = driverMap.get(v.trim().toLowerCase());
            if (match) {
              foundCode = match;
              break;
            }
          }
        }
        if (foundCode) {
          const numbers = vals
            .filter((v): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 150)
            .map((v) => Math.trunc(v));
          if (numbers.length > 0) {
            fileRecords[foundCode] = (fileRecords[foundCode] ?? 0) + numbers[numbers.length - 1];
          }
        }
      }
    }

    if (Object.keys(fileRecords).length === 0) {
      throw new Error(`لم يتم العثور على أكواد سائقين مطابقة في الملف: ${file.name}`);
    }

    for (const [code, count] of Object.entries(fileRecords)) {
      combined[code] = (combined[code] ?? 0) + count;
    }
  }

  return combined;
}
