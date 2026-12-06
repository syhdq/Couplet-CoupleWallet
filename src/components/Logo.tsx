import { View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { LOGO } from '@/components/logo.generated';
import { palette } from '@/theme/tokens';

/**
 * Logo Couplet ("Split C") sebagai ikon aplikasi mini: kotak slate dengan huruf C krem/baja.
 * Selalu di atas slate (seperti ikon di layar utama) supaya terbaca di mode terang maupun gelap.
 * Geometrinya dibuat oleh scripts/gen-logo.mjs.
 */
export function LogoMark({ size = 56 }: { size?: number }) {
  const h = size * 0.56;
  return (
    <View accessible accessibilityRole="image" accessibilityLabel="Couplet"
      style={{ width: size, height: size, borderRadius: size * 0.225, backgroundColor: palette.slate, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={h * LOGO.aspect} height={h} viewBox={LOGO.viewBox} style={{ position: 'relative' }}>
        <Path d={LOGO.top} fill={palette.krem} />
        <Path d={LOGO.bottom} fill={palette.baja} />
      </Svg>
    </View>
  );
}
