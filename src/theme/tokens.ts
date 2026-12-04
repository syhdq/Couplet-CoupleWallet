// Couplet — "Jambu & Pandan"
// Dua dompet, dua warna dari dapur Indonesia: jambu untuk yang dibagi berdua,
// pandan untuk yang disimpan sendiri. Tinta aubergine menggantikan hitam.
export const palette = {
  paper: '#F5F3FA',     // latar: putih lavender, bukan krem
  ink: '#251A3D',       // tinta aubergine
  jambu: '#FF5A87',     // Dompet Bersama
  pandan: '#1E9E6A',    // Dompet Pribadi
  kunyit: '#FFC233',    // sorotan kecil (hari ini)
  lavender: '#8C84A6',  // teks sekunder
};

export const colors = {
  bg: palette.paper,
  surface: '#FFFFFF',
  surfaceAlt: '#ECE8F5',
  ink: palette.ink,
  inkSoft: '#4B3F66',
  muted: palette.lavender,
  border: '#E4DEEF',
  track: '#E9E4F3',
  shared: palette.jambu,
  sharedDeep: '#D93A68',
  sharedSoft: '#FFE4EC',
  private: palette.pandan,
  privateDeep: '#15774F',
  privateSoft: '#DCF2E8',
  kunyit: palette.kunyit,
  kunyitSoft: '#FFF3D1',
  danger: '#D8344A',
  dangerSoft: '#FDE4E7',
  success: palette.pandan,
  successSoft: '#DCF2E8',
  onInk: '#FFFFFF',
  onInkMuted: '#A99FC4',
};

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 28, xxxl: 40 };
export const radius = { sm: 10, md: 14, lg: 22, xl: 28, pill: 999 };

// Gabarito untuk angka & judul (tegas, ramah); Figtree untuk teks.
export const fonts = {
  regular: 'Figtree_400Regular',
  medium: 'Figtree_500Medium',
  semibold: 'Figtree_600SemiBold',
  bold: 'Figtree_700Bold',
  extrabold: 'Gabarito_800ExtraBold',
  display: 'Gabarito_700Bold',
  displayHeavy: 'Gabarito_800ExtraBold',
  displayMedium: 'Gabarito_600SemiBold',
};

export const shadow = {
  card: {
    shadowColor: palette.ink,
    shadowOpacity: 0.07,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 3,
  },
  dock: {
    shadowColor: palette.ink,
    shadowOpacity: 0.28,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 10 },
    elevation: 12,
  },
};

/** Tinggi dock mengambang (di luar inset sistem). */
export const DOCK_HEIGHT = 64;
export const DOCK_GAP = 12;

export const walletColor = (type: 'private' | 'shared') =>
  type === 'shared'
    ? { fg: colors.shared, deep: colors.sharedDeep, bg: colors.sharedSoft }
    : { fg: colors.private, deep: colors.privateDeep, bg: colors.privateSoft };
