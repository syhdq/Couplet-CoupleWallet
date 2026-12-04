// Couplet — "Slate & Krem"
// Latar slate-navy bertekstur halus, permukaan baja yang timbul (bayangan dalam + luar),
// biru baja untuk aksi dan pilihan, krem hangat khusus Dompet Bersama.
import { Appearance } from 'react-native';

export const palette = {
  slate: '#1C252F',     // latar
  salju: '#E9EEF3',     // teks utama
  krem: '#E3CB92',      // Dompet Bersama
  baja: '#A9C1DB',      // Dompet Pribadi
  kabut: '#8E9BA8',     // teks sekunder
  biru: '#8DB9EC',      // aksen interaktif
};

const dark = {
  bg: palette.slate,
  surface: '#26313D',
  surfaceAlt: '#303C49',
  /** Isian kolom input: sedikit lebih gelap dari permukaan, terasa "masuk". */
  inset: '#1F2833',
  ink: palette.salju,
  inkSoft: '#C2CCD6',
  muted: palette.kabut,
  border: '#3B4856',
  track: '#2B3642',
  /** Track Switch saat mati: cukup terang supaya terlihat di atas kartu. */
  trackOff: '#5F6E80',
  accent: palette.biru,
  /** Teks/ikon di atas isian aksen (chip dompet terpilih, tanggal terpilih). */
  onAccent: '#0E1620',
  onAccentMuted: '#2E4157',
  /** Tombol utama: gradasi biru baja dengan teks putih. */
  primary: '#4E77AC',
  primaryTop: '#678FC6',
  primaryEdge: 'rgba(160,200,245,0.55)',
  onPrimary: '#F4F8FC',
  /** Status terpilih (chip, opsi): satu bahasa untuk semua, terlepas dari ruang dompet. */
  selectedSoft: '#2C4160',
  selectedInk: '#E1EDFB',
  shared: palette.krem,
  sharedDeep: '#EEDDB2',
  sharedSoft: '#3A3628',
  private: palette.baja,
  privateDeep: '#D3E0EE',
  privateSoft: '#26364A',
  kunyit: '#F0DDAA',
  kunyitSoft: '#383325',
  danger: '#F2907F',
  dangerSoft: '#40282A',
  success: '#93D4AE',
  successSoft: '#213B33',
  /** Teks/ikon di atas isian terang (krem, baja, salju). */
  onInk: '#0E1620',
  onInkMuted: '#4B5867',
  /** Teks di atas isian warna `ink` (gelembung chat, tombol Bayar): kebalikan dari ink. */
  onInverse: '#0E1620',
  dock: '#25303C',
  /** Jejak tipis di atas latar (garis kalender, batang tren). */
  scrim: 'rgba(141,185,236,0.3)',
  shadowInk: '#05090E',
};

/**
 * Slate & Krem versi terang: kertas abu-biru dingin, kartu putih, biru baja yang
 * digelapkan supaya tetap terbaca, krem tetap khusus Dompet Bersama.
 */
const light: typeof dark = {
  bg: '#EDF0F3',
  surface: '#FFFFFF',
  surfaceAlt: '#E3E8ED',
  inset: '#F4F6F8',
  ink: '#18212B',
  inkSoft: '#3B4754',
  muted: '#5C6875',
  border: '#D2D9E0',
  track: '#DCE2E8',
  trackOff: '#A3AFBC',
  accent: '#2B66AA',
  onAccent: '#FFFFFF',
  onAccentMuted: '#D6E4F5',
  primary: '#3A6AA5',
  primaryTop: '#5384C2',
  primaryEdge: 'rgba(30,70,130,0.35)',
  onPrimary: '#F7FAFD',
  selectedSoft: '#DCE8F6',
  selectedInk: '#163A62',
  shared: '#DDBF78',
  sharedDeep: '#6A521C',
  sharedSoft: '#F5ECD6',
  private: '#9FBEDF',
  privateDeep: '#22466D',
  privateSoft: '#E2ECF7',
  kunyit: '#7C6020',
  kunyitSoft: '#F4EAD0',
  danger: '#B83A28',
  dangerSoft: '#FBE5E1',
  success: '#1B7049',
  successSoft: '#DDF1E6',
  onInk: '#0E1620',
  onInkMuted: '#4B5867',
  onInverse: '#F4F7FA',
  dock: '#FFFFFF',
  scrim: 'rgba(43,102,170,0.22)',
  shadowInk: '#1B2B3D',
};

/**
 * Mengikuti setelan HP saat app dibuka. Gaya dibuat statis (StyleSheet), jadi perubahan
 * setelan di tengah jalan berlaku setelah app dibuka ulang.
 */
export const scheme: 'light' | 'dark' = Appearance.getColorScheme() === 'light' ? 'light' : 'dark';
export const isLight = scheme === 'light';
export const colors = isLight ? light : dark;

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 28, xxxl: 40 };
export const radius = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, pill: 999 };

// Inter untuk semuanya: judul & angka besar pakai Bold dengan jarak huruf dirapatkan.
export const fonts = {
  regular: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  semibold: 'Inter_600SemiBold',
  bold: 'Inter_700Bold',
  extrabold: 'Inter_800ExtraBold',
  display: 'Inter_700Bold',
  displayHeavy: 'Inter_700Bold',
  displayMedium: 'Inter_600SemiBold',
};

/** Tiga tingkat bayangan luar (lembut, sedang, dalam). */
const SO = isLight ? 0.3 : 1; // bayangan jauh lebih lembut di latar terang
export const shadow = {
  soft: { shadowColor: colors.shadowInk, shadowOpacity: 0.35 * SO, shadowRadius: 8, shadowOffset: { width: 0, height: 3 }, elevation: 2 },
  card: { shadowColor: colors.shadowInk, shadowOpacity: 0.45 * SO, shadowRadius: 16, shadowOffset: { width: 0, height: 8 }, elevation: 5 },
  dock: { shadowColor: colors.shadowInk, shadowOpacity: 0.6 * SO, shadowRadius: 24, shadowOffset: { width: 0, height: 12 }, elevation: 12 },
};

/** Tepi timbul: garis terang tipis di atas + gelap di bawah, meniru bayangan dalam. */
export const edge = isLight
  ? { borderWidth: 1, borderColor: 'rgba(24,40,60,0.08)', borderTopColor: 'rgba(24,40,60,0.05)', borderBottomColor: 'rgba(24,40,60,0.16)' }
  : { borderWidth: 1, borderColor: 'rgba(255,255,255,0.06)', borderTopColor: 'rgba(255,255,255,0.13)', borderBottomColor: 'rgba(0,0,0,0.28)' };

/** Tinggi dock mengambang (di luar inset sistem). */
export const DOCK_HEIGHT = 64;
export const DOCK_GAP = 12;

export const walletColor = (type: 'private' | 'shared') =>
  type === 'shared'
    ? { fg: colors.shared, deep: colors.sharedDeep, bg: colors.sharedSoft }
    : { fg: colors.private, deep: colors.privateDeep, bg: colors.privateSoft };
