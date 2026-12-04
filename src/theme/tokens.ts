// Couplet — "Hitam & Emas"
// Latar hitam hangat (bukan hitam pekat), emas untuk dompet bersama,
// platinum untuk dompet pribadi. Teks gading supaya tidak menyilaukan.
export const palette = {
  arang: '#100F0D',     // latar
  gading: '#F3EDE1',    // teks utama
  emas: '#D4AF61',      // Dompet Bersama + aksen utama
  platinum: '#B9C2CF',  // Dompet Pribadi
  pasir: '#8F8778',     // teks sekunder
};

export const colors = {
  bg: palette.arang,
  surface: '#1A1815',
  surfaceAlt: '#24211C',
  ink: palette.gading,
  inkSoft: '#CFC6B4',
  muted: palette.pasir,
  border: '#332E26',
  track: '#2A261F',
  accent: palette.emas,
  shared: palette.emas,
  sharedDeep: '#E8C97E',
  sharedSoft: '#2A2316',
  private: palette.platinum,
  privateDeep: '#D8DEE7',
  privateSoft: '#1E2228',
  kunyit: '#F0D48A',
  kunyitSoft: '#2A2316',
  danger: '#EF7A6A',
  dangerSoft: '#3A1E1A',
  success: '#9CCB9F',
  successSoft: '#1D2A20',
  /** Teks/ikon di atas isian terang (emas, platinum, gading). */
  onInk: '#15130F',
  onInkMuted: '#5B5447',
  dock: '#1F1C18',
};

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 28, xxxl: 40 };
export const radius = { sm: 10, md: 14, lg: 22, xl: 28, pill: 999 };

// DM Serif Display untuk judul & angka besar (elegan, kontras tinggi); Figtree untuk teks & angka kecil.
export const fonts = {
  regular: 'Figtree_400Regular',
  medium: 'Figtree_500Medium',
  semibold: 'Figtree_600SemiBold',
  bold: 'Figtree_700Bold',
  extrabold: 'Figtree_700Bold',
  display: 'DMSerifDisplay_400Regular',
  displayHeavy: 'DMSerifDisplay_400Regular',
  displayMedium: 'DMSerifDisplay_400Regular',
};

export const shadow = {
  card: {
    shadowColor: '#000',
    shadowOpacity: 0.35,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 3,
  },
  dock: {
    shadowColor: '#000',
    shadowOpacity: 0.6,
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
