import { Alert, Platform } from 'react-native';

/** Konfirmasi aksi (hapus, bayar, dll.). `run` hanya dipanggil kalau pengguna setuju. */
export const confirmAction = (title: string, msg: string, ok: string, run: () => void, destructive = true) => {
  if (Platform.OS === 'web') {
    if (window.confirm(`${title}\n${msg}`)) run();
    return;
  }
  Alert.alert(title, msg, [{ text: 'Batal', style: 'cancel' }, { text: ok, style: destructive ? 'destructive' : 'default', onPress: run }]);
};
