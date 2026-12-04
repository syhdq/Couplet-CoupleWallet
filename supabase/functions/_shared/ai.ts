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

/** Panggil Gemini dengan structured output. Melempar Error('ai_failed'|'ai_not_configured'). */
export async function callGemini<T>(opts: {
  system: string; parts: Part[]; schema: unknown; timeoutMs: number;
}): Promise<T> {
  const key = Deno.env.get('GEMINI_API_KEY');
  if (!key) throw new Error('ai_not_configured');
  const model = Deno.env.get('GEMINI_MODEL') ?? 'gemini-3.8-flash';

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), opts.timeoutMs);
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
      console.error('gemini_error', res.status, await res.text());
      throw new Error('ai_failed');
    }
    const data = await res.json();
    const raw = data?.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text ?? '').join('') ?? '';
    return JSON.parse(raw) as T;
  } catch (e) {
    if (e instanceof Error && e.message === 'ai_not_configured') throw e;
    console.error('gemini_call_failed', e);
    throw new Error('ai_failed');
  } finally {
    clearTimeout(timer);
  }
}

export const aiErrorResponse = (e: unknown) =>
  e instanceof Error && e.message === 'ai_not_configured' ? json({ error: 'ai_not_configured' }, 503) : json({ error: 'ai_failed' }, 502);
