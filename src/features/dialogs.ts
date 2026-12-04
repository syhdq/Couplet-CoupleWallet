import { Alert, Platform } from 'react-native';

/** Info singkat: Alert di HP, window.alert di web. */
export const notify = (title: string, msg: string) => {
  if (Platform.OS === 'web') window.alert(`${title}\n${msg}`);
  else Alert.alert(title, msg);
};

/** Konfirmasi aksi (hapus, bayar, dll.). `run` hanya dipanggil kalau pengguna setuju. */
export const confirmAction = (title: string, msg: string, ok: string, run: () => void, destructive = true) => {
  if (Platform.OS === 'web') {
    if (window.confirm(`${title}\n${msg}`)) run();
    return;
  }
  Alert.alert(title, msg, [{ text: 'Batal', style: 'cancel' }, { text: ok, style: destructive ? 'destructive' : 'default', onPress: run }]);
};
