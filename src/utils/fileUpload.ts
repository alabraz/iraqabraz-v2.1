export type UploadPurpose =
  | 'voice_message'
  | 'contact_attachment'
  | 'service_attachment'
  | 'resume'
  | 'payment_receipt'
  | 'library'
  | 'general';

export interface UploadedFileResponse {
  storedFileName: string;
  fileUrl: string;
  fileType: string;
  mimeType: string;
  fileSizeBytes: number;
  shareToken?: string;
  shareUrl?: string;
}

export function fileToBase64(file: File | Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Failed to encode file.'));
      }
    };
    reader.onerror = () => reject(new Error('File read error.'));
    reader.readAsDataURL(file);
  });
}

export async function uploadFile(
  file: File,
  options: {
    endpoint: '/api/admin/upload' | '/api/public/upload-submission';
    token?: string | null;
    isPrivate?: boolean;
    purpose?: UploadPurpose;
    generateShareToken?: boolean;
    maxBytes?: number;
  }
): Promise<UploadedFileResponse> {
  const maxBytes = options.maxBytes ?? 25 * 1024 * 1024;
  if (file.size > maxBytes) {
    throw new Error(`Maximum file size is ${Math.round(maxBytes / (1024 * 1024))} MB.`);
  }
  const base64Data = await fileToBase64(file);
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (options.token) {
    headers.Authorization = `Bearer ${options.token}`;
  }
  const res = await fetch(options.endpoint, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      fileName: file.name,
      mimeType: file.type || 'application/octet-stream',
      base64Data,
      isPrivate: Boolean(options.isPrivate),
      purpose: options.purpose || 'general',
      generateShareToken: Boolean(options.generateShareToken),
    }),
  });
  const payload = await res.json();
  if (!res.ok) {
    throw new Error(payload?.error || 'Upload failed.');
  }
  return payload as UploadedFileResponse;
}

export function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  let idx = 0;
  let val = bytes;
  while (val >= 1024 && idx < units.length - 1) {
    val /= 1024;
    idx += 1;
  }
  return `${val.toFixed(idx === 0 ? 0 : 1)} ${units[idx]}`;
}
