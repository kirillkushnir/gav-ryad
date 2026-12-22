/**
 * ============================================================
 * 5. GAME STATE & CORE HELPERS
 * ============================================================
 */
const GRID_SIZE = 7;
const sleep = (ms) => new Promise(res => setTimeout(res, ms));
const keyOf = (r, c) => `${r},${c}`;

const game = {
  levelCfg: LEVELS[0],
  activeChapter: 1,
  grid: [],       // 7x7 of null or tile { id, r, c, breed, special, lockLevel, isPoop, el }
  voidSet: new Set(),
  portalByExit: new Map(),  // "r,c" -> { entry:[r,c], color }
  portalByEntry: new Map(), // "r,c" -> { exit:[r,c], color }
  exitCols: new Set(),
  nextId: 1,
  movesLeft: 24,
  score: 0,
  progress: {},   // goalKey -> count collected
  poopsSpawned: 0,
  selected: null,
  isLocked: false,
  isPlaying: false,
  hintTimer: null,
  hintPair: null,
  dragStart: null,
  toastTimer: null,
  activeBooster: null,
  pawPick: null
};

const screenMenu = document.getElementById('screen-menu');
const screenGame = document.getElementById('screen-game');
const tilesLayer = document.getElementById('tiles-layer');
const fxLayer = document.getElementById('fx-layer');
const boardFrame = document.getElementById('board-frame');
const boardToast = document.getElementById('board-toast');
const poopExitBar = document.getElementById('poop-exit-bar');
const modalResult = document.getElementById('modal-result');
const modalHelp = document.getElementById('modal-help');
const modalTest = document.getElementById('modal-test');

function isVoid(r, c) { return r < 0 || r >= GRID_SIZE || c < 0 || c >= GRID_SIZE || game.voidSet.has(keyOf(r, c)); }
function randomBreed() {
  const pool = game.levelCfg.breeds;
  return pool[Math.floor(Math.random() * pool.length)];
}


function reconcileLockGoals() {
  if (!game.grid || game.grid.length === 0) return;
  let remainingLeashes = 0;
  let remainingCollars = 0;
  for (let r = 0; r < GRID_SIZE; r++) {
    for (let c = 0; c < GRID_SIZE; c++) {
      const t = game.grid[r]?.[c];
      if (!t) continue;
      if (t.lockLevel >= 2) remainingLeashes++;
      if (t.lockLevel >= 1) remainingCollars++;
    }
  }
  const goals = game.levelCfg.goals;
  if (goals.leashes !== undefined) {
    const minDone = Math.max(0, goals.leashes - remainingLeashes);
    if ((game.progress.leashes || 0) < minDone) game.progress.leashes = minDone;
  }
  if (goals.collars !== undefined) {
    const minDone = Math.max(0, goals.collars - remainingCollars);
    if ((game.progress.collars || 0) < minDone) game.progress.collars = minDone;
  }
}

/**
 * ============================================================
 * 7. BOARD BUILDING, TILES, PORTALS & POOP EXIT ZONE
 * ============================================================
 */
function renderTileInnerHTML(tile) {
  let html = '';
  if (tile.isPoop) {
    html = POOP_SVG;
  } else if (tile.special === 'universal') {
    html = UNIVERSAL_SVG;
  } else if (tile.special === 'v_rocket') {
    html = `<div class="rocket-stripe-v"></div><span class="rocket-arrow top">▲</span><span class="rocket-arrow bottom">▼</span>${EVOLVED_SVGS[tile.breed]}`;
  } else if (tile.special === 'h_rocket') {
    html = `<div class="rocket-stripe-h"></div><span class="rocket-arrow left">◀</span><span class="rocket-arrow right">▶</span>${EVOLVED_SVGS[tile.breed]}`;
  } else if (tile.special === 'bomb') {
    html = `${EVOLVED_SVGS[tile.breed]}<div class="bomb-badge">💥</div>`;
  } else if (tile.special === 'seeker') {
    html = `${EVOLVED_SVGS[tile.breed]}<div class="seeker-badge">🎯</div>`;
  } else {
    html = BASE_SVGS[tile.breed];
  }

  if (tile.lockLevel === 2) html += LEASH_OVERLAY_SVG;
  else if (tile.lockLevel === 1) html += COLLAR_OVERLAY_SVG;
  return html;
}

function applyTileClasses(tile) {
  if (!tile.el) return;
  const cls = ['tile'];
  if (tile.isPoop) {
    cls.push('poop-tile');
  } else {
    if (tile.breed) cls.push(`breed-${tile.breed}`);
    if (tile.special) {
      cls.push(`special-${tile.special}`);
      if (tile.special !== 'universal') cls.push('evolved');
    }
  }
  tile.el.className = cls.join(' ');
}

function createTileElement(tile) {
  const el = document.createElement('div');
  const inner = document.createElement('div');
  inner.className = 'tile-inner';
  inner.innerHTML = renderTileInnerHTML(tile);
  el.appendChild(inner);
  tile.el = el;
  applyTileClasses(tile);
  positionTileElement(el, tile.r, tile.c);
  tilesLayer.appendChild(el);
  return el;
}

function updateTileVisual(tile, popAnim = false) {
  if (!tile.el) return;
  applyTileClasses(tile);
  tile.el.querySelector('.tile-inner').innerHTML = renderTileInnerHTML(tile);
  if (popAnim) {
    tile.el.classList.add('just-spawned');
    setTimeout(() => tile.el?.classList.remove('just-spawned'), 460);
  }
}

function positionTileElement(el, r, c) {
  el.style.transform = `translate3d(${c * 100}%, ${r * 100}%, 0)`;
}

function renderPoopExitZone() {
  poopExitBar.innerHTML = '';
  const hasPoopGoal = !!game.levelCfg.poopCount || game.exitCols.size > 0;
  poopExitBar.classList.toggle('visible', hasPoopGoal);
  if (!hasPoopGoal) return;

  for (let c = 0; c < GRID_SIZE; c++) {
    const slot = document.createElement('div');
    slot.className = 'exit-slot';
    if (game.exitCols.has(c)) {
      slot.innerHTML = `<span class="exit-arrow">▼</span>${WAITING_BAG_SVG}`;
    }
    poopExitBar.appendChild(slot);
  }
}

function buildLevelBoard() {
  const cfg = game.levelCfg;
  game.voidSet = new Set((cfg.voids || []).map(([r, c]) => keyOf(r, c)));
  game.portalByEntry = new Map();
  game.portalByExit = new Map();
  (cfg.portals || []).forEach(p => {
    game.portalByEntry.set(keyOf(p.entry[0], p.entry[1]), { exit: p.exit, color: p.color });
    game.portalByExit.set(keyOf(p.exit[0], p.exit[1]), { entry: p.entry, color: p.color });
  });
  game.exitCols = new Set(cfg.exitCols || []);

  // Render 7x7 background slots, voids & portals
  const gridBg = document.getElementById('board-grid-bg');
  gridBg.innerHTML = '';
  for (let r = 0; r < GRID_SIZE; r++) {
    for (let c = 0; c < GRID_SIZE; c++) {
      const k = keyOf(r, c);
      const slot = document.createElement('div');
      slot.className = `cell-slot ${game.voidSet.has(k) ? 'void-cell' : ''}`;
      if (game.portalByEntry.has(k)) {
        const p = game.portalByEntry.get(k);
        slot.innerHTML += `<div class="portal-bar entry ${p.color}">▼</div>`;
      }
      if (game.portalByExit.has(k)) {
        const p = game.portalByExit.get(k);
        slot.innerHTML += `<div class="portal-bar exit ${p.color}">▼</div>`;
      }
      gridBg.appendChild(slot);
    }
  }

  renderPoopExitZone();

  // Build initial tiles with zero pre-existing matches
  tilesLayer.innerHTML = '';
  game.grid = Array.from({ length: GRID_SIZE }, () => Array(GRID_SIZE).fill(null));

  const collarSet = new Set((cfg.collars || []).map(([r, c]) => keyOf(r, c)));
  const leashSet = new Set((cfg.leashes || []).map(([r, c]) => keyOf(r, c)));
  const poopStartSet = new Set((cfg.poopStart || []).map(([r, c]) => keyOf(r, c)));
  game.poopsSpawned = 0;

  for (let r = 0; r < GRID_SIZE; r++) {
    for (let c = 0; c < GRID_SIZE; c++) {
      const k = keyOf(r, c);
      if (game.voidSet.has(k)) continue;

      if (poopStartSet.has(k)) {
        const tile = { id: game.nextId++, r, c, breed: null, special: null, lockLevel: 0, isPoop: true, el: null };
        game.grid[r][c] = tile;
        createTileElement(tile);
        game.poopsSpawned++;
        continue;
      }

      let breed;
      let tries = 0;
      do {
        breed = randomBreed();
        tries++;
      } while (
        tries < 30 && (
          (c >= 2 && game.grid[r][c - 1]?.breed === breed && game.grid[r][c - 2]?.breed === breed) ||
          (r >= 2 && game.grid[r - 1]?.[c]?.breed === breed && game.grid[r - 2]?.[c]?.breed === breed) ||
          (r >= 1 && c >= 1 && game.grid[r - 1]?.[c]?.breed === breed && game.grid[r][c - 1]?.breed === breed && game.grid[r - 1]?.[c - 1]?.breed === breed)
        )
      );

      const lockLevel = leashSet.has(k) ? 2 : collarSet.has(k) ? 1 : 0;
      const tile = { id: game.nextId++, r, c, breed, special: null, lockLevel, isPoop: false, el: null };
      game.grid[r][c] = tile;
      createTileElement(tile);
    }
  }

  if (!findFirstValidMove()) shuffleBoardSilent();
}

function updateHUD() {
  reconcileLockGoals();
  const cfg = game.levelCfg;
  document.getElementById('hud-level-title').textContent = `Ур. ${cfg.id}`;
  document.getElementById('hud-moves').textContent = game.movesLeft;
  document.getElementById('moves-badge').classList.toggle('low', game.movesLeft <= 5);
  document.getElementById('hud-score').textContent = game.score.toLocaleString('ru-RU');

  // Render dynamic Goals Panel
  const panel = document.getElementById('goals-panel');
  panel.innerHTML = '';
  for (const [gKey, target] of Object.entries(cfg.goals)) {
    const done = game.progress[gKey] || 0;
    const rem = Math.max(0, target - done);

    let bg = 'linear-gradient(180deg,#f1f5f9,#cbd5e1)';
    let iconSvg = '';
    if (gKey === 'collars') { bg = 'linear-gradient(180deg,#fee2e2,#fca5a5)'; iconSvg = COLLAR_ICON_SVG; }
    else if (gKey === 'leashes') { bg = 'linear-gradient(180deg,#fef3c7,#fcd34d)'; iconSvg = LEASH_ICON_SVG; }
    else if (gKey === 'poops') { bg = 'linear-gradient(180deg,#dcfce7,#86efac)'; iconSvg = POOP_SVG; }
    else if (BREED_INFO[gKey]) { bg = BREED_INFO[gKey].grad; iconSvg = BASE_SVGS[gKey]; }

    const item = document.createElement('div');
    item.className = 'target-item';
    item.innerHTML = `
      <div class="target-icon-box" style="background:${bg}">${iconSvg}</div>
      <span class="target-count ${rem === 0 ? 'done' : ''}">${rem === 0 ? '✓' : rem}</span>`;
    panel.appendChild(item);
  }

  // 3-Star Progress Bar
  const pct = Math.min(100, (game.score / cfg.stars[2]) * 100);
  document.getElementById('star-track-fill').style.width = `${pct}%`;
  cfg.stars.forEach((th, idx) => {
    document.getElementById(`marker-s${idx + 1}`).classList.toggle('lit', game.score >= th);
  });
}

/**
 * ============================================================
 * 8. VFX & SCOOP-INTO-BAG ANIMATION
 * ============================================================
 */
function shakeBoard() { boardFrame.classList.add('shake'); setTimeout(() => boardFrame.classList.remove('shake'), 150); }
function vfxLaserV(col) { const d = document.createElement('div'); d.className = 'laser-v'; d.style.left = `${(col / GRID_SIZE) * 100}%`; fxLayer.appendChild(d); setTimeout(() => d.remove(), 580); }
function vfxLaserH(row) { const d = document.createElement('div'); d.className = 'laser-h'; d.style.top = `${(row / GRID_SIZE) * 100}%`; fxLayer.appendChild(d); setTimeout(() => d.remove(), 580); }
function vfxBombWave(r, c) { const d = document.createElement('div'); d.className = 'bomb-wave'; d.style.left = `${((c + 0.5) / GRID_SIZE) * 100}%`; d.style.top = `${((r + 0.5) / GRID_SIZE) * 100}%`; fxLayer.appendChild(d); setTimeout(() => d.remove(), 620); }
function vfxRainbowWave() { const d = document.createElement('div'); d.className = 'rainbow-wave'; fxLayer.appendChild(d); setTimeout(() => d.remove(), 820); }

function vfxBiteChomp(r, c) {
  const wrap = document.createElement('div');
  wrap.className = 'bite-chomp';
  wrap.style.left = `${((c + 0.5) / GRID_SIZE) * 100}%`;
  wrap.style.top = `${((r + 0.5) / GRID_SIZE) * 100}%`;
  wrap.innerHTML = `
    <svg class="jaw-top" viewBox="0 0 80 42" aria-hidden="true">
      <path d="M6 10 Q40 -2 74 10 L70 22 L62 15 L55 34 L46 18 L40 28 L34 18 L25 34 L18 15 L10 22 Z" fill="#ffffff" stroke="#1e293b" stroke-width="3" stroke-linejoin="round"/>
    </svg>
    <svg class="jaw-bot" viewBox="0 0 80 42" aria-hidden="true">
      <path d="M10 32 Q40 44 70 32 L66 20 L58 27 L52 10 L44 24 L40 16 L36 24 L28 10 L22 27 L14 20 Z" fill="#ffffff" stroke="#1e293b" stroke-width="3" stroke-linejoin="round"/>
    </svg>`;
  fxLayer.appendChild(wrap);
  spawnEvoCallout(r, c, 'КУСЬ! 💥');
  spawnParticles(r, c, '#ffffff', 10);
  setTimeout(() => wrap.remove(), 460);
}

function vfxSeekerSearch(fromR, fromC, toR, toC, breed, payloadIcon = null) {
  const startX = ((fromC + 0.5) / GRID_SIZE) * 100;
  const startY = ((fromR + 0.5) / GRID_SIZE) * 100;
  const endX = ((toC + 0.5) / GRID_SIZE) * 100;
  const endY = ((toR + 0.5) / GRID_SIZE) * 100;

  const sniffPhrases = ['Нюх-нюх! 🔍', 'Чую цель! 👃', 'Взял след! 🐾'];
  const phrase = sniffPhrases[Math.floor(Math.random() * sniffPhrases.length)];

  const runner = document.createElement('div');
  runner.className = 'seeker-runner sniffing';
  runner.style.left = `${startX}%`;
  runner.style.top = `${startY}%`;

  const dogMarkup = (breed && EVOLVED_SVGS[breed]) ? EVOLVED_SVGS[breed] : '<span style="font-size:20px">🐶</span>';
  const badgeIcon = payloadIcon || '🔍';
  const bubblePosClass = fromR === 0 ? 'below' : '';

  runner.innerHTML = `
    <div class="seeker-bubble ${bubblePosClass}">${phrase}</div>
    <div class="seeker-body">
      ${dogMarkup}
      <span class="seeker-tool">${badgeIcon}</span>
    </div>`;
  fxLayer.appendChild(runner);

  audio.sfxSniff();

  const dx = endX - startX;
  const dy = endY - startY;
  const dist = Math.hypot(dx, dy) || 1;
  const side = Math.random() < 0.5 ? 1 : -1;
  const arcAmp = Math.min(14, dist * 0.28);
  const perpX = (-dy / dist) * arcAmp * side;
  const perpY = (dx / dist) * arcAmp * side;
  const angleDeg = Math.atan2(dy, dx) * (180 / Math.PI) + 90;

  const dropPaw = (px, py, rot) => {
    const paw = document.createElement('div');
    paw.className = 'seeker-paw';
    paw.textContent = '🐾';
    paw.style.left = `${px}%`;
    paw.style.top = `${py}%`;
    paw.style.setProperty('--paw-rot', `${rot}deg`);
    fxLayer.appendChild(paw);
    setTimeout(() => paw.remove(), 700);
  };

  // Фаза 2: Бег по дуге со следами лапок
  setTimeout(() => {
    runner.classList.remove('sniffing');
    runner.classList.add('running');
    const bubble = runner.querySelector('.seeker-bubble');
    if (bubble) bubble.classList.add('hide');
    audio.sfxSeeker();

    const steps = [0.28, 0.58, 0.84, 1.0];
    steps.forEach((t, idx) => {
      setTimeout(() => {
        const arc = Math.sin(t * Math.PI);
        const zig = idx % 2 === 0 ? 1 : -0.55;
        const nx = startX + dx * t + perpX * arc * zig;
        const ny = startY + dy * t + perpY * arc * zig;
        dropPaw(nx, ny, angleDeg + (idx % 2 === 0 ? -12 : 12));
        runner.style.left = `${t === 1 ? endX : nx}%`;
        runner.style.top = `${t === 1 ? endY : ny}%`;
      }, idx * 90);
    });
  }, 230);

  // Фаза 3: Прыжок на цель «ГАВ!»
  setTimeout(() => {
    runner.classList.remove('running');
    runner.classList.add('pounce');
    audio.sfxBark();

    const ring = document.createElement('div');
    ring.className = 'seeker-target-ring';
    ring.style.left = `${endX}%`;
    ring.style.top = `${endY}%`;
    fxLayer.appendChild(ring);
    setTimeout(() => ring.remove(), 460);

    spawnParticles(toR, toC, '#38bdf8', 12);
    spawnEvoCallout(toR, toC, 'ГАВ! 🎯');
  }, 610);

  setTimeout(() => runner.remove(), 860);
}

function pickSeekerTargets(count = 1, excludeKeys = new Set()) {
  const buckets = [[], [], [], [], []];
  const goals = game.levelCfg.goals;
  const needBreed = (b) => b && goals[b] !== undefined && (game.progress[b] || 0) < goals[b];
  const needLeash = goals.leashes !== undefined && (game.progress.leashes || 0) < goals.leashes;
  const needCollar = goals.collars !== undefined && (game.progress.collars || 0) < goals.collars;

  for (let r = 0; r < GRID_SIZE; r++) {
    for (let c = 0; c < GRID_SIZE; c++) {
      const k = keyOf(r, c);
      if (excludeKeys.has(k) || isVoid(r, c)) continue;
      const t = game.grid[r][c];
      if (!t || t.isPoop) continue;

      if (r > 0 && game.grid[r - 1]?.[c]?.isPoop) buckets[0].push({ r, c });
      else if (t.lockLevel === 2) buckets[needLeash ? 1 : 2].push({ r, c });
      else if (t.lockLevel === 1) buckets[needCollar ? 1 : 2].push({ r, c });
      else if (needBreed(t.breed)) buckets[3].push({ r, c });
      else buckets[4].push({ r, c });
    }
  }

  const chosen = [];
  for (const list of buckets) {
    for (let i = list.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [list[i], list[j]] = [list[j], list[i]];
    }
    for (const pt of list) {
      if (chosen.length >= count) return chosen;
      chosen.push(pt);
    }
  }
  return chosen;
}

function spawnScorePopup(r, c, text) {
  const d = document.createElement('div');
  d.className = 'score-popup'; d.textContent = text;
  d.style.left = `${((c + 0.5) / GRID_SIZE) * 100}%`;
  d.style.top = `${((r + 0.5) / GRID_SIZE) * 100}%`;
  fxLayer.appendChild(d);
  setTimeout(() => d.remove(), 960);
}

function spawnEvoCallout(r, c, text) {
  const d = document.createElement('div');
  d.className = 'evo-callout'; d.textContent = text;
  d.style.left = `${Math.min(82, Math.max(18, ((c + 0.5) / GRID_SIZE) * 100))}%`;
  d.style.top = `${Math.max(14, ((r + 0.5) / GRID_SIZE) * 100)}%`;
  fxLayer.appendChild(d);
  setTimeout(() => d.remove(), 1080);
}

function spawnParticles(r, c, color = '#facc15', count = 6) {
  const cx = ((c + 0.5) / GRID_SIZE) * 100, cy = ((r + 0.5) / GRID_SIZE) * 100;
  for (let i = 0; i < count; i++) {
    const p = document.createElement('div');
    p.className = 'particle';
    const angle = (Math.PI * 2 * i) / count + Math.random() * 0.4;
    const dist = 22 + Math.random() * 26;
    p.style.left = `${cx}%`; p.style.top = `${cy}%`;
    p.style.background = i % 2 === 0 ? color : '#ffffff';
    p.style.setProperty('--dx', `${Math.cos(angle) * dist}px`);
    p.style.setProperty('--dy', `${Math.sin(angle) * dist}px`);
    fxLayer.appendChild(p);
    setTimeout(() => p.remove(), 540);
  }
}

function playScoopIntoBagAnimation(col) {
  audio.sfxScoop();
  haptic('success');
  const wrap = document.createElement('div');
  wrap.className = 'scoop-anim-wrap';
  wrap.style.left = `${((col + 0.5) / GRID_SIZE) * 100}%`;
  wrap.innerHTML = `<div class="scoop-label">+1 В пакетик!</div>${TIED_BAG_SVG}`;
  boardFrame.appendChild(wrap);
  spawnParticles(GRID_SIZE - 1, col, '#22c55e', 12);
  setTimeout(() => wrap.remove(), 1100);
}

/**
 * ============================================================
 * 9. MATCH-3 DETECTION, OBSTACLE DAMAGE & SPECIAL SPAWNING
 * ============================================================
 */
function findMatchClusters() {
  const runs = [];
  for (let r = 0; r < GRID_SIZE; r++) {
    let c = 0;
    while (c < GRID_SIZE) {
      const t = game.grid[r][c];
      if (!t || !t.breed || t.isPoop) { c++; continue; }
      let end = c + 1;
      while (end < GRID_SIZE && game.grid[r][end] && !game.grid[r][end].isPoop && game.grid[r][end].breed === t.breed) end++;
      if (end - c >= 3) {
        const cells = [];
        for (let k = c; k < end; k++) cells.push({ r, c: k });
        runs.push({ dir: 'h', breed: t.breed, cells, len: end - c });
      }
      c = end;
    }
  }

  for (let c = 0; c < GRID_SIZE; c++) {
    let r = 0;
    while (r < GRID_SIZE) {
      const t = game.grid[r][c];
      if (!t || !t.breed || t.isPoop) { r++; continue; }
      let end = r + 1;
      while (end < GRID_SIZE && game.grid[end][c] && !game.grid[end][c].isPoop && game.grid[end][c].breed === t.breed) end++;
      if (end - r >= 3) {
        const cells = [];
        for (let k = r; k < end; k++) cells.push({ r: k, c });
        runs.push({ dir: 'v', breed: t.breed, cells, len: end - r });
      }
      r = end;
    }
  }
// Квадраты 2×2 (4 одинаковые собаки в кубик)
  for (let r = 0; r < GRID_SIZE - 1; r++) {
    for (let c = 0; c < GRID_SIZE - 1; c++) {
      const t0 = game.grid[r][c];
      if (!t0 || !t0.breed || t0.isPoop) continue;
      const b = t0.breed;
      const t1 = game.grid[r][c + 1];
      const t2 = game.grid[r + 1][c];
      const t3 = game.grid[r + 1][c + 1];
      if (
        t1 && !t1.isPoop && t1.breed === b &&
        t2 && !t2.isPoop && t2.breed === b &&
        t3 && !t3.isPoop && t3.breed === b
      ) {
        runs.push({
          dir: 'sq',
          breed: b,
          cells: [{ r, c }, { r, c: c + 1 }, { r: r + 1, c }, { r: r + 1, c: c + 1 }],
          len: 4
        });
      }
    }
  }

  const clusters = [];
  const visited = new Array(runs.length).fill(false);
  for (let i = 0; i < runs.length; i++) {
    if (visited[i]) continue;
    visited[i] = true;
    const breed = runs[i].breed;
    const clusterRuns = [];
    const cellMap = new Map();
    const queue = [runs[i]];
    while (queue.length > 0) {
      const cur = queue.shift();
      clusterRuns.push(cur);
      cur.cells.forEach(pt => cellMap.set(keyOf(pt.r, pt.c), pt));
      for (let j = 0; j < runs.length; j++) {
        if (visited[j] || runs[j].breed !== breed) continue;
        if (runs[j].cells.some(pt => cellMap.has(keyOf(pt.r, pt.c)))) {
          visited[j] = true;
          queue.push(runs[j]);
        }
      }
    }
    clusters.push({ breed, runs: clusterRuns, cells: Array.from(cellMap.values()), cellMap });
  }
  return clusters;
}

async function resolveClusters(clusters, combo, swapFrom = null, swapTo = null) {
  const spawnsMap = new Map();
  const toHit = new Set();
  const activationQueue = [];

  for (const cluster of clusters) {
const hasLen5 = cluster.runs.some(run => run.dir !== 'sq' && run.len >= 5);
    const hRuns = cluster.runs.filter(run => run.dir === 'h');
    const vRuns = cluster.runs.filter(run => run.dir === 'v');
    const hasSquare = cluster.runs.some(run => run.dir === 'sq');
    const hasH = hRuns.length > 0, hasV = vRuns.length > 0;

    let spawnSpec = null;
    if (hasLen5) spawnSpec = { breed: null, special: 'universal' };
    else if (hasH && hasV) spawnSpec = { breed: cluster.breed, special: 'bomb' };
    else if (vRuns.some(run => run.len === 4)) spawnSpec = { breed: cluster.breed, special: 'h_rocket' };
    else if (hRuns.some(run => run.len === 4)) spawnSpec = { breed: cluster.breed, special: 'v_rocket' };
    else if (hasSquare) spawnSpec = { breed: cluster.breed, special: 'seeker' };
    
    if (spawnSpec) {
      let chosen = null;
      if (swapTo && cluster.cellMap.has(keyOf(swapTo.r, swapTo.c)) && !game.grid[swapTo.r][swapTo.c]?.lockLevel) chosen = swapTo;
      else if (swapFrom && cluster.cellMap.has(keyOf(swapFrom.r, swapFrom.c)) && !game.grid[swapFrom.r][swapFrom.c]?.lockLevel) chosen = swapFrom;
      else if (hasH && hasV) {
        const hSet = new Set(hRuns[0].cells.map(p => keyOf(p.r, p.c)));
        chosen = vRuns[0].cells.find(p => hSet.has(keyOf(p.r, p.c))) || cluster.cells[0];
      } else {
        const mainRun = cluster.runs[0];
        chosen = mainRun.cells[Math.floor(mainRun.cells.length / 2)];
      }
      spawnsMap.set(keyOf(chosen.r, chosen.c), { r: chosen.r, c: chosen.c, breed: spawnSpec.breed, special: spawnSpec.special });
    }

    for (const pt of cluster.cells) {
      const k = keyOf(pt.r, pt.c);
      const existing = game.grid[pt.r][pt.c];
if (existing && existing.special && existing.special !== 'universal' && existing.lockLevel === 0) {
        activationQueue.push({ r: pt.r, c: pt.c, special: existing.special, breed: existing.breed });
      }      
      toHit.add(k);
    }
  }

  for (const k of spawnsMap.keys()) toHit.delete(k);

  await expandActivationQueue(activationQueue, toHit, spawnsMap);
  await hitCoordinatesSet(toHit, combo);

  if (spawnsMap.size > 0) {
    for (const sp of spawnsMap.values()) {
      const existing = game.grid[sp.r][sp.c];
      if (existing) {
        existing.breed = sp.breed;
        existing.special = sp.special;
        existing.lockLevel = 0;
        updateTileVisual(existing, true);
      } else {
        const tile = { id: game.nextId++, r: sp.r, c: sp.c, breed: sp.breed, special: sp.special, lockLevel: 0, isPoop: false, el: null };
        game.grid[sp.r][sp.c] = tile;
        createTileElement(tile);
        tile.el.classList.add('just-spawned');
        setTimeout(() => tile.el?.classList.remove('just-spawned'), 460);
      }
      spawnParticles(sp.r, sp.c, '#facc15', 10);
      const suffix = sp.special === 'v_rocket' ? ' ▲▼' : sp.special === 'h_rocket' ? ' ◀▶' : sp.special === 'bomb' ? ' 💥' : sp.special === 'seeker' ? ' 🎯' : '';      const calloutText = sp.special === 'universal' ? 'РАДУЖНАЯ КОСТОЧКА! 🌈' : `${BREED_INFO[sp.breed].callout}${suffix}`;
      spawnEvoCallout(sp.r, sp.c, calloutText);
    }
    reconcileLockGoals();
    updateHUD();
    trackQuestProgress('alphas_created', spawnsMap.size);
    audio.sfxEvolve();
    haptic('medium');
    const firstAlpha = Array.from(spawnsMap.values())[0];
    if (firstAlpha && !save.seenTips.alpha_first) {
      setTimeout(() => enqueueTutorial('alpha_first', () => getGridCellRect(firstAlpha.r, firstAlpha.c)), 220);
    }
    await sleep(200);
  }
}

async function expandActivationQueue(activationQueue, toHit, protectedSpawnsMap = new Map()) {
  const triggered = new Set();

  while (activationQueue.length > 0) {
    const wave = activationQueue.splice(0, activationQueue.length);
    let waveDelay = 0;

    for (const item of wave) {
      const k = keyOf(item.r, item.c);
      if (triggered.has(k)) continue;
      triggered.add(k);

      const affected = [];
      if (item.special === 'v_rocket') {
        audio.sfxRocket(); vfxLaserV(item.c); shakeBoard();
        waveDelay = Math.max(waveDelay, 190);
        for (let r = 0; r < GRID_SIZE; r++) affected.push({ r, c: item.c });
      } else if (item.special === 'h_rocket') {
        audio.sfxRocket(); vfxLaserH(item.r); shakeBoard();
        waveDelay = Math.max(waveDelay, 190);
        for (let c = 0; c < GRID_SIZE; c++) affected.push({ r: item.r, c });
      } else if (item.special === 'bomb') {
        audio.sfxBomb(); vfxBombWave(item.r, item.c); shakeBoard();
        waveDelay = Math.max(waveDelay, 210);
        for (let dr = -1; dr <= 1; dr++) {
          for (let dc = -1; dc <= 1; dc++) {
            const nr = item.r + dr, nc = item.c + dc;
            if (nr >= 0 && nr < GRID_SIZE && nc >= 0 && nc < GRID_SIZE) affected.push({ r: nr, c: nc });
          }
        }
      } else if (item.special === 'seeker') {
        shakeBoard();
        for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
          const nr = item.r + dr, nc = item.c + dc;
          if (!isVoid(nr, nc)) affected.push({ r: nr, c: nc });
        }
        const exclude = new Set([...toHit, ...triggered]);
        for (const pt of affected) exclude.add(keyOf(pt.r, pt.c));
        const targets = pickSeekerTargets(1, exclude);
        if (targets.length > 0) {
          const tgt = targets[0];
          vfxSeekerSearch(item.r, item.c, tgt.r, tgt.c, item.breed);
          waveDelay = Math.max(waveDelay, 650);
          affected.push(tgt);
        } else {
          audio.sfxSeeker();
          waveDelay = Math.max(waveDelay, 240);
        }
      }

      for (const pt of affected) {
        const pk = keyOf(pt.r, pt.c);
        if (protectedSpawnsMap.has(pk) || isVoid(pt.r, pt.c)) continue;
        toHit.add(pk);
        const cell = game.grid[pt.r][pt.c];
        if (cell && !cell.isPoop && cell.lockLevel === 0 && cell.special && cell.special !== 'universal' && !triggered.has(pk)) {
          activationQueue.push({ r: pt.r, c: pt.c, special: cell.special, breed: cell.breed });
        }
      }
    }

    if (waveDelay > 0) await sleep(waveDelay);
  }
}/**
 * Applies 1 hit to every tile in coordSet:
 * - Poop tiles are IMMUNE to destruction!
 * - Locked tiles (Leash 2 -> Collar 1 -> Free 0) lose 1 lock layer without destroying the dog inside!
 * - Unlocked tiles are popped & scored.
 */
async function hitCoordinatesSet(coordSet, combo = 1) {
  const toPop = [];
  const damagedLocks = [];

  for (const k of coordSet) {
    const [r, c] = k.split(',').map(Number);
    const t = game.grid[r]?.[c];
    if (!t || t.isPoop) continue; // Poop is immune to matches/explosions!

    if (t.lockLevel > 0) {
      damagedLocks.push(t);
    } else {
      toPop.push(t);
    }
  }

  if (toPop.length === 0 && damagedLocks.length === 0) return;

  // 1. Damage locks (Leash -> Collar -> Free)
  if (damagedLocks.length > 0) {
    audio.sfxSnap();
    haptic('medium');
    for (const t of damagedLocks) {
      if (t.lockLevel === 2) {
        t.lockLevel = 1;
        game.progress.leashes = (game.progress.leashes || 0) + 1;
        spawnParticles(t.r, t.c, '#f59e0b', 8);
        spawnScorePopup(t.r, t.c, 'Поводок!');
      } else if (t.lockLevel === 1) {
        t.lockLevel = 0;
        game.progress.collars = (game.progress.collars || 0) + 1;
        spawnParticles(t.r, t.c, '#ef4444', 8);
        spawnScorePopup(t.r, t.c, 'Свободен!');
      }
      game.score += 60;
      updateTileVisual(t, true);
    }
    trackQuestProgress('locks_broken', damagedLocks.length);
  }

  // 2. Pop unlocked tiles
 // 2. Pop unlocked tiles
  if (toPop.length > 0) {
    for (const t of toPop) if (t.el) t.el.classList.add('matching');
    audio.sfxMatch(combo);
    haptic(combo >= 2 || toPop.length >= 5 ? 'medium' : 'light');
    await sleep(90);

    const ptsPerTile = 35 * combo;
    let totalPts = 0, sumR = 0, sumC = 0;
    for (const t of toPop) {
      totalPts += ptsPerTile;
      sumR += t.r; sumC += t.c;
      if (t.breed) {
        game.progress[t.breed] = (game.progress[t.breed] || 0) + 1;
      }
      if (t.el) {
        t.el.classList.remove('matching');
        t.el.classList.add('popping');
      }
      spawnParticles(t.r, t.c, t.breed ? BREED_INFO[t.breed].particle : '#facc15', 7);
      game.grid[t.r][t.c] = null;
    }
    game.score += totalPts;
    spawnScorePopup(sumR / toPop.length, sumC / toPop.length, `+${totalPts}`);
    trackQuestProgress('dogs_collected', toPop.length);
  }

  reconcileLockGoals();
  updateHUD();
  await sleep(210);
  for (const t of toPop) if (t.el) t.el.remove();
}

/**
 * ============================================================
 * 10. SPECIAL-TO-SPECIAL COMBO SWAPS
 * ============================================================
 */
async function handleSpecialComboSwap(t1, t2, destPos) {
  const s1 = t1.special, s2 = t2.special;
  trackQuestProgress('combos_made', 1);

  // 1. Universal + Universal -> Rainbow Shockwave clears entire board (1 dmg to every lock!)
  if (s1 === 'universal' && s2 === 'universal') {
    audio.sfxEvolve(); audio.sfxBomb(); haptic('heavy'); shakeBoard(); vfxRainbowWave();
    showToast('🌈 МЕГА-ВЗРЫВ! ВСЁ ПОЛЕ ОЧИЩЕНО!', 1800);
    const allCells = new Set();
    for (let r = 0; r < GRID_SIZE; r++) for (let c = 0; c < GRID_SIZE; c++) if (game.grid[r][c]) allCells.add(keyOf(r, c));
    await sleep(260);
    await hitCoordinatesSet(allCells, 4);
    return;
  }

  // 2. Universal + (Dog / Rocket / Bomb)
  if (s1 === 'universal' || s2 === 'universal') {
    const uniTile = s1 === 'universal' ? t1 : t2;
    const otherTile = s1 === 'universal' ? t2 : t1;
    const targetBreed = otherTile.breed;
    const targetSpecial = otherTile.special;

    if (!targetSpecial) {
      audio.sfxEvolve(); haptic('heavy'); shakeBoard(); vfxRainbowWave();
      showToast(`🌈 ВСЕ ${BREED_INFO[targetBreed].plural} УБРАНЫ!`, 1500);
      const toHit = new Set([keyOf(uniTile.r, uniTile.c)]);
      const actQueue = [];
      for (let r = 0; r < GRID_SIZE; r++) {
        for (let c = 0; c < GRID_SIZE; c++) {
          const cell = game.grid[r][c];
          if (cell && !cell.isPoop && cell.breed === targetBreed) {
            toHit.add(keyOf(r, c));
            if (cell.lockLevel === 0 && cell.special && cell.special !== 'universal') actQueue.push({ r, c, special: cell.special });
          }
        }
      }
      await expandActivationQueue(actQueue, toHit);
      await hitCoordinatesSet(toHit, 3);
      return;
    }

    // Universal + Rocket/Bomb -> Transform all unlocked dogs of targetBreed & fire!
    audio.sfxEvolve(); haptic('heavy');
    if (uniTile.el) uniTile.el.remove();
    game.grid[uniTile.r][uniTile.c] = null;

    const transformed = [];
    for (let r = 0; r < GRID_SIZE; r++) {
      for (let c = 0; c < GRID_SIZE; c++) {
        const cell = game.grid[r][c];
        if (cell && !cell.isPoop && cell.breed === targetBreed && cell.lockLevel === 0) {
          cell.special = targetSpecial;
          updateTileVisual(cell, true);
          cell.el.classList.add('transform-glow');
          transformed.push({ r, c, special: targetSpecial, breed: cell.breed });
        }
      }
    }

    const bMeta = BREED_INFO[targetBreed];
    showToast(targetSpecial === 'bomb'
      ? `ВСЕ → ${bMeta.plural} (БОМБЫ 3×3 💥)!`
      : targetSpecial === 'seeker'
        ? `ВСЕ → ${bMeta.plural} (ИЩЕЙКИ 🎯)!`
        : `ВСЕ → ${bMeta.plural} (РАКЕТЫ ${targetSpecial === 'v_rocket' ? '▲▼' : '◀▶'})!`, 1900);
    await sleep(380);

    const toHit = new Set();
    const actQueue = [];
    for (const item of transformed) { toHit.add(keyOf(item.r, item.c)); actQueue.push(item); }
    await expandActivationQueue(actQueue, toHit);
    await hitCoordinatesSet(toHit, 3);
    return;
  }

  // 3. Rocket + Bomb -> 3 Full Rows + 3 Full Columns
  const isR1 = s1 === 'v_rocket' || s1 === 'h_rocket';
  const isR2 = s2 === 'v_rocket' || s2 === 'h_rocket';
  if ((isR1 && s2 === 'bomb') || (isR2 && s1 === 'bomb')) {
    audio.sfxRocket(); audio.sfxBomb(); haptic('heavy'); shakeBoard(); vfxBombWave(destPos.r, destPos.c);
    showToast('🔥 МЕГА-КРЕСТ: 3 РЯДА + 3 СТОЛБЦА!', 1800);
    const toHit = new Set([keyOf(t1.r, t1.c), keyOf(t2.r, t2.c)]);
    for (let d = -1; d <= 1; d++) {
      const rr = destPos.r + d, cc = destPos.c + d;
      if (rr >= 0 && rr < GRID_SIZE) { vfxLaserH(rr); for (let c = 0; c < GRID_SIZE; c++) if (!isVoid(rr, c)) toHit.add(keyOf(rr, c)); }
      if (cc >= 0 && cc < GRID_SIZE) { vfxLaserV(cc); for (let r = 0; r < GRID_SIZE; r++) if (!isVoid(r, cc)) toHit.add(keyOf(r, cc)); }
    }
    const actQueue = [];
    for (const k of toHit) {
      const [r, c] = k.split(',').map(Number);
      const cell = game.grid[r][c];
      if (cell && cell !== t1 && cell !== t2 && !cell.isPoop && cell.lockLevel === 0 && cell.special && cell.special !== 'universal') actQueue.push({ r, c, special: cell.special });
    }
    await expandActivationQueue(actQueue, toHit);
    await hitCoordinatesSet(toHit, 3);
    return;
  }

  // 4. Rocket + Rocket -> 1 Row + 1 Column
  if (isR1 && isR2) {
    audio.sfxRocket(); haptic('heavy'); shakeBoard(); vfxLaserH(destPos.r); vfxLaserV(destPos.c);
    showToast('⚡ КРЕСТОВОЙ ЗАЛП!', 1400);
    const toHit = new Set([keyOf(t1.r, t1.c), keyOf(t2.r, t2.c)]);
    for (let i = 0; i < GRID_SIZE; i++) {
      if (!isVoid(destPos.r, i)) toHit.add(keyOf(destPos.r, i));
      if (!isVoid(i, destPos.c)) toHit.add(keyOf(i, destPos.c));
    }
    const actQueue = [];
    for (const k of toHit) {
      const [r, c] = k.split(',').map(Number);
      const cell = game.grid[r][c];
      if (cell && cell !== t1 && cell !== t2 && !cell.isPoop && cell.lockLevel === 0 && cell.special && cell.special !== 'universal') actQueue.push({ r, c, special: cell.special });
    }
    await expandActivationQueue(actQueue, toHit);
    await hitCoordinatesSet(toHit, 3);
    return;
  }

  // 5. Bomb + Bomb -> 5x5 Blast
  if (s1 === 'bomb' && s2 === 'bomb') {
    audio.sfxBomb(); haptic('heavy'); shakeBoard(); vfxBombWave(destPos.r, destPos.c);
    showToast('💥 СУПЕР-БОМБА 5×5!', 1500);
    const toHit = new Set([keyOf(t1.r, t1.c), keyOf(t2.r, t2.c)]);
    for (let dr = -2; dr <= 2; dr++) {
      for (let dc = -2; dc <= 2; dc++) {
        const nr = destPos.r + dr, nc = destPos.c + dc;
        if (!isVoid(nr, nc)) toHit.add(keyOf(nr, nc));
      }
    }
    const actQueue = [];
    for (const k of toHit) {
      const [r, c] = k.split(',').map(Number);
      const cell = game.grid[r][c];
      if (cell && cell !== t1 && cell !== t2 && !cell.isPoop && cell.lockLevel === 0 && cell.special && cell.special !== 'universal') actQueue.push({ r, c, special: cell.special });
    }
    await expandActivationQueue(actQueue, toHit);
    await hitCoordinatesSet(toHit, 3);
  }
  // 6. Seeker + Seeker -> 3 самонаводящиеся ищейки
  if (s1 === 'seeker' && s2 === 'seeker') {
    haptic('heavy'); shakeBoard();
    showToast('🎯 ТРОЙНАЯ ИЩЕЙКА!', 1700);
    const toHit = new Set([keyOf(t1.r, t1.c), keyOf(t2.r, t2.c)]);
    for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
      if (!isVoid(destPos.r + dr, destPos.c + dc)) toHit.add(keyOf(destPos.r + dr, destPos.c + dc));
    }
    const targets = pickSeekerTargets(3, toHit);
    const actQueue = [];
    targets.forEach((tgt, idx) => {
      setTimeout(() => vfxSeekerSearch(destPos.r, destPos.c, tgt.r, tgt.c, idx % 2 === 0 ? t1.breed : t2.breed), idx * 90);
      toHit.add(keyOf(tgt.r, tgt.c));
      const cell = game.grid[tgt.r][tgt.c];
      if (cell && !cell.isPoop && cell.lockLevel === 0 && cell.special && cell.special !== 'universal') {
        actQueue.push({ r: tgt.r, c: tgt.c, special: cell.special, breed: cell.breed });
      }
    });
    if (targets.length > 0) await sleep(670 + (targets.length - 1) * 70);
    await expandActivationQueue(actQueue, toHit);
    await hitCoordinatesSet(toHit, 3);
    return;
  }

  // 7. Seeker + Rocket / Bomb -> доставка ракеты или бомбы прямо в цель
  if (s1 === 'seeker' || s2 === 'seeker') {
    const seekerTile = s1 === 'seeker' ? t1 : t2;
    const payload = s1 === 'seeker' ? s2 : s1;
    const payloadIcon = payload === 'bomb' ? '💥' : (payload === 'v_rocket' ? '▲▼' : '◀▶');
    haptic('heavy'); shakeBoard();
    showToast(payload === 'bomb' ? '🎯💥 ИЩЕЙКА + БОМБА В ЦЕЛЬ!' : '🎯🚀 ИЩЕЙКА + РАКЕТА В ЦЕЛЬ!', 1800);
    const toHit = new Set([keyOf(t1.r, t1.c), keyOf(t2.r, t2.c)]);
    const targets = pickSeekerTargets(1, toHit);
    const actQueue = [];
    if (targets.length > 0) {
      const tgt = targets[0];
      vfxSeekerSearch(destPos.r, destPos.c, tgt.r, tgt.c, seekerTile.breed, payloadIcon);
      await sleep(650);
      toHit.add(keyOf(tgt.r, tgt.c));
      actQueue.push({ r: tgt.r, c: tgt.c, special: payload, breed: seekerTile.breed });
    }
    await expandActivationQueue(actQueue, toHit);
    await hitCoordinatesSet(toHit, 3);
  }
}

async function activateSingleSpecial(r, c) {
  if (game.isLocked || !game.isPlaying) return;
  const tile = game.grid[r][c];
  if (!tile || tile.lockLevel > 0 || !tile.special || tile.special === 'universal') return;
  game.isLocked = true; clearHint(); clearSelection();
  try {
    game.movesLeft--; updateHUD();
    const toHit = new Set([keyOf(r, c)]);
    await expandActivationQueue([{ r, c, special: tile.special, breed: tile.breed }], toHit);    await hitCoordinatesSet(toHit, 2);
    await runGravityAndCascades(2);
    await postMoveChecks();
  } finally {
    game.isLocked = false;
    if (game.isPlaying) scheduleAutoHint();
  }
}

/**
 * ============================================================
 * 11. GRAVITY WITH LOCKED ANCHORS, TELEPORTS & POOP COLLECTION
 * ============================================================
 */
async function applyGravityAndRefill() {
  let anyMoved = false;
  let safety = 0;

  // Iteratively step tiles downward & through portals until board settles
  while (safety < 28) {
    safety++;
    let stepMoved = false;

    // Pass 1: Move unlocked tiles down 1 cell if empty below, or warp through portal
    for (let r = GRID_SIZE - 1; r >= 0; r--) {
      for (let c = 0; c < GRID_SIZE; c++) {
        if (isVoid(r, c) || game.grid[r][c] !== null) continue;

        // Check if directly above is a valid unlocked tile
        if (r > 0 && !isVoid(r - 1, c)) {
          const above = game.grid[r - 1][c];
          if (above && above.lockLevel === 0) {
            game.grid[r][c] = above;
            game.grid[r - 1][c] = null;
            above.r = r; above.c = c;
            positionTileElement(above.el, r, c);
            stepMoved = true; anyMoved = true;
            continue;
          }
        }

        // Check if this empty cell is a Portal Exit and cell above is void/top
        const k = keyOf(r, c);
        if (game.portalByExit.has(k) && (r === 0 || isVoid(r - 1, c))) {
          const { entry } = game.portalByExit.get(k);
          const src = game.grid[entry[0]][entry[1]];
          if (src && src.lockLevel === 0) {
            game.grid[r][c] = src;
            game.grid[entry[0]][entry[1]] = null;
            src.r = r; src.c = c;
            src.el.style.transition = 'none';
            positionTileElement(src.el, r, c);
            src.el.getBoundingClientRect();
            src.el.style.transition = '';
            src.el.classList.add('portal-warp');
            setTimeout(() => src.el?.classList.remove('portal-warp'), 360);
            stepMoved = true; anyMoved = true;
            continue;
          }
        }

        // Pass 2: Spawn new tile at top row (r === 0) if empty
        if (r === 0) {
          const needMorePoop =
            game.levelCfg.poopCount &&
            game.poopsSpawned < game.levelCfg.poopCount &&
            countPoopsOnBoard() < 2 &&
            game.exitCols.has(c);

          const tile = needMorePoop
            ? { id: game.nextId++, r: 0, c, breed: null, special: null, lockLevel: 0, isPoop: true, el: null }
            : { id: game.nextId++, r: 0, c, breed: randomBreed(), special: null, lockLevel: 0, isPoop: false, el: null };

          if (needMorePoop) game.poopsSpawned++;
          game.grid[0][c] = tile;
          const el = createTileElement(tile);
          el.style.transition = 'none';
          el.style.transform = `translate3d(${c * 100}%, -100%, 0)`;
          el.getBoundingClientRect();
          el.style.transition = '';
          positionTileElement(el, 0, c);
          stepMoved = true; anyMoved = true;
        }
      }
    }

    // Diagonal slide around locked/void cells if still empty below
    if (!stepMoved) {
      for (let r = GRID_SIZE - 1; r >= 1; r--) {
        for (let c = 0; c < GRID_SIZE; c++) {
          if (isVoid(r, c) || game.grid[r][c] !== null) continue;
          // Only slide diagonally if directly above is blocked (void or locked)
          const blockedAbove = isVoid(r - 1, c) || (game.grid[r - 1][c] && game.grid[r - 1][c].lockLevel > 0);
          if (!blockedAbove) continue;

          const diagCols = Math.random() < 0.5 ? [c - 1, c + 1] : [c + 1, c - 1];
          for (const dc of diagCols) {
            if (!isVoid(r - 1, dc)) {
              const diag = game.grid[r - 1][dc];
              if (diag && diag.lockLevel === 0) {
                game.grid[r][c] = diag;
                game.grid[r - 1][dc] = null;
                diag.r = r; diag.c = c;
                positionTileElement(diag.el, r, c);
                stepMoved = true; anyMoved = true;
                break;
              }
            }
          }
        }
      }
    }

    if (!stepMoved) break;
  }

  if (anyMoved) await sleep(240);
}

function countPoopsOnBoard() {
  let n = 0;
  for (let r = 0; r < GRID_SIZE; r++) for (let c = 0; c < GRID_SIZE; c++) if (game.grid[r][c]?.isPoop) n++;
  return n;
}

async function checkAndCollectPoops() {
  let collectedAny = false;
  for (let c = 0; c < GRID_SIZE; c++) {
    if (!game.exitCols.has(c)) continue;
    // Find bottom-most playable cell in column c
    let botR = GRID_SIZE - 1;
    while (botR >= 0 && isVoid(botR, c)) botR--;
    if (botR < 0) continue;

    const t = game.grid[botR][c];
    if (t && t.isPoop) {
      collectedAny = true;
      game.grid[botR][c] = null;
      if (t.el) t.el.remove();

      game.progress.poops = (game.progress.poops || 0) + 1;
      game.score += 250;
      trackQuestProgress('poops_cleaned', 1);
      updateHUD();
      playScoopIntoBagAnimation(c);
      await sleep(420);
    }
  }
  return collectedAny;
}

async function runGravityAndCascades(startCombo) {
  let combo = startCombo;
  while (true) {
    await applyGravityAndRefill();
    const scooped = await checkAndCollectPoops();
    if (scooped) continue;

    const clusters = findMatchClusters();
    if (clusters.length === 0) break;
    await sleep(75);
    await resolveClusters(clusters, combo, null, null);
    combo++;
  }
}

/**
 * ============================================================
 * 12. SWAP EXECUTION, VALID MOVE FINDER, HINT & AUTO-SHUFFLE
 * ============================================================
 */
function swapInGrid(t1, t2) {
  const r1 = t1.r, c1 = t1.c, r2 = t2.r, c2 = t2.c;
  game.grid[r1][c1] = t2; game.grid[r2][c2] = t1;
  t1.r = r2; t1.c = c2; t2.r = r1; t2.c = c1;
  positionTileElement(t1.el, t1.r, t1.c);
  positionTileElement(t2.el, t2.r, t2.c);
}

async function performSwap(r1, c1, r2, c2) {
  if (game.isLocked || !game.isPlaying) return;
  const t1 = game.grid[r1]?.[c1], t2 = game.grid[r2]?.[c2];
  if (!t1 || !t2) return;

  if (t1.lockLevel > 0 || t2.lockLevel > 0) {
    audio.sfxInvalid(); haptic('error');
    showToast('Сначала сними ошейник/поводок!', 1100);
    clearSelection();
    return;
  }

  game.isLocked = true; clearHint(); clearSelection();
  try {
    audio.sfxSwap(); haptic('light');
    swapInGrid(t1, t2);
    await sleep(220);

    // 1. Комбо двух спецфишек или Радужной косточки с любым псом
    const canSpecialCombo =
      !t1.isPoop && !t2.isPoop &&
      (t1.special === 'universal' || t2.special === 'universal' || (t1.special && t2.special));

    if (canSpecialCombo) {
      game.movesLeft--; updateHUD();
      await handleSpecialComboSwap(t1, t2, { r: r2, c: c2 });
      await runGravityAndCascades(2);
      await postMoveChecks();
      return;
    }

    // 2. Свайп одной спецфишки (луч / бомба / ищейка) с любым соседним псом — меняются местами и спецфишка срабатывает!
    const singleSpecial =
      (t1.special && t1.special !== 'universal') ? t1 :
      (t2.special && t2.special !== 'universal') ? t2 : null;

    if (singleSpecial) {
      game.movesLeft--; updateHUD();
      const toHit = new Set([keyOf(singleSpecial.r, singleSpecial.c)]);
      await expandActivationQueue([{
        r: singleSpecial.r,
        c: singleSpecial.c,
        special: singleSpecial.special,
        breed: singleSpecial.breed
      }], toHit);
      await hitCoordinatesSet(toHit, 2);
      await runGravityAndCascades(2);
      await postMoveChecks();
      return;
    }

    // 3. Обычное совпадение 3+ или 2×2
    const clusters = findMatchClusters();
    if (clusters.length === 0) {
      audio.sfxInvalid(); haptic('error');
      await sleep(40);
      swapInGrid(t1, t2);
      await sleep(200);
      return;
    }

    game.movesLeft--; updateHUD();
    await resolveClusters(clusters, 1, { r: r1, c: c1 }, { r: r2, c: c2 });
    await runGravityAndCascades(2);
    await postMoveChecks();
  } finally {
    game.isLocked = false;
    if (game.isPlaying) scheduleAutoHint();
  }
}

function findFirstValidMove() {
  const dirs = [[0, 1], [1, 0]];
  for (let r = 0; r < GRID_SIZE; r++) {
    for (let c = 0; c < GRID_SIZE; c++) {
      const t1 = game.grid[r][c];
      if (!t1 || t1.lockLevel > 0) continue;
      for (const [dr, dc] of dirs) {
        const nr = r + dr, nc = c + dc;
        if (isVoid(nr, nc)) continue;
        const t2 = game.grid[nr][nc];
        if (!t2 || t2.lockLevel > 0) continue;
        // Любая спецфишка рядом с любым псом — всегда рабочий ход
        if (!t1.isPoop && !t2.isPoop && (t1.special || t2.special)) {
          return [{ r, c }, { r: nr, c: nc }];
        }
        game.grid[r][c] = t2; game.grid[nr][nc] = t1;
        const ok = findMatchClusters().length > 0;
        game.grid[r][c] = t1; game.grid[nr][nc] = t2;
        if (ok) return [{ r, c }, { r: nr, c: nc }];
      }
    }
  }
  return null;
}

function shuffleBoardSilent() {
  const normals = [];
  for (let r = 0; r < GRID_SIZE; r++) {
    for (let c = 0; c < GRID_SIZE; c++) {
      const t = game.grid[r][c];
      if (t && !t.isPoop && !t.special && t.lockLevel === 0) normals.push(t);
    }
  }
  let tries = 0;
  do {
    tries++;
    for (let i = normals.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = normals[i].breed; normals[i].breed = normals[j].breed; normals[j].breed = tmp;
    }
  } while ((findMatchClusters().length > 0 || !findFirstValidMove()) && tries < 40);
  normals.forEach(t => updateTileVisual(t));
}

async function shuffleBoardAnimated(isManualTest = false) {
  const normals = [];
  const slots = [];
  for (let r = 0; r < GRID_SIZE; r++) {
    for (let c = 0; c < GRID_SIZE; c++) {
      const t = game.grid[r][c];
      if (t && !t.isPoop && !t.special && t.lockLevel === 0) {
        normals.push(t);
        slots.push({ r, c });
      }
    }
  }
  if (normals.length < 2) return;

  // 1. Вычисляем новую расстановку живых плиток (без готовых троек и с гарантированным ходом)
  const arranged = normals.slice();
  let tries = 0;
  let valid = false;
  do {
    tries++;
    for (let i = arranged.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = arranged[i]; arranged[i] = arranged[j]; arranged[j] = tmp;
    }
    for (let i = 0; i < arranged.length; i++) {
      game.grid[slots[i].r][slots[i].c] = arranged[i];
    }
    valid = findMatchClusters().length === 0 && !!findFirstValidMove();
  } while (!valid && tries < 60);

  // Резервный вариант, если из текущего набора пород нельзя собрать ход
  const breedReassigned = [];
  if (!valid) {
    let fallbackTries = 0;
    do {
      fallbackTries++;
      for (const t of arranged) {
        t.breed = randomBreed();
        breedReassigned.push(t);
      }
      valid = findMatchClusters().length === 0 && !!findFirstValidMove();
    } while (!valid && fallbackTries < 40);
  }

  // Фиксируем новые координаты в данных плиток (DOM пока остаётся на старых местах)
  for (let i = 0; i < arranged.length; i++) {
    arranged[i].r = slots[i].r;
    arranged[i].c = slots[i].c;
  }

  // 2. Визуальный эффект вихря, плашка и звук
  audio.sfxShuffle();
  haptic('medium');
  shakeBoard();

  const vortex = document.createElement('div');
  vortex.className = 'shuffle-vortex';
  fxLayer.appendChild(vortex);

  const banner = document.createElement('div');
  banner.className = 'shuffle-banner';
  banner.textContent = isManualTest ? '🔄 Перемешиваем стаю!' : '🔄 Нет ходов! Перемешиваем...';
  fxLayer.appendChild(banner);

  // Фаза 1: Все свободные плитки плавно слетаются в центр в кольцо-вихрь
  const total = arranged.length;
  arranged.forEach((t, idx) => {
    if (!t.el) return;
    const angle = (Math.PI * 2 * idx) / total;
    const ringR = 0.45 + (idx % 3) * 0.28;
    const cx = 3 + Math.cos(angle) * ringR;
    const cy = 3 + Math.sin(angle) * ringR;
    const rot = (idx % 2 === 0 ? 1 : -1) * (18 + (idx % 4) * 10);
    t.el.classList.remove('shuffling-spread', 'shuffling-swirl');
    t.el.classList.add('shuffling-gather');
    t.el.style.transitionDelay = `${(idx % 5) * 14}ms`;
    t.el.style.transform = `translate3d(${cx * 100}%, ${cy * 100}%, 0) scale(0.72) rotate(${rot}deg)`;
  });

  await sleep(360);

  // Фаза 2: Проворачиваем вихрь в центре и незаметно обновляем породы (если был fallback)
  if (breedReassigned.length > 0) {
    arranged.forEach(t => updateTileVisual(t));
  }
  spawnParticles(3, 3, '#facc15', 14);
  arranged.forEach((t, idx) => {
    if (!t.el) return;
    const angle = (Math.PI * 2 * idx) / total + 2.05;
    const ringR = 0.35 + (idx % 3) * 0.24;
    const cx = 3 + Math.cos(angle) * ringR;
    const cy = 3 + Math.sin(angle) * ringR;
    const rot = (idx % 2 === 0 ? -1 : 1) * (28 + (idx % 3) * 14);
    t.el.classList.remove('shuffling-gather');
    t.el.classList.add('shuffling-swirl');
    t.el.style.transitionDelay = '0ms';
    t.el.style.transform = `translate3d(${cx * 100}%, ${cy * 100}%, 0) scale(0.76) rotate(${rot}deg)`;
  });

  await sleep(260);

  // Фаза 3: Плитки пружинисто разлетаются по новым клеткам волной от центра
  haptic('light');
  arranged.forEach(t => {
    if (!t.el) return;
    const dist = Math.hypot(t.r - 3, t.c - 3);
    t.el.classList.remove('shuffling-swirl');
    t.el.classList.add('shuffling-spread');
    t.el.style.transitionDelay = `${Math.round(dist * 24)}ms`;
    positionTileElement(t.el, t.r, t.c);
  });

  await sleep(520);

  // Очистка временных классов и задержек
  arranged.forEach(t => {
    if (!t.el) return;
    t.el.classList.remove('shuffling-gather', 'shuffling-swirl', 'shuffling-spread');
    t.el.style.transitionDelay = '';
  });
  vortex.remove();
  banner.remove();
}

function clearHint() {
  if (game.hintTimer) { clearTimeout(game.hintTimer); game.hintTimer = null; }
  if (game.hintPair) { game.hintPair.forEach(({ r, c }) => game.grid[r]?.[c]?.el?.classList.remove('hint')); game.hintPair = null; }
}

function scheduleAutoHint() {
  clearHint();
  if (!game.isPlaying) return;
  game.hintTimer = setTimeout(() => { if (game.isPlaying && !game.isLocked) showHint(); }, 6000);
}

function showHint() {
  clearHint();
  const pair = findFirstValidMove();
  if (!pair) return;
  game.hintPair = pair;
  pair.forEach(({ r, c }) => game.grid[r]?.[c]?.el?.classList.add('hint'));
}

function areAllGoalsComplete() {
  for (const [k, target] of Object.entries(game.levelCfg.goals)) {
    if ((game.progress[k] || 0) < target) return false;
  }
  return true;
}

async function postMoveChecks() {
  reconcileLockGoals();
  updateHUD();
  if (areAllGoalsComplete()) { await handleVictory(); return; }
  if (game.movesLeft <= 0) { handleDefeat(); return; }
  if (!findFirstValidMove()) { await sleep(240); await shuffleBoardAnimated(false); }
}

/**
 * ============================================================
 * 13. VICTORY & COMFORTING DEFEAT MODALS
 * ============================================================
 */
async function handleVictory() {
  game.isPlaying = false; clearHint(); cancelActiveBooster();
  const moveBonus = game.movesLeft * 50;
  game.score += moveBonus; updateHUD();

  const cfg = game.levelCfg;
  let stars = 1;
  if (game.score >= cfg.stars[2]) stars = 3;
  else if (game.score >= cfg.stars[1]) stars = 2;

  const prevStars = save.stars[cfg.id] || 0;
  if (stars > prevStars) save.stars[cfg.id] = stars;
  if (game.score > save.bestScore) save.bestScore = game.score;
  if (cfg.id < LEVELS.length && save.maxUnlocked < cfg.id + 1) save.maxUnlocked = cfg.id + 1;
  persistSave();

  const coinsEarned = awardLevelCoins(cfg.id, stars, prevStars);
  trackQuestProgress('levels_won', 1);
  trackQuestProgress('stars_earned', 1); // triggers badge/notification check

  audio.sfxVictory(); haptic('success'); launchConfetti();

  document.getElementById('defeat-puppy-wrap').classList.remove('show');
  document.getElementById('defeat-cheer-box').classList.remove('show');
  document.getElementById('defeat-goals-rem').classList.remove('show');
  document.getElementById('modal-stars').style.display = 'flex';
  document.getElementById('modal-score-box').style.display = 'block';
  document.getElementById('btn-modal-continue').style.display = 'none';

  document.getElementById('modal-title').textContent = `Уровень ${cfg.id} пройден!`;
  document.getElementById('modal-sub').textContent = cfg.id === LEVELS.length
    ? `ПОЗДРАВЛЯЕМ! Все ${LEVELS.length} уровней пройдены! 🏆`
    : 'Альфа-стая в восторге! 🐾';
  document.getElementById('modal-score').textContent = game.score.toLocaleString('ru-RU');
  document.getElementById('modal-bonus').textContent = moveBonus > 0
    ? `Бонус за ходы: +${moveBonus} • Награда: +${coinsEarned} 🪙`
    : `Награда: +${coinsEarned} 🪙`;
  document.getElementById('btn-modal-next').style.display = cfg.id < LEVELS.length ? 'block' : 'none';
  const replayBtn = document.getElementById('btn-modal-replay');
  replayBtn.className = 'btn-white-3d';
  replayBtn.style.cssText = '';
  replayBtn.textContent = 'Играть снова';

  renderModalStars(stars);
  modalResult.classList.add('show');
}

function handleDefeat() {
  game.isPlaying = false; clearHint(); cancelActiveBooster();
  reconcileLockGoals();
  audio.sfxDefeat(); haptic('error');

  const puppyWrap = document.getElementById('defeat-puppy-wrap');
  puppyWrap.innerHTML = SAD_PUPPY_SVG;
  puppyWrap.classList.add('show');

  const cheerBox = document.getElementById('defeat-cheer-box');
  cheerBox.textContent = DEFEAT_CHEER_PHRASES[Math.floor(Math.random() * DEFEAT_CHEER_PHRASES.length)];
  cheerBox.classList.add('show');

  const remWrap = document.getElementById('defeat-goals-rem');
  remWrap.innerHTML = '';
  for (const [gKey, target] of Object.entries(game.levelCfg.goals)) {
    const done = game.progress[gKey] || 0;
    const rem = Math.max(0, target - done);
    const meta = getGoalMeta(gKey);
    const chip = document.createElement('div');
    chip.className = 'target-item';
    chip.innerHTML = `
      <div class="target-icon-box" style="background:${meta.bg};width:28px;height:28px">${meta.svg}</div>
      <span class="target-count ${rem === 0 ? 'done' : ''}" style="font-size:15px">${rem === 0 ? '✓' : `-${rem}`}</span>`;
    remWrap.appendChild(chip);
  }
  remWrap.classList.add('show');

  document.getElementById('modal-stars').style.display = 'none';
  document.getElementById('modal-score-box').style.display = 'block';
  document.getElementById('modal-title').textContent = 'Ходы закончились...';
  document.getElementById('modal-sub').textContent = `Уровень ${game.levelCfg.id} • «${game.levelCfg.name}»`;
  document.getElementById('modal-score').textContent = game.score.toLocaleString('ru-RU');
  document.getElementById('modal-bonus').textContent = '';
  document.getElementById('btn-modal-next').style.display = 'none';

  // Show Continue (+5 moves) button if player has booster or enough coins
  const contBtn = document.getElementById('btn-modal-continue');
  const movesBoosters = save.boosters.moves || 0;
  const movesPrice = BOOSTER_CATALOG.moves.price;
  if (movesBoosters > 0) {
    contBtn.style.display = 'block';
    contBtn.textContent = `⏱️ +5 ходов (бустер: ${movesBoosters})`;
  } else if ((save.coins || 0) >= movesPrice) {
    contBtn.style.display = 'block';
    contBtn.textContent = `⏱️ +5 ходов за ${movesPrice} 🪙`;
  } else {
    contBtn.style.display = 'none';
  }

  const replayBtn = document.getElementById('btn-modal-replay');
  replayBtn.className = contBtn.style.display === 'block' ? 'btn-white-3d' : 'btn-emerald';
  replayBtn.style.cssText = contBtn.style.display === 'block' ? '' : 'font-size:16px;padding:12px;margin-top:0';
  replayBtn.textContent = '🐾 Попробовать снова';

  modalResult.classList.add('show');
}

function renderModalStars(earned) {
  const container = document.getElementById('modal-stars');
  container.innerHTML = '';
  for (let i = 1; i <= 3; i++) {
    const d = document.createElement('div');
    d.className = 'modal-star'; d.innerHTML = STAR_SVG;
    container.appendChild(d);
    if (i <= earned) setTimeout(() => d.classList.add('earned'), 180 * i);
  }
}

function launchConfetti() {
  const colors = ['#ef4444', '#f59e0b', '#22c55e', '#3b82f6', '#a855f7', '#ec4899'];
  const appEl = document.getElementById('app');
  for (let i = 0; i < 36; i++) {
    const c = document.createElement('div');
    c.className = 'confetti';
    c.style.left = `${Math.random() * 100}%`;
    c.style.background = colors[i % colors.length];
    c.style.animationDelay = `${Math.random() * 0.5}s`;
    c.style.animationDuration = `${1.8 + Math.random() * 1.1}s`;
    appEl.appendChild(c);
    setTimeout(() => c.remove(), 3000);
  }
}



/**
 * ============================================================
 * 13B. BOOSTERS EXECUTION (BITE, BOMB, PAW FREE-SWAP, +5 MOVES)
 * ============================================================
 */
function clearPawPick() {
  if (game.pawPick) {
    game.grid[game.pawPick.r]?.[game.pawPick.c]?.el?.classList.remove('paw-picked');
    game.pawPick = null;
  }
}

function cancelActiveBooster() {
  clearPawPick();
  game.activeBooster = null;
  boardFrame.classList.remove('booster-targeting');
  const banner = document.getElementById('booster-target-banner');
  if (banner) banner.classList.remove('show');
  if (typeof renderBoosterBar === 'function') renderBoosterBar();
}

async function onBoosterClick(id) {
  if (game.isLocked || !game.isPlaying) return;
  const b = BOOSTER_CATALOG[id];
  if (!b) return;

  // Toggle off if already targeting this booster
  if (game.activeBooster === id) {
    cancelActiveBooster();
    audio.sfxSelect();
    return;
  }

  // If count is 0 -> open shop highlighted on this booster
  if ((save.boosters[id] || 0) <= 0) {
    openShopModal(id);
    return;
  }

  clearSelection();
  clearHint();
  clearPawPick();

  if (b.targeted) {
    game.activeBooster = id;
    boardFrame.classList.add('booster-targeting');
    const banner = document.getElementById('booster-target-banner');
    if (banner) {
      const textEl = document.getElementById('booster-target-text');
if (id === 'bite') textEl.textContent = 'Нажми на любую собаку или ошейник — КУСЬ!';
      else if (id === 'bomb') textEl.textContent = '💣 Нажми на центр взрыва 3×3';
      else if (id === 'paw') textEl.textContent = '🐾 Выбери 1-й блок (или свайпни соседний)';
      banner.classList.add('show');
    }
    audio.sfxSelect();
    haptic('light');
    renderBoosterBar();
    return;
  }

  // Instant booster: +5 moves
  if (id === 'moves') {
    save.boosters.moves--;
    persistSave();
    game.movesLeft += 5;
    updateHUD();
    trackQuestProgress('boosters_used', 1);
    renderBoosterBar();
    audio.sfxCoin();
    haptic('success');
    showToast('⏱️ +5 дополнительных ходов!', 1600);
  }
}

async function executePawSwap(r1, c1, r2, c2) {
  if (game.isLocked || !game.isPlaying) return;
  if (r1 === r2 && c1 === c2) return;
  const t1 = game.grid[r1]?.[c1];
  const t2 = game.grid[r2]?.[c2];
  if (!t1 || !t2) return;

  if (t1.lockLevel > 0 || t2.lockLevel > 0) {
    audio.sfxInvalid();
    haptic('error');
    showToast('Собака на привязи! Сначала сними ошейник или поводок.', 1600);
    return;
  }

  if ((save.boosters.paw || 0) <= 0) {
    cancelActiveBooster();
    return;
  }

  save.boosters.paw--;
  persistSave();
  cancelActiveBooster();
  trackQuestProgress('boosters_used', 1);

  game.isLocked = true;
  clearHint();
  clearSelection();

  try {
    t1.el?.classList.add('paw-swapping');
    t2.el?.classList.add('paw-swapping');
    audio.sfxPawGrab();
    audio.sfxSwap();
    haptic('medium');
    spawnParticles(r1, c1, '#38bdf8', 7);
    spawnParticles(r2, c2, '#38bdf8', 7);
    swapInGrid(t1, t2);
    await sleep(290);
    t1.el?.classList.remove('paw-swapping');
    t2.el?.classList.remove('paw-swapping');

    // 1. Комбо двух спецфишек или Радужной косточки с собакой
    const canSpecialCombo =
      !t1.isPoop && !t2.isPoop &&
      (t1.special === 'universal' || t2.special === 'universal' || (t1.special && t2.special));

    if (canSpecialCombo) {
      await handleSpecialComboSwap(t1, t2, { r: r2, c: c2 });
      await runGravityAndCascades(2);
      await postMoveChecks();
      return;
    }

    // 2. Если переставили какашку прямо к выходу — сразу убираем в пакетик
    const scooped = await checkAndCollectPoops();
    if (scooped) {
      await runGravityAndCascades(2);
      await postMoveChecks();
      return;
    }

    // 3. Если перестановка сложила совпадение (3+, 4+, 5+, 2×2) — срабатывает без траты хода!
    const clusters = findMatchClusters();
    if (clusters.length > 0) {
      await resolveClusters(clusters, 1, { r: r1, c: c1 }, { r: r2, c: c2 });
      await runGravityAndCascades(2);
    }
    await postMoveChecks();
  } finally {
    game.isLocked = false;
    renderBoosterBar();
    if (game.isPlaying) scheduleAutoHint();
  }
}

async function executeTargetedBooster(r, c) {
  const id = game.activeBooster;
  if (!id || game.isLocked || !game.isPlaying) return;
  const tile = game.grid[r]?.[c];
  if (!tile) return;

  // === ЛАПКА (свободный обмен любых 2 блоков) ===
  if (id === 'paw') {
    if (tile.lockLevel > 0) {
      audio.sfxInvalid();
      haptic('error');
      showToast('Собака на привязи! Сначала сними ошейник или поводок.', 1600);
      return;
    }

    if (!game.pawPick) {
      game.pawPick = { r, c };
      tile.el?.classList.add('paw-picked');
      audio.sfxPawGrab();
      haptic('light');
      const textEl = document.getElementById('booster-target-text');
      if (textEl) textEl.textContent = '🐾 Теперь выбери 2-й блок для обмена';
      return;
    }

    if (game.pawPick.r === r && game.pawPick.c === c) {
      clearPawPick();
      audio.sfxSelect();
      const textEl = document.getElementById('booster-target-text');
      if (textEl) textEl.textContent = '🐾 Выбери 1-й блок (или свайпни соседний)';
      return;
    }

    const p1 = game.pawPick;
    await executePawSwap(p1.r, p1.c, r, c);
    return;
  }

  // === ЗУБЫ (Кусь!) и БОМБА ===
  if (id === 'bite' && tile.isPoop) {
    audio.sfxInvalid();
    haptic('error');
    showToast('Фу, какашку кусать не будем! 🤢 Убери собаку под ней.', 1900);
    return;
  }

  if ((save.boosters[id] || 0) <= 0) {
    cancelActiveBooster();
    return;
  }

  save.boosters[id]--;
  persistSave();
  cancelActiveBooster();
  trackQuestProgress('boosters_used', 1);

  game.isLocked = true;
  clearHint();
  clearSelection();

  try {
    const toHit = new Set();
    const actQueue = [];

    if (id === 'bite') {
      audio.sfxBite();
      haptic('heavy');
      shakeBoard();
      vfxBiteChomp(r, c);
      await sleep(170);
      toHit.add(keyOf(r, c));
      if (!tile.isPoop && tile.lockLevel === 0 && tile.special && tile.special !== 'universal') {
        actQueue.push({ r, c, special: tile.special, breed: tile.breed });
      }
    } else if (id === 'bomb') {
      audio.sfxBomb();
      haptic('heavy');
      shakeBoard();
      vfxBombWave(r, c);
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          const nr = r + dr, nc = c + dc;
          if (isVoid(nr, nc)) continue;
          const pk = keyOf(nr, nc);
          toHit.add(pk);
          const cell = game.grid[nr]?.[nc];
          if (cell && !cell.isPoop && cell.lockLevel === 0 && cell.special && cell.special !== 'universal') {
            actQueue.push({ r: nr, c: nc, special: cell.special, breed: cell.breed });
          }
        }
      }
      await sleep(180);
    }

    await expandActivationQueue(actQueue, toHit);
    await hitCoordinatesSet(toHit, 2);
    await runGravityAndCascades(2);
    await postMoveChecks();
  } finally {
    game.isLocked = false;
    renderBoosterBar();
    if (game.isPlaying) scheduleAutoHint();
  }
}

function continueAfterDefeat() {
  const movesPrice = BOOSTER_CATALOG.moves.price;
  if ((save.boosters.moves || 0) > 0) {
    save.boosters.moves--;
    trackQuestProgress('boosters_used', 1);
  } else if ((save.coins || 0) >= movesPrice) {
    save.coins -= movesPrice;
  } else {
    audio.sfxInvalid();
    return;
  }
  persistSave();
  game.movesLeft += 5;
  game.isPlaying = true;
  modalResult.classList.remove('show');
  updateHUD();
  updateEconomyUI();
  renderBoosterBar();
  audio.sfxBuy();
  haptic('success');
  showToast('⏱️ +5 ходов! Вперёд к победе!', 1800);
  scheduleAutoHint();
}

/**
 * ============================================================
 * 14. UPGRADED TEST DRAWER (ALL SPECIALS & MECHANICS)
 * ============================================================
 */
function setCell(r, c, opts) {
  if (isVoid(r, c)) return;
  let t = game.grid[r][c];
  if (!t) {
    t = { id: game.nextId++, r, c, breed: game.levelCfg.breeds[0], special: null, lockLevel: 0, isPoop: false, el: null };
    game.grid[r][c] = t;
    createTileElement(t);
  }
  t.breed = opts.breed !== undefined ? opts.breed : t.breed;
  t.special = opts.special !== undefined ? opts.special : null;
  t.lockLevel = opts.lockLevel !== undefined ? opts.lockLevel : 0;
  t.isPoop = !!opts.isPoop;
  updateTileVisual(t, true);
  reconcileLockGoals();
}

function runTestScenario(type) {
  if (game.isLocked || !game.isPlaying) return;
  modalTest.classList.remove('show'); clearHint(); clearSelection();
  const b0 = game.levelCfg.breeds[0], b1 = game.levelCfg.breeds[1], b2 = game.levelCfg.breeds[2];

  if (type === 'v4') {
    setCell(1, 3, { breed: b0 }); setCell(2, 3, { breed: b0 }); setCell(3, 3, { breed: b2 }); setCell(3, 4, { breed: b0 }); setCell(4, 3, { breed: b0 });
    showToast('Свайпни справа влево → Горизонтальная ракета ◀▶!', 2400);
  } else if (type === 'h4') {
    setCell(3, 1, { breed: b1 }); setCell(3, 2, { breed: b1 }); setCell(3, 3, { breed: b2 }); setCell(2, 3, { breed: b1 }); setCell(3, 4, { breed: b1 });
    showToast('Свайпни сверху вниз → Вертикальная ракета ▲▼!', 2400);
  } else if (type === 'square') {
    setCell(2, 2, { breed: b0 }); setCell(2, 3, { breed: b0 }); setCell(3, 2, { breed: b0 }); setCell(3, 3, { breed: b2 }); setCell(3, 4, { breed: b0 });
    showToast('Свайпни справа влево → Квадрат 2×2 (Ищейка 🎯)!', 2400);
  } else if (type === 'lshape') {
    setCell(2, 1, { breed: b0 }); setCell(2, 2, { breed: b2 }); setCell(2, 3, { breed: b0 }); setCell(2, 4, { breed: b0 }); setCell(3, 2, { breed: b0 }); setCell(4, 2, { breed: b0 });
    showToast('Свайпни слева в центр → Альфа-Бомба 3×3!', 2400);
  } else if (type === 'rocket_bomb') {
    setCell(3, 2, { breed: b0, special: 'v_rocket' }); setCell(3, 3, { breed: b1, special: 'bomb' });
    showToast('Свайпни Ракету на Бомбу → 3 ряда + 3 столбца!', 2600);
  } else if (type === 'uni_rv') {
    setCell(3, 2, { breed: null, special: 'universal' }); setCell(3, 3, { breed: b1, special: 'v_rocket' });
    setCell(1, 1, { breed: b1 }); setCell(5, 5, { breed: b1 });
    showToast('Свайпни Кость на Вертикальную ракету!', 2400);
  } else if (type === 'collar') {
    setCell(3, 3, { breed: b0, lockLevel: 1 });
    showToast('Ошейник в центре! Собери ряд с ним, чтобы снять.', 2400);
  } else if (type === 'leash') {
    setCell(3, 3, { breed: b1, lockLevel: 2 });
    showToast('Поводок + Ошейник (2 удара)!', 2400);
  } else if (type === 'poop_drop') {
    game.exitCols.add(3);
    renderPoopExitZone();
    setCell(5, 3, { breed: null, isPoop: true });
    setCell(6, 1, { breed: b0 }); setCell(6, 2, { breed: b0 }); setCell(6, 3, { breed: b1 }); setCell(6, 4, { breed: b0 });
    showToast('Собери нижний ряд под 💩, чтобы сработала Рука с пакетиком!', 2800);
  } else if (type === 'add_moves') {
    game.movesLeft += 10;
    showToast('Добавлено +10 ходов!', 1400);
  } else if (type === 'add_coins') {
    save.coins = (save.coins || 0) + 200;
    persistSave();
    updateEconomyUI();
    audio.sfxCoin();
    showToast('Добавлено +200 🪙 монет!', 1400);
  } else if (type === 'shuffle') {
    game.isLocked = true;
    shuffleBoardAnimated(true).finally(() => {
      game.isLocked = false;
      if (game.isPlaying) scheduleAutoHint();
    });
    return;
  } else if (type === 'reset_tips') {
    save.seenTips = {};
    persistSave();
    showToast('Первые подсказки сброшены!', 1600);
  }
  reconcileLockGoals();
  updateHUD();
  if (areAllGoalsComplete()) postMoveChecks();
  audio.sfxSelect();
}

/**
 * ============================================================
 * 15. POINTER / TOUCH CONTROLS & NAVIGATION
 * ============================================================
 */
function getCellFromPointer(e) {
  const rect = tilesLayer.getBoundingClientRect();
  const c = Math.floor(((e.clientX - rect.left) / rect.width) * GRID_SIZE);
  const r = Math.floor(((e.clientY - rect.top) / rect.height) * GRID_SIZE);
  if (isVoid(r, c)) return null;
  return { r, c };
}

function clearSelection() {
  if (game.selected) { game.grid[game.selected.r]?.[game.selected.c]?.el?.classList.remove('selected'); game.selected = null; }
}

tilesLayer.addEventListener('pointerdown', (e) => {
  if (game.isLocked || !game.isPlaying) return;
  e.preventDefault();
  const cell = getCellFromPointer(e);
  if (!cell) return;
  if (game.activeBooster && game.activeBooster !== 'paw') {
    executeTargetedBooster(cell.r, cell.c);
    return;
  }
  game.dragStart = {
    r: cell.r,
    c: cell.c,
    x: e.clientX,
    y: e.clientY,
    swiped: false,
    isPawDrag: game.activeBooster === 'paw'
  };
});

tilesLayer.addEventListener('pointermove', (e) => {
  if (!game.dragStart || game.dragStart.swiped || game.isLocked || !game.isPlaying) return;
  const dx = e.clientX - game.dragStart.x, dy = e.clientY - game.dragStart.y;
  if (Math.hypot(dx, dy) >= 22) {
    game.dragStart.swiped = true;
    let dr = 0, dc = 0;
    if (Math.abs(dx) > Math.abs(dy)) dc = dx > 0 ? 1 : -1;
    else dr = dy > 0 ? 1 : -1;
    const nr = game.dragStart.r + dr, nc = game.dragStart.c + dc;
    if (!isVoid(nr, nc)) {
      if (game.dragStart.isPawDrag && game.activeBooster === 'paw') {
        executePawSwap(game.dragStart.r, game.dragStart.c, nr, nc);
      } else {
        performSwap(game.dragStart.r, game.dragStart.c, nr, nc);
      }
    }
  }
});

tilesLayer.addEventListener('pointerup', () => {
  if (!game.dragStart) return;
  const start = game.dragStart; game.dragStart = null;
  if (start.swiped || game.isLocked || !game.isPlaying) return;
  const { r, c } = start;
  if (start.isPawDrag && game.activeBooster === 'paw') {
    executeTargetedBooster(r, c);
    return;
  }
  const t = game.grid[r]?.[c];
  if (!t || t.lockLevel > 0) { audio.sfxInvalid(); return; }

  if (!game.selected) {
    game.selected = { r, c };
    t.el?.classList.add('selected');
    audio.sfxSelect(); haptic('light');
  } else if (game.selected.r === r && game.selected.c === c) {
    if (t.special && t.special !== 'universal') activateSingleSpecial(r, c);
    else clearSelection();
  } else {
    if (Math.abs(game.selected.r - r) + Math.abs(game.selected.c - c) === 1) {
      performSwap(game.selected.r, game.selected.c, r, c);
    } else {
      clearSelection();
      game.selected = { r, c };
      t.el?.classList.add('selected');
      audio.sfxSelect(); haptic('light');
    }
  }
});

tilesLayer.addEventListener('pointercancel', () => { game.dragStart = null; });

function startLevel(levelId) {
  const cfg = LEVELS.find(l => l.id === levelId) || LEVELS[0];
  game.levelCfg = cfg;
  audio.unlock();
  if (save.music && !audio.musicTimer) audio.startMusic();
  modalResult.classList.remove('show'); modalHelp.classList.remove('show'); modalTest.classList.remove('show');
  document.getElementById('modal-pause').classList.remove('show');
  document.getElementById('modal-exit-confirm').classList.remove('show');
  document.getElementById('modal-shop').classList.remove('show');
  document.getElementById('modal-quests').classList.remove('show');
  cancelActiveBooster();
  tutorialQueue.length = 0; activeTutorial = null;
  document.getElementById('tutorial-overlay').classList.remove('show', 'has-spot');
  document.getElementById('tutorial-spotlight').classList.remove('active');

  game.movesLeft = cfg.moves;
  game.score = 0;
  game.progress = {};
  game.selected = null;
  game.isLocked = false;
  game.isPlaying = true;

  buildLevelBoard();
  updateHUD();
  renderBoosterBar();
  screenMenu.classList.remove('active');
  screenGame.classList.add('active');
  haptic('medium');
  scheduleAutoHint();

  setTimeout(() => triggerLevelOnboarding(), 280);
}

function backToMenu() {
  game.isPlaying = false; clearHint();
  modalResult.classList.remove('show'); modalHelp.classList.remove('show'); modalTest.classList.remove('show');
  document.getElementById('modal-pause').classList.remove('show');
  document.getElementById('modal-exit-confirm').classList.remove('show');
  document.getElementById('modal-shop').classList.remove('show');
  document.getElementById('modal-quests').classList.remove('show');
  cancelActiveBooster();
  tutorialQueue.length = 0; activeTutorial = null;
  document.getElementById('tutorial-overlay').classList.remove('show', 'has-spot');
  document.getElementById('tutorial-spotlight').classList.remove('active');
  updateMenuUI();
  screenGame.classList.remove('active');
  screenMenu.classList.add('active');
  haptic('light');
}

document.getElementById('btn-play-current').addEventListener('click', () => startLevel(Math.min(LEVELS.length, save.maxUnlocked)));
document.getElementById('btn-pause').addEventListener('click', openPauseModal);
document.getElementById('btn-pause-resume').addEventListener('click', closePauseModal);
document.getElementById('btn-pause-restart').addEventListener('click', () => { closePauseModal(); startLevel(game.levelCfg.id); });
document.getElementById('btn-pause-exit-ask').addEventListener('click', openExitConfirm);
document.getElementById('btn-exit-cancel').addEventListener('click', () => closeExitConfirm(true));
document.getElementById('btn-exit-confirm').addEventListener('click', () => { closeExitConfirm(false); backToMenu(); });
document.getElementById('btn-tutorial-ok').addEventListener('click', () => { audio.sfxSelect(); showNextTutorial(); });
document.getElementById('btn-modal-replay').addEventListener('click', () => startLevel(game.levelCfg.id));
document.getElementById('btn-modal-next').addEventListener('click', () => startLevel(Math.min(LEVELS.length, game.levelCfg.id + 1)));
document.getElementById('btn-modal-menu').addEventListener('click', backToMenu);
document.getElementById('btn-hint').addEventListener('click', () => { if (!game.isLocked && game.isPlaying) { audio.sfxSelect(); showHint(); } });

document.getElementById('btn-open-help').addEventListener('click', () => modalHelp.classList.add('show'));
document.getElementById('btn-menu-help').addEventListener('click', () => modalHelp.classList.add('show'));
document.getElementById('btn-close-help').addEventListener('click', () => modalHelp.classList.remove('show'));
document.getElementById('btn-open-test').addEventListener('click', () => modalTest.classList.add('show'));
document.getElementById('btn-close-test').addEventListener('click', () => modalTest.classList.remove('show'));
document.querySelectorAll('.test-action-btn').forEach(btn => btn.addEventListener('click', () => runTestScenario(btn.dataset.test)));

document.querySelectorAll('.chapter-tab').forEach(btn => {
  btn.addEventListener('click', () => { audio.sfxSelect(); renderChapterLevels(Number(btn.dataset.ch)); });
});

document.getElementById('btn-unlock-all').addEventListener('click', () => {
  save.testUnlockAll = !save.testUnlockAll;
  persistSave();
  updateMenuUI();
  audio.sfxSelect();
});

function toggleSfx() {
  save.sfx = !save.sfx;
  persistSave();
  syncAudioButtonsUI();
  if (save.sfx) audio.sfxSelect();
}

function toggleMusic() {
  save.music = !save.music;
  persistSave();
  syncAudioButtonsUI();
  if (save.music) { audio.unlock(); audio.startMusic(); } else audio.stopMusic();
}

function toggleHaptic() {
  save.haptic = !save.haptic;
  persistSave();
  syncAudioButtonsUI();
  if (save.haptic) haptic('medium');
}

document.getElementById('btn-sfx').addEventListener('click', toggleSfx);
document.getElementById('btn-game-sfx').addEventListener('click', toggleSfx);
document.getElementById('btn-pause-sfx').addEventListener('click', toggleSfx);

document.getElementById('btn-music').addEventListener('click', toggleMusic);
document.getElementById('btn-pause-music').addEventListener('click', toggleMusic);

document.getElementById('btn-haptic').addEventListener('click', toggleHaptic);
document.getElementById('btn-pause-haptic').addEventListener('click', toggleHaptic);

// Shop, Quests, Booster Cancel & Continue After Defeat
document.getElementById('btn-menu-shop').addEventListener('click', () => openShopModal());
document.getElementById('btn-menu-quests').addEventListener('click', () => openQuestsModal());
document.getElementById('btn-pause-quests').addEventListener('click', () => { closePauseModal(); openQuestsModal(); });
document.getElementById('btn-close-shop').addEventListener('click', closeShopModal);
document.getElementById('btn-close-quests').addEventListener('click', closeQuestsModal);
document.getElementById('btn-cancel-booster').addEventListener('click', () => { cancelActiveBooster(); audio.sfxSelect(); });
document.getElementById('btn-modal-continue').addEventListener('click', continueAfterDefeat);

document.getElementById('toggle-glass').addEventListener('change', (e) => {
  save.liquidGlass = e.target.checked;
  persistSave();
  document.body.classList.toggle('theme-glass', save.liquidGlass);
  audio.sfxSelect();
  haptic('light');
});

window.onload = () => {
  if (save.maxUnlocked < LEVELS.length && (save.stars[save.maxUnlocked] || 0) > 0) {
    save.maxUnlocked = Math.min(LEVELS.length, save.maxUnlocked + 1);
    persistSave();
  }
  initStaticUI();
  updateMenuUI();
};
