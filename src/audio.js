let ctx = null;

function ensureCtx() {
  if (!ctx && typeof window !== 'undefined') {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (AudioCtx) ctx = new AudioCtx();
  }
  if (ctx && ctx.state === 'suspended') {
    ctx.resume().catch(() => {});
  }
  return ctx;
}

function tone(freq, endFreq, duration, type = 'square', gainVal = 0.08) {
  const c = ensureCtx();
  if (!c) return;
  const now = c.currentTime;
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
  gain.gain.setValueAtTime(gainVal, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
  osc.connect(gain);
  gain.connect(c.destination);
  osc.start(now);
  osc.stop(now + duration);
}

export const sfx = {
  punch: () => tone(160, 55, 0.11, 'triangle', 0.14),
  slingshot: () => tone(420, 180, 0.12, 'sawtooth', 0.08),
  boomerang: () => tone(340, 520, 0.11, 'triangle', 0.08),
  laser: () => tone(920, 240, 0.14, 'sawtooth', 0.08),
  hit: () => tone(240, 90, 0.09, 'square', 0.07),
  hurt: () => tone(150, 60, 0.22, 'sawtooth', 0.12),
  pickup: () => {
    tone(440, 660, 0.12, 'triangle', 0.1);
    setTimeout(() => tone(660, 880, 0.18, 'triangle', 0.1), 100);
  },
  door: () => tone(110, 75, 0.16, 'square', 0.08),
  bossRoar: () => tone(95, 50, 0.35, 'sawtooth', 0.13),
  descend: () => {
    tone(320, 180, 0.16, 'triangle', 0.1);
    setTimeout(() => tone(180, 85, 0.24, 'triangle', 0.1), 120);
  }
};
