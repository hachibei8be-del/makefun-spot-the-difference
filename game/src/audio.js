// Synthesized WebAudio sounds — no assets, no network. The context is created
// lazily on the first user gesture so browsers never block it.
let ctx = null;
let muted = false;

export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }

function ensure() {
  if (muted) return null;
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone({ freq, freqEnd, type = 'sine', at = 0, dur = 0.18, gain = 0.16 }) {
  const ac = ensure();
  if (!ac) return;
  const t0 = ac.currentTime + at;
  const osc = ac.createOscillator();
  const g = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (freqEnd) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freqEnd), t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(gain, t0 + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

export const sfx = {
  click() { tone({ freq: 660, type: 'triangle', dur: 0.07, gain: 0.08 }); },
  find() {
    tone({ freq: 880, type: 'sine', dur: 0.22, gain: 0.16 });
    tone({ freq: 1318, type: 'sine', at: 0.07, dur: 0.3, gain: 0.14 });
    tone({ freq: 520, freqEnd: 190, type: 'sine', at: 0.05, dur: 0.34, gain: 0.07 }); // paint drip
  },
  mistake() {
    tone({ freq: 150, freqEnd: 90, type: 'square', dur: 0.16, gain: 0.07 });
    tone({ freq: 95, freqEnd: 60, type: 'sine', dur: 0.22, gain: 0.12 });
  },
  spawn() {
    // A wet gurgle: three descending blips.
    tone({ freq: 700, freqEnd: 320, type: 'sine', dur: 0.16, gain: 0.1 });
    tone({ freq: 560, freqEnd: 240, type: 'sine', at: 0.11, dur: 0.18, gain: 0.1 });
    tone({ freq: 430, freqEnd: 170, type: 'sine', at: 0.23, dur: 0.24, gain: 0.11 });
  },
  hint() { tone({ freq: 1568, type: 'sine', dur: 0.35, gain: 0.07 }); },
  clear() {
    [523, 659, 784, 1046].forEach((f, i) => tone({ freq: f, type: 'triangle', at: i * 0.11, dur: 0.42, gain: 0.14 }));
    tone({ freq: 1318, type: 'sine', at: 0.46, dur: 0.6, gain: 0.12 });
  },
  medal() { tone({ freq: 2093, type: 'sine', dur: 0.5, gain: 0.08 }); },
};
