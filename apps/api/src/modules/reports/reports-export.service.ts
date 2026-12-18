import { Injectable } from '@nestjs/common';
import { PaymentType, ReportExportFormat, RevenueReport } from '@playzone/shared';
import ExcelJS from 'exceljs';
import { PDFDocument, PDFFont, PDFPage, rgb, StandardFonts } from 'pdf-lib';
import { buildRevenueReportCsv, toPdfAscii } from './domain/report-calculator';

export interface ExportedReportFile {
  buffer: Buffer;
  contentType: string;
  filename: string;
}

const VND_FORMAT = '#,##0';
const A4_WIDTH = 595.28;
const A4_HEIGHT = 841.89;

function formatAsciiVnd(amount: number): string {
  const sign = amount < 0 ? '-' : '';
  return `${sign}${Math.abs(amount).toLocaleString('en-US')} VND`;
}

function safeFilenamePart(value: string): string {
  return value.replace(/[^a-zA-Z0-9_-]/g, '-');
}

function fitText(text: string, font: PDFFont, size: number, maxWidth: number): string {
  const clean = toPdfAscii(text);
  if (font.widthOfTextAtSize(clean, size) <= maxWidth) return clean;
  const ellipsis = '...';
  let cut = clean.length;
  while (cut > 0 && font.widthOfTextAtSize(clean.slice(0, cut) + ellipsis, size) > maxWidth) {
    cut--;
  }
  return cut > 0 ? clean.slice(0, cut) + ellipsis : ellipsis;
}

@Injectable()
export class ReportsExportService {
  async export(report: RevenueReport, format: ReportExportFormat): Promise<ExportedReportFile> {
    const sportSuffix = report.filters.sportSlug
      ? `-${safeFilenamePart(report.filters.sportSlug)}`
      : '';
    const baseName = `playzone-revenue-${report.filters.fromDate}-to-${report.filters.toDate}${sportSuffix}`;

    if (format === 'csv') {
      return {
        buffer: Buffer.from(buildRevenueReportCsv(report), 'utf8'),
        contentType: 'text/csv; charset=utf-8',
        filename: `${baseName}.csv`,
      };
    }

    if (format === 'xlsx') {
      return {
        buffer: await this.buildWorkbookBuffer(report),
        contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        filename: `${baseName}.xlsx`,
      };
    }

    return {
      buffer: await this.buildPdfBuffer(report),
      contentType: 'application/pdf',
      filename: `${baseName}.pdf`,
    };
  }

  private async buildWorkbookBuffer(report: RevenueReport): Promise<Buffer> {
    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'PlayZone Sports Complex';
    workbook.created = new Date(report.generatedAt);

    const styleHeaderRow = (sheet: ExcelJS.Worksheet, rowNumber: number) => {
      const row = sheet.getRow(rowNumber);
      row.font = { bold: true, color: { argb: 'FFFFFFFF' } };
      row.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0D0D0C' } };
      row.alignment = { vertical: 'middle' };
      row.height = 22;
    };

    // Sheet 1: Summary
    const summarySheet = workbook.addWorksheet('Summary');
    summarySheet.columns = [
      { header: 'Metric', key: 'metric', width: 42 },
      { header: 'Value', key: 'value', width: 26 },
    ];
    styleHeaderRow(summarySheet, 1);
    summarySheet.addRows([
      { metric: 'Period', value: `${report.filters.fromDate} to ${report.filters.toDate}` },
      { metric: 'Days', value: report.filters.days },
      { metric: 'Sport Filter', value: report.filters.sportName ?? 'All sports' },
      { metric: 'Generated At (UTC)', value: report.generatedAt },
      { metric: 'Net Recognized Revenue (VND)', value: report.summary.netRevenue },
      { metric: 'Gross Paid (VND)', value: report.summary.grossPaid },
      { metric: 'Refunded Amount (VND)', value: report.summary.refundedAmount },
      { metric: 'Forfeited Deposits (VND)', value: report.summary.forfeitedDeposits },
      {
        metric: 'Bookings (Confirmed / Checked-in / Completed)',
        value: report.summary.bookingCount,
      },
      { metric: 'Overall Utilization (%)', value: report.summary.utilizationPercent },
      { metric: 'Booked Capacity Hours', value: report.summary.bookedCapacityHours },
      { metric: 'Available Capacity Hours', value: report.summary.availableCapacityHours },
    ]);
    for (const rowIdx of [6, 7, 8, 9]) {
      summarySheet.getCell(`B${rowIdx}`).numFmt = VND_FORMAT;
    }

    // Sheet 2: Daily Revenue
    const dailySheet = workbook.addWorksheet('Daily Revenue');
    dailySheet.columns = [
      { header: 'Date', key: 'date', width: 15 },
      { header: 'Net Revenue (VND)', key: 'netRevenue', width: 20 },
      { header: 'Gross Paid (VND)', key: 'grossPaid', width: 20 },
      { header: 'Refunded (VND)', key: 'refundedAmount', width: 18 },
      { header: 'Bookings', key: 'bookingCount', width: 14 },
    ];
    styleHeaderRow(dailySheet, 1);
    for (const day of report.dailyRevenue) {
      dailySheet.addRow(day);
    }
    const totalRow = dailySheet.addRow({
      date: 'TOTAL',
      netRevenue: report.summary.netRevenue,
      grossPaid: report.summary.grossPaid,
      refundedAmount: report.summary.refundedAmount,
      bookingCount: report.summary.bookingCount,
    });
    totalRow.font = { bold: true };
    for (let r = 2; r <= dailySheet.rowCount; r++) {
      dailySheet.getCell(`B${r}`).numFmt = VND_FORMAT;
      dailySheet.getCell(`C${r}`).numFmt = VND_FORMAT;
      dailySheet.getCell(`D${r}`).numFmt = VND_FORMAT;
    }

    // Sheet 3: Utilization by Sport
    const sportSheet = workbook.addWorksheet('Sport Utilization');
    sportSheet.columns = [
      { header: 'Sport', key: 'sportName', width: 22 },
      { header: 'Booking Unit', key: 'bookingUnit', width: 16 },
      { header: 'Utilization (%)', key: 'utilizationPercent', width: 16 },
      { header: 'Booked Capacity Hours', key: 'bookedCapacityHours', width: 22 },
      { header: 'Available Capacity Hours', key: 'availableCapacityHours', width: 24 },
      { header: 'Net Revenue (VND)', key: 'netRevenue', width: 20 },
      { header: 'Bookings', key: 'bookingCount', width: 12 },
    ];
    styleHeaderRow(sportSheet, 1);
    for (const sport of report.utilizationBySport) {
      sportSheet.addRow(sport);
    }
    for (let r = 2; r <= sportSheet.rowCount; r++) {
      sportSheet.getCell(`F${r}`).numFmt = VND_FORMAT;
    }

    // Sheet 4: Demand by Start Hour
    const hourlySheet = workbook.addWorksheet('Hourly Demand');
    hourlySheet.columns = [
      { header: 'Start Hour', key: 'label', width: 14 },
      { header: 'Utilization (%)', key: 'utilizationPercent', width: 16 },
      { header: 'Booked Capacity Hours', key: 'bookedCapacityHours', width: 22 },
      { header: 'Available Capacity Hours', key: 'availableCapacityHours', width: 24 },
    ];
    styleHeaderRow(hourlySheet, 1);
    for (const point of report.demandByHour) {
      hourlySheet.addRow(point);
    }

    // Sheet 5: Latest Payments
    const paymentsSheet = workbook.addWorksheet('Latest Payments');
    paymentsSheet.columns = [
      { header: 'Paid At (UTC)', key: 'paidAt', width: 24 },
      { header: 'Booking Code', key: 'bookingCode', width: 20 },
      { header: 'Customer', key: 'customerName', width: 24 },
      { header: 'Sport', key: 'sportName', width: 18 },
      { header: 'Facility', key: 'facilityName', width: 18 },
      { header: 'Type', key: 'type', width: 18 },
      { header: 'Method', key: 'method', width: 16 },
      { header: 'Amount (VND)', key: 'signedAmount', width: 18 },
    ];
    styleHeaderRow(paymentsSheet, 1);
    for (const payment of report.recentPayments) {
      paymentsSheet.addRow({
        ...payment,
        signedAmount: payment.type === PaymentType.REFUND ? -payment.amount : payment.amount,
      });
    }
    for (let r = 2; r <= paymentsSheet.rowCount; r++) {
      paymentsSheet.getCell(`H${r}`).numFmt = VND_FORMAT;
    }

    const arrayBuffer = await workbook.xlsx.writeBuffer();
    return Buffer.from(arrayBuffer);
  }

  private async buildPdfBuffer(report: RevenueReport): Promise<Buffer> {
    const pdfDoc = await PDFDocument.create();
    pdfDoc.setTitle('PlayZone Revenue & Utilization Report');
    pdfDoc.setCreator('PlayZone Sports Complex');

    const regular = await pdfDoc.embedFont(StandardFonts.Helvetica);
    const bold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

    const ink = rgb(0.05, 0.05, 0.047);
    const goldDark = rgb(0.42, 0.32, 0.13);
    const gold = rgb(0.776, 0.667, 0.447);
    const muted = rgb(0.27, 0.26, 0.24);
    const line = rgb(0.84, 0.83, 0.8);
    const white = rgb(1, 1, 1);

    const marginX = 42;
    const marginTop = 44;
    const marginBottom = 42;
    const contentWidth = A4_WIDTH - marginX * 2;

    let page: PDFPage = pdfDoc.addPage([A4_WIDTH, A4_HEIGHT]);
    let cursorY = A4_HEIGHT - marginTop;

    const ensureSpace = (needed: number) => {
      if (cursorY - needed < marginBottom) {
        page = pdfDoc.addPage([A4_WIDTH, A4_HEIGHT]);
        cursorY = A4_HEIGHT - marginTop;
      }
    };

    const drawCellText = (
      text: string,
      x: number,
      y: number,
      width: number,
      font: PDFFont,
      size: number,
      color: ReturnType<typeof rgb>,
      align: 'left' | 'right' = 'left',
    ) => {
      const fitted = fitText(text, font, size, width);
      const textWidth = font.widthOfTextAtSize(fitted, size);
      const drawX = align === 'right' ? x + width - textWidth : x;
      page.drawText(fitted, { x: drawX, y, size, font, color });
    };

    // Header
    page.drawText('PLAYZONE SPORTS COMPLEX', {
      x: marginX,
      y: cursorY,
      size: 16,
      font: bold,
      color: ink,
    });
    cursorY -= 16;
    page.drawText('Revenue & Facility Utilization Report (UC-20)', {
      x: marginX,
      y: cursorY,
      size: 11,
      font: bold,
      color: goldDark,
    });
    cursorY -= 14;
    drawCellText(
      `Period: ${report.filters.fromDate} to ${report.filters.toDate} (${report.filters.days} days)  |  Sport: ${report.filters.sportName ?? 'All sports'}  |  Generated: ${report.generatedAt.slice(0, 19).replace('T', ' ')} UTC`,
      marginX,
      cursorY,
      contentWidth,
      regular,
      8.5,
      muted,
    );
    cursorY -= 10;
    page.drawLine({
      start: { x: marginX, y: cursorY },
      end: { x: marginX + contentWidth, y: cursorY },
      thickness: 1.5,
      color: gold,
    });
    cursorY -= 18;

    // 2x2 Summary KPI cards
    const kpis: Array<[string, string, string]> = [
      [
        'NET RECOGNIZED REVENUE',
        formatAsciiVnd(report.summary.netRevenue),
        `Gross: ${formatAsciiVnd(report.summary.grossPaid)} | Refunded: ${formatAsciiVnd(report.summary.refundedAmount)}`,
      ],
      ['BOOKINGS', String(report.summary.bookingCount), 'Confirmed, checked-in, or completed'],
      [
        'OVERALL UTILIZATION',
        `${report.summary.utilizationPercent}%`,
        `${report.summary.bookedCapacityHours} / ${report.summary.availableCapacityHours} capacity-hrs`,
      ],
      [
        'FORFEITED DEPOSITS',
        formatAsciiVnd(report.summary.forfeitedDeposits),
        'Retained from late cancellations (<24h)',
      ],
    ];

    const cardGap = 10;
    const cardWidth = (contentWidth - cardGap) / 2;
    const cardHeight = 50;

    kpis.forEach(([label, value, hint], idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const x = marginX + col * (cardWidth + cardGap);
      const topY = cursorY - row * (cardHeight + cardGap);
      const bottomY = topY - cardHeight;

      page.drawRectangle({
        x,
        y: bottomY,
        width: cardWidth,
        height: cardHeight,
        borderColor: line,
        borderWidth: 0.75,
      });
      drawCellText(label, x + 10, topY - 14, cardWidth - 20, bold, 7.5, goldDark);
      drawCellText(value, x + 10, topY - 30, cardWidth - 20, bold, 13, ink);
      drawCellText(hint, x + 10, topY - 43, cardWidth - 20, regular, 7.5, muted);
    });

    cursorY -= 2 * cardHeight + cardGap + 18;

    const renderTable = (
      title: string,
      columns: Array<{ label: string; width: number; align?: 'left' | 'right' }>,
      rows: string[][],
    ) => {
      ensureSpace(48);
      page.drawText(title, { x: marginX, y: cursorY, size: 10.5, font: bold, color: ink });
      cursorY -= 14;

      const drawHeader = () => {
        const headerHeight = 18;
        page.drawRectangle({
          x: marginX,
          y: cursorY - headerHeight,
          width: contentWidth,
          height: headerHeight,
          color: ink,
        });
        let cursorX = marginX + 6;
        for (const col of columns) {
          drawCellText(
            col.label,
            cursorX,
            cursorY - 12,
            col.width - 12,
            bold,
            8,
            white,
            col.align ?? 'left',
          );
          cursorX += col.width;
        }
        cursorY -= headerHeight + 2;
      };

      drawHeader();

      if (rows.length === 0) {
        page.drawText('No data for this period.', {
          x: marginX + 6,
          y: cursorY - 12,
          size: 8.5,
          font: regular,
          color: muted,
        });
        cursorY -= 26;
        return;
      }

      const rowHeight = 16;
      for (const cells of rows) {
        if (cursorY - rowHeight < marginBottom) {
          page = pdfDoc.addPage([A4_WIDTH, A4_HEIGHT]);
          cursorY = A4_HEIGHT - marginTop;
          drawHeader();
        }
        let cursorX = marginX + 6;
        columns.forEach((col, i) => {
          drawCellText(
            cells[i] ?? '',
            cursorX,
            cursorY - 11,
            col.width - 12,
            regular,
            8.5,
            ink,
            col.align ?? 'left',
          );
          cursorX += col.width;
        });
        cursorY -= rowHeight;
        page.drawLine({
          start: { x: marginX, y: cursorY },
          end: { x: marginX + contentWidth, y: cursorY },
          thickness: 0.5,
          color: line,
        });
      }
      cursorY -= 16;
    };

    renderTable(
      'UTILIZATION BY SPORT',
      [
        { label: 'Sport', width: 140 },
        { label: 'Unit', width: 85 },
        { label: 'Utilization', width: 70, align: 'right' },
        { label: 'Bookings', width: 65, align: 'right' },
        { label: 'Net Revenue', width: contentWidth - 360, align: 'right' },
      ],
      report.utilizationBySport.map((sport) => [
        sport.sportName,
        sport.bookingUnit,
        `${sport.utilizationPercent}%`,
        String(sport.bookingCount),
        formatAsciiVnd(sport.netRevenue),
      ]),
    );

    renderTable(
      'DAILY REVENUE',
      [
        { label: 'Date', width: 95 },
        { label: 'Bookings', width: 70, align: 'right' },
        { label: 'Gross Paid', width: 115, align: 'right' },
        { label: 'Refunded', width: 105, align: 'right' },
        { label: 'Net Revenue', width: contentWidth - 385, align: 'right' },
      ],
      report.dailyRevenue.map((day) => [
        day.date,
        String(day.bookingCount),
        formatAsciiVnd(day.grossPaid),
        formatAsciiVnd(day.refundedAmount),
        formatAsciiVnd(day.netRevenue),
      ]),
    );

    ensureSpace(34);
    page.drawText('PEAK DEMAND HOURS', {
      x: marginX,
      y: cursorY,
      size: 10.5,
      font: bold,
      color: ink,
    });
    cursorY -= 14;
    const peakText =
      report.peakHours.peakHour !== null
        ? `Peak window: ${String(report.peakHours.fromHour).padStart(2, '0')}:00 - ${String(report.peakHours.toHour).padStart(2, '0')}:00  |  Highest hour: ${String(report.peakHours.peakHour).padStart(2, '0')}:00 (${report.peakHours.peakPercent}% utilization)`
        : 'No active slot bookings recorded in this period.';
    drawCellText(peakText, marginX, cursorY, contentWidth, regular, 8.5, muted);
    cursorY -= 20;

    renderTable(
      'LATEST PAYMENTS',
      [
        { label: 'Booking Code', width: 105 },
        { label: 'Customer', width: 115 },
        { label: 'Sport / Facility', width: 120 },
        { label: 'Type', width: 80 },
        { label: 'Amount', width: contentWidth - 420, align: 'right' },
      ],
      report.recentPayments.map((payment) => [
        payment.bookingCode,
        payment.customerName,
        `${payment.sportName} - ${payment.facilityName}`,
        payment.type,
        formatAsciiVnd(payment.type === PaymentType.REFUND ? -payment.amount : payment.amount),
      ]),
    );

    const bytes = await pdfDoc.save();
    return Buffer.from(bytes);
  }
}
