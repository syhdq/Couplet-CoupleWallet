export const colors = {
  bg: '#FBF6EF',          // krem hangat
  surface: '#FFFFFF',
  surfaceAlt: '#F4ECE1',
  ink: '#1F1A15',
  inkSoft: '#4A423A',
  muted: '#8C8279',
  border: '#EDE3D6',
  shared: '#E26D4A',      // terakota — Dompet Bersama
  sharedSoft: '#FCE6DC',
  private: '#3F7D6E',     // sage — Dompet Pribadi
  privateSoft: '#DDEEE8',
  danger: '#D2483F',
  dangerSoft: '#FBE3E1',
  success: '#2E8A5E',
  successSoft: '#DDF1E6',
  overlay: 'rgba(31,26,21,0.35)',
};

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 28, xxxl: 40 };
export const radius = { sm: 10, md: 16, lg: 22, xl: 28, pill: 999 };

export const fonts = {
  regular: 'PlusJakartaSans_400Regular',
  medium: 'PlusJakartaSans_500Medium',
  semibold: 'PlusJakartaSans_600SemiBold',
  bold: 'PlusJakartaSans_700Bold',
  extrabold: 'PlusJakartaSans_800ExtraBold',
};

export const shadow = {
  card: {
    shadowColor: '#5B4632',
    shadowOpacity: 0.06,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
    elevation: 2,
  },
};

export const walletColor = (type: 'private' | 'shared') =>
  type === 'shared'
    ? { fg: colors.shared, bg: colors.sharedSoft }
    : { fg: colors.private, bg: colors.privateSoft };
