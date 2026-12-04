// Kode bersama Edge Function AI Couplet: CORS, verifikasi user, batas harian, panggilan Gemini.
// GEMINI_API_KEY HANYA ada di Supabase Secrets — tidak pernah dikirim ke aplikasi.
import { createClient } from 'npm:@supabase/supabase-js@2';

export const CATEGORIES = [
  'makan', 'kopi', 'belanja', 'rumah', 'transport', 'tagihan', 'kesehatan',
  'hiburan', 'fashion', 'anak', 'hadiah', 'pemasukan', 'lainnya',
] as const;
export type Category = (typeof CATEGORIES)[number];
export const isCategory = (v: unknown): v is Category => CATEGORIES.includes(v as Category);

export const CATEGORY_GUIDE = `makan=makanan berat, restoran, warung; kopi=kopi, minuman, jajan, camilan;
belanja=supermarket/minimarket/pasar/bahan masak; rumah=galon, gas, sabun, perabot, laundry;
transport=ojol, bensin/SPBU, parkir, tol; tagihan=listrik, internet, pulsa, cicilan, sewa;
kesehatan=obat, apotek, dokter; hiburan=nonton, langganan streaming, liburan;
fashion=baju, sepatu, skincare, salon; anak=popok, sekolah, mainan;
hadiah=kado, kondangan, sedekah, arisan; pemasukan=semua income; lainnya=selain itu.`;

export const DAILY_LIMIT = 200;

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

export const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });

export const preflight = (req: Request) =>
  req.method === 'OPTIONS' ? new Response('ok', { headers: CORS }) :
  req.method !== 'POST' ? json({ error: 'method_not_allowed' }, 405) : null;

/** Verifikasi JWT pengguna lalu tambah hitungan pemakaian AI hari ini. Mengembalikan Response bila ditolak. */
export async function authorize(req: Request, cost = 1): Promise<Response | null> {
  const authHeader = req.headers.get('Authorization') ?? '';
  const apiKey = req.headers.get('apikey') ?? Deno.env.get('SUPABASE_ANON_KEY') ?? '';
  const supabase = createClient(Deno.env.get('SUPABASE_URL')!, apiKey, {
    global: { headers: { Authorization: authHeader } },
    auth: { persistSession: false },
  });
  const { data: { user }, error } = await supabase.auth.getUser(authHeader.replace(/^Bearer\s+/i, ''));
  if (error || !user) return json({ error: 'unauthorized' }, 401);

  let count = 0;
  for (let i = 0; i < cost; i++) {
    const { data, error: rlErr } = await supabase.rpc('bump_ai_usage');
    if (rlErr) return json({ error: 'rate_limit_check_failed' }, 500);
    count = data as number;
  }
  if (count > DAILY_LIMIT) return json({ error: 'rate_limited' }, 429);
  return null;
}

type Part = { text: string } | { inlineData: { mimeType: string; data: string } };

/** Model utama (teks). Bisa diganti lewat secret GEMINI_MODEL. */
export const MAIN_MODEL = () => Deno.env.get('GEMINI_MODEL') ?? 'gemini-3.8-flash';
/** Model cepat untuk gambar/suara: jawabannya beberapa detik, bukan puluhan. Ganti lewat GEMINI_FAST_MODEL. */
export const FAST_MODEL = () => Deno.env.get('GEMINI_FAST_MODEL') ?? 'gemini-3.5-flash-lite';
/** Urutan coba untuk input berat (gambar/suara): cepat dulu, model utama sebagai cadangan. */
export const HEAVY_MODELS = () => [FAST_MODEL(), MAIN_MODEL()];

async function callOnce<T>(model: string, key: string, opts: {
  system: string; parts: Part[]; schema: unknown;
}, ms: number): Promise<T> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ms);
  try {
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: 'POST',
      signal: ctrl.signal,
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: opts.system }] },
        contents: [{ role: 'user', parts: opts.parts }],
        generationConfig: { responseMimeType: 'application/json', responseSchema: opts.schema },
      }),
    });
    if (!res.ok) {
      console.error('gemini_error', model, res.status, await res.text());
      throw new Error('ai_failed');
    }
    const data = await res.json();
    const raw = data?.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text ?? '').join('') ?? '';
    return JSON.parse(raw) as T;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Panggil Gemini dengan structured output. `timeoutMs` adalah total waktu untuk semua percobaan:
 * jika model pertama gagal atau kehabisan jatah waktunya, model berikutnya dicoba dengan sisa waktu.
 * Melempar Error('ai_failed'|'ai_not_configured').
 */
export async function callGemini<T>(opts: {
  system: string; parts: Part[]; schema: unknown; timeoutMs: number; models?: string[];
}): Promise<T> {
  const key = Deno.env.get('GEMINI_API_KEY');
  if (!key) throw new Error('ai_not_configured');
  const models = [...new Set(opts.models?.length ? opts.models : [MAIN_MODEL()])];

  const started = Date.now();
  for (let i = 0; i < models.length; i++) {
    const left = opts.timeoutMs - (Date.now() - started);
    if (left < 1500) break;
    const last = i === models.length - 1;
    // Model yang bukan terakhir hanya boleh memakai jatah bagiannya, supaya cadangan masih punya waktu
    const budget = last ? left : Math.min(left, Math.ceil(opts.timeoutMs / models.length));
    const t0 = Date.now();
    try {
      const out = await callOnce<T>(models[i], key, opts, budget);
      console.log('gemini_ok', models[i], `${Date.now() - t0}ms`, i > 0 ? 'fallback' : 'first');
      return out;
    } catch (e) {
      console.error('gemini_call_failed', models[i], `${Date.now() - t0}ms`, e instanceof Error ? e.message : e);
    }
  }
  throw new Error('ai_failed');
}

export const aiErrorResponse = (e: unknown) =>
  e instanceof Error && e.message === 'ai_not_configured' ? json({ error: 'ai_not_configured' }, 503) : json({ error: 'ai_failed' }, 502);
