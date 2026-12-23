/**
 * ============================================================
 * DAILY EVENT («ПРОГУЛКА ДНЯ»), 7-DAY CALENDAR & WIN STREAK
 * ============================================================
 */

function formatDateKey(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function getTodayKey() {
  return formatDateKey(new Date());
}

function getYesterdayKey() {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return formatDateKey(d);
}

function hashDateKey(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function formatReadableDateRu(dateKey) {
  const [y, m, d] = dateKey.split('-').map(Number);
  const months = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
  return `${d} ${months[(m - 1) % 12]} ${y}`;
}

function formatTimeUntilMidnight() {
  const now = new Date();
  const next = new Date(now);
  next.setHours(24, 0, 0, 0);
  const diff = Math.max(0, Math.floor((next - now) / 1000));
  const h = String(Math.floor(diff / 3600)).padStart(2, '0');
  const m = String(Math.floor((diff % 3600) / 60)).padStart(2, '0');
  const s = String(diff % 60).padStart(2, '0');
  return `${h}:${m}:${s}`;
}

const DAILY_EVENT_TEMPLATES = [
  {
    name: 'Грязевой кросс',
    subtitle: 'Отмой все лужи и сними ошейники!',
    moves: 25,
    breedCount: 5,
    extraBreedGoal: 18,
    stars: [2600, 4900, 7400],
    mud: [[1,2],[1,4],[2,1],[2,5],[4,1],[4,5],[5,2],[5,4]],
    mud2: [[2,3],[3,2],[3,4],[4,3]],
    collars: [[2,2],[2,4],[3,3],[4,2],[4,4],[5,3]],
    goalsBase: { mud: 16, collars: 6 }
  },
  {
    name: 'Складской переполох',
    subtitle: 'Разбей ящики с лакомством и собери стаю!',
    moves: 25,
    breedCount: 5,
    extraBreedGoal: 20,
    stars: [2700, 5100, 7600],
    crates: [[1,3],[3,1],[3,5],[5,3]],
    crates2: [[2,2],[2,4],[3,2],[3,4],[4,2],[4,4]],
    goalsBase: { crates: 10 }
  },
  {
    name: 'Репейниковая охота',
    subtitle: 'Не дай колючему репейнику захватить двор!',
    moves: 25,
    breedCount: 6,
    extraBreedGoal: 18,
    stars: [2800, 5200, 7800],
    voids: [[3,1],[3,5]],
    portals: [{ entry: [2,1], exit: [4,5], color: 'cyan' }, { entry: [2,5], exit: [4,1], color: 'orange' }],
    burrs: [[1,2],[1,4],[3,3],[4,2],[4,4],[5,3]],
    collars: [[2,2],[2,4],[5,1],[5,5]],
    goalsBase: { burrs: 6, collars: 4 }
  },
  {
    name: 'Парковый марафон',
    subtitle: 'Доведи 💩 до пакетика через телепорты!',
    moves: 26,
    breedCount: 6,
    extraBreedGoal: 0,
    stars: [2800, 5300, 8000],
    voids: [[3,1],[3,2],[3,4],[3,5]],
    portals: [{ entry: [2,2], exit: [4,4], color: 'cyan' }, { entry: [2,4], exit: [4,2], color: 'orange' }],
    poopCount: 3,
    poopStart: [[0,2],[0,4]],
    exitCols: [2,3,4],
    leashes: [[4,2],[4,3],[4,4],[5,3]],
    collars: [[2,1],[2,5]],
    goalsBase: { poops: 3, leashes: 4, collars: 6 }
  },
  {
    name: 'Двойная привязь дня',
    subtitle: 'Освободи собак с поводков и смой лужи!',
    moves: 26,
    breedCount: 6,
    extraBreedGoal: 0,
    stars: [2900, 5400, 8100],
    mud: [[1,2],[1,4],[2,1],[2,5],[3,1],[3,5],[4,1],[4,5],[5,2],[5,4]],
    mud2: [[2,3],[3,3],[4,3]],
    leashes: [[2,2],[2,4],[3,2],[3,4],[4,2],[4,4]],
    goalsBase: { mud: 16, leashes: 6, collars: 6 }
  },
  {
    name: 'Тайник за забором',
    subtitle: 'Ящики и репейник по обе стороны порталов!',
    moves: 26,
    breedCount: 6,
    extraBreedGoal: 0,
    stars: [3000, 5600, 8400],
    voids: [[2,1],[2,5]],
    portals: [{ entry: [1,1], exit: [3,1], color: 'cyan' }, { entry: [1,5], exit: [3,5], color: 'orange' }],
    burrs: [[1,3],[3,2],[3,4],[4,3],[5,2],[5,4]],
    crates: [[2,2],[2,4],[4,1],[4,5]],
    crates2: [[3,3],[5,1],[5,3],[5,5]],
    goalsBase: { burrs: 6, crates: 8 }
  },
  {
    name: 'Супер-прогулка дня',
    subtitle: 'Уборка, лужи и ящики — испытание для чемпиона!',
    moves: 27,
    breedCount: 6,
    extraBreedGoal: 0,
    stars: [3100, 5800, 8600],
    poopCount: 3,
    poopStart: [[0,1],[0,3],[0,5]],
    exitCols: [1,2,3,4,5],
    crates: [[2,2],[2,4],[4,1],[4,5]],
    crates2: [[3,2],[3,4],[5,2],[5,4]],
    mud: [[1,1],[1,3],[1,5],[3,1],[3,3],[3,5],[4,2],[4,3],[4,4],[5,1],[5,3],[5,5]],
    goalsBase: { poops: 3, crates: 8, mud: 12 }
  }
];

function getDailyEventConfig(dateKey = getTodayKey()) {
  const seed = hashDateKey(`gav_daily_${dateKey}`);
  const rng = mulberry32(seed);
  const tpl = DAILY_EVENT_TEMPLATES[Math.floor(rng() * DAILY_EVENT_TEMPLATES.length)];

  // Deterministic breed shuffle for today
  const pool = ALL_BREED_KEYS.slice();
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  const breeds = pool.slice(0, tpl.breedCount);
  const goals = Object.assign({}, tpl.goalsBase);
  if (tpl.extraBreedGoal && Object.keys(goals).length < 3) {
    goals[breeds[0]] = tpl.extraBreedGoal;
  }

  const rewardBoosters = ['bite', 'bomb', 'paw', 'moves'];
  const rewardBooster = rewardBoosters[Math.floor(rng() * rewardBoosters.length)];

  return {
    id: 0,
    ch: 0,
    isDaily: true,
    dateKey,
    name: tpl.name,
    subtitle: tpl.subtitle,
    moves: tpl.moves,
    breeds,
    goals,
    stars: tpl.stars.slice(),
    voids: tpl.voids ? tpl.voids.map(p => p.slice()) : undefined,
    portals: tpl.portals ? tpl.portals.map(p => ({ entry: p.entry.slice(), exit: p.exit.slice(), color: p.color })) : undefined,
    collars: tpl.collars ? tpl.collars.map(p => p.slice()) : undefined,
    leashes: tpl.leashes ? tpl.leashes.map(p => p.slice()) : undefined,
    poopCount: tpl.poopCount || 0,
    poopStart: tpl.poopStart ? tpl.poopStart.map(p => p.slice()) : undefined,
    exitCols: tpl.exitCols ? tpl.exitCols.slice() : undefined,
    mud: tpl.mud ? tpl.mud.map(p => p.slice()) : undefined,
    mud2: tpl.mud2 ? tpl.mud2.map(p => p.slice()) : undefined,
    crates: tpl.crates ? tpl.crates.map(p => p.slice()) : undefined,
    crates2: tpl.crates2 ? tpl.crates2.map(p => p.slice()) : undefined,
    burrs: tpl.burrs ? tpl.burrs.map(p => p.slice()) : undefined,
    rewardCoins: 150,
    rewardBooster
  };
}

function isDailyEventCompleted(dateKey = getTodayKey()) {
  return (save.daily?.completed?.[dateKey] || 0) > 0;
}

function completeDailyEvent(stars, dateKey = getTodayKey()) {
  if (!save.daily) save.daily = { completed: {}, eventStreak: 0, lastEventDate: null, loginDay: 0, lastLoginDate: null };
  const prevStars = save.daily.completed[dateKey] || 0;
  const alreadyDone = prevStars > 0;
  const cfg = getDailyEventConfig(dateKey);

  if (stars > prevStars) save.daily.completed[dateKey] = stars;

  let coins = 0;
  let boosterName = null;
  let streakBonus = false;

  if (!alreadyDone) {
    const yesterday = getYesterdayKey();
    save.daily.eventStreak = save.daily.lastEventDate === yesterday
      ? (save.daily.eventStreak || 0) + 1
      : 1;
    save.daily.lastEventDate = dateKey;

    coins = cfg.rewardCoins + (stars === 3 ? 100 : stars === 2 ? 50 : 0);
    save.coins = (save.coins || 0) + coins;
    save.boosters[cfg.rewardBooster] = (save.boosters[cfg.rewardBooster] || 0) + 1;
    boosterName = BOOSTER_CATALOG[cfg.rewardBooster]?.short || cfg.rewardBooster;

    if (save.daily.eventStreak > 0 && save.daily.eventStreak % 3 === 0) {
      streakBonus = true;
      save.coins += 100;
      coins += 100;
      save.boosters.bomb = (save.boosters.bomb || 0) + 1;
    }
    trackQuestProgress('daily_won', 1);
  } else {
    coins = 25;
    save.coins = (save.coins || 0) + coins;
  }

  persistSave();
  if (typeof updateEconomyUI === 'function') updateEconomyUI();
  return { coins, boosterName, alreadyDone, streak: save.daily.eventStreak || 1, streakBonus };
}

/**
 * 7-DAY LOGIN CALENDAR («КАЛЕНДАРЬ ЛАКОМСТВ»)
 */
const LOGIN_CALENDAR_REWARDS = [
  { day: 1, coins: 80,  booster: null,    qty: 0, label: '+80 🪙' },
  { day: 2, coins: 50,  booster: 'bite',  qty: 1, label: 'Зубы + 50 🪙' },
  { day: 3, coins: 70,  booster: 'paw',   qty: 1, label: 'Лапка + 70 🪙' },
  { day: 4, coins: 140, booster: null,    qty: 0, label: '+140 🪙' },
  { day: 5, coins: 80,  booster: 'bomb',  qty: 1, label: 'Бомба + 80 🪙' },
  { day: 6, coins: 100, booster: 'moves', qty: 1, label: '+5 ходов + 100 🪙' },
  { day: 7, coins: 250, booster: 'bomb',  qty: 1, extraBooster: 'paw', label: 'СУПЕРПРИЗ!' }
];

function canClaimLoginReward() {
  return save.daily?.lastLoginDate !== getTodayKey();
}

function getNextLoginDayIndex() {
  const claimed = save.daily?.loginDay || 0;
  return claimed % 7; // 0..6
}

function claimLoginReward() {
  if (!canClaimLoginReward()) return false;
  const idx = getNextLoginDayIndex();
  const reward = LOGIN_CALENDAR_REWARDS[idx];
  save.coins = (save.coins || 0) + reward.coins;
  if (reward.booster && reward.qty > 0) {
    save.boosters[reward.booster] = (save.boosters[reward.booster] || 0) + reward.qty;
  }
  if (reward.extraBooster) {
    save.boosters[reward.extraBooster] = (save.boosters[reward.extraBooster] || 0) + 1;
  }
  save.daily.loginDay = idx + 1;
  save.daily.lastLoginDate = getTodayKey();
  persistSave();

  audio.sfxBuy();
  haptic('success');
  if (typeof updateEconomyUI === 'function') updateEconomyUI();
  if (typeof updateMenuUI === 'function') updateMenuUI();
  renderDailyModal();
  return true;
}

function getDailyActionableCount() {
  let n = 0;
  if (canClaimLoginReward()) n++;
  if (!isDailyEventCompleted()) n++;
  return n;
}

let dailyModalTab = 'event';
let dailyCountdownTimer = null;

function openDailyModal(tab = null) {
  if (typeof cancelActiveBooster === 'function') cancelActiveBooster();
  if (tab) dailyModalTab = tab;
  else dailyModalTab = canClaimLoginReward() ? 'calendar' : 'event';
  renderDailyModal();
  document.getElementById('modal-daily').classList.add('show');
  audio.sfxSelect();

  if (dailyCountdownTimer) clearInterval(dailyCountdownTimer);
  dailyCountdownTimer = setInterval(() => {
    const cd = document.getElementById('daily-countdown');
    if (cd) cd.textContent = formatTimeUntilMidnight();
  }, 1000);
}

function closeDailyModal() {
  document.getElementById('modal-daily').classList.remove('show');
  if (dailyCountdownTimer) { clearInterval(dailyCountdownTimer); dailyCountdownTimer = null; }
  if (typeof updateMenuUI === 'function') updateMenuUI();
}

function renderDailyModal() {
  const today = getTodayKey();
  const cfg = getDailyEventConfig(today);
  const doneStars = save.daily?.completed?.[today] || 0;
  const eventStreak = save.daily?.eventStreak || 0;
  const canClaimGift = canClaimLoginReward();

  // Tabs active state
  document.querySelectorAll('.daily-tab-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.dtab === dailyModalTab);
  });
  const giftDot = document.getElementById('daily-gift-tab-dot');
  if (giftDot) giftDot.classList.toggle('show', canClaimGift);

  const eventPane = document.getElementById('daily-pane-event');
  const calPane = document.getElementById('daily-pane-calendar');
  if (eventPane) eventPane.style.display = dailyModalTab === 'event' ? 'block' : 'none';
  if (calPane) calPane.style.display = dailyModalTab === 'calendar' ? 'block' : 'none';

  // Render Event Pane
  const eventWrap = document.getElementById('daily-event-card');
  if (eventWrap) {
    const tags = [];
    if (cfg.mud?.length || cfg.mud2?.length) tags.push('<span class="mech-tag mud">Лужи 💧</span>');
    if (cfg.crates?.length || cfg.crates2?.length) tags.push('<span class="mech-tag crate">Ящики 📦</span>');
    if (cfg.burrs?.length) tags.push('<span class="mech-tag burr">Репейник 🌿</span>');
    if (cfg.collars?.length) tags.push('<span class="mech-tag collar">Ошейник</span>');
    if (cfg.leashes?.length) tags.push('<span class="mech-tag leash">Поводок</span>');
    if (cfg.portals?.length) tags.push('<span class="mech-tag portal">Телепорт</span>');
    if (cfg.poopCount) tags.push('<span class="mech-tag poop">Уборка 💩</span>');

    const bInfo = BOOSTER_CATALOG[cfg.rewardBooster];
    const goalsHtml = Object.entries(cfg.goals).map(([gKey, target]) => {
      const meta = typeof getGoalMeta === 'function' ? getGoalMeta(gKey) : { bg: '#e2e8f0', svg: '' };
      return `<div class="daily-goal-chip"><div class="target-icon-box" style="background:${meta.bg};width:26px;height:26px">${meta.svg}</div><span>×${target}</span></div>`;
    }).join('');

    const nextMilestone = 3 - (eventStreak % 3);
    eventWrap.innerHTML = `
      <div class="daily-date-row">
        <span class="daily-date-pill">📅 ${formatReadableDateRu(today)}</span>
        <span class="daily-timer-pill">⏳ <span id="daily-countdown">${formatTimeUntilMidnight()}</span></span>
      </div>
      <div class="daily-event-title">${cfg.name}</div>
      <div class="daily-event-sub">${cfg.subtitle}</div>
      <div class="daily-tags-row">${tags.join('')}</div>
      <div class="daily-goals-preview">${goalsHtml}</div>
      <div class="daily-meta-strip">
        <span>🎯 ${cfg.moves} ходов • ${cfg.breeds.length} пород</span>
        <span>🔥 Серия дней: <strong>${eventStreak}</strong></span>
      </div>
      <div class="daily-reward-box">
        <div class="daily-reward-lbl">${doneStars > 0 ? '✅ Сегодняшний сундук получен!' : '🎁 Сундук события дня:'}</div>
        <div class="daily-reward-vals">
          <span>+${cfg.rewardCoins}–${cfg.rewardCoins + 100} 🪙</span>
          <span>+1 ${bInfo ? `${bInfo.short}` : 'бустер'}</span>
        </div>
        <div class="daily-streak-hint">Ещё ${nextMilestone} дн. подряд → бонус 💣 Альфа-бомба + 100 🪙!</div>
      </div>
      ${doneStars > 0 ? `<div class="daily-done-stars">${[1,2,3].map(i => `<span class="lvl-star ${i <= doneStars ? 'earned' : ''}">${STAR_SVG}</span>`).join('')}</div>` : ''}
      <button id="btn-start-daily-event" class="btn-emerald" style="font-size:16px;padding:12px;margin-top:8px">
        ${doneStars > 0 ? '🔄 Сыграть ещё раз' : '🐾 Начать прогулку дня!'}
      </button>`;

    document.getElementById('btn-start-daily-event').addEventListener('click', () => startDailyEvent());
  }

  // Render 7-Day Login Calendar Pane
  const calGrid = document.getElementById('daily-calendar-grid');
  if (calGrid) {
    calGrid.innerHTML = '';
    const claimedInCycle = save.daily?.loginDay || 0;
    const activeIdx = getNextLoginDayIndex();
    const todayClaimed = !canClaimGift;

    LOGIN_CALENDAR_REWARDS.forEach((item, idx) => {
      const isDone = todayClaimed ? idx < ((claimedInCycle - 1) % 7 + 1) : idx < (claimedInCycle % 7);
      const isCurrent = !todayClaimed && idx === activeIdx;
      const bIcon = item.booster ? (item.booster === 'bite' ? '🦷' : BOOSTER_CATALOG[item.booster].icon) : '🪙';
      const extraIcon = item.extraBooster ? ` + ${BOOSTER_CATALOG[item.extraBooster].icon}` : '';

      const cell = document.createElement('div');
      cell.className = `cal-day-card ${item.day === 7 ? 'day-7' : ''} ${isDone ? 'claimed' : ''} ${isCurrent ? 'ready' : ''}`;
      cell.innerHTML = `
        <div class="cal-day-num">День ${item.day}</div>
        <div class="cal-day-ico">${bIcon}${extraIcon}</div>
        <div class="cal-day-lbl">${item.label}</div>
        ${isDone ? '<div class="cal-day-check">✓</div>' : ''}`;
      if (isCurrent) {
        cell.addEventListener('click', () => claimLoginReward());
      }
      calGrid.appendChild(cell);
    });

    const claimBtn = document.getElementById('btn-claim-login-gift');
    if (claimBtn) {
      if (canClaimGift) {
        claimBtn.disabled = false;
        claimBtn.className = 'btn-emerald';
        claimBtn.style.cssText = 'font-size:15.5px;padding:11px;margin-top:8px';
        claimBtn.textContent = `🎁 Забрать подарок (День ${activeIdx + 1})!`;
      } else {
        claimBtn.disabled = true;
        claimBtn.className = 'btn-white-3d';
        claimBtn.style.cssText = 'opacity:0.65;margin-top:8px';
        claimBtn.textContent = '✓ Подарок за сегодня получен! Заходи завтра';
      }
    }
  }
}

function bindDailyModalControls() {
  document.querySelectorAll('.daily-tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      dailyModalTab = btn.dataset.dtab;
      audio.sfxSelect();
      renderDailyModal();
    });
  });
  const claimBtn = document.getElementById('btn-claim-login-gift');
  if (claimBtn) {
    claimBtn.addEventListener('click', () => claimLoginReward());
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bindDailyModalControls);
} else {
  bindDailyModalControls();
}
