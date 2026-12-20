export interface ParsedImageDimensions {
  width?: number;
  height?: number;
  aspectRatio?: number;
}

/**
 * Parses image dimensions safely from PNG, WebP (VP8 / VP8L / VP8X), or SVG markup
 * without executing untrusted content or requiring native binaries.
 */
export function parseSafeImageDimensions(ext: string, buffer: Buffer): ParsedImageDimensions {
  try {
    if (ext === 'png' && buffer.length >= 24) {
      const sig = buffer.subarray(0, 8);
      if (sig[0] === 0x89 && sig[1] === 0x50 && sig[2] === 0x4e && sig[3] === 0x47) {
        const width = buffer.readUInt32BE(16);
        const height = buffer.readUInt32BE(20);
        if (width > 0 && height > 0) {
          return { width, height, aspectRatio: Math.round((width / height) * 100) / 100 };
        }
      }
    }

    if (ext === 'webp' && buffer.length >= 30) {
      const chunkType = buffer.subarray(12, 16).toString('ascii');
      if (chunkType === 'VP8X' && buffer.length >= 30) {
        const width = 1 + buffer.readUIntLE(24, 3);
        const height = 1 + buffer.readUIntLE(27, 3);
        if (width > 0 && height > 0) {
          return { width, height, aspectRatio: Math.round((width / height) * 100) / 100 };
        }
      }
      if (chunkType === 'VP8 ' && buffer.length >= 30) {
        const width = buffer.readUInt16LE(26) & 0x3fff;
        const height = buffer.readUInt16LE(28) & 0x3fff;
        if (width > 0 && height > 0) {
          return { width, height, aspectRatio: Math.round((width / height) * 100) / 100 };
        }
      }
      if (chunkType === 'VP8L' && buffer.length >= 25) {
        const b1 = buffer[21];
        const b2 = buffer[22];
        const b3 = buffer[23];
        const b4 = buffer[24];
        const width = 1 + (((b2 & 0x3f) << 8) | b1);
        const height = 1 + (((b4 & 0x0f) << 10) | (b3 << 2) | ((b2 & 0xc0) >> 6));
        if (width > 0 && height > 0) {
          return { width, height, aspectRatio: Math.round((width / height) * 100) / 100 };
        }
      }
    }

    if (ext === 'svg') {
      const text = buffer.toString('utf8', 0, Math.min(buffer.length, 4096));
      const vb = text.match(/viewBox\s*=\s*["']\s*[-\d.]+\s+[-\d.]+\s+([\d.]+)\s+([\d.]+)\s*["']/i);
      if (vb) {
        const width = Math.round(parseFloat(vb[1]));
        const height = Math.round(parseFloat(vb[2]));
        if (width > 0 && height > 0) {
          return { width, height, aspectRatio: Math.round((width / height) * 100) / 100 };
        }
      }
      const wMatch = text.match(/\bwidth\s*=\s*["']([\d.]+)(?:px)?["']/i);
      const hMatch = text.match(/\bheight\s*=\s*["']([\d.]+)(?:px)?["']/i);
      if (wMatch && hMatch) {
        const width = Math.round(parseFloat(wMatch[1]));
        const height = Math.round(parseFloat(hMatch[1]));
        if (width > 0 && height > 0) {
          return { width, height, aspectRatio: Math.round((width / height) * 100) / 100 };
        }
      }
    }
  } catch {
    // Ignore malformed metadata headers; upload magic-byte checks still apply
  }
  return {};
}
