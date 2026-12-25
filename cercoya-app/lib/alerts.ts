// Sound, vibration and system notifications for important moments: a new request, a taxi assigned, a cancelled ride.
// Phones only play sound after the person has touched the page, so one audio context is unlocked by the first tap and reused.
let audio: AudioContext | null = null;

function context() {
  if (audio) return audio;
  const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (Ctx) audio = new Ctx();
  return audio;
}

/** Call once per page: the first tap (and every later one, if the phone paused the sound) unlocks audio. */
export function unlockAlertSound() {
  const unlock = () => {
    try {
      const ctx = context();
      if (ctx && ctx.state !== "running") void ctx.resume().catch(() => undefined);
    } catch { /* sound is optional */ }
  };
  document.addEventListener("pointerdown", unlock);
  document.addEventListener("keydown", unlock);
  return () => {
    document.removeEventListener("pointerdown", unlock);
    document.removeEventListener("keydown", unlock);
  };
}

export function playAlertSound() {
  try { if ("vibrate" in navigator) navigator.vibrate([300, 150, 300]); } catch { /* optional */ }
  try {
    const ctx = context();
    if (!ctx) return;
    const ring = () => [0, 0.35, 0.7].forEach((delay) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const at = ctx.currentTime + delay;
      osc.frequency.value = 880;
      gain.gain.setValueAtTime(0.0001, at);
      gain.gain.exponentialRampToValueAtTime(0.4, at + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.28);
      osc.connect(gain).connect(ctx.destination);
      osc.start(at);
      osc.stop(at + 0.3);
    });
    if (ctx.state === "running") ring();
    else void ctx.resume().then(ring).catch(() => undefined);
  } catch { /* sound is optional */ }
}

/** Ask for permission; only from a tap. */
export function askNotificationPermission() {
  try {
    if ("Notification" in window && Notification.permission === "default") void Promise.resolve(Notification.requestPermission()).catch(() => undefined);
  } catch { /* optional */ }
}

/** Android browsers forbid "new Notification()" and throw, so the service worker shows it there. Never throws. */
export async function showSystemNotification(title: string, body: string, tag: string, url: string) {
  try {
    if (!("Notification" in window) || Notification.permission !== "granted") return;
    const options = { body, tag, icon: "/taxiya-icon-192.png", data: { url } };
    const registration = "serviceWorker" in navigator ? await navigator.serviceWorker.getRegistration() : undefined;
    if (registration?.active) { await registration.showNotification(title, options); return; }
    new Notification(title, options);
  } catch { /* a missing notification must never break the page */ }
}
