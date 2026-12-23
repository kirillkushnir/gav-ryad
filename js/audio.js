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

const DEFAULT_BOOSTERS = { bite: 2, bomb: 1, paw: 2, moves: 1 };
const DEFAULT_QUEST_STATE = {
  stats: {
    dogs_collected: 0,
    levels_won: 0,
    alphas_created: 0,
    combos_made: 0,
    locks_broken: 0,
    poops_cleaned: 0,
    mud_cleaned: 0,
    crates_broken: 0,
    burrs_cleared: 0,
    daily_won: 0,
    boosters_used: 0
  },
  claimedTier: {}
};

const DEFAULT_DAILY_STATE = {
  completed: {},      // { "YYYY-MM-DD": stars }
  eventStreak: 0,
  lastEventDate: null,
  loginDay: 0,        // 0..7 claimed step
  lastLoginDate: null
};

function loadJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch (e) {
    return fallback;
  }
}

const storedBoosters = loadJSON('gav7_boosters', null);
const storedQuests = loadJSON('gav7_quests', null);
const storedDaily = loadJSON('gav7_daily', null);

const save = {
  sfx: localStorage.getItem('gav7_sfx') !== '0',
  music: localStorage.getItem('gav7_music') !== '0',
  haptic: localStorage.getItem('gav7_haptic') !== '0',
  bestScore: parseInt(localStorage.getItem('gav7_best') || '0', 10),
  maxUnlocked: parseInt(localStorage.getItem('gav7_unlocked') || '1', 10),
  winStreak: parseInt(localStorage.getItem('gav7_streak') || '0', 10),
  stars: loadJSON('gav7_stars', {}),
  testUnlockAll: localStorage.getItem('gav7_test_all') === '1',
  seenTips: loadJSON('gav7_seen_tips', {}),
  liquidGlass: localStorage.getItem('gav7_glass') !== '0',
  coins: localStorage.getItem('gav7_coins') !== null ? parseInt(localStorage.getItem('gav7_coins'), 10) : 150,
  boosters: (() => {
    if (!storedBoosters) return Object.assign({}, DEFAULT_BOOSTERS);
    if (storedBoosters.bite !== undefined) {
      return {
        bite: storedBoosters.bite ?? DEFAULT_BOOSTERS.bite,
        bomb: storedBoosters.bomb ?? DEFAULT_BOOSTERS.bomb,
        paw: storedBoosters.paw ?? DEFAULT_BOOSTERS.paw,
        moves: storedBoosters.moves ?? DEFAULT_BOOSTERS.moves
      };
    }
    return {
      bite: storedBoosters.paw ?? DEFAULT_BOOSTERS.bite,
      bomb: storedBoosters.bomb ?? DEFAULT_BOOSTERS.bomb,
      paw: storedBoosters.shuffle ?? DEFAULT_BOOSTERS.paw,
      moves: storedBoosters.moves ?? DEFAULT_BOOSTERS.moves
    };
  })(),
  quests: {
    stats: Object.assign({}, DEFAULT_QUEST_STATE.stats, storedQuests?.stats || {}),
    claimedTier: Object.assign({}, storedQuests?.claimedTier || {})
  },
  daily: Object.assign({}, DEFAULT_DAILY_STATE, storedDaily || {}, {
    completed: Object.assign({}, storedDaily?.completed || {})
  })
};

function persistSave() {
  localStorage.setItem('gav7_sfx', save.sfx ? '1' : '0');
  localStorage.setItem('gav7_music', save.music ? '1' : '0');
  localStorage.setItem('gav7_haptic', save.haptic ? '1' : '0');
  localStorage.setItem('gav7_best', String(save.bestScore));
  localStorage.setItem('gav7_unlocked', String(save.maxUnlocked));
  localStorage.setItem('gav7_streak', String(Math.max(0, save.winStreak || 0)));
  localStorage.setItem('gav7_stars', JSON.stringify(save.stars));
  localStorage.setItem('gav7_test_all', save.testUnlockAll ? '1' : '0');
  localStorage.setItem('gav7_seen_tips', JSON.stringify(save.seenTips));
  localStorage.setItem('gav7_glass', save.liquidGlass ? '1' : '0');
  localStorage.setItem('gav7_coins', String(Math.max(0, save.coins || 0)));
  localStorage.setItem('gav7_boosters', JSON.stringify(save.boosters));
  localStorage.setItem('gav7_quests', JSON.stringify(save.quests));
  localStorage.setItem('gav7_daily', JSON.stringify(save.daily));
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
  ctx: null, musicTimer: null, musicStep: 0, noiseBuf: null,
  unlock() {
    if (!this.ctx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (Ctx) this.ctx = new Ctx();
    }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
  },
  getNoiseBuffer() {
    if (!this.ctx) return null;
    if (!this.noiseBuf) {
      const len = Math.floor(this.ctx.sampleRate * 0.25);
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      this.noiseBuf = buf;
    }
    return this.noiseBuf;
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
  sfxSniff() { this.tone(410, 0.05, 'triangle', 0.1, 0); this.tone(490, 0.05, 'triangle', 0.1, 0.09); },
  sfxSeeker() { this.tone(587, 0.08, 'sine', 0.13); this.tone(880, 0.12, 'triangle', 0.13, 0.05); },
  sfxBark() { this.tone(620, 0.07, 'triangle', 0.16, 0); this.tone(920, 0.1, 'sine', 0.16, 0.05); },
  sfxCoin() { this.tone(987.77, 0.09, 'sine', 0.14, 0); this.tone(1318.51, 0.18, 'triangle', 0.15, 0.065); },
  sfxBuy() { [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => this.tone(f, 0.14, 'triangle', 0.14, i * 0.045)); },
  sfxBite() {
    if (!save.sfx || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator(), gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(95, now + 0.09);
    gain.gain.setValueAtTime(0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    osc.connect(gain); gain.connect(this.ctx.destination);
    osc.start(now); osc.stop(now + 0.12);
    const buf = this.getNoiseBuffer();
    if (buf) {
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const flt = this.ctx.createBiquadFilter();
      flt.type = 'bandpass';
      flt.frequency.setValueAtTime(1600, now);
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.18, now + 0.02);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
      src.connect(flt); flt.connect(ng); ng.connect(this.ctx.destination);
      src.start(now + 0.02); src.stop(now + 0.12);
    }
  },
  sfxPawGrab() { this.tone(520, 0.07, 'sine', 0.13, 0); this.tone(740, 0.09, 'triangle', 0.13, 0.04); },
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
  sfxSplash() { this.tone(420, 0.08, 'sine', 0.12, 0); this.tone(680, 0.12, 'sine', 0.13, 0.04); this.tone(920, 0.14, 'triangle', 0.09, 0.08); },
  sfxCrateBreak() { this.tone(180, 0.09, 'square', 0.14, 0); this.tone(125, 0.12, 'triangle', 0.18, 0.03); this.tone(290, 0.07, 'sawtooth', 0.09, 0.05); },
  sfxBurrCut() { this.tone(540, 0.06, 'sawtooth', 0.1, 0); this.tone(820, 0.1, 'triangle', 0.13, 0.04); },
  sfxBurrSpread() { this.tone(240, 0.09, 'sawtooth', 0.12, 0); this.tone(185, 0.13, 'triangle', 0.14, 0.06); },
  sfxStreak() { [523.25, 659.25, 783.99, 1046.5, 1318.51].forEach((f, i) => this.tone(f, 0.2, 'triangle', 0.14, i * 0.05)); },

  /* --- Инструменты фонового сока-грува --- */
  playKick(now, vol = 0.085) {
    const osc = this.ctx.createOscillator(), gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(125, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.11);
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    osc.connect(gain); gain.connect(this.ctx.destination);
    osc.start(now); osc.stop(now + 0.14);
  },
  playShaker(now, vol = 0.018) {
    const buf = this.getNoiseBuffer();
    if (!buf) return;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(5800, now);
    filter.Q.setValueAtTime(2.0, now);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.04);
    src.connect(filter); filter.connect(gain); gain.connect(this.ctx.destination);
    src.start(now); src.stop(now + 0.045);
  },
  playBass(now, freq, dur = 0.19, vol = 0.065) {
    const osc = this.ctx.createOscillator(), filter = this.ctx.createBiquadFilter(), gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(420, now);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(vol, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(filter); filter.connect(gain); gain.connect(this.ctx.destination);
    osc.start(now); osc.stop(now + dur + 0.02);
  },
  playSteelPan(now, freq, dur = 0.17, vol = 0.032) {
    const osc = this.ctx.createOscillator(), over = this.ctx.createOscillator(), gain = this.ctx.createGain();
    osc.type = 'sine'; osc.frequency.setValueAtTime(freq, now);
    over.type = 'triangle'; over.frequency.setValueAtTime(freq * 2, now);
    const overGain = this.ctx.createGain();
    overGain.gain.setValueAtTime(0.22, now);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(vol, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + dur);
    osc.connect(gain); over.connect(overGain); overGain.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now); over.start(now);
    osc.stop(now + dur + 0.02); over.stop(now + dur + 0.02);
  },
  playGrooveWoof(now, vol = 0.042) {
    const osc = this.ctx.createOscillator(), filter = this.ctx.createBiquadFilter(), gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(195, now);
    osc.frequency.exponentialRampToValueAtTime(295, now + 0.035);
    osc.frequency.exponentialRampToValueAtTime(125, now + 0.1);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(780, now);
    filter.frequency.exponentialRampToValueAtTime(260, now + 0.1);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(vol, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    osc.connect(filter); filter.connect(gain); gain.connect(this.ctx.destination);
    osc.start(now); osc.stop(now + 0.12);
  },

  startMusic() {
    this.stopMusic();
    if (!save.music) return;

    // 4-тактовый карибский грув (64 шага, 16-е доли при ~120 BPM)
    const bassLine = [
      // Такт 1 (C)
      130.81, 0, 0, 130.81,  0, 0, 196.00, 0,  130.81, 0, 164.81, 0,  196.00, 0, 164.81, 0,
      // Такт 2 (F -> G + пауза под "гав-гав")
      174.61, 0, 0, 174.61,  0, 0, 196.00, 0,  130.81, 0, 0, 0,       196.00, 0, 0, 0,
      // Такт 3 (C)
      130.81, 0, 0, 130.81,  0, 0, 196.00, 0,  130.81, 0, 164.81, 0,  220.00, 0, 196.00, 0,
      // Такт 4 (F -> G)
      174.61, 0, 0, 174.61,  0, 0, 196.00, 0,  196.00, 0, 0, 0,       146.83, 0, 196.00, 0
    ];

    const panRiff = [
      // Такт 1: бодрый синкопированный карибский хук
      329.63, 0, 392.00, 0,  440.00, 0, 392.00, 329.63,  0, 0, 261.63, 0,  329.63, 0, 392.00, 0,
      // Такт 2: ответ и место под ритмичное "гав-гав!"
      349.23, 0, 440.00, 0,  392.00, 0, 329.63, 0,       0, 0, 0, 0,       0, 0, 0, 0,
      // Такт 3: весёлый подъём
      329.63, 0, 392.00, 0,  523.25, 0, 440.00, 392.00,  0, 0, 329.63, 0,  392.00, 0, 440.00, 0,
      // Такт 4: финал фразы + "гав-гав!"
      349.23, 0, 329.63, 0,  293.66, 0, 392.00, 0,       0, 0, 0, 0,       0, 0, 0, 0
    ];

    this.musicTimer = setInterval(() => {
      if (!save.music || !this.ctx || this.ctx.state !== 'running') return;
      const now = this.ctx.currentTime;
      const step = this.musicStep++ % 64;
      const beatStep = step % 16;

      // 1. Танцевальная бочка на каждую четверть + лёгкий шейкер на слабую долю
      if (beatStep % 4 === 0) this.playKick(now, 0.085);
      if (beatStep % 4 === 2) this.playShaker(now, 0.02);
      if (beatStep === 14) this.playShaker(now, 0.015);

      // 2. Тёплый синкопированный бас
      const bNote = bassLine[step];
      if (bNote) this.playBass(now, bNote);

      // 3. Карибский стальной барабан
      const pNote = panRiff[step];
      if (pNote) this.playSteelPan(now, pNote);

      // 4. Фирменный весёлый отклик "гав! гав!" в конце 2-го и 4-го такта
      if (step === 26 || step === 28 || step === 58 || step === 60) {
        this.playGrooveWoof(now);
      }
    }, 125);
  },
  stopMusic() { if (this.musicTimer) { clearInterval(this.musicTimer); this.musicTimer = null; } }
};


const unlockAudio = () => { audio.unlock(); if (save.music && !audio.musicTimer) audio.startMusic(); };
window.addEventListener('pointerdown', unlockAudio, { passive: true });
window.addEventListener('touchstart', unlockAudio, { passive: true });
