// Supabase Edge Function: parse-expense
// Mengubah kalimat bebas ("kopi kenangan 35rb") menjadi data transaksi terstruktur via Gemini.
//
// Deploy:   supabase functions deploy parse-expense
// Secrets:  supabase secrets set GEMINI_API_KEY=... [GEMINI_MODEL=gemini-3.8-flash]
import {
  aiErrorResponse, authorize, callGemini, CATEGORIES, CATEGORY_GUIDE, HEAVY_MODELS, isCategory, json, preflight,
} from '../_shared/ai.ts';

const MAX_INPUT = 300;

const SYSTEM_PROMPT = `Kamu adalah parser catatan keuangan rumah tangga Indonesia.
Ubah kalimat pengguna menjadi SATU transaksi.
Aturan:
- amount: total nominal dalam Rupiah (integer). "rb"/"ribu"/"k" = ×1.000, "jt"/"juta" = ×1.000.000,
  "goceng"=5000, "ceban"=10000. Titik adalah pemisah ribuan. Jika ada beberapa barang, jumlahkan.
  Jika tidak ada nominal sama sekali, amount = 0.
- kind: "income" untuk gaji, bonus, terima transfer, jual barang, refund; selain itu "expense".
- category: pilih salah satu: ${CATEGORIES.join(', ')}.
  ${CATEGORY_GUIDE}
- note: judul singkat 1-4 kata, Bahasa Indonesia, huruf depan kapital, tanpa nominal.
- wallet_hint: "private" jika pengguna menyebut pribadi/uangku/uang sendiri; "shared" jika bersama/berdua/patungan; selain itu "none".`;

const RESPONSE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    amount: { type: 'INTEGER' },
    kind: { type: 'STRING', enum: ['expense', 'income'] },
    category: { type: 'STRING', enum: [...CATEGORIES] },
    note: { type: 'STRING' },
    wallet_hint: { type: 'STRING', enum: ['private', 'shared', 'none'] },
  },
  required: ['amount', 'kind', 'category', 'note', 'wallet_hint'],
};

type Out = { amount: number; kind: string; category: string; note: string; wallet_hint: string };

Deno.serve(async (req) => {
  const early = preflight(req);
  if (early) return early;

  const denied = await authorize(req);
  if (denied) return denied;

  let text = '';
  try {
    text = String((await req.json())?.text ?? '').trim();
  } catch {
    return json({ error: 'bad_request' }, 400);
  }
  if (!text) return json({ error: 'empty_text' }, 400);
  text = text.slice(0, MAX_INPUT);

  try {
    const out = await callGemini<Out>({
      system: SYSTEM_PROMPT, parts: [{ text }], schema: RESPONSE_SCHEMA, timeoutMs: 8000, models: HEAVY_MODELS(),
    });
    // Validasi output AI — jangan pernah percaya mentah-mentah
    const amount = Number.isFinite(out.amount) && out.amount > 0 ? Math.round(out.amount) : null;
    return json({
      amount,
      kind: out.kind === 'income' ? 'income' : 'expense',
      categorySlug: isCategory(out.category) ? out.category : 'lainnya',
      note: typeof out.note === 'string' ? out.note.slice(0, 60) : '',
      walletHint: out.wallet_hint === 'private' || out.wallet_hint === 'shared' ? out.wallet_hint : null,
    });
  } catch (e) {
    return aiErrorResponse(e);
  }
});
