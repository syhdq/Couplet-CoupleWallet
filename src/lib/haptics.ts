import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

/**
 * Satu pintu untuk getaran. Aturan: satu getaran per kejadian (langkah, simpan, hapus),
 * dipicu bersamaan dengan visualnya, dan tidak pernah jadi satu-satunya umpan balik.
 */
const on = Platform.OS !== 'web';

/** Pilihan bergeser (pil, segmen, tab filter). */
export const hapticSelect = () => { if (on) void Haptics.selectionAsync(); };
/** Sesuatu "klik" masuk: buka layar catat, ganti tab. */
export const hapticTap = () => { if (on) void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); };
/** Aksi berat atau merusak: hapus. */
export const hapticHeavy = () => { if (on) void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium); };
/** Berhasil: catatan tersimpan, tagihan dibayar. */
export const hapticSuccess = () => { if (on) void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success); };
/** Gagal atau perlu perhatian. */
export const hapticWarn = () => { if (on) void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning); };
