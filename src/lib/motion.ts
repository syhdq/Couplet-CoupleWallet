import { Easing, FadeIn, FadeInDown, FadeOut, LinearTransition, ReduceMotion } from 'react-native-reanimated';

/** Kurva dari panduan: ease-out kuat untuk UI. Tidak pernah ease-in. */
export const EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1);

/** Kartu atau baris baru muncul: naik 10px + memudar masuk, 220ms (tidak muncul dari nol). */
export const enterUp = FadeInDown.duration(220).easing(EASE_OUT)
  .withInitialValues({ opacity: 0, transform: [{ translateY: 10 }] })
  .reduceMotion(ReduceMotion.System);

/** Isi berganti di tempat (kartu → "Tersimpan"): memudar masuk saja. */
export const swapIn = FadeIn.duration(180).easing(EASE_OUT).reduceMotion(ReduceMotion.System);

/** Elemen pergi: memudar cepat, lebih singkat dari masuknya. */
export const leave = FadeOut.duration(140).reduceMotion(ReduceMotion.System);

/** Saudara-saudaranya menutup celah, bukan melompat. */
export const reflow = LinearTransition.duration(200).easing(EASE_OUT).reduceMotion(ReduceMotion.System);
