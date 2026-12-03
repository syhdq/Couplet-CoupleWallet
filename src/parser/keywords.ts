import type { CategorySlug } from './categories';

// Kata kunci → kategori. Urutan penting: kategori di atas menang jika ada beberapa yang cocok
// pada posisi yang sama. Frasa multi-kata dicek lebih dulu daripada kata tunggal.
export const CATEGORY_KEYWORDS: [CategorySlug, string[]][] = [
  ['tagihan', [
    'listrik', 'pln', 'token listrik', 'token', 'pdam', 'air pam', 'internet', 'wifi', 'indihome', 'biznet',
    'first media', 'pulsa', 'kuota', 'paket data', 'bpjs', 'asuransi', 'cicilan', 'kartu kredit', 'kpr',
    'sewa', 'kontrakan', 'kos', 'kost', 'tagihan', 'iuran', 'ipl',
  ]],
  ['kopi', [
    'kopi', 'coffee', 'kenangan', 'janji jiwa', 'starbucks', 'fore', 'tomoro', 'point coffee', 'chatime',
    'boba', 'es teh', 'teh', 'mixue', 'jajan', 'snack', 'cemilan', 'camilan', 'roti', 'donat', 'gelato',
    'es krim', 'latte', 'matcha', 'cokelat', 'coklat',
  ]],
  ['makan', [
    'makan', 'makan siang', 'makan malam', 'sarapan', 'nasi', 'nasgor', 'ayam', 'bebek', 'bakso', 'mie', 'mi',
    'bakmi', 'ramen', 'sate', 'soto', 'padang', 'warteg', 'geprek', 'pecel', 'seblak', 'martabak', 'burger',
    'pizza', 'kfc', 'mcd', 'mcdonald', 'hokben', 'sushi', 'gofood', 'grabfood', 'shopeefood', 'resto',
    'restoran', 'lunch', 'dinner', 'gorengan', 'pempek', 'gado gado', 'ketoprak', 'rawon', 'lalapan',
  ]],
  ['belanja', [
    'indomaret', 'alfamart', 'alfamidi', 'superindo', 'hypermart', 'transmart', 'lotte', 'hero', 'ranch market',
    'sayur', 'sayuran', 'buah', 'telur', 'beras', 'minyak', 'gula', 'garam', 'daging', 'ikan', 'susu',
    'belanja', 'belanja bulanan', 'pasar', 'groceries', 'bumbu', 'sembako', 'tahu', 'tempe',
  ]],
  ['rumah', [
    'galon', 'aqua', 'le minerale', 'gas', 'elpiji', 'lpg', 'sabun', 'deterjen', 'detergen', 'tisu', 'tissue',
    'shampo', 'sampo', 'pasta gigi', 'odol', 'perabot', 'sapu', 'pel', 'lampu', 'ikea', 'ace hardware',
    'informa', 'laundry', 'sampah', 'pembersih', 'art', 'pembantu', 'tukang',
  ]],
  ['transport', [
    'grab', 'gojek', 'gocar', 'goride', 'grabcar', 'grabbike', 'maxim', 'ojek', 'ojol', 'taksi', 'taxi',
    'bluebird', 'bensin', 'pertalite', 'pertamax', 'bbm', 'solar', 'parkir', 'tol', 'etoll', 'e-toll', 'krl',
    'mrt', 'lrt', 'transjakarta', 'busway', 'kereta', 'bus', 'travel', 'servis motor', 'servis mobil',
    'bengkel', 'cuci mobil', 'cuci motor', 'ganti oli', 'oli', 'tiket pesawat', 'pesawat',
  ]],
  ['kesehatan', [
    'obat', 'apotek', 'apotik', 'dokter', 'rs', 'rumah sakit', 'klinik', 'vitamin', 'halodoc', 'gigi',
    'periksa', 'lab', 'masker', 'suplemen', 'kimia farma', 'guardian', 'puskesmas',
  ]],
  ['hiburan', [
    'nonton', 'bioskop', 'xxi', 'cgv', 'cinepolis', 'netflix', 'spotify', 'youtube premium', 'disney',
    'vidio', 'game', 'steam', 'konser', 'karaoke', 'liburan', 'hotel', 'staycation', 'wisata', 'tiket masuk',
    'langganan', 'buku', 'gramedia',
  ]],
  ['fashion', [
    'baju', 'celana', 'sepatu', 'sandal', 'tas', 'jaket', 'kaos', 'kemeja', 'dress', 'hijab', 'kerudung',
    'jilbab', 'skincare', 'makeup', 'make up', 'serum', 'sunscreen', 'parfum', 'salon', 'potong rambut',
    'cukur', 'barbershop', 'creambath', 'nail', 'uniqlo', 'zara', 'h&m',
  ]],
  ['anak', [
    'popok', 'pampers', 'diapers', 'susu formula', 'formula', 'mainan', 'sekolah', 'spp', 'les', 'daycare',
    'bayi', 'anak', 'imunisasi', 'mpasi',
  ]],
  ['hadiah', [
    'kado', 'hadiah', 'sumbangan', 'kondangan', 'amplop', 'angpao', 'zakat', 'sedekah', 'infaq', 'infak',
    'donasi', 'traktir', 'arisan', 'oleh oleh', 'oleh-oleh', 'parsel',
  ]],
];

// Kata yang menandakan PEMASUKAN
export const INCOME_KEYWORDS = [
  'gaji', 'gajian', 'bonus', 'thr', 'transfer masuk', 'terima', 'diterima', 'dapat', 'dapet', 'cashback',
  'refund', 'jual', 'penjualan', 'pemasukan', 'income', 'komisi', 'dividen', 'freelance',
];

// Petunjuk dompet. Frasa ini dibuang dari catatan.
export const PRIVATE_HINTS = ['dompet pribadi', 'uang pribadi', 'pakai uangku', 'uangku', 'uang sendiri', 'pribadi', 'private'];
export const SHARED_HINTS = ['dompet bersama', 'uang bersama', 'bersama', 'berdua', 'patungan', 'shared'];

// Bahasa gaul nominal
export const SLANG_AMOUNTS: Record<string, number> = {
  seceng: 1000,
  goceng: 5000,
  ceban: 10000,
  noban: 20000,
  goban: 50000,
  sejuta: 1000000,
};
