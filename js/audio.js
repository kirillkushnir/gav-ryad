/**
 * ============================================================
 * 1. TELEGRAM WEB APP SDK & PERSISTENT SAVE
 * ============================================================
 */
const tg = window.Telegram?.WebApp || null;
let tgFirstName = 'Игрок';

if (tg) {
  try {
    tg.ready();
    tg.expand();
    if (typeof tg.disableVerticalSwipes === 'function') tg.disableVerticalSwipes();
    if (typeof tg.setHeaderColor === 'function') tg.setHeaderColor('#2eb3ff');
    if (typeof tg.setBackgroundColor === 'function') tg.setBackgroundColor('#2eb3ff');
    if (tg.initDataUnsafe?.user?.first_name) tgFirstName = tg.initDataUnsafe.user.first_name;
  } catch (e) {}
}

const save = {
  sfx: localStorage.getItem('gav7_sfx') !== '0',
  music: localStorage.getItem('gav7_music') !== '0',
  haptic: localStorage.getItem('gav7_haptic') !== '0',
  bestScore: parseInt(localStorage.getItem('gav7_best') || '0', 10),
  maxUnlocked: parseInt(localStorage.getItem('gav7_unlocked') || '1', 10),
  stars: JSON.parse(localStorage.getItem('gav7_stars') || '{}'),
testUnlockAll: localStorage.getItem('gav7_test_all') === '1',
  seenTips: JSON.parse(localStorage.getItem('gav7_seen_tips') || '{}'),
  liquidGlass: localStorage.getItem('gav7_glass') !== '0'
};

function persistSave() {
  localStorage.setItem('gav7_sfx', save.sfx ? '1' : '0');
  localStorage.setItem('gav7_music', save.music ? '1' : '0');
  localStorage.setItem('gav7_haptic', save.haptic ? '1' : '0');
  localStorage.setItem('gav7_best', String(save.bestScore));
  localStorage.setItem('gav7_unlocked', String(save.maxUnlocked));
  localStorage.setItem('gav7_stars', JSON.stringify(save.stars));
  localStorage.setItem('gav7_test_all', save.testUnlockAll ? '1' : '0');
  localStorage.setItem('gav7_seen_tips', JSON.stringify(save.seenTips));
localStorage.setItem('gav7_glass', save.liquidGlass ? '1' : '0');
}

function haptic(type = 'light') {
  if (!save.haptic) return;
  try {
    if (type === 'success' || type === 'error') tg?.HapticFeedback?.notificationOccurred(type);
    else tg?.HapticFeedback?.impactOccurred(type);
  } catch (e) {}
}

/**
 * ============================================================
 * 4. WEB AUDIO API PROCEDURAL SFX & CHEERFUL MELODY
 * ============================================================
 */
const audio = {
  ctx: null, musicTimer: null, musicStep: 0,
  unlock() {
    if (!this.ctx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (Ctx) this.ctx = new Ctx();
    }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
  },
  tone(freq, dur, type = 'sine', vol = 0.15, delay = 0) {
    if (!save.sfx || !this.ctx) return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator(), gain = this.ctx.createGain();
    osc.type = type; osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(vol, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(gain); gain.connect(this.ctx.destination);
    osc.start(now); osc.stop(now + dur + 0.02);
  },
  sfxSelect() { this.tone(587.33, 0.07, 'sine', 0.12); },
  sfxSwap() { this.tone(440, 0.06, 'triangle', 0.11); this.tone(554.37, 0.07, 'triangle', 0.11, 0.035); },
  sfxInvalid() { this.tone(220, 0.1, 'sine', 0.14); this.tone(175, 0.13, 'sine', 0.14, 0.06); },
  sfxSnap() { this.tone(320, 0.06, 'square', 0.1); this.tone(680, 0.09, 'triangle', 0.12, 0.03); },
  sfxScoop() { [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => this.tone(f, 0.2, 'sine', 0.15, i * 0.055)); },
  sfxShuffle() {
    [392, 493.88, 587.33, 783.99].forEach((f, i) => this.tone(f, 0.14, 'triangle', 0.13, i * 0.065));
    setTimeout(() => {
      [587.33, 659.25, 783.99, 1046.5].forEach((f, i) => this.tone(f, 0.15, 'sine', 0.12, i * 0.045));
    }, 340);
  },
  sfxMatch(combo = 1) {
    const scale = [523.25, 587.33, 659.25, 783.99, 880.00, 1046.50, 1174.66];
    const idx = Math.min(combo - 1, scale.length - 2);
    this.tone(scale[idx], 0.16, 'triangle', 0.16, 0);
    this.tone(scale[idx + 1], 0.2, 'sine', 0.14, 0.055);
  },
  sfxRocket() {
    if (!save.sfx || !this.ctx) return;
    const now = this.ctx.currentTime, osc = this.ctx.createOscillator(), gain = this.ctx.createGain();
    osc.type = 'sawtooth'; osc.frequency.setValueAtTime(940, now); osc.frequency.exponentialRampToValueAtTime(210, now + 0.22);
    gain.gain.setValueAtTime(0.14, now); gain.gain.exponentialRampToValueAtTime(0.001, now + 0.23);
    osc.connect(gain); gain.connect(this.ctx.destination); osc.start(now); osc.stop(now + 0.24);
  },
  sfxBomb() {
    if (!save.sfx || !this.ctx) return;
    const now = this.ctx.currentTime, osc = this.ctx.createOscillator(), gain = this.ctx.createGain();
    osc.type = 'triangle'; osc.frequency.setValueAtTime(165, now); osc.frequency.exponentialRampToValueAtTime(36, now + 0.28);
    gain.gain.setValueAtTime(0.28, now); gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
    osc.connect(gain); gain.connect(this.ctx.destination); osc.start(now); osc.stop(now + 0.31);
  },
  sfxEvolve() { [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => this.tone(f, 0.25, 'triangle', 0.15, i * 0.045)); },
  sfxVictory() { [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5].forEach((f, i) => this.tone(f, 0.32, 'triangle', 0.18, [0,0.1,0.2,0.32,0.46,0.58][i])); },
  sfxDefeat() { [392, 349.23, 329.63, 261.63].forEach((f, i) => this.tone(f, 0.26, 'sine', 0.15, i * 0.14)); },
  startMusic() {
    this.stopMusic();
    if (!save.music) return;
    const melody = [523.25, 0, 659.25, 587.33, 783.99, 0, 659.25, 0, 440.00, 0, 523.25, 587.33, 659.25, 0, 523.25, 0];
    this.musicTimer = setInterval(() => {
      if (!save.music || !this.ctx || this.ctx.state !== 'running') return;
      const note = melody[this.musicStep++ % melody.length];
      if (note > 0) {
        const now = this.ctx.currentTime, osc = this.ctx.createOscillator(), gain = this.ctx.createGain();
        osc.type = 'sine'; osc.frequency.setValueAtTime(note, now);
        gain.gain.setValueAtTime(0.001, now); gain.gain.linearRampToValueAtTime(0.036, now + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
        osc.connect(gain); gain.connect(this.ctx.destination); osc.start(now); osc.stop(now + 0.26);
      }
    }, 235);
  },
  stopMusic() { if (this.musicTimer) { clearInterval(this.musicTimer); this.musicTimer = null; } }
};

const unlockAudio = () => { audio.unlock(); if (save.music && !audio.musicTimer) audio.startMusic(); };
window.addEventListener('pointerdown', unlockAudio, { passive: true });
window.addEventListener('touchstart', unlockAudio, { passive: true });
