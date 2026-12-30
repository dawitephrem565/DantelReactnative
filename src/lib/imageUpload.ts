import { supabase, SUPABASE_URL, SUPABASE_ANON_KEY } from '@/lib/supabaseClient';
import { decode } from 'base64-arraybuffer';
import { manipulateAsync, SaveFormat } from 'expo-image-manipulator';
import * as FileSystem from 'expo-file-system/legacy';
import { Platform } from 'react-native';
import { useCallback, useRef, useState } from 'react';

const WEBP_COMPRESSION = 0.85;
const DEFAULT_BATCH_SIZE = 3;
const DEFAULT_MAX_RETRIES = 2;
const RETRY_DELAY_MS = 800;
const PRESIGNED_URL_EXPIRY = 3600; // 1 hour

// ─── Helpers ────────────────────────────────────────────────────────────────

function isBucketMissingError(error: any): boolean {
  const msg = `${error?.message || ''} ${error?.statusCode || ''}`;
  return error?.statusCode === 404 || /bucket\s+not\s+found|nosuchbucket/i.test(msg);
}

async function createPublicBucket(bucket: string): Promise<boolean> {
  try {
    const { data: created, error } = await supabase.storage.createBucket(bucket, { public: true });
    return !error && !!created;
  } catch {
    return false;
  }
}

async function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function buildFileName(ownerId: string, index: number): string {
  return `${ownerId}_${Date.now()}_${index}_${Math.random().toString(36).slice(2, 8)}.webp`;
}

function getPublicUrlForFile(bucket: string, fileName: string): string {
  return `${SUPABASE_URL}/storage/v1/object/public/${bucket}/${fileName}`;
}

// ─── WebP compression ──────────────────────────────────────────────────────

export async function convertToWebP(uri: string): Promise<{ uri: string; contentType: string }> {
  try {
    const result = await manipulateAsync(uri, [], {
      compress: WEBP_COMPRESSION,
      format: SaveFormat.WEBP,
    });
    return { uri: result.uri, contentType: 'image/webp' };
  } catch {
    const ext = (uri.split('.').pop() || '').toLowerCase();
    const contentType = ext === 'png' ? 'image/png' : ext === 'gif' ? 'image/gif' : 'image/jpeg';
    return { uri, contentType };
  }
}

// ─── File reading (matches the working Sell/StoreDashboardScreen pattern) ───

async function readFileAsData(uri: string): Promise<any> {
  if (Platform.OS === 'web') {
    const response = await fetch(uri);
    return response.blob();
  }
  const base64 = await FileSystem.readAsStringAsync(uri, {
    encoding: FileSystem.EncodingType.Base64,
  });
  return decode(base64);
}

// ─── Pre-signed URL upload (primary path) ──────────────────────────────────

async function requestSignedUploadUrls(fileNames: string[], bucket: string): Promise<{ fileName: string; signedUrl: string }[]> {
  const functionUrl = `${SUPABASE_URL}/functions/v1/generate-upload-urls`;

  const res = await fetch(functionUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey: SUPABASE_ANON_KEY,
      Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
    },
    body: JSON.stringify({ fileNames, bucket }),
  });

  if (!res.ok) {
    throw new Error(`Signed-URL request failed (${res.status})`);
  }

  const json = await res.json();
  return json.urls;
}

async function uploadViaSignedUrl(signedUrl: string, fileData: any, contentType: string): Promise<void> {
  const res = await fetch(signedUrl, {
    method: 'PUT',
    headers: { 'Content-Type': contentType },
    body: fileData,
  });
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`S3 upload failed (${res.status}): ${text}`);
  }
}

// ─── Direct Supabase upload (fallback when Edge Function is not deployed) ──

async function uploadDirect(bucket: string, fileName: string, fileData: any, contentType: string): Promise<void> {
  let { error } = await supabase.storage.from(bucket).upload(fileName, fileData, { contentType });
  if (error && isBucketMissingError(error)) {
    const created = await createPublicBucket(bucket);
    if (created) {
      const retry = await supabase.storage.from(bucket).upload(fileName, fileData, { contentType });
      error = retry.error;
    }
  }
  if (error) throw error;
}

// ─── Core single-file upload ───────────────────────────────────────────────

async function uploadSingle(uri: string, bucket: string, ownerId: string, index: number): Promise<string> {
  const { uri: webpUri, contentType } = await convertToWebP(uri);
  const fileName = buildFileName(ownerId, index);
  const fileData = await readFileAsData(webpUri);

  // 1) Try pre-signed URL upload (bypasses RLS, works on all devices)
  try {
    const signedUrls = await requestSignedUploadUrls([fileName], bucket);
    if (signedUrls?.[0]?.signedUrl) {
      await uploadViaSignedUrl(signedUrls[0].signedUrl, fileData, contentType);
      return getPublicUrlForFile(bucket, fileName);
    }
  } catch {
    // Edge Function not deployed or failed — fall through to direct upload
  }

  // 2) Fallback: direct Supabase storage upload
  await uploadDirect(bucket, fileName, fileData, contentType);
  return getPublicUrlForFile(bucket, fileName);
}

// ─── Retry wrapper ─────────────────────────────────────────────────────────

async function withRetry<T>(fn: () => Promise<T>, maxRetries: number): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      if (attempt < maxRetries) await delay(RETRY_DELAY_MS * (attempt + 1));
    }
  }
  throw lastError;
}

// ─── Public types + batch upload ───────────────────────────────────────────

export interface BulkUploadProgress {
  uploaded: number;
  total: number;
  percent: number;
  failed: number;
}

export interface BulkUploadOptions {
  bucket: string;
  ownerId: string;
  batchSize?: number;
  maxRetries?: number;
  onProgress?: (progress: BulkUploadProgress) => void;
}

export interface UploadResult {
  urls: string[];
  uploaded: number;
  failed: number;
  error: string | null;
}

export async function uploadImagesInBatches(uris: string[], options: BulkUploadOptions): Promise<UploadResult> {
  const batchSize = Math.max(1, Math.min(4, options.batchSize ?? DEFAULT_BATCH_SIZE));
  const maxRetries = Math.max(0, options.maxRetries ?? DEFAULT_MAX_RETRIES);
  const total = uris.length;
  const urls: string[] = [];
  let uploaded = 0;
  let failed = 0;
  let lastError: string | null = null;

  const emitProgress = () => {
    options.onProgress?.({
      uploaded,
      total,
      percent: total === 0 ? 0 : Math.round((uploaded / total) * 100),
      failed,
    });
  };

  for (let start = 0; start < uris.length; start += batchSize) {
    const batch = uris.slice(start, start + batchSize);
    const batchResults = await Promise.all(
      batch.map(async (uri, i) => {
        const index = start + i;
        try {
          const url = await withRetry(() => uploadSingle(uri, options.bucket, options.ownerId, index), maxRetries);
          return { ok: true as const, url };
        } catch (err: any) {
          lastError = err?.message || 'Upload failed';
          return { ok: false as const, url: '' };
        }
      })
    );

    for (const result of batchResults) {
      if (result.ok) {
        urls.push(result.url);
        uploaded += 1;
      } else {
        failed += 1;
      }
    }
    emitProgress();
  }

  return { urls, uploaded, failed, error: lastError };
}

// ─── React hook ────────────────────────────────────────────────────────────

export interface UseBulkUploadState {
  isUploading: boolean;
  uploadedCount: number;
  totalCount: number;
  failedCount: number;
  percent: number;
  error: string | null;
}

export function useBulkImageUpload() {
  const [state, setState] = useState<UseBulkUploadState>({
    isUploading: false,
    uploadedCount: 0,
    totalCount: 0,
    failedCount: 0,
    percent: 0,
    error: null,
  });
  const stateRef = useRef(state);
  stateRef.current = state;

  const upload = useCallback(async (uris: string[], options: BulkUploadOptions): Promise<UploadResult> => {
    setState({
      isUploading: true,
      uploadedCount: 0,
      totalCount: uris.length,
      failedCount: 0,
      percent: 0,
      error: null,
    });

    try {
      const result = await uploadImagesInBatches(uris, {
        ...options,
        onProgress: (progress) => {
          setState({
            isUploading: progress.uploaded < progress.total,
            uploadedCount: progress.uploaded,
            totalCount: progress.total,
            failedCount: progress.failed,
            percent: progress.percent,
            error: null,
          });
        },
      });

      setState((prev) => ({
        ...prev,
        isUploading: false,
        uploadedCount: result.uploaded,
        totalCount: uris.length,
        failedCount: result.failed,
        percent: result.uploaded === 0 ? 0 : Math.round((result.uploaded / uris.length) * 100),
        error: result.failed > 0 ? `${result.failed} of ${uris.length} images failed to upload.` : null,
      }));
      if (result.uploaded === 0 && uris.length > 0) {
        throw new Error(result.error || 'Upload failed.');
      }
      return result;
    } catch (err: any) {
      setState((prev) => ({
        ...prev,
        isUploading: false,
        error: err?.message || 'Image upload failed.',
      }));
      throw err;
    }
  }, []);

  const reset = useCallback(() => {
    setState({
      isUploading: false,
      uploadedCount: 0,
      totalCount: 0,
      failedCount: 0,
      percent: 0,
      error: null,
    });
  }, []);

  return { ...state, upload, reset };
}
