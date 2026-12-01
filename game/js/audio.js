// VOIDSTORM audio: every sound is synthesized with WebAudio oscillators and
// filtered noise — zero audio files, zero network. The context is created on the
// first user gesture (browser autoplay policy); if audio is unavailable the
// game keeps playing silently, never throwing.

let audioCtx = null;
let masterGain = null;
let muted = false;
let musicTimer = null;
let musicStep = 0;

const MUSIC_NOTES = [55, 55, 65.41, 49, 55, 55, 82.41, 73.42]; // A1 A1 C2 G1 A1 A1 E2 D2
const ARP_NOTES = [220, 261.63, 329.63, 440, 329.63, 261.63];

export function ensureAudio() {
  if (audioCtx) {
    if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
    return;
  }
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    audioCtx = new Ctx();
    masterGain = audioCtx.createGain();
    masterGain.gain.value = 0.5;
    masterGain.connect(audioCtx.destination);
    startMusicLoop();
  } catch {
    audioCtx = null;
  }
}

export function toggleMute() {
  muted = !muted;
  if (masterGain) masterGain.gain.value = muted ? 0 : 0.5;
  return muted;
}

export function isMuted() {
  return muted;
}

function tone(freqStart, freqEnd, duration, type, volume, delay = 0) {
  if (!audioCtx || muted) return;
  try {
    const t0 = audioCtx.currentTime + delay;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, freqEnd), t0 + duration);
    gain.gain.setValueAtTime(volume, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    osc.connect(gain);
    gain.connect(masterGain);
    osc.start(t0);
    osc.stop(t0 + duration + 0.02);
  } catch {
    /* audio must never break the game */
  }
}

function noiseBurst(duration, volume, filterStart, filterEnd, delay = 0) {
  if (!audioCtx || muted) return;
  try {
    const t0 = audioCtx.currentTime + delay;
    const len = Math.max(1, Math.floor(audioCtx.sampleRate * duration));
    const buffer = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = audioCtx.createBufferSource();
    src.buffer = buffer;
    const filter = audioCtx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(filterStart, t0);
    filter.frequency.exponentialRampToValueAtTime(Math.max(20, filterEnd), t0 + duration);
    const gain = audioCtx.createGain();
    gain.gain.setValueAtTime(volume, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(masterGain);
    src.start(t0);
  } catch {
    /* audio must never break the game */
  }
}

/** Twin pulse blaster: short square blip, slight random detune per shot. */
export function playLaser() {
  tone(880 + Math.random() * 60, 220, 0.07, 'square', 0.055);
}

/** Hostile shatter: noise burst whose size follows the hostile. */
export function playExplosion(size = 1) {
  noiseBurst(0.18 + 0.12 * size, 0.16 + 0.1 * size, 2400, 160);
  tone(160, 40, 0.22, 'sawtooth', 0.08);
}

/** Core pickup: sine blip climbing a pitch ladder with the multiplier. */
export function playCorePickup(multiplier) {
  const step = Math.min(multiplier, 24);
  const base = 520 * Math.pow(1.059463, step);
  tone(base, base * 1.5, 0.09, 'sine', 0.1);
  tone(base * 2, base * 2.4, 0.07, 'sine', 0.05, 0.03);
}

/** Graze: soft high tick, deliberately quieter than a pickup. */
export function playGraze() {
  tone(1560, 1900, 0.05, 'sine', 0.06);
}

/** Player death: big noise crash plus a falling saw sweep. */
export function playPlayerDeath() {
  noiseBurst(0.6, 0.3, 3000, 90);
  tone(400, 40, 0.6, 'sawtooth', 0.16);
}

/** Nova bomb: sub sine drop under a noise wash. */
export function playNova() {
  tone(120, 28, 0.7, 'sine', 0.28);
  noiseBurst(0.5, 0.2, 1800, 120);
}

/** Wave banner sting: two bright notes. */
export function playWaveSting() {
  tone(392, 392, 0.1, 'triangle', 0.12);
  tone(587.33, 587.33, 0.16, 'triangle', 0.12, 0.1);
}

/** Boss alarm: three low pulses. */
export function playBossAlarm() {
  for (let i = 0; i < 3; i++) tone(98, 82, 0.18, 'sawtooth', 0.14, i * 0.22);
}

/** UI confirm click. */
export function playUiClick() {
  tone(660, 880, 0.05, 'sine', 0.07);
}

/** Power-up fanfare: quick rising arpeggio. */
export function playPowerup() {
  [523.25, 659.25, 783.99].forEach((f, i) => tone(f, f, 0.09, 'triangle', 0.1, i * 0.06));
}

function startMusicLoop() {
  if (musicTimer !== null || !audioCtx) return;
  musicTimer = window.setInterval(() => {
    if (muted || !audioCtx || audioCtx.state !== 'running') return;
    try {
      const bass = MUSIC_NOTES[musicStep % MUSIC_NOTES.length];
      tone(bass, bass, 0.24, 'sawtooth', 0.045);
      if (musicStep % 2 === 0) {
        const arp = ARP_NOTES[(musicStep / 2) % ARP_NOTES.length | 0];
        tone(arp, arp, 0.12, 'triangle', 0.025);
      }
      musicStep++;
    } catch {
      /* music is decoration; never break the game */
    }
  }, 250);
}
