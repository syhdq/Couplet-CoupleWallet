import { File } from 'expo-file-system';
import { IOSOutputFormat, AudioQuality, type RecordingOptions } from 'expo-audio';
import { Platform } from 'react-native';

import { bytesToBase64 } from '@/lib/base64';
import { supabase } from '@/lib/supabase';
import { isCategorySlug, type CategorySlug } from '@/parser/categories';
import type { TxKind, WalletType } from '@/parser/parseQuickInput';

/** Rekaman dibatasi supaya file kecil dan biaya AI tetap rendah */
export const MAX_VOICE_SECONDS = 30;

/**
 * Format yang dibaca Gemini: iOS → WAV 16 kHz mono, Android → AAC (ADTS), web → webm.
 * Suara cukup 16 kHz mono; ±1 MB untuk 30 detik WAV.
 */
export const VOICE_RECORDING: RecordingOptions = {
  extension: '.wav',
  sampleRate: 16000,
  numberOfChannels: 1,
  bitRate: 64000,
  android: { extension: '.aac', outputFormat: 'aac_adts', audioEncoder: 'aac', sampleRate: 16000 },
  ios: {
    extension: '.wav',
    outputFormat: IOSOutputFormat.LINEARPCM,
    audioQuality: AudioQuality.HIGH,
    linearPCMBitDepth: 16,
    linearPCMIsBigEndian: false,
    linearPCMIsFloat: false,
  },
  web: { mimeType: 'audio/webm', bitsPerSecond: 64000 },
};

const voiceMime = () => (Platform.OS === 'ios' ? 'audio/wav' : Platform.OS === 'android' ? 'audio/aac' : 'audio/webm');

export type VoiceItem = {
  amount: number | null;
  kind: TxKind;
  categorySlug: CategorySlug;
  note: string;
  walletHint: WalletType | null;
  /** Nama dompet tambahan yang disebut ("pakai gopay"), persis dari daftar yang dikirim */
  wallet: string | null;
};
export type VoiceResult = { transcript: string; intent: 'record' | 'question'; items: VoiceItem[] };

export class VoiceError extends Error {
  constructor(public code: 'permission_denied' | 'too_short' | 'failed' | 'rate_limited' | 'ai_not_configured' | 'not_understood' | 'ai_busy') {
    super(code);
  }
}

export const voiceErrorMessage = (e: unknown) => ({
  permission_denied: 'Izin mikrofon ditolak. Aktifkan di Pengaturan HP untuk mencatat lewat suara.',
  too_short: 'Rekamannya terlalu singkat. Tahan sebentar sambil bicara, ya.',
  rate_limited: 'Batas AI hari ini sudah tercapai. Ketik manual dulu, ya.',
  ai_not_configured: 'Catat suara belum aktif: function voice-expense belum di-deploy atau kunci Gemini belum dipasang.',
  not_understood: 'Suaranya belum tertangkap. Coba ulangi lebih dekat ke mikrofon.',
  ai_busy: 'AI sedang sibuk atau lambat. Coba rekam lagi sebentar lagi, atau ketik manual.',
  failed: 'Rekaman belum bisa diproses. Cek koneksi lalu coba lagi.',
}[e instanceof VoiceError ? e.code : 'failed']);

async function readBase64(uri: string): Promise<string> {
  if (Platform.OS === 'web') {
    const blob = await (await fetch(uri)).blob();
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(String(r.result));
      r.onerror = () => reject(r.error);
      r.readAsDataURL(blob);
    });
    return dataUrl.slice(dataUrl.indexOf(',') + 1);
  }
  return bytesToBase64(new Uint8Array(await new File(uri).arrayBuffer()));
}

/** Kirim rekaman ke Edge Function voice-expense. Audio tidak disimpan di server. */
export async function transcribeVoice(uri: string, walletNames: string[]): Promise<VoiceResult> {
  let audio: string;
  try {
    audio = await readBase64(uri);
  } catch {
    throw new VoiceError('failed');
  }
  if (audio.length < 2000) throw new VoiceError('too_short');

  const result = await Promise.race([
    supabase.functions.invoke('voice-expense', { body: { audio, mimeType: voiceMime(), wallets: walletNames } }),
    new Promise<null>((r) => setTimeout(() => r(null), 42000)),
  ]);
  if (!result) throw new VoiceError('ai_busy');
  if (result.error) {
    const status = (result.error as { context?: { status?: number } }).context?.status;
    if (status === 429) throw new VoiceError('rate_limited');
    if (status === 503 || status === 404) throw new VoiceError('ai_not_configured');
    if (status === 502 || status === 504 || status === 546) throw new VoiceError('ai_busy');
    throw new VoiceError('failed');
  }
  const d = (result.data ?? {}) as Partial<VoiceResult>;
  const transcript = typeof d.transcript === 'string' ? d.transcript.trim() : '';
  if (!transcript) throw new VoiceError('not_understood');
  const items = (Array.isArray(d.items) ? d.items : []).map((it): VoiceItem => ({
    amount: typeof it?.amount === 'number' && it.amount > 0 ? it.amount : null,
    kind: it?.kind === 'income' ? 'income' : 'expense',
    categorySlug: isCategorySlug(it?.categorySlug) ? it.categorySlug : 'lainnya',
    note: typeof it?.note === 'string' ? it.note : '',
    walletHint: it?.walletHint === 'private' || it?.walletHint === 'shared' ? it.walletHint : null,
    wallet: typeof it?.wallet === 'string' ? it.wallet : null,
  }));
  return { transcript, intent: d.intent === 'question' ? 'question' : 'record', items };
}
