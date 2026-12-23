/**
 * ============================================================
 * 6. MENU & GUIDE RENDERING
 * ============================================================
 */
function syncAudioButtonsUI() {
  const setBtn = (id, isOn) => {
    const el = document.getElementById(id);
    if (el) el.classList.toggle('off', !isOn);
  };
  setBtn('btn-sfx', save.sfx);
  setBtn('btn-game-sfx', save.sfx);
  setBtn('btn-music', save.music);
  setBtn('btn-haptic', save.haptic);

  const setPauseToggle = (id, isOn, onLabel, offLabel) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.classList.toggle('off', !isOn);
    const st = el.querySelector('.pause-audio-state');
    if (st) st.textContent = isOn ? onLabel : offLabel;
  };
  setPauseToggle('btn-pause-sfx', save.sfx, 'ВКЛ', 'ВЫКЛ');
  setPauseToggle('btn-pause-music', save.music, 'ВКЛ', 'ВЫКЛ');
  setPauseToggle('btn-pause-haptic', save.haptic, 'ВКЛ', 'ВЫКЛ');
}

function initStaticUI() {
  document.getElementById('menu-avatar').innerHTML = BASE_SVGS.shiba;
  document.querySelectorAll('.coin-slot-svg').forEach(el => { el.innerHTML = COIN_SVG; });
  ['marker-s1', 'marker-s2', 'marker-s3'].forEach(id => {
    document.getElementById(id).innerHTML = STAR_SVG;
  });

  // Populate 8 Breed Evolution Pairs in Help Modal
  const evoList = document.getElementById('help-evo-list');
  evoList.innerHTML = '';
  ALL_BREED_KEYS.forEach(b => {
    const info = BREED_INFO[b];
    const row = document.createElement('div');
    row.className = 'evo-row';
    row.innerHTML = `
      <div class="evo-unit">
        <div class="evo-avatar" style="background:${info.grad}">${BASE_SVGS[b]}</div>
        <div class="evo-name">${info.base}</div>
      </div>
      <div class="evo-arrow">➔</div>
      <div class="evo-unit right">
        <div class="evo-name">${info.evo}</div>
        <div class="evo-avatar alpha" style="background:${info.grad}">${EVOLVED_SVGS[b]}</div>
      </div>`;
    evoList.appendChild(row);
  });
}

function updateMenuUI() {
  document.getElementById('menu-greeting').textContent = `Привет, ${tgFirstName}!`;
  const totalStars = Object.values(save.stars).reduce((a, b) => a + b, 0);
  document.getElementById('stat-stars').textContent = `${totalStars} / ${LEVELS.length * 3}`;
  document.getElementById('stat-best').textContent = save.bestScore.toLocaleString('ru-RU');

  syncAudioButtonsUI();
  if (typeof updateEconomyUI === 'function') updateEconomyUI();

  const dailyBadge = document.getElementById('daily-badge');
  if (dailyBadge && typeof getDailyActionableCount === 'function') {
    const cnt = getDailyActionableCount();
    dailyBadge.textContent = cnt > 0 ? String(cnt) : '';
    dailyBadge.classList.toggle('show', cnt > 0);
  }

  const streakPill = document.getElementById('win-streak-pill');
  if (streakPill) {
    const s = save.winStreak || 0;
    if (s > 0) {
      const icons = s === 1 ? '🚀' : s === 2 ? '🚀 + 💥' : '🚀 + 💥 + 🌈';
      streakPill.innerHTML = `🔥 Серия побед ×${s} • Старт с бонусом: <strong>${icons}</strong>`;
      streakPill.classList.add('show');
    } else {
      streakPill.classList.remove('show');
    }
  }

  const unlockBtn = document.getElementById('btn-unlock-all');
  unlockBtn.classList.toggle('active', save.testUnlockAll);
  unlockBtn.textContent = save.testUnlockAll
    ? `🔓 Открыты все ${LEVELS.length} ур.`
    : `🔓 Тест: все ${LEVELS.length} уровней`;
  document.body.classList.toggle('theme-glass', !!save.liquidGlass);
  const glassToggle = document.getElementById('toggle-glass');
  if (glassToggle) glassToggle.checked = !!save.liquidGlass;
  
  const nextPlay = Math.min(LEVELS.length, save.maxUnlocked);
  document.getElementById('btn-play-current').textContent = `ИГРАТЬ УРОВЕНЬ ${nextPlay}`;

  renderChapterLevels(game.activeChapter);
}

function renderChapterLevels(chNum) {
  game.activeChapter = chNum;
  document.querySelectorAll('.chapter-tab').forEach(btn => {
    btn.classList.toggle('active', Number(btn.dataset.ch) === chNum);
  });

  const ch = CHAPTERS[chNum];
  if (!ch) return;
  document.getElementById('chapter-banner').innerHTML = `<span>${ch.name}</span><span>Ур. ${ch.range[0]}–${ch.range[1]}</span>`;

  const list = document.getElementById('levels-scroll');
  list.innerHTML = '';

  LEVELS.filter(l => l.ch === chNum).forEach(lvl => {
    const unlocked = save.testUnlockAll || lvl.id <= save.maxUnlocked;
    const earned = save.stars[lvl.id] || 0;

    const tags = [];
    if (lvl.mud?.length || lvl.mud2?.length) tags.push('<span class="mech-tag mud">Лужи 💧</span>');
    if (lvl.crates?.length || lvl.crates2?.length) tags.push('<span class="mech-tag crate">Ящики 📦</span>');
    if (lvl.burrs?.length) tags.push('<span class="mech-tag burr">Репейник 🌿</span>');
    if (lvl.collars?.length) tags.push('<span class="mech-tag collar">Ошейник</span>');
    if (lvl.leashes?.length) tags.push('<span class="mech-tag leash">Поводок</span>');
    if (lvl.portals?.length) tags.push('<span class="mech-tag portal">Телепорт</span>');
    if (lvl.poopCount) tags.push('<span class="mech-tag poop">Уборка 💩</span>');

    const card = document.createElement('div');
    card.className = `level-card ${unlocked ? 'unlocked' : 'locked'}`;
    card.innerHTML = `
      <div class="level-num-badge">${lvl.id}</div>
      <div class="level-body">
        <div class="level-title-row">
          <span class="level-title">${lvl.name}</span>
          ${tags.join('')}
        </div>
        <div class="level-sub">${lvl.moves} ходов • ${lvl.breeds.length} пород</div>
      </div>
      <div class="level-right">
        ${unlocked
          ? `<div class="level-stars-row">${[1,2,3].map(i => `<span class="lvl-star ${i <= earned ? 'earned' : ''}">${STAR_SVG}</span>`).join('')}</div>`
          : `<span style="font-size:18px">🔒</span>`
        }
      </div>`;

    if (unlocked) {
      card.addEventListener('click', () => startLevel(lvl.id));
    }
    list.appendChild(card);
  });
}

function showToast(text, duration = 1700) {
  if (game.toastTimer) clearTimeout(game.toastTimer);
  boardToast.textContent = text;
  boardToast.classList.add('show');
  game.toastTimer = setTimeout(() => boardToast.classList.remove('show'), duration);
}

/**
 * ============================================================
 * 6B. PAUSE MENU, EXIT CONFIRMATION, DEFEAT CHEER & ONBOARDING
 * ============================================================
 */
const DEFEAT_CHEER_PHRASES = [
  'Не расстраивайся! Даже самые отважные щенки иногда промахиваются. Ещё одна попытка — и победа твоя!',
  'Хвост пистолетом! Ты уже отлично понял расклад поля — попробуй собрать Альфа-ракету или бомбу в центре.',
  'Совсем чуть-чуть не хватило! Щенок верит в тебя — давай попробуем ещё разок прямо сейчас!',
  'Ничего страшного! Пара удачных комбо в начале уровня легко перевернут игру в твою пользу.'
];

const ONBOARDING_TIPS = {
  breed_spitz: {
    badge: 'НОВАЯ ПОРОДА',
    title: 'Померанский шпиц!',
    text: 'На поле появился пушистый Померанский шпиц. Собери 4 в ряд или букву «Г», чтобы он эволюционировал в Немецкого шпица!',
    breed: 'spitz'
  },
  breed_bulldog: {
    badge: 'НОВАЯ ПОРОДА',
    title: 'Французский бульдог!',
    text: 'Встречай Французского бульдога! При создании спецфишки он превращается в крепкого Английского бульдога.',
    breed: 'bulldog'
  },
  breed_greyhound: {
    badge: 'НОВАЯ ПОРОДА',
    title: 'Левретка!',
    text: 'Грациозная Левретка присоединилась к стае! Из 4 фишек она эволюционирует в стремительного Уиппета.',
    breed: 'greyhound'
  },
  mech_collar: {
    badge: 'НОВОЕ ПРЕПЯТСТВИЕ',
    title: 'Ошейник на собаке',
    text: 'Собака в ошейнике не может двигаться, но собирается в ряд с соседями той же породы. 1 совпадение или взрыв снимают ошейник!',
    iconType: 'collar'
  },
  mech_portal: {
    badge: 'НОВАЯ МЕХАНИКА',
    title: 'Телепорты через забор',
    text: 'Светящиеся порталы переносят собак, спецфишки и какашки прямо сквозь деревянный забор — убирай фишки внизу, и верхние пролетят через портал!',
    iconType: 'portal'
  },
  mech_leash: {
    badge: 'УСЛОЖНЕНИЕ',
    title: 'Поводок + Ошейник',
    text: 'Двойная защита! Первое совпадение или взрыв срывают поводок, а второе — снимают ошейник и полностью освобождают собаку.',
    iconType: 'leash'
  },
  mech_poop: {
    badge: 'ЧИСТЫЙ ПАРК',
    title: 'Доведи до руки с пакетиком!',
    text: 'Убирай фишки под какашкой, чтобы она опустилась к самому нижнему ряду. Взрывы её не уничтожают — важно просто довести её до пакетика!',
    iconType: 'poop'
  },
  mech_mud: {
    badge: 'ГРЯЗНЫЕ ЛАПКИ',
    title: 'Грязевые лужи под собаками',
    text: 'Собирай ряды и запускай спецфишки прямо на грязных клетках, чтобы отмыть газон! Тёмные двойные лужи смываются за 2 раза.',
    iconType: 'mud'
  },
  mech_crate: {
    badge: 'СКЛАД ВКУСНЯШЕК',
    title: 'Ящики с лакомством',
    text: 'Ящики не двигаются и не складываются в ряд — разбивай их соседними совпадениями или взрывами спецфишек! Крепкие ящики с уголками требуют 2 удара.',
    iconType: 'crate'
  },
  mech_burr: {
    badge: 'ДИКИЙ ЛУГ',
    title: 'Колючий репейник!',
    text: 'Убирай репейник соседними совпадениями или спецфишками. Осторожно: если за ход не убрать ни одного репейника, он разрастётся на соседнюю клетку!',
    iconType: 'burr'
  },
  alpha_first: {
    badge: 'АЛЬФА-ЭВОЛЮЦИЯ',
    title: 'Появилась Альфа-собака!',
    text: 'Ты собрал 4+ фишки — порода эволюционировала! Нажми дважды или свайпни её, чтобы запустить супер-способность. Свайп двух спецфишек даёт мега-комбо!',
    iconType: 'alpha'
  }
};

function getGoalMeta(gKey) {
  if (gKey === 'collars') return { name: 'Снять ошейники', bg: 'linear-gradient(180deg,#fee2e2,#fca5a5)', svg: COLLAR_ICON_SVG };
  if (gKey === 'leashes') return { name: 'Снять поводки', bg: 'linear-gradient(180deg,#fef3c7,#fcd34d)', svg: LEASH_ICON_SVG };
  if (gKey === 'poops') return { name: 'Убрать в пакетик', bg: 'linear-gradient(180deg,#dcfce7,#86efac)', svg: POOP_SVG };
  if (gKey === 'mud') return { name: 'Отмыть лужи', bg: 'linear-gradient(180deg,#fef3c7,#d97706)', svg: MUD_ICON_SVG };
  if (gKey === 'crates') return { name: 'Разбить ящики', bg: 'linear-gradient(180deg,#ffedd5,#fb923c)', svg: CRATE2_SVG };
  if (gKey === 'burrs') return { name: 'Убрать репейник', bg: 'linear-gradient(180deg,#ecfccb,#a3e635)', svg: BURR_SVG };
  if (BREED_INFO[gKey]) return { name: BREED_INFO[gKey].base, bg: BREED_INFO[gKey].grad, svg: BASE_SVGS[gKey] };
  return { name: gKey, bg: '#e2e8f0', svg: '' };
}

function openPauseModal() {
  if (!game.isPlaying) return;
  if (typeof cancelActiveBooster === 'function') cancelActiveBooster();
  reconcileLockGoals();
  syncAudioButtonsUI();
  if (typeof updateEconomyUI === 'function') updateEconomyUI();
  const cfg = game.levelCfg;
  document.getElementById('pause-title').textContent = game.isDailyEvent ? '📅 Событие дня' : `Уровень ${cfg.id}`;
  document.getElementById('pause-sub').textContent = cfg.name;
  document.getElementById('pause-score').textContent = game.score.toLocaleString('ru-RU');
  document.getElementById('pause-moves').textContent = game.movesLeft;

  const list = document.getElementById('pause-goals-list');
  list.innerHTML = '';
  for (const [gKey, target] of Object.entries(cfg.goals)) {
    const isBurrs = gKey === 'burrs';
    const remBurrs = isBurrs ? countBurrsOnBoard() : 0;
    const done = isBurrs ? Math.max(0, target - remBurrs) : Math.min(target, game.progress[gKey] || 0);
    const pct = isBurrs
      ? (remBurrs === 0 ? 100 : Math.min(95, Math.round((done / Math.max(1, target)) * 100)))
      : Math.min(100, Math.round((done / target) * 100));
    const isDone = isBurrs ? remBurrs === 0 : done >= target;
    const meta = getGoalMeta(gKey);

    const row = document.createElement('div');
    row.className = 'pause-goal-row';
    row.innerHTML = `
      <div class="target-icon-box" style="background:${meta.bg};width:34px;height:34px">${meta.svg}</div>
      <div class="pause-goal-info">
        <div class="pause-goal-name">${meta.name}</div>
        <div class="pause-goal-bar"><div class="pause-goal-bar-fill" style="width:${pct}%"></div></div>
      </div>
      <div class="pause-goal-count ${isDone ? 'done' : ''}">${isDone ? '✓ Готово' : isBurrs ? `Ост: ${remBurrs}` : `${done} / ${target}`}</div>`;
    list.appendChild(row);
  }

  document.getElementById('modal-pause').classList.add('show');
  audio.sfxSelect();
}

function closePauseModal() {
  document.getElementById('modal-pause').classList.remove('show');
}

function openExitConfirm() {
  closePauseModal();
  document.getElementById('modal-exit-confirm').classList.add('show');
  audio.sfxSelect();
}

function closeExitConfirm(returnToPause = true) {
  document.getElementById('modal-exit-confirm').classList.remove('show');
  if (returnToPause && game.isPlaying) openPauseModal();
}

// Onboarding Spotlight Queue
const tutorialQueue = [];
let activeTutorial = null;

function getGridCellRect(r, c) {
  const idx = r * GRID_SIZE + c;
  const slots = document.querySelectorAll('#board-grid-bg .cell-slot');
  if (slots[idx]) return slots[idx].getBoundingClientRect();
  return null;
}

function enqueueTutorial(tipKey, getRectFn) {
  if (!ONBOARDING_TIPS[tipKey] || save.seenTips[tipKey]) return;
  save.seenTips[tipKey] = true;
  persistSave();
  tutorialQueue.push({ tipKey, getRectFn });
  if (!activeTutorial) showNextTutorial();
}

function showNextTutorial() {
  const overlay = document.getElementById('tutorial-overlay');
  const spot = document.getElementById('tutorial-spotlight');
  const card = document.getElementById('tutorial-card');

  if (tutorialQueue.length === 0) {
    activeTutorial = null;
    overlay.classList.remove('show', 'has-spot');
    spot.classList.remove('active');
    return;
  }

  activeTutorial = tutorialQueue.shift();
  const cfg = ONBOARDING_TIPS[activeTutorial.tipKey];

  const vis = document.getElementById('tutorial-visual');
  if (cfg.breed) {
    const info = BREED_INFO[cfg.breed];
    vis.innerHTML = `
      <div class="tutorial-tile-box" style="background:${info.grad}">${BASE_SVGS[cfg.breed]}</div>
      <span style="font-size:18px;font-weight:900;color:#f59e0b">➔</span>
      <div class="tutorial-tile-box alpha" style="background:${info.grad}">${EVOLVED_SVGS[cfg.breed]}</div>`;
  } else if (cfg.iconType === 'collar') {
    vis.innerHTML = `<div class="tutorial-tile-box" style="background:linear-gradient(180deg,#fee2e2,#fca5a5)">${COLLAR_ICON_SVG}</div>`;
  } else if (cfg.iconType === 'leash') {
    vis.innerHTML = `<div class="tutorial-tile-box" style="background:linear-gradient(180deg,#fef3c7,#fcd34d)">${LEASH_ICON_SVG}</div>`;
  } else if (cfg.iconType === 'poop') {
    vis.innerHTML = `
      <div class="tutorial-tile-box" style="background:linear-gradient(180deg,#dcfce7,#86efac)">${POOP_SVG}</div>
      <span style="font-size:18px;font-weight:900;color:#16a34a">➔</span>
      <div class="tutorial-tile-box" style="background:linear-gradient(180deg,#e0f2fe,#bae6fd)">${WAITING_BAG_SVG}</div>`;
  } else if (cfg.iconType === 'mud') {
    vis.innerHTML = `<div class="tutorial-tile-box" style="background:linear-gradient(180deg,#fef3c7,#d97706)">${MUD_ICON_SVG}</div>`;
  } else if (cfg.iconType === 'crate') {
    vis.innerHTML = `
      <div class="tutorial-tile-box" style="background:linear-gradient(180deg,#ffedd5,#fb923c)">${CRATE2_SVG}</div>
      <span style="font-size:18px;font-weight:900;color:#d97706">➔</span>
      <div class="tutorial-tile-box" style="background:linear-gradient(180deg,#fef3c7,#fbbf24)">${CRATE1_SVG}</div>`;
  } else if (cfg.iconType === 'burr') {
    vis.innerHTML = `<div class="tutorial-tile-box" style="background:linear-gradient(180deg,#ecfccb,#a3e635)">${BURR_SVG}</div>`;
  } else if (cfg.iconType === 'portal') {
    vis.innerHTML = `<div style="font-size:40px;line-height:1">🌀</div>`;
  } else {
    vis.innerHTML = `<div style="font-size:40px;line-height:1">⚡</div>`;
  }

  document.getElementById('tutorial-badge').textContent = cfg.badge;
  document.getElementById('tutorial-title').textContent = cfg.title;
  document.getElementById('tutorial-text').textContent = cfg.text;

  const rect = typeof activeTutorial.getRectFn === 'function' ? activeTutorial.getRectFn() : null;
  if (rect && rect.width > 0) {
    overlay.classList.add('has-spot');
    spot.classList.add('active');
    spot.style.left = `${rect.left - 5}px`;
    spot.style.top = `${rect.top - 5}px`;
    spot.style.width = `${rect.width + 10}px`;
    spot.style.height = `${rect.height + 10}px`;

    const midY = rect.top + rect.height / 2;
    const appRect = document.getElementById('app').getBoundingClientRect();
    const appMidY = appRect.top + appRect.height / 2;
    card.style.transform = midY > appMidY ? 'translateY(-130px)' : 'translateY(140px)';
  } else {
    overlay.classList.remove('has-spot');
    spot.classList.remove('active');
    card.style.transform = 'translateY(0)';
  }

  overlay.classList.add('show');
}

function triggerLevelOnboarding() {
  const cfg = game.levelCfg;
  // First appearance of new breeds (Spitz lv3, Bulldog lv5, Greyhound lv7)
  ['spitz', 'bulldog', 'greyhound'].forEach(breed => {
    if (cfg.breeds.includes(breed) && !save.seenTips[`breed_${breed}`]) {
      let found = null;
      for (let r = 0; r < GRID_SIZE && !found; r++) {
        for (let c = 0; c < GRID_SIZE && !found; c++) {
          if (game.grid[r][c]?.breed === breed) found = { r, c };
        }
      }
      enqueueTutorial(`breed_${breed}`, found ? () => getGridCellRect(found.r, found.c) : null);
    }
  });

  // First appearance of obstacles/mechanics
  if (cfg.collars?.length && !cfg.leashes?.length && !save.seenTips.mech_collar) {
    const [r, c] = cfg.collars[0];
    enqueueTutorial('mech_collar', () => getGridCellRect(r, c));
  }
  if (cfg.portals?.length && !save.seenTips.mech_portal) {
    const [r, c] = cfg.portals[0].entry;
    enqueueTutorial('mech_portal', () => getGridCellRect(r, c));
  }
  if (cfg.leashes?.length && !save.seenTips.mech_leash) {
    const [r, c] = cfg.leashes[0];
    enqueueTutorial('mech_leash', () => getGridCellRect(r, c));
  }
  if (cfg.poopCount && cfg.poopStart?.length && !save.seenTips.mech_poop) {
    const [r, c] = cfg.poopStart[0];
    enqueueTutorial('mech_poop', () => getGridCellRect(r, c));
  }
  if ((cfg.mud?.length || cfg.mud2?.length) && !save.seenTips.mech_mud) {
    const [r, c] = (cfg.mud?.[0] || cfg.mud2?.[0]);
    enqueueTutorial('mech_mud', () => getGridCellRect(r, c));
  }
  if ((cfg.crates?.length || cfg.crates2?.length) && !save.seenTips.mech_crate) {
    const [r, c] = (cfg.crates?.[0] || cfg.crates2?.[0]);
    enqueueTutorial('mech_crate', () => getGridCellRect(r, c));
  }
  if (cfg.burrs?.length && !save.seenTips.mech_burr) {
    const [r, c] = cfg.burrs[0];
    enqueueTutorial('mech_burr', () => getGridCellRect(r, c));
  }
}
