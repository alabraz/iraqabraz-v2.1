import fs from 'fs';
import path from 'path';
import crypto from 'crypto';

export const STORAGE_ROOT = path.resolve(process.cwd(), 'storage');
export const PUBLIC_STORAGE_DIR = path.resolve(STORAGE_ROOT, 'public');
export const PRIVATE_STORAGE_DIR = path.resolve(STORAGE_ROOT, 'private');

export const MAX_UPLOAD_BYTES = 25 * 1024 * 1024; // 25 MB global ceiling

const AUDIO_EXTENSIONS = new Set(['mp3', 'wav', 'm4a', 'aac', 'ogg', 'opus', 'webm']);
const VIDEO_EXTENSIONS = new Set(['mp4', 'mov']);

const ALLOWED_EXTENSIONS = new Set([
  // Documents
  'pdf', 'doc', 'docx', 'rtf', 'odt', 'txt', 'md',
  // Spreadsheets
  'xls', 'xlsx', 'csv', 'ods',
  // Presentations
  'ppt', 'pptx', 'odp',
  // Images
  'jpg', 'jpeg', 'png', 'webp', 'gif', 'svg',
  // Audio
  'mp3', 'wav', 'm4a', 'aac', 'ogg', 'opus', 'webm',
  // Video
  'mp4', 'mov',
  // Design Source
  'ai', 'eps',
  // Archives
  'zip', 'rar', '7z',
]);

const ALLOWED_MIME_PREFIXES = [
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument',
  'application/vnd.oasis.opendocument',
  'application/rtf',
  'text/rtf',
  'application/vnd.ms-excel',
  'application/vnd.ms-powerpoint',
  'text/plain',
  'text/csv',
  'text/markdown',
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/svg+xml',
  'audio/mpeg',
  'audio/mp3',
  'audio/wav',
  'audio/x-wav',
  'audio/mp4',
  'audio/m4a',
  'audio/x-m4a',
  'audio/aac',
  'audio/ogg',
  'audio/opus',
  'audio/webm',
  'video/mp4',
  'video/quicktime',
  'video/webm',
  'application/zip',
  'application/x-zip-compressed',
  'application/x-rar-compressed',
  'application/vnd.rar',
  'application/postscript',
  'application/illustrator',
  'application/x-illustrator',
  'application/x-7z-compressed',
  'application/octet-stream', // verified alongside magic bytes & safe extension allowlist
];

const BLOCKED_EXTENSIONS = new Set([
  'exe', 'bat', 'cmd', 'sh', 'bash', 'ps1', 'js', 'mjs', 'cjs', 'ts', 'tsx', 'jsx',
  'php', 'py', 'rb', 'pl', 'cgi', 'html', 'htm', 'xhtml', 'dll', 'so', 'msi', 'vbs', 'jar',
]);

export function getMaxBytesForExtension(ext: string): number {
  if (VIDEO_EXTENSIONS.has(ext)) return 25 * 1024 * 1024;
  if (AUDIO_EXTENSIONS.has(ext)) return 20 * 1024 * 1024;
  if (ext === 'zip' || ext === 'rar' || ext === '7z' || ext === 'ai' || ext === 'eps') return 25 * 1024 * 1024;
  return 15 * 1024 * 1024;
}

export function sanitizeSvgMarkup(rawSvg: string): string | null {
  const lower = rawSvg.toLowerCase();
  if (!lower.includes('<svg')) return null;
  const cleaned = rawSvg
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '')
    .replace(/<script[^>]*\/>/gi, '')
    .replace(/<foreignObject[\s\S]*?>[\s\S]*?<\/foreignObject>/gi, '')
    .replace(/<iframe[\s\S]*?>[\s\S]*?<\/iframe>/gi, '')
    .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/(href|xlink:href)\s*=\s*["']\s*javascript:[^"']*["']/gi, '$1="#"')
    .replace(/(href|xlink:href)\s*=\s*["']\s*data:text\/html[^"']*["']/gi, '$1="#"');
  if (/<script|on\w+=|javascript:/i.test(cleaned)) {
    return null;
  }
  return cleaned;
}

export function ensureStorageDirectories() {
  fs.mkdirSync(PUBLIC_STORAGE_DIR, { recursive: true });
  fs.mkdirSync(PRIVATE_STORAGE_DIR, { recursive: true });
  seedSamplePublicFiles();
}

function seedSamplePublicFiles() {
  const pdfPath = path.resolve(PUBLIC_STORAGE_DIR, 'seed-feasibility-brief.pdf');
  if (!fs.existsSync(pdfPath)) {
    const pdfContent = buildMinimalValidPdf([
      'ABRAZ Digital Library - Financial Modeling & Feasibility Brief',
      'Author: Muhamad Omar Al-Abraz (Founder, ABRAZ)',
      'Topics: Capital Budgeting, Net Present Value (NPV), IRR, Payback Horizon',
      '1. Discounted Cash Flow (DCF) Discipline:',
      'Evaluate project viability across realistic operating scenarios and cost buffers.',
      '2. Sensitivity Analysis:',
      'Stress-test revenue assumptions, capex overruns, and working capital cycles.',
      'Contact: admin@iraqabraz.com | Web: https://iraqabraz.com/',
    ]);
    fs.writeFileSync(pdfPath, pdfContent);
  }

  const csvPath = path.resolve(PUBLIC_STORAGE_DIR, 'seed-cashflow-template.csv');
  if (!fs.existsSync(csvPath)) {
    const csvContent = [
      'Month,Category,Line Item,Planned Amount (USD),Actual Amount (USD),Variance',
      '2026-01,Inflow,Operating Revenue,0,0,0',
      '2026-01,Outflow,Administrative Overhead,0,0,0',
      '2026-01,Outflow,Technology & Systems,0,0,0',
      '2026-01,Outflow,Marketing & Outreach,0,0,0',
      '2026-01,Summary,Net Operating Cash Flow,0,0,0',
    ].join('\n');
    fs.writeFileSync(csvPath, csvContent, 'utf8');
  }

  const mgmtPdf = path.resolve(PUBLIC_STORAGE_DIR, 'seed-management-booklet.pdf');
  if (!fs.existsSync(mgmtPdf)) {
    fs.writeFileSync(
      mgmtPdf,
      buildMinimalValidPdf([
        'ABRAZ Executive Booklet - Principles of Modern Management & SOPs',
        'Author: Muhamad Omar Al-Abraz | Web: https://iraqabraz.com/',
        '1. Core Management Functions: Planning, Organizing, Leading, Controlling.',
        '2. Standard Operating Procedures (SOPs): Document every repeatable workflow.',
        '3. RACI Accountability: Assign Responsible, Accountable, Consulted, Informed roles.',
        '4. KPI Cadence: Review weekly operational metrics and resolve bottlenecks early.',
        'Contact: admin@iraqabraz.com | Baghdad, Iraq',
      ])
    );
  }

  const expensesPdf = path.resolve(PUBLIC_STORAGE_DIR, 'seed-expenses-booklet.pdf');
  if (!fs.existsSync(expensesPdf)) {
    fs.writeFileSync(
      expensesPdf,
      buildMinimalValidPdf([
        'ABRAZ Executive Booklet - Expense Management & Operational Cost Control',
        'Author: Muhamad Omar Al-Abraz | Web: https://iraqabraz.com/',
        '1. Cost Classification: Separate Fixed Overhead from Variable Direct Costs.',
        '2. OPEX vs CAPEX: Track recurring operating expenses apart from capital assets.',
        '3. Approval Thresholds: Require pre-approval caps and supporting receipts.',
        '4. Monthly Variance Review: Compare actual spend vs budget line by line.',
        'Contact: admin@iraqabraz.com | Baghdad, Iraq',
      ])
    );
  }

  const accountingPdf = path.resolve(PUBLIC_STORAGE_DIR, 'seed-accounting-booklet.pdf');
  if (!fs.existsSync(accountingPdf)) {
    fs.writeFileSync(
      accountingPdf,
      buildMinimalValidPdf([
        'ABRAZ Executive Booklet - Financial Accounting Principles & Ledger Guide',
        'Author: Muhamad Omar Al-Abraz | Web: https://iraqabraz.com/',
        '1. Accounting Equation: Assets = Liabilities + Owners Equity.',
        '2. Double-Entry Discipline: Every journal entry balances Total Debits = Credits.',
        '3. Cycle: Source Voucher -> General Journal -> General Ledger -> Trial Balance.',
        '4. Core Reports: Income Statement (P&L), Balance Sheet, and Cash Flow Statement.',
        'Contact: admin@iraqabraz.com | Baghdad, Iraq',
      ])
    );
  }
}

function buildMinimalValidPdf(lines: string[]): Buffer {
  const escaped = lines
    .map((line, i) => `BT /F1 11 Tf 50 ${740 - i * 22} Td (${line.replace(/[()\\]/g, '')}) Tj ET`)
    .join('\n');
  const stream = escaped;
  const objects: string[] = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>\nendobj\n',
    '4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n',
    `5 0 obj\n<< /Length ${Buffer.byteLength(stream, 'utf8')} >>\nstream\n${stream}\nendstream\nendobj\n`,
  ];
  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, 'utf8'));
    pdf += obj;
  }
  const xrefOffset = Buffer.byteLength(pdf, 'utf8');
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;
  return Buffer.from(pdf, 'utf8');
}

function validateMagicBytes(ext: string, buffer: Buffer): boolean {
  if (buffer.length === 0) return false;
  if (ext === 'pdf') {
    return buffer.subarray(0, 4).toString('ascii') === '%PDF';
  }
  if (ext === 'png') {
    return buffer.length >= 8 && buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47;
  }
  if (ext === 'jpg' || ext === 'jpeg') {
    return buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }
  if (ext === 'gif') {
    const head = buffer.subarray(0, 6).toString('ascii');
    return head === 'GIF87a' || head === 'GIF89a';
  }
  if (ext === 'webp') {
    return buffer.length >= 12 && buffer.subarray(0, 4).toString('ascii') === 'RIFF' && buffer.subarray(8, 12).toString('ascii') === 'WEBP';
  }
  if (ext === 'wav') {
    return buffer.length >= 12 && buffer.subarray(0, 4).toString('ascii') === 'RIFF' && buffer.subarray(8, 12).toString('ascii') === 'WAVE';
  }
  if (ext === 'ogg' || ext === 'opus') {
    return buffer.length >= 4 && buffer.subarray(0, 4).toString('ascii') === 'OggS';
  }
  if (ext === 'webm') {
    return buffer.length >= 4 && buffer[0] === 0x1a && buffer[1] === 0x45 && buffer[2] === 0xdf && buffer[3] === 0xa3;
  }
  if (ext === 'mp4' || ext === 'mov' || ext === 'm4a') {
    return (
      buffer.length >= 12 &&
      (buffer.subarray(4, 8).toString('ascii') === 'ftyp' ||
        buffer.subarray(4, 8).toString('ascii') === 'moov' ||
        buffer.subarray(4, 8).toString('ascii') === 'mdat' ||
        buffer.subarray(4, 8).toString('ascii') === 'wide')
    );
  }
  if (ext === 'mp3') {
    return (
      buffer.length >= 3 &&
      (buffer.subarray(0, 3).toString('ascii') === 'ID3' ||
        (buffer[0] === 0xff && (buffer[1] & 0xe0) === 0xe0))
    );
  }
  if (ext === 'aac') {
    return (
      buffer.length >= 2 &&
      ((buffer[0] === 0xff && (buffer[1] & 0xf0) === 0xf0) ||
        buffer.subarray(0, 4).toString('ascii') === 'ADIF')
    );
  }
  if (ext === 'rtf') {
    return buffer.subarray(0, 5).toString('ascii') === '{\\rtf';
  }
  if (ext === 'svg') {
    const full = buffer.toString('utf8');
    return sanitizeSvgMarkup(full) !== null;
  }
  if (
    ext === 'zip' ||
    ext === 'docx' ||
    ext === 'xlsx' ||
    ext === 'pptx' ||
    ext === 'odt' ||
    ext === 'ods' ||
    ext === 'odp'
  ) {
    return buffer.length >= 2 && buffer[0] === 0x50 && buffer[1] === 0x4b;
  }
  if (ext === 'rar') {
    return buffer.length >= 4 && buffer.subarray(0, 4).toString('ascii') === 'Rar!';
  }
  if (ext === '7z') {
    return buffer.length >= 2 && buffer[0] === 0x37 && buffer[1] === 0x7a;
  }
  if (ext === 'ai' || ext === 'eps') {
    const head = buffer.subarray(0, 12).toString('ascii');
    return head.startsWith('%PDF') || head.startsWith('%!PS') || buffer[0] === 0xc5;
  }
  return true;
}

export interface SaveUploadInput {
  fileName: string;
  mimeType: string;
  base64Data: string;
  isPrivate: boolean;
}

export interface SaveUploadResult {
  storedFileName: string;
  fileUrl: string;
  fileType: string;
  mimeType: string;
  fileSizeBytes: number;
}

export function saveValidatedBase64Upload(input: SaveUploadInput): SaveUploadResult {
  const cleanOriginal = path.basename(input.fileName).replace(/[^a-zA-Z0-9._-]/g, '_');
  const ext = cleanOriginal.split('.').pop()?.toLowerCase() || '';

  if (!ext || BLOCKED_EXTENSIONS.has(ext) || !ALLOWED_EXTENSIONS.has(ext)) {
    throw new Error(`Unsupported or unsafe file extension: .${ext || 'unknown'}`);
  }

  const normalizedMime = input.mimeType.split(';')[0].trim().toLowerCase();
  const mimeOk = ALLOWED_MIME_PREFIXES.some((prefix) => normalizedMime.startsWith(prefix));
  if (!mimeOk) {
    throw new Error(`Disallowed MIME type: ${input.mimeType}`);
  }

  const stripped = input.base64Data.includes(',')
    ? input.base64Data.split(',')[1]
    : input.base64Data;
  let buffer = Buffer.from(stripped, 'base64');

  const maxBytes = getMaxBytesForExtension(ext);
  if (buffer.length === 0 || buffer.length > maxBytes) {
    throw new Error(`File size must be between 1 byte and ${Math.round(maxBytes / (1024 * 1024))}MB.`);
  }

  if (!validateMagicBytes(ext, buffer)) {
    throw new Error('File signature does not match declared file type or contains disallowed markup.');
  }

  if (ext === 'svg') {
    const sanitizedSvg = sanitizeSvgMarkup(buffer.toString('utf8'));
    if (!sanitizedSvg) {
      throw new Error('SVG markup contains unsafe elements.');
    }
    buffer = Buffer.from(sanitizedSvg, 'utf8');
  }

  const targetDir = input.isPrivate ? PRIVATE_STORAGE_DIR : PUBLIC_STORAGE_DIR;
  const uniqueId = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}`;
  const storedFileName = `${uniqueId}.${ext}`;
  const resolvedPath = path.resolve(targetDir, storedFileName);

  if (!resolvedPath.startsWith(targetDir + path.sep)) {
    throw new Error('Invalid resolved storage path.');
  }

  fs.writeFileSync(resolvedPath, buffer);

  return {
    storedFileName,
    fileUrl: input.isPrivate
      ? `/api/files/private/${storedFileName}`
      : `/api/files/public/${storedFileName}`,
    fileType: ext,
    mimeType: input.mimeType,
    fileSizeBytes: buffer.length,
  };
}

export function resolveSafeStorageFile(storedName: string, isPrivate: boolean): string | null {
  const safeBase = path.basename(storedName);
  if (!/^[a-zA-Z0-9._-]+$/.test(safeBase)) return null;
  const baseDir = isPrivate ? PRIVATE_STORAGE_DIR : PUBLIC_STORAGE_DIR;
  const resolved = path.resolve(baseDir, safeBase);
  if (!resolved.startsWith(baseDir + path.sep)) return null;
  if (!fs.existsSync(resolved)) return null;
  return resolved;
}

export function deleteStoredFileByUrl(fileUrl?: string) {
  if (!fileUrl) return;
  if (fileUrl.startsWith('/api/files/public/')) {
    const file = fileUrl.replace('/api/files/public/', '');
    const p = resolveSafeStorageFile(file, false);
    if (p) fs.unlinkSync(p);
  } else if (fileUrl.startsWith('/api/files/private/')) {
    const file = fileUrl.replace('/api/files/private/', '');
    const p = resolveSafeStorageFile(file, true);
    if (p) fs.unlinkSync(p);
  }
}

export function readStoredFileBuffer(fileUrl: string): Buffer | null {
  if (!fileUrl) return null;
  if (fileUrl.startsWith('/api/files/public/')) {
    const p = resolveSafeStorageFile(fileUrl.replace('/api/files/public/', ''), false);
    return p ? fs.readFileSync(p) : null;
  }
  if (fileUrl.startsWith('/api/files/private/')) {
    const p = resolveSafeStorageFile(fileUrl.replace('/api/files/private/', ''), true);
    return p ? fs.readFileSync(p) : null;
  }
  return null;
}

export function getStorageStats(): {
  publicCount: number;
  privateCount: number;
  totalBytes: number;
  publicBytes: number;
  privateBytes: number;
  totalFiles: number;
} {
  let publicBytes = 0;
  let privateBytes = 0;
  let publicCount = 0;
  let privateCount = 0;
  for (const [dir, isPriv] of [
    [PUBLIC_STORAGE_DIR, false],
    [PRIVATE_STORAGE_DIR, true],
  ] as const) {
    if (!fs.existsSync(dir)) continue;
    for (const entry of fs.readdirSync(dir)) {
      const full = path.join(dir, entry);
      const stat = fs.statSync(full);
      if (stat.isFile()) {
        if (isPriv) {
          privateBytes += stat.size;
          privateCount += 1;
        } else {
          publicBytes += stat.size;
          publicCount += 1;
        }
      }
    }
  }
  return {
    publicCount,
    privateCount,
    totalBytes: publicBytes + privateBytes,
    publicBytes,
    privateBytes,
    totalFiles: publicCount + privateCount,
  };
}
