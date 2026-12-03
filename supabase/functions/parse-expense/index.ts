// Supabase Edge Function: parse-expense
// Mengubah kalimat bebas ("kopi kenangan 35rb") menjadi data transaksi terstruktur via Gemini.
// GEMINI_API_KEY HANYA ada di Supabase Secrets — tidak pernah dikirim ke aplikasi.
//
// Deploy:   supabase functions deploy parse-expense
// Secrets:  supabase secrets set GEMINI_API_KEY=... [GEMINI_MODEL=gemini-3.8-flash]
import { createClient } from 'npm:@supabase/supabase-js@2';

const CATEGORIES = [
  'makan', 'kopi', 'belanja', 'rumah', 'transport', 'tagihan', 'kesehatan',
  'hiburan', 'fashion', 'anak', 'hadiah', 'pemasukan', 'lainnya',
] as const;

const DAILY_LIMIT = 200;
const MAX_INPUT = 300;

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });

const SYSTEM_PROMPT = `Kamu adalah parser catatan keuangan rumah tangga Indonesia.
Ubah kalimat pengguna menjadi SATU transaksi.
Aturan:
- amount: total nominal dalam Rupiah (integer). "rb"/"ribu"/"k" = ×1.000, "jt"/"juta" = ×1.000.000,
  "goceng"=5000, "ceban"=10000. Titik adalah pemisah ribuan. Jika ada beberapa barang, jumlahkan.
  Jika tidak ada nominal sama sekali, amount = 0.
- kind: "income" untuk gaji, bonus, terima transfer, jual barang, refund; selain itu "expense".
- category: pilih salah satu: ${CATEGORIES.join(', ')}.
  makan=makanan berat; kopi=kopi, minuman, jajan, camilan; belanja=supermarket/pasar/bahan masak;
  rumah=galon, gas, sabun, perabot, laundry; transport=ojol, bensin, parkir, tol;
  tagihan=listrik, internet, pulsa, cicilan, sewa; kesehatan=obat, dokter;
  hiburan=nonton, langganan streaming, liburan; fashion=baju, skincare, salon;
  anak=popok, sekolah, mainan; hadiah=kado, kondangan, sedekah, arisan; pemasukan=semua income.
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

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);

  // 1) Verifikasi user dari JWT yang dikirim aplikasi
  const authHeader = req.headers.get('Authorization') ?? '';
  const apiKey = req.headers.get('apikey') ?? Deno.env.get('SUPABASE_ANON_KEY') ?? '';
  const supabase = createClient(Deno.env.get('SUPABASE_URL')!, apiKey, {
    global: { headers: { Authorization: authHeader } },
    auth: { persistSession: false },
  });
  const { data: { user }, error: userErr } = await supabase.auth.getUser(authHeader.replace(/^Bearer\s+/i, ''));
  if (userErr || !user) return json({ error: 'unauthorized' }, 401);

  // 2) Rate limit harian per user
  const { data: count, error: rlErr } = await supabase.rpc('bump_ai_usage');
  if (rlErr) return json({ error: 'rate_limit_check_failed' }, 500);
  if ((count as number) > DAILY_LIMIT) return json({ error: 'rate_limited' }, 429);

  // 3) Validasi input
  let text = '';
  try {
    text = String((await req.json())?.text ?? '').trim();
  } catch {
    return json({ error: 'bad_request' }, 400);
  }
  if (!text) return json({ error: 'empty_text' }, 400);
  text = text.slice(0, MAX_INPUT);

  // 4) Panggil Gemini dengan structured output
  const key = Deno.env.get('GEMINI_API_KEY');
  if (!key) return json({ error: 'ai_not_configured' }, 503);
  const model = Deno.env.get('GEMINI_MODEL') ?? 'gemini-3.8-flash';

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 8000);
  try {
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: 'POST',
      signal: ctrl.signal,
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
        contents: [{ role: 'user', parts: [{ text }] }],
        generationConfig: { responseMimeType: 'application/json', responseSchema: RESPONSE_SCHEMA },
      }),
    });
    if (!res.ok) {
      console.error('gemini_error', res.status, await res.text());
      return json({ error: 'ai_failed' }, 502);
    }
    const data = await res.json();
    const raw = data?.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text ?? '').join('') ?? '';
    const out = JSON.parse(raw);

    // 5) Validasi output AI — jangan pernah percaya mentah-mentah
    const amount = Number.isFinite(out.amount) && out.amount > 0 ? Math.round(out.amount) : null;
    return json({
      amount,
      kind: out.kind === 'income' ? 'income' : 'expense',
      categorySlug: CATEGORIES.includes(out.category) ? out.category : 'lainnya',
      note: typeof out.note === 'string' ? out.note.slice(0, 60) : '',
      walletHint: out.wallet_hint === 'private' || out.wallet_hint === 'shared' ? out.wallet_hint : null,
    });
  } catch (e) {
    console.error('parse_failed', e);
    return json({ error: 'ai_failed' }, 502);
  } finally {
    clearTimeout(timer);
  }
});
