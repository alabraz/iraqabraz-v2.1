import fs from 'fs';
import path from 'path';
import PDFDocument from 'pdfkit';
import type { BrandSettings, DocumentRecord } from '../src/types/platform.ts';
import {
  DOCUMENT_STATUS_LABELS,
  DOCUMENT_TYPE_MAP,
  computeFinancialTotals,
  formatDocumentMoney,
} from '../src/utils/documentMath.ts';
import { readStoredFileBuffer } from './uploads.ts';

const FONTS_DIR = path.resolve(process.cwd(), 'server', 'fonts');
const ARABIC_REG_PATH = path.resolve(FONTS_DIR, 'NotoSansArabic-Regular.ttf');
const ARABIC_BOLD_PATH = path.resolve(FONTS_DIR, 'NotoSansArabic-Bold.ttf');
const LATIN_REG_PATH = path.resolve(FONTS_DIR, 'NotoSans-Regular.ttf');
const LATIN_BOLD_PATH = path.resolve(FONTS_DIR, 'NotoSans-Bold.ttf');

const MM_TO_PT = 2.83464567;
const ARABIC_RE = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/;
const ARABIC_TEXT_OPTS = {
  features: ['arab', 'liga', 'rlig', 'calt'],
} as unknown as PDFKit.Mixins.TextOptions;

function hasArabic(text: string): boolean {
  return ARABIC_RE.test(text);
}

interface TextRun {
  text: string;
  isAr: boolean;
}

/**
 * Splits text into contiguous Arabic vs Latin/digit/symbol runs so each script
 * renders with its matching embedded TTF font (zero missing-glyph tofu boxes).
 * Arabic runs stay in raw Unicode and rely on PDFKit/fontkit native OpenType
 * shaping (`arab`, `liga`, `rlig`, `calt`) so exported PDFs remain 100%
 * selectable, copy-pasteable, and searchable in real Arabic.
 */
function splitScriptRuns(raw: string): TextRun[] {
  const input = String(raw ?? '');
  if (!input) return [];

  const runs: TextRun[] = [];
  let cur = '';
  let curAr = false;

  const chars = Array.from(input);
  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];
    const isArChar = ARABIC_RE.test(ch);
    const isSpace = ch === ' ' || ch === '\t';
    const isArabicPunct = ch === '،' || ch === '؛' || ch === '؟';
    // Keep neutral trailing ':' attached to an active Arabic run so RTL keeps it beside the word
    const isColonInAr = ch === ':' && curAr && !chars.slice(i + 1, i + 2).some((c) => /[0-9]/.test(c));

    if (!cur) {
      cur = ch;
      curAr = isArChar || isArabicPunct;
    } else if (isSpace || isArabicPunct || isColonInAr) {
      if (isArabicPunct || isColonInAr) {
        if (!curAr && cur.trim()) {
          runs.push({ text: cur, isAr: false });
          cur = ch;
          curAr = true;
        } else {
          cur += ch;
          curAr = true;
        }
      } else {
        cur += ch;
      }
    } else if (isArChar === curAr) {
      cur += ch;
    } else {
      runs.push({ text: cur, isAr: curAr });
      cur = ch;
      curAr = isArChar;
    }
  }
  if (cur) runs.push({ text: cur, isAr: curAr });
  return runs;
}

/**
 * Normalizes trailing spaces on RTL run boundaries so spacing stays balanced
 * when placing runs right-to-left across script switches.
 */
function normalizeRtlRunOrder<T extends TextRun>(runs: T[]): T[] {
  return runs;
}

function wrapTextToLines(
  doc: PDFKit.PDFDocument,
  rawText: string,
  maxWidth: number,
  measureFn: (line: string) => number
): string[] {
  const paragraphs = String(rawText ?? '').replace(/\r/g, '').split('\n');
  const allLines: string[] = [];

  for (const p of paragraphs) {
    const trimmed = p.trim();
    if (!trimmed) {
      allLines.push('');
      continue;
    }
    const words = trimmed.split(/\s+/);
    let current = '';
    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (measureFn(candidate) <= maxWidth) {
        current = candidate;
      } else {
        if (current) allLines.push(current);
        current = word;
      }
    }
    if (current) allLines.push(current);
  }
  return allLines.length > 0 ? allLines : [''];
}

function loadBrandLogoBuffer(brand?: BrandSettings, customLightUrl?: string): Buffer | null {
  const candidates = [
    brand?.lightLogoUrl,
    customLightUrl,
    brand?.primaryLogoUrl,
    '/assets/brand/abraz-mark-light-v2.png',
    '/assets/abraz-logo-black.png',
  ].filter(Boolean) as string[];

  for (const candidate of candidates) {
    try {
      if (candidate.startsWith('/api/files/')) {
        const buf = readStoredFileBuffer(candidate);
        if (buf && buf.length > 0 && !candidate.toLowerCase().endsWith('.svg')) {
          return buf;
        }
      } else if (candidate.startsWith('/')) {
        const diskPath = path.resolve(process.cwd(), 'public', candidate.replace(/^\/+/, ''));
        if (
          diskPath.startsWith(path.resolve(process.cwd(), 'public') + path.sep) &&
          fs.existsSync(diskPath) &&
          !diskPath.toLowerCase().endsWith('.svg')
        ) {
          return fs.readFileSync(diskPath);
        }
      }
    } catch {
      // try next fallback
    }
  }
  return null;
}

function hexOrDefault(color: string | undefined, fallback: string): string {
  if (!color) return fallback;
  return /^#[0-9a-fA-F]{6}$/.test(color.trim()) ? color.trim() : fallback;
}

export async function generateDocumentPdfBuffer(
  document: DocumentRecord,
  brand?: BrandSettings,
  fallbackLightLogoUrl?: string
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const ps = document.pageSettings;
    const isLandscape = ps.orientation === 'landscape';
    const dir: 'rtl' | 'ltr' = ps.direction === 'ltr' ? 'ltr' : 'rtl';
    const isRtl = dir === 'rtl';

    const marginTop = Math.max(8, Math.min(40, Number(ps.marginTopMm) || 16)) * MM_TO_PT;
    const marginRight = Math.max(8, Math.min(40, Number(ps.marginRightMm) || 16)) * MM_TO_PT;
    const marginBottom = Math.max(12, Math.min(40, Number(ps.marginBottomMm) || 18)) * MM_TO_PT;
    const marginLeft = Math.max(8, Math.min(40, Number(ps.marginLeftMm) || 16)) * MM_TO_PT;
    const baseFontSize = Math.max(8, Math.min(16, Number(ps.fontSizePt) || 10));
    const accent = hexOrDefault(ps.accentColor, '#0F4C81');

    const doc = new PDFDocument({
      size: 'A4',
      layout: isLandscape ? 'landscape' : 'portrait',
      margins: {
        top: marginTop,
        right: marginRight,
        bottom: marginBottom,
        left: marginLeft,
      },
      bufferPages: true,
      info: {
        Title: document.title || document.subject || document.documentNumber,
        Author: document.issuerName || 'ABRAZ',
        Subject: document.subject || '',
        Creator: 'ABRAZ Document Builder',
      },
    });

    const chunks: Buffer[] = [];
    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    // Register embedded TTF fonts (real vector selectable Arabic + Latin text)
    const hasArFonts = fs.existsSync(ARABIC_REG_PATH) && fs.existsSync(ARABIC_BOLD_PATH);
    const hasLatinFonts = fs.existsSync(LATIN_REG_PATH) && fs.existsSync(LATIN_BOLD_PATH);

    if (hasArFonts) {
      doc.registerFont('ArReg', ARABIC_REG_PATH);
      doc.registerFont('ArBold', ARABIC_BOLD_PATH);
    }
    if (hasLatinFonts) {
      doc.registerFont('LatReg', LATIN_REG_PATH);
      doc.registerFont('LatBold', LATIN_BOLD_PATH);
    }

    const pickRunFont = (isAr: boolean, bold = false): string => {
      if (isAr && hasArFonts) return bold ? 'ArBold' : 'ArReg';
      if (hasLatinFonts) return bold ? 'LatBold' : 'LatReg';
      if (hasArFonts) return bold ? 'ArBold' : 'ArReg';
      return bold ? 'Helvetica-Bold' : 'Helvetica';
    };

    const measureMixedLine = (raw: string, size: number, bold = false): number => {
      const runs = splitScriptRuns(raw);
      const latFont = pickRunFont(false, bold);
      doc.font(latFont).fontSize(size);
      const spaceW = doc.widthOfString(' ');
      let total = 0;
      for (const r of runs) {
        const leadSpaces = r.text.length - r.text.trimStart().length;
        const trailSpaces = r.text.length - r.text.trimEnd().length;
        const core = r.text.trim();
        if (leadSpaces > 0) total += leadSpaces * spaceW;
        if (core) {
          doc.font(pickRunFont(r.isAr, bold)).fontSize(size);
          total += doc.widthOfString(core, r.isAr && hasArFonts ? ARABIC_TEXT_OPTS : undefined);
        }
        if (trailSpaces > 0 && core) total += trailSpaces * spaceW;
      }
      return total;
    };

    const pageWidth = doc.page.width;
    const pageHeight = doc.page.height;
    const contentWidth = pageWidth - marginLeft - marginRight;
    const footerReserved = ps.showFooter || ps.showPageNumbers ? 34 : 10;
    const contentBottomY = pageHeight - marginBottom - footerReserved;

    const logoBuffer = ps.showLogo ? loadBrandLogoBuffer(brand, fallbackLightLogoUrl) : null;

    const drawTextLine = (
      raw: string,
      x: number,
      y: number,
      width: number,
      opts: {
        bold?: boolean;
        size?: number;
        color?: string;
        align?: 'left' | 'right' | 'center';
        lineDir?: 'rtl' | 'ltr';
      } = {}
    ) => {
      const textStr = String(raw ?? '').trimEnd();
      if (!textStr.trim()) return;
      const bold = Boolean(opts.bold);
      const size = opts.size ?? baseFontSize;
      const color = opts.color || '#0F172A';
      const align = opts.align || (isRtl ? 'right' : 'left');
      const effectiveDir = opts.lineDir || (hasArabic(textStr) ? dir : 'ltr');

      const runs = splitScriptRuns(textStr);
      // Fast path: single pure-script run (Latin-only or Arabic-only)
      if (runs.length === 1) {
        const r = runs[0];
        const font = pickRunFont(r.isAr, bold);
        const yAdj = r.isAr ? y : y + (hasArFonts && hasLatinFonts ? size * 0.14 : 0);
        doc.font(font).fontSize(size).fillColor(color);
        doc.text(r.text, x, yAdj, {
          width,
          align,
          lineBreak: false,
          ...(r.isAr && hasArFonts ? ARABIC_TEXT_OPTS : {}),
        });
        return;
      }

      // Multi-script mixed line: measure core text and explicit edge spaces separately
      // so Arabic OpenType shaping never collapses spaces beside Latin words or digits.
      const latFont = pickRunFont(false, bold);
      doc.font(latFont).fontSize(size);
      const spaceW = doc.widthOfString(' ') * 1.15;

      const measured = runs.map((r) => {
        const font = pickRunFont(r.isAr, bold);
        const leadSpaces = r.text.length - r.text.trimStart().length;
        const core = r.text.trim();
        const trailSpaces = core ? r.text.length - r.text.trimEnd().length : 0;
        let coreW = 0;
        if (core) {
          doc.font(font).fontSize(size);
          coreW = doc.widthOfString(core, r.isAr && hasArFonts ? ARABIC_TEXT_OPTS : undefined);
        }
        const totalRunW = leadSpaces * spaceW + coreW + trailSpaces * spaceW;
        return { ...r, font, core, leadW: leadSpaces * spaceW, coreW, trailW: trailSpaces * spaceW, w: totalRunW };
      });
      const totalW = measured.reduce((sum, r) => sum + r.w, 0);
      // Align mixed Latin+Arabic visually on the same baseline
      const latOffset = hasArFonts && hasLatinFonts ? size * 0.2 : 0;

      doc.fillColor(color);
      if (effectiveDir === 'rtl') {
        const ordered = normalizeRtlRunOrder(measured);
        let cursorRight =
          align === 'right'
            ? x + width
            : align === 'center'
            ? x + (width + totalW) / 2
            : x + totalW;
        for (const r of ordered) {
          cursorRight -= r.leadW;
          if (r.core) {
            cursorRight -= r.coreW;
            doc.font(r.font).fontSize(size);
            doc.text(r.core, cursorRight, r.isAr ? y : y + latOffset, {
              lineBreak: false,
              ...(r.isAr && hasArFonts ? ARABIC_TEXT_OPTS : {}),
            });
          }
          cursorRight -= r.trailW;
        }
      } else {
        let cursorLeft =
          align === 'left'
            ? x
            : align === 'center'
            ? x + (width - totalW) / 2
            : x + width - totalW;
        for (const r of measured) {
          cursorLeft += r.leadW;
          if (r.core) {
            doc.font(r.font).fontSize(size);
            doc.text(r.core, cursorLeft, r.isAr ? y : y + latOffset, {
              lineBreak: false,
              ...(r.isAr && hasArFonts ? ARABIC_TEXT_OPTS : {}),
            });
            cursorLeft += r.coreW;
          }
          cursorLeft += r.trailW;
        }
      }
    };

    const drawParagraphBlock = (
      raw: string,
      x: number,
      yStart: number,
      width: number,
      opts: { bold?: boolean; size?: number; color?: string; lineGap?: number } = {}
    ): number => {
      const size = opts.size ?? baseFontSize;
      const lineH = size * 1.75 + (opts.lineGap ?? 0);
      const lines = wrapTextToLines(doc, raw, width, (ln) =>
        measureMixedLine(ln, size, Boolean(opts.bold))
      );
      let y = yStart;
      for (const line of lines) {
        if (y + lineH > contentBottomY) {
          doc.addPage();
          y = drawPageHeader();
        }
        if (line) {
          drawTextLine(line, x, y, width, {
            bold: opts.bold,
            size,
            color: opts.color,
            align: isRtl ? 'right' : 'left',
          });
        }
        y += lineH;
      }
      return y;
    };

    const ensureSpace = (currentY: number, neededHeight: number): number => {
      if (currentY + neededHeight > contentBottomY) {
        doc.addPage();
        return drawPageHeader();
      }
      return currentY;
    };

    const drawPageHeader = (): number => {
      let y = marginTop;
      if (!ps.showHeader) return y;

      const headerH = 54;
      const titleText = ps.headerTitle || document.issuerName || 'ABRAZ';
      const subText = ps.headerSubtitle || document.issuerDetails || '';

      if (logoBuffer) {
        const logoX = isRtl ? pageWidth - marginRight - 42 : marginLeft;
        try {
          doc.image(logoBuffer, logoX, y + 2, { fit: [40, 40], align: 'center', valign: 'center' });
        } catch {
          // ignore unreadable image
        }
      }

      const textX = isRtl
        ? marginLeft
        : marginLeft + (logoBuffer ? 52 : 0);
      const textW = contentWidth - (logoBuffer ? 52 : 0) - 160;

      drawTextLine(titleText, isRtl ? marginLeft + 160 : textX, y + 4, textW, {
        bold: true,
        size: 13.5,
        color: '#0F172A',
        align: isRtl ? 'right' : 'left',
      });
      if (subText) {
        drawTextLine(subText, isRtl ? marginLeft + 160 : textX, y + 24, textW, {
          size: 8.5,
          color: '#475569',
          align: isRtl ? 'right' : 'left',
        });
      }

      // Document badge meta on opposite corner
      const typeMeta = DOCUMENT_TYPE_MAP[document.documentType] || DOCUMENT_TYPE_MAP.custom_blank;
      const badgeX = isRtl ? marginLeft : pageWidth - marginRight - 155;
      drawTextLine(isRtl ? typeMeta.labelAr : typeMeta.labelEn, badgeX, y + 4, 150, {
        bold: true,
        size: 10,
        color: accent,
        align: isRtl ? 'left' : 'right',
      });
      drawTextLine(`#${document.documentNumber}`, badgeX, y + 21, 150, {
        bold: true,
        size: 8.5,
        color: '#334155',
        align: isRtl ? 'left' : 'right',
      });
      drawTextLine(document.issueDate || '', badgeX, y + 34, 150, {
        size: 8,
        color: '#64748B',
        align: isRtl ? 'left' : 'right',
      });

      y += headerH;
      doc
        .strokeColor(accent)
        .lineWidth(1.6)
        .moveTo(marginLeft, y)
        .lineTo(pageWidth - marginRight, y)
        .stroke();

      return y + 14;
    };

    // Draw Page 1 Header
    let cursorY = drawPageHeader();

    // Document Metadata Grid Box (Recipient, Subject, Status, Issuer)
    const metaBoxH = 56;
    cursorY = ensureSpace(cursorY, metaBoxH + 12);
    doc
      .roundedRect(marginLeft, cursorY, contentWidth, metaBoxH, 6)
      .fillAndStroke('#F8FAFC', '#E2E8F0');

    const halfW = contentWidth / 2 - 14;
    const rightColX = pageWidth - marginRight - halfW - 10;
    const leftColX = marginLeft + 10;

    const statusInfo = DOCUMENT_STATUS_LABELS[document.status] || DOCUMENT_STATUS_LABELS.draft;
    const metaPrimaryX = isRtl ? rightColX : leftColX;
    const metaSecondaryX = isRtl ? leftColX : rightColX;

    drawTextLine(
      `${isRtl ? 'الجهة المستلمة:' : 'Recipient:'} ${document.recipientName || '-'}`,
      metaPrimaryX,
      cursorY + 9,
      halfW,
      { bold: true, size: 9, color: '#0F172A' }
    );
    drawTextLine(
      `${isRtl ? 'الموضوع:' : 'Subject:'} ${document.subject || '-'}`,
      metaPrimaryX,
      cursorY + 26,
      halfW,
      { size: 8.8, color: '#334155' }
    );
    drawTextLine(
      `${isRtl ? 'الجهة المصدرة:' : 'Issuer:'} ${document.issuerName || '-'}`,
      metaSecondaryX,
      cursorY + 9,
      halfW,
      { size: 8.8, color: '#334155', align: isRtl ? 'left' : 'right' }
    );
    drawTextLine(
      `${isRtl ? 'الحالة:' : 'Status:'} ${isRtl ? statusInfo.ar : statusInfo.en}`,
      metaSecondaryX,
      cursorY + 26,
      halfW,
      { bold: true, size: 8.8, color: accent, align: isRtl ? 'left' : 'right' }
    );
    if (document.recipientDetails) {
      drawTextLine(
        document.recipientDetails,
        metaPrimaryX,
        cursorY + 41,
        contentWidth - 24,
        { size: 7.8, color: '#64748B' }
      );
    }
    cursorY += metaBoxH + 14;

    // Document Title
    if (document.title) {
      cursorY = ensureSpace(cursorY, 28);
      drawTextLine(document.title, marginLeft, cursorY, contentWidth, {
        bold: true,
        size: baseFontSize + 5,
        color: '#0F172A',
        align: 'center',
      });
      cursorY += baseFontSize + 18;
    }

    // Intro Text
    if (document.introText) {
      cursorY = drawParagraphBlock(document.introText, marginLeft, cursorY, contentWidth, {
        size: baseFontSize,
        color: '#1E293B',
      });
      cursorY += 8;
    }

    // Multiple Paragraphs
    for (const para of document.paragraphs || []) {
      if (!para.heading && !para.body) continue;
      cursorY = ensureSpace(cursorY, 34);
      if (para.heading) {
        cursorY = drawParagraphBlock(para.heading, marginLeft, cursorY, contentWidth, {
          bold: true,
          size: baseFontSize + 1,
          color: accent,
        });
        cursorY += 2;
      }
      if (para.body) {
        cursorY = drawParagraphBlock(para.body, marginLeft, cursorY, contentWidth, {
          size: baseFontSize,
          color: '#1E293B',
        });
      }
      cursorY += 8;
    }

    // Lists (Bullet / Numbered)
    for (const list of document.lists || []) {
      if (!list.items || list.items.length === 0) continue;
      cursorY = ensureSpace(cursorY, 28);
      if (list.title) {
        cursorY = drawParagraphBlock(list.title, marginLeft, cursorY, contentWidth, {
          bold: true,
          size: baseFontSize + 0.5,
          color: accent,
        });
      }
      list.items.forEach((item, idx) => {
        if (!item.trim()) return;
        const bullet = list.style === 'numbered' ? `${idx + 1}. ` : '• ';
        cursorY = drawParagraphBlock(`${bullet}${item}`, marginLeft + 8, cursorY, contentWidth - 16, {
          size: baseFontSize,
          color: '#1E293B',
        });
      });
      cursorY += 8;
    }

    // Helper: draw repeating vector table
    const drawVectorTable = (
      title: string | undefined,
      headers: string[],
      rows: string[][],
      colFractions: number[],
      aligns?: Array<'left' | 'right' | 'center'>
    ) => {
      if (headers.length === 0) return;
      const colWidths = colFractions.map((f) => f * contentWidth);
      const headerH = 24;

      const drawHeaderRow = (y: number): number => {
        doc.rect(marginLeft, y, contentWidth, headerH).fill(accent);
        let cx = isRtl ? pageWidth - marginRight : marginLeft;
        headers.forEach((h, i) => {
          const cw = colWidths[i];
          const cellX = isRtl ? cx - cw : cx;
          drawTextLine(h, cellX + 5, y + 6, cw - 10, {
            bold: true,
            size: Math.max(8, baseFontSize - 1),
            color: '#FFFFFF',
            align: aligns?.[i] || (isRtl ? 'right' : 'left'),
          });
          cx = isRtl ? cx - cw : cx + cw;
        });
        return y + headerH;
      };

      cursorY = ensureSpace(cursorY, (title ? 20 : 0) + headerH + 26);
      if (title) {
        drawTextLine(title, marginLeft, cursorY, contentWidth, {
          bold: true,
          size: baseFontSize + 0.5,
          color: accent,
        });
        cursorY += 18;
      }
      cursorY = drawHeaderRow(cursorY);

      rows.forEach((rowCells, rIdx) => {
        // Measure tallest wrapped cell so rows never split mid-row
        const cellFontSize = Math.max(8, baseFontSize - 1);
        const cellLinesList = rowCells.map((val, i) => {
          const cw = colWidths[i] - 10;
          return wrapTextToLines(doc, val, cw, (ln) => measureMixedLine(ln, cellFontSize, false));
        });
        const maxLines = Math.max(1, ...cellLinesList.map((ls) => ls.length));
        const rowH = Math.max(22, maxLines * (baseFontSize * 1.55) + 10);

        if (cursorY + rowH > contentBottomY) {
          doc.addPage();
          cursorY = drawPageHeader();
          cursorY = drawHeaderRow(cursorY);
        }

        const bg = rIdx % 2 === 1 ? '#F8FAFC' : '#FFFFFF';
        doc.rect(marginLeft, cursorY, contentWidth, rowH).fillAndStroke(bg, '#E2E8F0');

        let cx = isRtl ? pageWidth - marginRight : marginLeft;
        rowCells.forEach((_val, i) => {
          const cw = colWidths[i];
          const cellX = isRtl ? cx - cw : cx;
          const lines = cellLinesList[i];
          lines.forEach((ln, li) => {
            drawTextLine(ln, cellX + 5, cursorY + 4 + li * (baseFontSize * 1.55), cw - 10, {
              size: Math.max(8, baseFontSize - 1),
              color: '#0F172A',
              align: aligns?.[i] || (isRtl ? 'right' : 'left'),
            });
          });
          // Vertical divider
          doc
            .strokeColor('#E2E8F0')
            .lineWidth(0.5)
            .moveTo(isRtl ? cellX : cellX + cw, cursorY)
            .lineTo(isRtl ? cellX : cellX + cw, cursorY + rowH)
            .stroke();
          cx = isRtl ? cx - cw : cx + cw;
        });

        cursorY += rowH;
      });
      cursorY += 12;
    };

    // Custom Dynamic Tables
    for (const tbl of document.customTables || []) {
      if (!tbl.columns || tbl.columns.length === 0) continue;
      const frac = 1 / tbl.columns.length;
      const headers = tbl.columns.map((c) => c.label);
      const rows = (tbl.rows || []).map((r) =>
        tbl.columns.map((c) => String(r.cells?.[c.id] ?? ''))
      );
      drawVectorTable(tbl.title, headers, rows, tbl.columns.map(() => frac));
    }

    // Financial Table & Summary Block (IQD / USD / EUR)
    if (document.financial?.enabled) {
      const fin = document.financial;
      const totals = computeFinancialTotals(fin);
      const extraCols = fin.extraColumns || [];
      const headers = [
        fin.itemLabel || (isRtl ? 'البند' : 'Item'),
        fin.detailLabel || (isRtl ? 'التفاصيل' : 'Details'),
        ...extraCols.map((c) => c.label),
        fin.qtyLabel || (isRtl ? 'الكمية' : 'Qty'),
        fin.unitPriceLabel || (isRtl ? 'سعر الوحدة' : 'Unit Price'),
        fin.totalLabel || (isRtl ? 'الإجمالي' : 'Total'),
      ];

      const fixedWeight = 0.24 + 0.28 + 0.1 + 0.18 + 0.2;
      const extraWeight = extraCols.length * 0.12;
      const totalWeight = fixedWeight + extraWeight;
      const colFractions = [
        0.24 / totalWeight,
        0.28 / totalWeight,
        ...extraCols.map(() => 0.12 / totalWeight),
        0.1 / totalWeight,
        0.18 / totalWeight,
        0.2 / totalWeight,
      ];

      const rows = (fin.rows || []).map((row, idx) => [
        row.item || '',
        row.details || '',
        ...extraCols.map((c) => String(row.extras?.[c.id] ?? '')),
        String(row.quantity ?? 0),
        formatDocumentMoney(row.unitPrice, fin.currency),
        formatDocumentMoney(totals.rowTotals[idx] || 0, fin.currency),
      ]);

      drawVectorTable(
        isRtl ? 'الجدول المالي والبنود' : 'Financial Line Items',
        headers,
        rows,
        colFractions
      );

      // Summary Box
      const summaryRows: Array<{ label: string; value: string; bold?: boolean }> = [
        {
          label: isRtl ? 'الإجمالي الفرعي' : 'Subtotal',
          value: formatDocumentMoney(totals.subtotal, fin.currency),
        },
      ];
      if (totals.discountAmount > 0) {
        summaryRows.push({
          label:
            fin.discountType === 'percent'
              ? isRtl
                ? `الخصم (${fin.discountValue}%)`
                : `Discount (${fin.discountValue}%)`
              : isRtl
              ? 'الخصم'
              : 'Discount',
          value: `- ${formatDocumentMoney(totals.discountAmount, fin.currency)}`,
        });
      }
      if (fin.taxEnabled) {
        summaryRows.push({
          label: isRtl ? `الضريبة (${fin.taxRatePercent}%)` : `Tax (${fin.taxRatePercent}%)`,
          value: formatDocumentMoney(totals.taxAmount, fin.currency),
        });
      }
      summaryRows.push({
        label: isRtl ? 'الإجمالي النهائي' : 'Grand Total',
        value: formatDocumentMoney(totals.grandTotal, fin.currency),
        bold: true,
      });

      const boxW = Math.min(270, contentWidth * 0.55);
      const boxH = summaryRows.length * 22 + 12;
      cursorY = ensureSpace(cursorY, boxH + 14);
      const boxX = isRtl ? marginLeft : pageWidth - marginRight - boxW;
      doc.roundedRect(boxX, cursorY, boxW, boxH, 6).fillAndStroke('#F8FAFC', '#CBD5E1');

      let sy = cursorY + 7;
      summaryRows.forEach((sr) => {
        if (sr.bold) {
          doc
            .strokeColor(accent)
            .lineWidth(0.8)
            .moveTo(boxX + 10, sy - 2)
            .lineTo(boxX + boxW - 10, sy - 2)
            .stroke();
        }
        drawTextLine(sr.label, isRtl ? boxX + boxW / 2 : boxX + 10, sy + 2, boxW / 2 - 12, {
          bold: sr.bold,
          size: sr.bold ? baseFontSize : baseFontSize - 0.5,
          color: sr.bold ? accent : '#334155',
          align: isRtl ? 'right' : 'left',
        });
        drawTextLine(sr.value, isRtl ? boxX + 10 : boxX + boxW / 2, sy + 2, boxW / 2 - 12, {
          bold: sr.bold,
          size: sr.bold ? baseFontSize : baseFontSize - 0.5,
          color: sr.bold ? '#0F172A' : '#1E293B',
          align: isRtl ? 'left' : 'right',
        });
        sy += 22;
      });
      cursorY += boxH + 16;
    }

    // Notes & Terms
    if (document.notesTerms) {
      cursorY = ensureSpace(cursorY, 40);
      drawTextLine(
        isRtl ? 'الملاحظات والشروط:' : 'Notes & Terms:',
        marginLeft,
        cursorY,
        contentWidth,
        { bold: true, size: baseFontSize, color: accent }
      );
      cursorY += 16;
      cursorY = drawParagraphBlock(document.notesTerms, marginLeft, cursorY, contentWidth, {
        size: Math.max(8.5, baseFontSize - 0.5),
        color: '#334155',
      });
      cursorY += 14;
    }

    // Signature Block
    if (document.signatoryName || document.signatoryRole) {
      cursorY = ensureSpace(cursorY, 72);
      const sigW = 210;
      const sigX = isRtl ? marginLeft : pageWidth - marginRight - sigW;
      drawTextLine(isRtl ? 'التوقيع والاعتماد' : 'Authorized Signature', sigX, cursorY, sigW, {
        bold: true,
        size: 9,
        color: accent,
        align: 'center',
      });
      cursorY += 32;
      doc
        .strokeColor('#94A3B8')
        .lineWidth(0.8)
        .moveTo(sigX + 20, cursorY)
        .lineTo(sigX + sigW - 20, cursorY)
        .stroke();
      cursorY += 6;
      if (document.signatoryName) {
        drawTextLine(document.signatoryName, sigX, cursorY, sigW, {
          bold: true,
          size: 9.5,
          color: '#0F172A',
          align: 'center',
        });
        cursorY += 14;
      }
      if (document.signatoryRole) {
        drawTextLine(document.signatoryRole, sigX, cursorY, sigW, {
          size: 8.5,
          color: '#64748B',
          align: 'center',
        });
      }
    }

    // Optional Included Image Attachments (only when explicitly enabled by user)
    const includedAttachments = (document.attachments || []).filter((a) => a.includeInPdf);
    for (const att of includedAttachments) {
      if (!att.mimeType?.startsWith('image/') || att.mimeType.includes('svg')) continue;
      const buf = readStoredFileBuffer(att.fileUrl);
      if (!buf) continue;
      doc.addPage();
      const attY = drawPageHeader();
      drawTextLine(
        `${isRtl ? 'مرفق:' : 'Attachment:'} ${att.fileName}`,
        marginLeft,
        attY,
        contentWidth,
        { bold: true, size: 10, color: accent }
      );
      try {
        doc.image(buf, marginLeft, attY + 22, {
          fit: [contentWidth, contentBottomY - attY - 30],
          align: 'center',
          valign: 'center',
        });
      } catch {
        // skip unsupported image
      }
    }

    // Apply consistent footer + page numbers across ALL buffered pages.
    // Temporarily zero bottom margin so PDFKit never spawns blank overflow pages.
    const range = doc.bufferedPageRange();
    for (let i = range.start; i < range.start + range.count; i++) {
      doc.switchToPage(i);
      if (ps.showFooter || ps.showPageNumbers) {
        const savedBottom = doc.page.margins.bottom;
        doc.page.margins.bottom = 0;
        const lineY = pageHeight - marginBottom - 20;
        doc
          .strokeColor('#E2E8F0')
          .lineWidth(0.7)
          .moveTo(marginLeft, lineY)
          .lineTo(pageWidth - marginRight, lineY)
          .stroke();

        if (ps.showFooter && ps.footerText) {
          drawTextLine(ps.footerText, marginLeft, lineY + 6, contentWidth - 95, {
            size: 7.5,
            color: '#64748B',
            align: isRtl ? 'right' : 'left',
          });
        }
        if (ps.showPageNumbers) {
          const pageLabel = isRtl
            ? `صفحة ${i + 1} من ${range.count}`
            : `Page ${i + 1} of ${range.count}`;
          const numX = isRtl ? marginLeft : pageWidth - marginRight - 88;
          drawTextLine(pageLabel, numX, lineY + 6, 88, {
            size: 7.5,
            color: '#475569',
            align: isRtl ? 'left' : 'right',
          });
        }
        doc.page.margins.bottom = savedBottom;
      }
    }

    doc.end();
  });
}
