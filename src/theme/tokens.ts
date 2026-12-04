// Couplet — "Slate & Krem"
// Latar slate-navy bertekstur halus, permukaan baja yang timbul (bayangan dalam + luar),
// biru baja untuk aksi dan pilihan, krem hangat khusus Dompet Bersama.
export const palette = {
  slate: '#1C252F',     // latar
  salju: '#E9EEF3',     // teks utama
  krem: '#E3CB92',      // Dompet Bersama
  baja: '#A9C1DB',      // Dompet Pribadi
  kabut: '#8E9BA8',     // teks sekunder
  biru: '#8DB9EC',      // aksen interaktif
};

export const colors = {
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
  dock: '#25303C',
};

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
export const shadow = {
  soft: { shadowColor: '#05090E', shadowOpacity: 0.35, shadowRadius: 8, shadowOffset: { width: 0, height: 3 }, elevation: 2 },
  card: { shadowColor: '#05090E', shadowOpacity: 0.45, shadowRadius: 16, shadowOffset: { width: 0, height: 8 }, elevation: 5 },
  dock: { shadowColor: '#05090E', shadowOpacity: 0.6, shadowRadius: 24, shadowOffset: { width: 0, height: 12 }, elevation: 12 },
};

/** Tepi timbul: garis terang tipis di atas + gelap di bawah, meniru bayangan dalam. */
export const edge = {
  borderWidth: 1,
  borderColor: 'rgba(255,255,255,0.06)',
  borderTopColor: 'rgba(255,255,255,0.13)',
  borderBottomColor: 'rgba(0,0,0,0.28)',
};

/** Tinggi dock mengambang (di luar inset sistem). */
export const DOCK_HEIGHT = 64;
export const DOCK_GAP = 12;

export const walletColor = (type: 'private' | 'shared') =>
  type === 'shared'
    ? { fg: colors.shared, deep: colors.sharedDeep, bg: colors.sharedSoft }
    : { fg: colors.private, deep: colors.privateDeep, bg: colors.privateSoft };
