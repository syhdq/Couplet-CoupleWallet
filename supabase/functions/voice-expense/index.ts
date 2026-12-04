// Supabase Edge Function: voice-expense
// Rekaman suara singkat → transkrip + daftar transaksi (atau pertanyaan). Audio tidak disimpan.
//
// Deploy:   supabase functions deploy voice-expense
// Secrets:  sama dengan parse-expense (GEMINI_API_KEY, opsional GEMINI_MODEL)
import {
  aiErrorResponse, authorize, callGemini, CATEGORIES, CATEGORY_GUIDE, HEAVY_MODELS, isCategory, json, preflight,
} from '../_shared/ai.ts';

const MAX_BASE64 = 2_000_000; // ±1,5 MB audio ≈ 30 detik WAV 16 kHz mono
const MIME = ['audio/wav', 'audio/x-wav', 'audio/aac', 'audio/mp4', 'audio/m4a', 'audio/mpeg', 'audio/ogg', 'audio/webm', 'audio/flac'];
const MAX_ITEMS = 5;
const MAX_WALLETS = 12;
// Audio lebih berat daripada teks: satu rekaman dihitung 2 pemakaian AI
const VOICE_COST = 2;

const systemPrompt = (wallets: string[]) => `Kamu mendengarkan rekaman suara pendek berbahasa Indonesia
(bisa campur bahasa daerah/Inggris) dari aplikasi catatan keuangan pasangan suami-istri.
Tugas:
1. transcript: tulis ulang ucapan pengguna apa adanya, rapi, tanpa menambah isi. Jika tidak ada ucapan jelas, isi "".
2. intent: "question" jika pengguna BERTANYA tentang keuangannya (mis. "berapa total belanja bulan ini"),
   selain itu "record".
3. items (hanya jika intent = "record"): satu item per transaksi yang disebut, maksimal ${MAX_ITEMS}.
   - amount: nominal Rupiah (integer). "rb"/"ribu"/"k" = ×1.000, "jt"/"juta" = ×1.000.000,
     "goceng"=5000, "ceban"=10000, "setengah juta"=500000. Jika satu barang disebut beberapa kali
     dengan harga satuan, kalikan. Jika tidak ada nominal, amount = 0.
   - kind: "income" untuk gaji, bonus, terima transfer, jual barang, refund; selain itu "expense".
   - category: salah satu: ${CATEGORIES.join(', ')}.
     ${CATEGORY_GUIDE}
   - note: judul singkat 1-4 kata, huruf depan kapital, tanpa nominal dan tanpa nama dompet.
   - wallet_hint: "private" jika menyebut pribadi/uangku/uang sendiri; "shared" jika bersama/berdua/patungan; selain itu "none".
   - wallet: jika pengguna menyebut bayar pakai salah satu dompet ini, tulis namanya PERSIS seperti di daftar,
     selain itu "". Daftar dompet: ${wallets.length ? wallets.map((w) => `"${w}"`).join(', ') : '(tidak ada)'}.`;

const RESPONSE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    transcript: { type: 'STRING' },
    intent: { type: 'STRING', enum: ['record', 'question'] },
    items: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          amount: { type: 'INTEGER' },
          kind: { type: 'STRING', enum: ['expense', 'income'] },
          category: { type: 'STRING', enum: [...CATEGORIES] },
          note: { type: 'STRING' },
          wallet_hint: { type: 'STRING', enum: ['private', 'shared', 'none'] },
          wallet: { type: 'STRING' },
        },
        required: ['amount', 'kind', 'category', 'note', 'wallet_hint', 'wallet'],
      },
    },
  },
  required: ['transcript', 'intent', 'items'],
};

type Item = { amount: number; kind: string; category: string; note: string; wallet_hint: string; wallet: string };
type Out = { transcript: string; intent: string; items: Item[] };

Deno.serve(async (req) => {
  const early = preflight(req);
  if (early) return early;

  let audio = '';
  let mimeType = '';
  let wallets: string[] = [];
  try {
    const body = await req.json();
    audio = String(body?.audio ?? '');
    mimeType = String(body?.mimeType ?? '').split(';')[0].trim().toLowerCase();
    wallets = Array.isArray(body?.wallets)
      ? body.wallets.filter((w: unknown) => typeof w === 'string').map((w: string) => w.replace(/["\n\r]/g, '').slice(0, 30)).slice(0, MAX_WALLETS)
      : [];
  } catch {
    return json({ error: 'bad_request' }, 400);
  }
  if (!audio) return json({ error: 'empty_audio' }, 400);
  if (audio.length > MAX_BASE64) return json({ error: 'audio_too_large' }, 413);
  if (!MIME.includes(mimeType)) return json({ error: 'unsupported_audio' }, 415);

  const denied = await authorize(req, VOICE_COST);
  if (denied) return denied;

  try {
    const out = await callGemini<Out>({
      system: systemPrompt(wallets),
      parts: [{ inlineData: { mimeType, data: audio } }, { text: 'Proses rekaman ini.' }],
      schema: RESPONSE_SCHEMA,
      models: HEAVY_MODELS(),
      timeoutMs: 30000,
    });
    // Validasi output AI — jangan pernah percaya mentah-mentah
    const transcript = typeof out.transcript === 'string' ? out.transcript.trim().slice(0, 300) : '';
    const items = (Array.isArray(out.items) ? out.items : []).slice(0, MAX_ITEMS).map((it) => ({
      amount: Number.isFinite(it.amount) && it.amount > 0 ? Math.round(it.amount) : null,
      kind: it.kind === 'income' ? 'income' : 'expense',
      categorySlug: isCategory(it.category) ? it.category : 'lainnya',
      note: typeof it.note === 'string' ? it.note.trim().slice(0, 60) : '',
      walletHint: it.wallet_hint === 'private' || it.wallet_hint === 'shared' ? it.wallet_hint : null,
      wallet: wallets.includes(it.wallet) ? it.wallet : null,
    }));
    return json({ transcript, intent: out.intent === 'question' ? 'question' : 'record', items });
  } catch (e) {
    return aiErrorResponse(e);
  }
});
