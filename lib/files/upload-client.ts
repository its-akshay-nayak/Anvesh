import { upload } from '@vercel/blob/client';

import { VERCEL_DIRECT_UPLOAD_MAX_BYTES } from '@/lib/ai/ingest-batches';

export interface UploadFileOptions {
  file: File;
  folderId?: string | null;
  chatbotId?: string | null;
  tags?: string[];
  onProgress?: (percent: number) => void;
}

export interface UploadFileResult {
  fileId: string;
  linkedChatbotId?: string;
}

async function registerBlob(
  file: File,
  blob: { url: string; downloadUrl?: string },
  options: UploadFileOptions,
): Promise<UploadFileResult> {
  const res = await fetch('/api/files/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: file.name,
      blobUrl: blob.url,
      blobDownloadUrl: blob.downloadUrl ?? blob.url,
      mimeType: file.type || 'application/octet-stream',
      size: file.size,
      folderId: options.folderId ?? null,
      chatbotId: options.chatbotId ?? undefined,
      tags: options.tags ?? [],
    }),
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || `Register failed (${res.status})`);
  }
  if (!data.success || !data.fileId) {
    throw new Error(data.error || 'Upload completed but no file ID returned');
  }
  return { fileId: data.fileId, linkedChatbotId: data.linkedChatbotId };
}

/** Upload one file — uses client blob for >4 MB (Vercel Hobby safe). */
export async function uploadManagedFile(
  options: UploadFileOptions,
): Promise<UploadFileResult> {
  const { file } = options;

  if (file.size <= VERCEL_DIRECT_UPLOAD_MAX_BYTES) {
    return new Promise((resolve, reject) => {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('needToEmbed', 'true');
      if (options.tags?.length) {
        formData.append('tags', JSON.stringify(options.tags));
      }
      if (options.folderId) formData.append('folderId', options.folderId);
      if (options.chatbotId) formData.append('chatbotId', options.chatbotId);

      const xhr = new XMLHttpRequest();
      xhr.upload.addEventListener('progress', (e) => {
        if (e.lengthComputable && options.onProgress) {
          options.onProgress(Math.round((e.loaded / e.total) * 100));
        }
      });
      xhr.addEventListener('load', () => {
        try {
          const result = JSON.parse(xhr.responseText);
          if (xhr.status < 200 || xhr.status >= 300) {
            reject(new Error(result.error || `Upload failed (${xhr.status})`));
            return;
          }
          if (result.success && result.fileId) {
            resolve({
              fileId: result.fileId,
              linkedChatbotId: result.linkedChatbotId,
            });
          } else {
            reject(new Error(result.error || 'No file ID returned'));
          }
        } catch {
          reject(new Error('Invalid server response'));
        }
      });
      xhr.addEventListener('error', () => reject(new Error('Network error')));
      xhr.open('POST', '/api/files/upload');
      xhr.send(formData);
    });
  }

  options.onProgress?.(5);
  const blob = await upload(file.name, file, {
    access: 'public',
    handleUploadUrl: '/api/files/client-upload',
    multipart: file.size > 20 * 1024 * 1024,
    contentType: file.type || undefined,
  });
  options.onProgress?.(90);
  const result = await registerBlob(file, blob, options);
  options.onProgress?.(100);
  return result;
}

/** Upload many files sequentially — each gets its own Inngest indexing job. */
export async function uploadManagedFiles(
  files: File[],
  options: Omit<UploadFileOptions, 'file' | 'onProgress'> & {
    onFileProgress?: (index: number, total: number, percent: number) => void;
    onFileComplete?: (index: number, fileId: string) => void;
  },
): Promise<UploadFileResult[]> {
  const results: UploadFileResult[] = [];
  for (let i = 0; i < files.length; i++) {
    const result = await uploadManagedFile({
      ...options,
      file: files[i],
      onProgress: (percent) => options.onFileProgress?.(i, files.length, percent),
    });
    results.push(result);
    options.onFileComplete?.(i, result.fileId);
  }
  return results;
}
