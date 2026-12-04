import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';

import { supabase } from '@/lib/supabase';
import { isCategorySlug, type CategorySlug } from '@/parser/categories';

export type ReceiptSource = 'camera' | 'library';

export type ReceiptResult = {
  isReceipt: boolean;
  merchant: string;
  total: number | null;
  /** YYYY-MM-DD dari struk, atau null */
  date: string | null;
  categorySlug: CategorySlug;
};

export class ReceiptError extends Error {
  constructor(public code: 'permission_denied' | 'scan_failed' | 'rate_limited' | 'ai_not_configured' | 'ai_busy') {
    super(code);
  }
}

const MAX_WIDTH = 1280;

/** Ambil foto struk. null = pengguna membatalkan. */
export async function pickReceiptPhoto(source: ReceiptSource): Promise<{ uri: string; width: number } | null> {
  if (source === 'camera') {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) throw new ReceiptError('permission_denied');
  }
  const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.8, allowsEditing: false };
  const res = source === 'camera'
    ? await ImagePicker.launchCameraAsync(options)
    : await ImagePicker.launchImageLibraryAsync(options);
  if (res.canceled || !res.assets?.length) return null;
  return { uri: res.assets[0].uri, width: res.assets[0].width };
}

/** Kecilkan foto lalu kirim ke Edge Function scan-receipt. */
export async function scanReceipt(photo: { uri: string; width: number }): Promise<ReceiptResult> {
  const ctx = ImageManipulator.manipulate(photo.uri);
  if (photo.width > MAX_WIDTH) ctx.resize({ width: MAX_WIDTH });
  const ref = await ctx.renderAsync();
  const img = await ref.saveAsync({ format: SaveFormat.JPEG, compress: 0.6, base64: true });
  if (!img.base64) throw new ReceiptError('scan_failed');

  const result = await Promise.race([
    supabase.functions.invoke('scan-receipt', { body: { image: img.base64, mimeType: 'image/jpeg' } }),
    new Promise<null>((r) => setTimeout(() => r(null), 42000)),
  ]);
  if (!result) throw new ReceiptError('ai_busy');
  if (result.error) {
    const status = (result.error as { context?: { status?: number } }).context?.status;
    if (status === 429) throw new ReceiptError('rate_limited');
    if (status === 503) throw new ReceiptError('ai_not_configured');
    if (status === 502 || status === 504 || status === 546) throw new ReceiptError('ai_busy');
    throw new ReceiptError('scan_failed');
  }
  const d = (result.data ?? {}) as Partial<ReceiptResult>;
  return {
    isReceipt: d.isReceipt !== false,
    merchant: typeof d.merchant === 'string' ? d.merchant : '',
    total: typeof d.total === 'number' && d.total > 0 ? d.total : null,
    date: typeof d.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d.date) ? d.date : null,
    categorySlug: isCategorySlug(d.categorySlug) ? d.categorySlug : 'lainnya',
  };
}

export const receiptErrorMessage = (e: unknown) => {
  const code = e instanceof ReceiptError ? e.code : 'scan_failed';
  return {
    permission_denied: 'Izin kamera ditolak. Aktifkan di Pengaturan HP, atau pilih foto dari galeri.',
    rate_limited: 'Batas scan hari ini sudah tercapai. Isi nominalnya manual dulu, ya.',
    ai_not_configured: 'Scan struk belum aktif: kunci Gemini belum dipasang di Supabase.',
    ai_busy: 'AI sedang sibuk atau lambat. Coba scan lagi sebentar lagi, atau isi nominalnya manual.',
    scan_failed: 'Struk belum terbaca. Isi nominalnya manual atau coba foto ulang yang lebih terang.',
  }[code];
};

/** "2026-12-01" → ISO jam 12.00 waktu lokal, supaya jatuh di tanggal yang benar. */
export const receiptDateToIso = (ymd: string) => {
  const [y, m, d] = ymd.split('-').map(Number);
  return new Date(y, m - 1, d, 12).toISOString();
};
