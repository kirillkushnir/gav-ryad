/**
 * ============================================================
 * ECONOMY: ГАВ-МОНЕТЫ, БУСТЕРЫ, МАГАЗИН И ЗАДАНИЯ
 * ============================================================
 */
const BOOSTER_CATALOG = {
  bite: {
    id: 'bite',
    icon: DOG_FANGS_SVG,
    name: 'Зубы (Кусь!)',
    short: 'Зубы',
    desc: 'Укусом убирает 1 любую собаку или перегрызает 1 слой ошейника/поводка без траты хода.',
    price: 60,
    targeted: true
  },
  bomb: {
    id: 'bomb',
    icon: '💣',
    name: 'Альфа-бомба',
    short: 'Бомба',
    desc: 'Взрывает квадрат 3×3 вокруг выбранной клетки без траты хода.',
    price: 90,
    targeted: true
  },
  paw: {
    id: 'paw',
    icon: '🐾',
    name: 'Лапка',
    short: 'Лапка',
    desc: 'Меняет местами любые 2 свободных блока на поле (как захочешь!) без траты хода.',
    price: 70,
    targeted: true
  },
  moves: {
    id: 'moves',
    icon: '⏱️',
    name: '+5 ходов',
    short: '+5 ходов',
    desc: 'Добавляет +5 дополнительных ходов в текущем уровне.',
    price: 80,
    targeted: false
  }
};
const BOOSTER_ORDER = ['bite', 'bomb', 'paw', 'moves'];

const QUEST_DEFS = [
  {
    id: 'dogs_collected',
    icon: '🐶',
    metric: 'dogs_collected',
    titleFn: (goal) => `Собери ${goal} собак`,
    tiers: [
      { goal: 35,  booster: 'bite',  qty: 1, coins: 30 },
      { goal: 100, booster: 'paw',   qty: 1, coins: 50 },
      { goal: 220, booster: 'bomb',  qty: 1, coins: 80 },
      { goal: 400, booster: 'moves', qty: 1, coins: 110 }
    ],
    repeatStep: 200,
    repeatRewards: ['bite', 'paw', 'bomb', 'moves']
  },
  {
    id: 'levels_won',
    icon: '🏆',
    metric: 'levels_won',
    titleFn: (goal) => `Пройди ${goal} ур.`,
    tiers: [
      { goal: 1,  booster: 'bite',  qty: 1, coins: 40 },
      { goal: 3,  booster: 'paw',   qty: 1, coins: 65 },
      { goal: 7,  booster: 'bomb',  qty: 2, coins: 100 },
      { goal: 14, booster: 'moves', qty: 2, coins: 140 }
    ],
    repeatStep: 5,
    repeatRewards: ['bomb', 'moves', 'bite', 'paw']
  },
  {
    id: 'stars_earned',
    icon: '⭐',
    metric: 'stars_earned',
    titleFn: (goal) => `Набери ${goal} звёзд`,
    tiers: [
      { goal: 3,  booster: 'paw',   qty: 1, coins: 40 },
      { goal: 9,  booster: 'bomb',  qty: 1, coins: 70 },
      { goal: 18, booster: 'moves', qty: 2, coins: 100 },
      { goal: 35, booster: 'bomb',  qty: 2, coins: 150 }
    ],
    repeatStep: 15,
    repeatRewards: ['moves', 'bomb', 'bite', 'paw']
  },
  {
    id: 'alphas_created',
    icon: '⚡',
    metric: 'alphas_created',
    titleFn: (goal) => `Создай ${goal} Альфа-собак`,
    tiers: [
      { goal: 3,  booster: 'paw',  qty: 1, coins: 35 },
      { goal: 10, booster: 'bite', qty: 2, coins: 65 },
      { goal: 25, booster: 'bomb', qty: 2, coins: 100 }
    ],
    repeatStep: 15,
    repeatRewards: ['bite', 'bomb', 'paw', 'moves']
  },
  {
    id: 'combos_made',
    icon: '🔥',
    metric: 'combos_made',
    titleFn: (goal) => `Сделай ${goal} мега-комбо`,
    tiers: [
      { goal: 1,  booster: 'bomb',  qty: 1, coins: 50 },
      { goal: 4,  booster: 'paw',   qty: 2, coins: 85 },
      { goal: 10, booster: 'bomb',  qty: 2, coins: 120 }
    ],
    repeatStep: 6,
    repeatRewards: ['bomb', 'moves', 'bite', 'paw']
  },
  {
    id: 'locks_broken',
    icon: '🔴',
    metric: 'locks_broken',
    titleFn: (goal) => `Сними ${goal} ошейников/поводков`,
    tiers: [
      { goal: 5,  booster: 'bite',  qty: 2, coins: 50 },
      { goal: 18, booster: 'bomb',  qty: 1, coins: 80 },
      { goal: 40, booster: 'moves', qty: 2, coins: 120 }
    ],
    repeatStep: 25,
    repeatRewards: ['bite', 'bomb', 'moves', 'paw']
  },
  {
    id: 'poops_cleaned',
    icon: '🛍️',
    metric: 'poops_cleaned',
    titleFn: (goal) => `Убери ${goal} в пакетик`,
    tiers: [
      { goal: 2, booster: 'paw',  qty: 1, coins: 60 },
      { goal: 6, booster: 'bomb', qty: 2, coins: 100 }
    ],
    repeatStep: 4,
    repeatRewards: ['paw', 'bomb', 'bite', 'moves']
  },
  {
    id: 'boosters_used',
    icon: '🎒',
    metric: 'boosters_used',
    titleFn: (goal) => `Примени ${goal} бустера`,
    tiers: [
      { goal: 2,  booster: 'bite', qty: 1, coins: 45 },
      { goal: 6,  booster: 'paw',  qty: 2, coins: 75 },
      { goal: 14, booster: 'bomb', qty: 2, coins: 110 }
    ],
    repeatStep: 8,
    repeatRewards: ['paw', 'bite', 'bomb', 'moves']
  },
  {
    id: 'mud_cleaned',
    icon: '💧',
    metric: 'mud_cleaned',
    titleFn: (goal) => `Отмой ${goal} луж`,
    tiers: [
      { goal: 12, booster: 'paw',  qty: 1, coins: 55 },
      { goal: 35, booster: 'bomb', qty: 1, coins: 90 },
      { goal: 75, booster: 'moves', qty: 2, coins: 130 }
    ],
    repeatStep: 40,
    repeatRewards: ['paw', 'bomb', 'bite', 'moves']
  },
  {
    id: 'crates_broken',
    icon: '📦',
    metric: 'crates_broken',
    titleFn: (goal) => `Разбей ${goal} ящиков`,
    tiers: [
      { goal: 8,  booster: 'bite', qty: 1, coins: 55 },
      { goal: 24, booster: 'bomb', qty: 2, coins: 95 },
      { goal: 50, booster: 'paw',  qty: 2, coins: 140 }
    ],
    repeatStep: 30,
    repeatRewards: ['bomb', 'bite', 'paw', 'moves']
  },
  {
    id: 'burrs_cleared',
    icon: '🌿',
    metric: 'burrs_cleared',
    titleFn: (goal) => `Вырви ${goal} репейников`,
    tiers: [
      { goal: 6,  booster: 'bite',  qty: 2, coins: 65 },
      { goal: 18, booster: 'bomb',  qty: 2, coins: 110 },
      { goal: 36, booster: 'moves', qty: 2, coins: 150 }
    ],
    repeatStep: 20,
    repeatRewards: ['bite', 'bomb', 'moves', 'paw']
  },
  {
    id: 'daily_won',
    icon: '📅',
    metric: 'daily_won',
    titleFn: (goal) => `Пройди ${goal} событий дня`,
    tiers: [
      { goal: 1, booster: 'paw',  qty: 1, coins: 70 },
      { goal: 3, booster: 'bomb', qty: 2, coins: 120 },
      { goal: 7, booster: 'moves', qty: 2, coins: 200 }
    ],
    repeatStep: 4,
    repeatRewards: ['bomb', 'paw', 'moves', 'bite']
  }
];

let questNotifiedSet = new Set();

function getQuestMetricValue(metric) {
  if (metric === 'stars_earned') {
    return Object.values(save.stars).reduce((a, b) => a + b, 0);
  }
  if (metric === 'levels_won') {
    const passedByUnlock = Math.max(0, (save.maxUnlocked || 1) - 1);
    return Math.max(save.quests.stats.levels_won || 0, passedByUnlock);
  }
  return save.quests.stats[metric] || 0;
}

function getActiveQuestSpec(qDef) {
  const tierIdx = save.quests.claimedTier[qDef.id] || 0;
  if (tierIdx < qDef.tiers.length) {
    const t = qDef.tiers[tierIdx];
    return { tierIdx, goal: t.goal, booster: t.booster, qty: t.qty, coins: t.coins };
  }
  const last = qDef.tiers[qDef.tiers.length - 1];
  const extra = tierIdx - qDef.tiers.length + 1;
  const bKey = qDef.repeatRewards[(extra - 1) % qDef.repeatRewards.length];
  return {
    tierIdx,
    goal: last.goal + extra * qDef.repeatStep,
    booster: bKey,
    qty: 1,
    coins: 70
  };
}

function getClaimableQuestsCount() {
  let count = 0;
  for (const qDef of QUEST_DEFS) {
    const spec = getActiveQuestSpec(qDef);
    if (getQuestMetricValue(qDef.metric) >= spec.goal) count++;
  }
  return count;
}

function trackQuestProgress(metric, delta = 1) {
  if (!delta || delta <= 0) return;
  if (metric !== 'stars_earned') {
    save.quests.stats[metric] = (save.quests.stats[metric] || 0) + delta;
  }
  persistSave();

  // Check if any quest just became ready during gameplay
  for (const qDef of QUEST_DEFS) {
    if (qDef.metric !== metric) continue;
    const spec = getActiveQuestSpec(qDef);
    const val = getQuestMetricValue(qDef.metric);
    const notifKey = `${qDef.id}_${spec.tierIdx}`;
    if (val >= spec.goal && !questNotifiedSet.has(notifKey)) {
      questNotifiedSet.add(notifKey);
      if (typeof game !== 'undefined' && game.isPlaying && typeof showToast === 'function') {
        const b = BOOSTER_CATALOG[spec.booster];
showToast(`🎯 Задание выполнено! Награда: «${b.name}»`, 2200);      }
    }
  }
  updateEconomyUI();
}

function awardLevelCoins(levelId, starsEarned, prevStars) {
  const firstTable = [0, 40, 75, 120];
  const replayTable = [0, 15, 25, 40];
  let earned = 0;
  if (prevStars === 0) {
    earned = firstTable[starsEarned] || 40;
  } else {
    earned = replayTable[starsEarned] || 15;
    if (starsEarned > prevStars) {
      earned += (firstTable[starsEarned] - firstTable[prevStars]);
    }
  }
  save.coins = (save.coins || 0) + earned;
  persistSave();
  updateEconomyUI();
  return earned;
}

function buyBooster(boosterId) {
  const b = BOOSTER_CATALOG[boosterId];
  if (!b) return false;
  if ((save.coins || 0) < b.price) {
    audio.sfxInvalid();
    haptic('error');
    if (typeof showToast === 'function' && game.isPlaying) {
      showToast('Не хватает монет! Проходи уровни и задания.', 1600);
    }
    return false;
  }
  save.coins -= b.price;
  save.boosters[boosterId] = (save.boosters[boosterId] || 0) + 1;
  persistSave();
  audio.sfxBuy();
  haptic('success');
  updateEconomyUI();
  renderShopModal();
  renderBoosterBar();
  return true;
}

function claimQuest(questId) {
  const qDef = QUEST_DEFS.find(q => q.id === questId);
  if (!qDef) return;
  const spec = getActiveQuestSpec(qDef);
  const val = getQuestMetricValue(qDef.metric);
  if (val < spec.goal) return;

  save.quests.claimedTier[qDef.id] = spec.tierIdx + 1;
  save.boosters[spec.booster] = (save.boosters[spec.booster] || 0) + spec.qty;
  save.coins = (save.coins || 0) + spec.coins;
  persistSave();

  audio.sfxCoin();
  haptic('success');
  updateEconomyUI();
  renderQuestsModal();
  renderBoosterBar();
}

function updateEconomyUI() {
  const coinsStr = (save.coins || 0).toLocaleString('ru-RU');
  const menuCoins = document.getElementById('stat-coins');
  if (menuCoins) menuCoins.textContent = coinsStr;

  const shopCoins = document.getElementById('shop-coins-val');
  if (shopCoins) shopCoins.textContent = coinsStr;

  const questCoins = document.getElementById('quests-coins-val');
  if (questCoins) questCoins.textContent = coinsStr;

  const claimable = getClaimableQuestsCount();
  const badge = document.getElementById('quests-badge');
  if (badge) {
    badge.textContent = claimable > 0 ? String(claimable) : '';
    badge.classList.toggle('show', claimable > 0);
  }

  const pauseBadge = document.getElementById('pause-quests-badge');
  if (pauseBadge) {
    pauseBadge.textContent = claimable > 0 ? String(claimable) : '';
    pauseBadge.classList.toggle('show', claimable > 0);
  }
}

function renderShopModal(highlightId = null) {
  updateEconomyUI();
  const list = document.getElementById('shop-list');
  if (!list) return;
  list.innerHTML = '';

  BOOSTER_ORDER.forEach(id => {
    const b = BOOSTER_CATALOG[id];
    const owned = save.boosters[id] || 0;
    const canAfford = (save.coins || 0) >= b.price;

    const card = document.createElement('div');
    card.className = `shop-item ${highlightId === id ? 'highlight' : ''}`;
    card.innerHTML = `
      <div class="shop-item-icon">${b.icon}</div>
      <div class="shop-item-info">
        <div class="shop-item-title-row">
          <span class="shop-item-name">${b.name}</span>
          <span class="shop-owned-pill">Есть: ${owned}</span>
        </div>
        <div class="shop-item-desc">${b.desc}</div>
      </div>
      <button class="shop-buy-btn ${canAfford ? '' : 'disabled'}" data-buy="${id}">
        <span class="coin-inline">${COIN_SVG}</span>
        <span>${b.price}</span>
      </button>`;

    card.querySelector('.shop-buy-btn').addEventListener('click', () => buyBooster(id));
    list.appendChild(card);
  });
}

function renderQuestsModal() {
  updateEconomyUI();
  const list = document.getElementById('quests-list');
  if (!list) return;
  list.innerHTML = '';

  const items = QUEST_DEFS.map(qDef => {
    const spec = getActiveQuestSpec(qDef);
    const val = getQuestMetricValue(qDef.metric);
    const ready = val >= spec.goal;
    return { qDef, spec, val, ready };
  });

  // Sort: ready-to-claim quests first!
  items.sort((a, b) => Number(b.ready) - Number(a.ready));

  items.forEach(({ qDef, spec, val, ready }) => {
    const b = BOOSTER_CATALOG[spec.booster];
    const pct = Math.min(100, Math.round((val / spec.goal) * 100));
    const shownVal = Math.min(val, spec.goal);

    const card = document.createElement('div');
    card.className = `quest-item ${ready ? 'ready' : ''}`;
    card.innerHTML = `
      <div class="quest-item-top">
        <div class="quest-icon">${qDef.icon}</div>
        <div class="quest-info">
          <div class="quest-title">${qDef.titleFn(spec.goal)}</div>
          <div class="quest-bar"><div class="quest-bar-fill" style="width:${pct}%"></div></div>
          <div class="quest-meta">
            <span>${shownVal} / ${spec.goal}</span>
            <span class="quest-rewards">Награда: <strong>${b.icon} ×${spec.qty}</strong> и <strong>+${spec.coins} 🪙</strong></span>
          </div>
        </div>
      </div>
      ${ready ? `<button class="quest-claim-btn" data-claim="${qDef.id}">🎁 Забрать награду!</button>` : ''}`;

    const btn = card.querySelector('.quest-claim-btn');
    if (btn) btn.addEventListener('click', () => claimQuest(qDef.id));
    list.appendChild(card);
  });
}

function renderBoosterBar() {
  const bar = document.getElementById('booster-bar');
  if (!bar) return;
  bar.innerHTML = '';

  BOOSTER_ORDER.forEach(id => {
    const b = BOOSTER_CATALOG[id];
    const count = save.boosters[id] || 0;
    const isActive = typeof game !== 'undefined' && game.activeBooster === id;

    const btn = document.createElement('button');
    btn.className = `booster-btn glossy-pill ${isActive ? 'active' : ''} ${count === 0 ? 'empty' : ''}`;
    btn.dataset.booster = id;
    btn.innerHTML = `
      <span class="booster-icon">${b.icon}</span>
      <span class="booster-name">${b.short}</span>
      <span class="booster-count ${count === 0 ? 'buy-plus' : ''}">${count > 0 ? count : '+'}</span>`;
    btn.addEventListener('click', () => onBoosterClick(id));
    bar.appendChild(btn);
  });
}

function openShopModal(highlightId = null) {
  if (typeof cancelActiveBooster === 'function') cancelActiveBooster();
  renderShopModal(highlightId);
  document.getElementById('modal-shop').classList.add('show');
  audio.sfxSelect();
}

function closeShopModal() {
  document.getElementById('modal-shop').classList.remove('show');
  renderBoosterBar();
}

function openQuestsModal() {
  if (typeof cancelActiveBooster === 'function') cancelActiveBooster();
  renderQuestsModal();
  document.getElementById('modal-quests').classList.add('show');
  audio.sfxSelect();
}

function closeQuestsModal() {
  document.getElementById('modal-quests').classList.remove('show');
  renderBoosterBar();
}
