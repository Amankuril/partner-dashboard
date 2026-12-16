// The new-order chime, made with Web Audio so it needs no sound file. `kind` picks the tune; `volume` is 0-100.
const TUNES = {
  classic: [[880, 0], [1175, 0.18], [1568, 0.36]],
  bell: [[1318, 0], [1318, 0.3], [1318, 0.6]],
  soft: [[523, 0], [659, 0.22], [784, 0.44]],
  urgent: [[988, 0], [988, 0.12], [988, 0.24], [988, 0.36], [988, 0.48]],
};
export const SOUNDS = [
  { id: 'classic', label: 'Classic chime' },
  { id: 'bell', label: 'Counter bell' },
  { id: 'soft', label: 'Soft' },
  { id: 'urgent', label: 'Urgent beeps' },
];

let ctx;
export function playChime(kind = 'classic', volume = 80) {
  try {
    ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume();
    const gainMax = Math.max(0, Math.min(1, volume / 100)) * 0.35;
    for (const [freq, at] of TUNES[kind] || TUNES.classic) {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'sine';
      o.frequency.value = freq;
      const t = ctx.currentTime + at;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(gainMax, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
      o.connect(g).connect(ctx.destination);
      o.start(t);
      o.stop(t + 0.55);
    }
  } catch { /* no audio available */ }
}

/** A system notification. Chrome on Android has the API but refuses to be called this way, so a failure is ignored. */
export function desktopNotify(title, body) {
  try { new Notification(title, { body }); } catch { /* not supported here */ }
}
