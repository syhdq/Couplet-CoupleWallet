import { requestRecordingPermissionsAsync, setAudioModeAsync, useAudioRecorder } from 'expo-audio';
import { useEffect, useRef, useState } from 'react';

import { MAX_VOICE_SECONDS, VOICE_RECORDING, VoiceError } from '@/features/voice';

/**
 * Rekam suara: start() → stop() mengembalikan uri file, cancel() membuang rekaman.
 * Otomatis berhenti di MAX_VOICE_SECONDS.
 */
export function useVoiceRecorder(onDone: (uri: string, ms: number) => void, onError: (e: unknown) => void) {
  const recorder = useAudioRecorder(VOICE_RECORDING);
  const [active, setActive] = useState(false);
  // Penghitung detik sendiri: status durasi rekaman tidak selalu diperbarui di semua platform
  const [seconds, setSeconds] = useState(0);
  const ticker = useRef<ReturnType<typeof setInterval> | null>(null);
  const [starting, setStarting] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const busy = useRef(false);

  // Layar ditutup saat merekam: hentikan pengatur waktu
  useEffect(() => {
    const t = timer;
    const k = ticker;
    return () => {
      if (t.current) clearTimeout(t.current);
      if (k.current) clearInterval(k.current);
    };
  }, []);

  const finish = async (keep: boolean) => {
    if (busy.current) return;
    busy.current = true;
    if (timer.current) clearTimeout(timer.current);
    if (ticker.current) clearInterval(ticker.current);
    timer.current = null;
    ticker.current = null;
    setActive(false);
    try {
      const ms = Math.max(recorder.getStatus().durationMillis || 0, seconds * 1000);
      await recorder.stop();
      await setAudioModeAsync({ allowsRecording: false }).catch(() => {});
      const uri = recorder.uri;
      if (!keep) return;
      if (!uri) throw new VoiceError('failed');
      if (ms > 0 && ms < 700) throw new VoiceError('too_short');
      onDone(uri, ms);
    } catch (e) {
      if (keep) onError(e);
    } finally {
      busy.current = false;
    }
  };

  const start = async () => {
    if (active || starting) return;
    setStarting(true);
    try {
      const perm = await requestRecordingPermissionsAsync();
      if (!perm.granted) throw new VoiceError('permission_denied');
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      await recorder.prepareToRecordAsync();
      recorder.record();
      setSeconds(0);
      setActive(true);
      ticker.current = setInterval(() => setSeconds((s) => Math.min(MAX_VOICE_SECONDS, s + 1)), 1000);
      timer.current = setTimeout(() => { void finish(true); }, MAX_VOICE_SECONDS * 1000);
    } catch (e) {
      onError(e instanceof VoiceError ? e : new VoiceError('failed'));
    } finally {
      setStarting(false);
    }
  };

  return {
    active,
    starting,
    seconds,
    start,
    stop: () => finish(true),
    cancel: () => finish(false),
  };
}
