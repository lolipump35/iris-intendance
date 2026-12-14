export type NfcSignal = "ok" | "again" | "unknown" | "error";

let audio: AudioContext | null = null;

function context(): AudioContext | null {
  const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!audio) audio = new Ctx();
  return audio;
}

/** Prépare le son au premier contact, pour que le bip du scan ne soit pas bloqué. */
export function armNfcSound(): void {
  const prepare = () => {
    const current = context();
    void current?.resume();
    window.removeEventListener("pointerdown", prepare);
  };
  window.addEventListener("pointerdown", prepare);
}

function tone(kind: NfcSignal): void {
  const current = context();
  if (!current) return;
  void current.resume();
  const osc = current.createOscillator();
  const gain = current.createGain();
  osc.type = "sine";
  osc.frequency.value = kind === "ok" ? 880 : kind === "again" ? 660 : kind === "unknown" ? 494 : 220;
  const start = current.currentTime;
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(0.05, start + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + (kind === "ok" ? 0.16 : 0.12));
  osc.connect(gain);
  gain.connect(current.destination);
  osc.start(start);
  osc.stop(start + 0.18);
}

export async function signalNfc(kind: NfcSignal): Promise<void> {
  tone(kind);
  try {
    const { Capacitor } = await import("@capacitor/core");
    if (!Capacitor.isNativePlatform()) return;
    const { Haptics, ImpactStyle, NotificationType } = await import("@capacitor/haptics");
    if (kind === "ok") await Haptics.impact({ style: ImpactStyle.Medium });
    else if (kind === "again") await Haptics.notification({ type: NotificationType.Success });
    else await Haptics.notification({ type: NotificationType.Warning });
  } catch {
    /* Hors de l'application Android, le son suffit. */
  }
}
