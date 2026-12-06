import './style.css';
import {
  getInfoHtml,
  getRankName,
  InfoTab,
  RaceMode,
  TRANSLATIONS
} from './i18n';
import {
  loadSave,
  persistSave,
  SaveData,
  SEASON_TIERS,
  SUPERCARS,
  TUNING_DEFS
} from './storage';
import { audio } from './audio';
import { ApexDragGame, DragHudState, DragRunStats } from './game';
import { downloadShareCard, generateShareCard, shareOrCopyChallenge } from './shareCard';
import { monetization } from './services/monetization';

const $ = <T extends Element = HTMLElement>(id: string): T =>
  document.getElementById(id) as unknown as T;

const canvas = $<HTMLCanvasElement>('gameCanvas');
const hud = $<HTMLElement>('hud');
const menuOverlay = $<HTMLElement>('menuOverlay');
const pauseOverlay = $<HTMLElement>('pauseOverlay');
const finishOverlay = $<HTMLElement>('finishOverlay');
const garageModal = $<HTMLElement>('garageModal');
const seasonModal = $<HTMLElement>('seasonModal');
const leadersModal = $<HTMLElement>('leadersModal');
const infoModal = $<HTMLElement>('infoModal');
const toastBanner = $<HTMLElement>('toastBanner');

const hudCarName = $<HTMLElement>('hudCarName');
const hudModeBadge = $<HTMLElement>('hudModeBadge');
const hudFinishLabel = $<HTMLElement>('hudFinishLabel');
const hudPlayerDot = $<HTMLElement>('hudPlayerDot');
const hudRivalDot = $<HTMLElement>('hudRivalDot');
const hudEt = $<HTMLElement>('hudEt');
const hudRt = $<HTMLElement>('hudRt');
const hudZeroHundred = $<HTMLElement>('hudZeroHundred');
const hudGear = $<HTMLElement>('hudGear');
const hudSpeed = $<HTMLElement>('hudSpeed');
const hudBoost = $<HTMLElement>('hudBoost');
const boostBarFill = $<HTMLElement>('boostBarFill');
const tachoNeedle = $<SVGGElement>('tachoNeedle');
const shiftLedEls = Array.from(document.querySelectorAll<HTMLElement>('#shiftLeds .led'));

const inputDriverName = $<HTMLInputElement>('inputDriverName');
const challengeBanner = $<HTMLElement>('challengeBanner');

let save: SaveData = loadSave();
let currentMode: RaceMode = 'quarter';
let lastRunStats: DragRunStats | null = null;
let paused = false;
let toastTimer: number | null = null;

function showToast(msg: string): void {
  toastBanner.textContent = msg;
  toastBanner.classList.remove('hidden');
  if (toastTimer !== null) window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => {
    toastBanner.classList.add('hidden');
  }, 1600);
}

function getCarDef(id: string) {
  return SUPERCARS.find((c) => c.id === id) || SUPERCARS[0];
}

function getTunedSpecs(carId: string) {
  const car = getCarDef(carId);
  const hp = Math.round(car.baseHp * (1 + save.tuning.ecu * 0.12) + save.tuning.turbo * 35);
  const torque = Math.round(car.baseTorqueNm * (1 + save.tuning.ecu * 0.12));
  const boost = +(car.maxBoostBar + save.tuning.turbo * 0.25).toFixed(2);
  return { car, hp, torque, boost };
}

function syncTranslations(): void {
  const t = TRANSLATIONS[save.lang];
  document.documentElement.lang = save.lang;

  $<HTMLElement>('lblStudioTag').textContent = t.studioTag;
  $<HTMLElement>('lblSubtitle').textContent = t.subtitle;
  $<HTMLElement>('btnPlayQuarter').textContent = `🚦 ${t.playQuarter}`;
  $<HTMLElement>('btnPlayHalf').textContent = `🔥 ${t.playHalf}`;
  $<HTMLElement>('btnGarage').textContent = `🔧 ${t.garage}`;
  $<HTMLElement>('btnSeason').textContent = `🎖 ${t.seasonPass}`;
  $<HTMLElement>('btnLeaders').textContent = `🏆 ${t.leaders}`;
  $<HTMLElement>('btnHowTo').textContent = t.howToPlay;
  $<HTMLElement>('btnPrivacy').textContent = t.privacy;
  $<HTMLElement>('btnLegal').textContent = t.legal;

  $<HTMLElement>('lblBestEtTitle').textContent = t.bestEt;
  $<HTMLElement>('lblBestZeroTitle').textContent = t.bestZeroHundred;
  $<HTMLElement>('lblCreditsTitle').textContent = t.credits;
  $<HTMLElement>('lblGearUp').textContent = t.gearUp;
  $<HTMLElement>('lblGearDown').textContent = t.gearDown;
  $<HTMLElement>('lblBrake').textContent = t.brake;
  $<HTMLElement>('lblThrottle').textContent = t.throttle;

  $<HTMLElement>('lblGarageTitle').textContent = t.garageTitle;
  $<HTMLElement>('lblSeasonTitle').textContent = t.seasonTitle;
  $<HTMLElement>('lblLeadersTitle').textContent = t.leadersTitle;
  $<HTMLElement>('lblPaused').textContent = t.paused;
  $<HTMLElement>('btnResume').textContent = `▶ ${t.resume}`;
  $<HTMLElement>('btnPauseMenu').textContent = `🏠 ${t.mainMenu}`;
  $<HTMLElement>('btnPlayAgain').textContent = `⚡ ${t.playAgain}`;
  $<HTMLElement>('btnShareChallenge').textContent = `🔗 ${t.challengeFriends}`;
  $<HTMLElement>('btnDownloadCard').textContent = `🖼 ${t.saveCard}`;
  $<HTMLElement>('btnFinishMenu').textContent = `🏠 ${t.mainMenu}`;

  $<HTMLElement>('btnPauseRestart').textContent =
    save.lang === 'tr' ? '↻ Yeniden Başlat' : '↻ Restart';

  inputDriverName.placeholder = t.playerPlaceholder;
  inputDriverName.value = save.driverName;

  const muteIcon = save.muted ? '🔇' : '🔊';
  $<HTMLElement>('btnMute').textContent = muteIcon;
  $<HTMLElement>('btnMenuMute').textContent = muteIcon;
  $<HTMLElement>('btnLang').textContent = save.lang === 'tr' ? 'TR 🇹🇷' : 'EN 🇬🇧';

  refreshMenuStats();
}

function refreshMenuStats(): void {
  $<HTMLElement>('valBestEt').textContent =
    save.bestEtSec > 0 ? `${save.bestEtSec.toFixed(3)} s` : '—';
  $<HTMLElement>('valBestZeroHundred').textContent =
    save.bestZeroHundred > 0 ? `${save.bestZeroHundred.toFixed(2)} s` : '—';
  $<HTMLElement>('valCredits').textContent = `${save.credits} CR`;
  $<HTMLElement>('lblDriverRank').textContent = getRankName(save.bestEtSec, save.lang);
}

function updateHud(state: DragHudState): void {
  hudPlayerDot.style.left = `${Math.min(100, Math.max(0, state.progressPct)).toFixed(2)}%`;
  hudRivalDot.style.left = `${Math.min(100, Math.max(0, state.rivalProgressPct)).toFixed(2)}%`;

  hudEt.textContent = `${state.etSec.toFixed(3)}s`;
  hudRt.textContent = state.rtSec !== null ? `${state.rtSec.toFixed(3)}s` : '—';
  hudZeroHundred.textContent =
    state.zeroHundredSec !== null ? `${state.zeroHundredSec.toFixed(2)}s` : '—';

  hudGear.textContent = String(state.gear);
  hudSpeed.textContent = String(Math.round(state.speedKmh));
  hudBoost.textContent = `+${state.boostBar.toFixed(2)} BAR`;

  const boostRatio = Math.max(0, Math.min(1, state.boostBar / Math.max(0.5, state.maxBoostBar)));
  boostBarFill.style.height = `${(boostRatio * 100).toFixed(1)}%`;

  // Analog tachometer needle: maps 800..8000 RPM across -125 deg .. +125 deg
  const clampedRpm = Math.max(800, Math.min(8200, state.rpm));
  const needleFrac = (clampedRpm - 800) / (8000 - 800);
  const angle = -125 + needleFrac * 250;
  tachoNeedle.setAttribute('transform', `rotate(${angle.toFixed(1)} 90 92)`);

  // 10-LED shift strip: scales with current car's redlineRpm
  const rpmRatio = Math.max(0, Math.min(1.05, state.rpm / state.redlineRpm));
  const litCount = rpmRatio < 0.48 ? 0 : Math.min(10, Math.floor(((rpmRatio - 0.45) / 0.52) * 10));
  shiftLedEls.forEach((el, idx) => {
    el.classList.toggle('on', idx < litCount);
  });
}

function handleFinish(stats: DragRunStats): void {
  lastRunStats = stats;
  const t = TRANSLATIONS[save.lang];
  const car = getCarDef(save.equippedCar);
  const isTr = save.lang === 'tr';

  save.totalRaces += 1;
  save.credits += stats.creditsEarned;
  save.seasonXp += stats.won ? 180 : 100;

  let isNewRecord = false;
  if (stats.mode === 'quarter') {
    if (save.bestEtSec === 0 || stats.etSec < save.bestEtSec) {
      save.bestEtSec = +stats.etSec.toFixed(3);
      isNewRecord = true;
    }
    save.localLeaderboard.push({
      name: save.driverName || 'Dyno Pilot',
      etSec: +stats.etSec.toFixed(3),
      trapKmh: Math.round(stats.trapKmh),
      car: car.name
    });
    save.localLeaderboard.sort((a, b) => a.etSec - b.etSec);
    save.localLeaderboard = save.localLeaderboard.slice(0, 10);
  }

  if (
    stats.zeroHundredSec > 0 &&
    (save.bestZeroHundred === 0 || stats.zeroHundredSec < save.bestZeroHundred)
  ) {
    save.bestZeroHundred = +stats.zeroHundredSec.toFixed(2);
  }

  persistSave(save);
  refreshMenuStats();

  $<HTMLElement>('lblNewRecord').classList.toggle('hidden', !isNewRecord);
  $<HTMLElement>('lblNewRecord').textContent = t.newRecord;
  $<HTMLElement>('lblFinishTitle').textContent = stats.won ? t.winTitle : t.loseTitle;
  $<HTMLElement>('lblFinishSub').textContent = `${car.name} • ${
    stats.mode === 'quarter' ? (isTr ? '1/4 Mil (402m)' : '1/4 Mile (402m)') : (isTr ? '1/2 Mil (804m)' : '1/2 Mile (804m)')
  }`;

  $<HTMLElement>('resEt').textContent = `${stats.etSec.toFixed(3)} s`;
  $<HTMLElement>('resRivalEt').textContent = `${stats.rivalEtSec.toFixed(3)} s`;
  $<HTMLElement>('resRt').textContent = `${stats.rtSec.toFixed(3)} s`;
  $<HTMLElement>('resZeroHundred').textContent =
    stats.zeroHundredSec > 0 ? `${stats.zeroHundredSec.toFixed(2)} s` : '—';
  $<HTMLElement>('resTrap').textContent = `${Math.round(stats.trapKmh)} km/h`;
  $<HTMLElement>('resBoost').textContent = `+${stats.maxBar.toFixed(2)} BAR`;
  $<HTMLElement>('resCredits').textContent = `+${stats.creditsEarned} CR • +${
    stats.won ? 180 : 100
  } XP`;

  finishOverlay.classList.remove('hidden');
  monetization.maybeShowInterstitial(save.totalRaces);
}

const game = new ApexDragGame(canvas, {
  onHud: updateHud,
  onToast: showToast,
  onFinish: handleFinish
});

function startRace(mode: RaceMode): void {
  currentMode = mode;
  paused = false;
  audio.unlock();
  const car = getCarDef(save.equippedCar);
  hudCarName.textContent = car.name;
  hudModeBadge.textContent = mode === 'quarter' ? '1/4 MİL' : '1/2 MİL';
  hudFinishLabel.textContent = mode === 'quarter' ? '1/4' : '1/2';

  menuOverlay.classList.add('hidden');
  pauseOverlay.classList.add('hidden');
  finishOverlay.classList.add('hidden');
  hud.classList.remove('hidden');

  game.start(mode, save, save.lang);
}

function goMenu(): void {
  paused = false;
  game.stop();
  game.renderIdle(save.equippedCar);
  hud.classList.add('hidden');
  pauseOverlay.classList.add('hidden');
  finishOverlay.classList.add('hidden');
  menuOverlay.classList.remove('hidden');
  refreshMenuStats();
}

function togglePause(force?: boolean): void {
  if (!hud.classList.contains('hidden') && finishOverlay.classList.contains('hidden')) {
    paused = force !== undefined ? force : !paused;
    game.setPaused(paused);
    pauseOverlay.classList.toggle('hidden', !paused);
  }
}

function renderGarage(): void {
  const t = TRANSLATIONS[save.lang];
  const isTr = save.lang === 'tr';
  $<HTMLElement>('garageCredits').textContent = `${save.credits} CR`;

  const body = $<HTMLElement>('garageBody');
  body.innerHTML = '';

  const carsHeading = document.createElement('div');
  carsHeading.className = 'garage-section-title';
  carsHeading.textContent = isTr ? 'Araçlar' : 'Vehicles';
  body.appendChild(carsHeading);

  for (const car of SUPERCARS) {
    const owned = save.unlockedCars.includes(car.id);
    const equipped = save.equippedCar === car.id;
    const specs = getTunedSpecs(car.id);

    const card = document.createElement('div');
    card.className = `card-item${equipped ? ' active' : ''}`;
    card.innerHTML = `
      <div class="card-info">
        <h4>${car.name}</h4>
        <p>${isTr ? car.subtitleTr : car.subtitleEn}</p>
        <div class="card-specs">${specs.hp} HP • ${specs.torque} Nm • +${specs.boost} BAR</div>
      </div>
    `;

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `mini-btn${equipped ? ' owned' : ''}`;
    if (equipped) {
      btn.textContent = t.equipped;
      btn.disabled = true;
    } else if (owned) {
      btn.textContent = t.equip;
      btn.addEventListener('click', () => {
        save.equippedCar = car.id;
        persistSave(save);
        renderGarage();
      });
    } else {
      btn.textContent = `${t.buy} (${car.price} CR)`;
      btn.disabled = save.credits < car.price;
      btn.addEventListener('click', () => {
        if (save.credits >= car.price) {
          save.credits -= car.price;
          save.unlockedCars.push(car.id);
          save.equippedCar = car.id;
          persistSave(save);
          refreshMenuStats();
          renderGarage();
        }
      });
    }
    card.appendChild(btn);
    body.appendChild(card);
  }

  const tuneHeading = document.createElement('div');
  tuneHeading.className = 'garage-section-title';
  tuneHeading.textContent = isTr ? 'Dyno Parçaları' : 'Dyno Tuning';
  body.appendChild(tuneHeading);

  for (const item of TUNING_DEFS) {
    const lvl = save.tuning[item.id] || 0;
    const isMax = lvl >= item.maxLevel;
    const cost = Math.round(item.baseCost * Math.pow(1.45, lvl));

    const card = document.createElement('div');
    card.className = 'card-item';
    card.innerHTML = `
      <div class="card-info">
        <h4>${item.emoji} ${isTr ? item.nameTr : item.nameEn} (Lv ${lvl}/${item.maxLevel})</h4>
        <p>${isTr ? item.descTr : item.descEn}</p>
      </div>
    `;

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `mini-btn${isMax ? ' owned' : ''}`;
    btn.textContent = isMax ? t.maxed : `${t.upgrade} (${cost} CR)`;
    btn.disabled = isMax || save.credits < cost;
    btn.addEventListener('click', () => {
      if (!isMax && save.credits >= cost) {
        save.credits -= cost;
        save.tuning[item.id] = lvl + 1;
        persistSave(save);
        refreshMenuStats();
        renderGarage();
      }
    });
    card.appendChild(btn);
    body.appendChild(card);
  }

  const note = document.createElement('div');
  note.className = 'note-box';
  note.textContent = t.storeStubNote;
  body.appendChild(note);
}

function renderSeason(): void {
  const t = TRANSLATIONS[save.lang];
  const isTr = save.lang === 'tr';
  const body = $<HTMLElement>('seasonBody');
  body.innerHTML = `<div class="note-box">${isTr ? 'Toplam Sezon XP' : 'Total Season XP'}: <strong>${save.seasonXp} XP</strong></div>`;

  for (const tier of SEASON_TIERS) {
    const claimed = save.claimedTiers.includes(tier.id);
    const unlocked = save.seasonXp >= tier.xpReq;
    const row = document.createElement('div');
    row.className = `card-item${claimed ? ' active' : ''}`;
    row.innerHTML = `
      <div class="card-info">
        <h4>${isTr ? tier.titleTr : tier.titleEn}</h4>
        <p>${tier.xpReq} XP • +${tier.rewardCredits} CR</p>
      </div>
    `;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `mini-btn${claimed ? ' owned' : ''}`;
    btn.textContent = claimed ? t.claimed : `${t.claim} (+${tier.rewardCredits})`;
    btn.disabled = claimed || !unlocked;
    btn.addEventListener('click', () => {
      if (!claimed && unlocked) {
        save.claimedTiers.push(tier.id);
        save.credits += tier.rewardCredits;
        persistSave(save);
        refreshMenuStats();
        renderSeason();
      }
    });
    row.appendChild(btn);
    body.appendChild(row);
  }
}

function renderLeaders(): void {
  const body = $<HTMLElement>('leadersBody');
  body.innerHTML = '';
  const sorted = [...save.localLeaderboard].sort((a, b) => a.etSec - b.etSec);
  sorted.forEach((entry, idx) => {
    const row = document.createElement('div');
    row.className = 'leader-row';
    row.innerHTML = `
      <span class="leader-rank">#${idx + 1}</span>
      <div>
        <strong>${entry.name}</strong>
        <div class="leader-car">${entry.car}</div>
      </div>
      <span class="leader-car">${entry.trapKmh} km/h</span>
      <strong class="leader-et">${entry.etSec.toFixed(3)} s</strong>
    `;
    body.appendChild(row);
  });
}

function openInfo(tab: InfoTab): void {
  const content = getInfoHtml(tab, save.lang);
  $<HTMLElement>('infoModalTitle').textContent = content.title;
  $<HTMLElement>('infoModalBody').innerHTML = content.html;
  infoModal.classList.remove('hidden');
}

function bindHoldButton(btn: HTMLElement, onChange: (active: boolean) => void): void {
  const start = (e: Event) => {
    e.preventDefault();
    audio.unlock();
    btn.classList.add('active');
    onChange(true);
  };
  const end = (e: Event) => {
    e.preventDefault();
    btn.classList.remove('active');
    onChange(false);
  };
  btn.addEventListener('pointerdown', start);
  btn.addEventListener('pointerup', end);
  btn.addEventListener('pointercancel', end);
  btn.addEventListener('pointerleave', end);
}

// Cockpit controls (touch + pointer)
bindHoldButton($<HTMLElement>('btnThrottle'), (active) => game.setThrottle(active));
bindHoldButton($<HTMLElement>('btnBrake'), (active) => game.setBraking(active));

$<HTMLElement>('btnGearUp').addEventListener('pointerdown', (e) => {
  e.preventDefault();
  audio.unlock();
  game.upshift();
});
$<HTMLElement>('btnGearDown').addEventListener('pointerdown', (e) => {
  e.preventDefault();
  audio.unlock();
  game.downshift();
});

// Keyboard controls
window.addEventListener('keydown', (e) => {
  if (e.target instanceof HTMLInputElement) return;
  if (e.code === 'ArrowRight' || e.code === 'KeyW' || e.code === 'ArrowUp') {
    e.preventDefault();
    audio.unlock();
    $<HTMLElement>('btnThrottle').classList.add('active');
    game.setThrottle(true);
  } else if (e.code === 'ArrowLeft' || e.code === 'KeyS' || e.code === 'ArrowDown') {
    e.preventDefault();
    $<HTMLElement>('btnBrake').classList.add('active');
    game.setBraking(true);
  } else if ((e.code === 'Space' || e.code === 'KeyE') && !e.repeat) {
    e.preventDefault();
    audio.unlock();
    game.upshift();
  } else if ((e.code === 'KeyQ' || e.code === 'KeyA') && !e.repeat) {
    e.preventDefault();
    audio.unlock();
    game.downshift();
  } else if ((e.code === 'Escape' || e.code === 'KeyP') && !e.repeat) {
    togglePause();
  }
});

window.addEventListener('keyup', (e) => {
  if (e.code === 'ArrowRight' || e.code === 'KeyW' || e.code === 'ArrowUp') {
    $<HTMLElement>('btnThrottle').classList.remove('active');
    game.setThrottle(false);
  } else if (e.code === 'ArrowLeft' || e.code === 'KeyS' || e.code === 'ArrowDown') {
    $<HTMLElement>('btnBrake').classList.remove('active');
    game.setBraking(false);
  }
});

// Menu & modal actions
$<HTMLElement>('btnPlayQuarter').addEventListener('click', () => startRace('quarter'));
$<HTMLElement>('btnPlayHalf').addEventListener('click', () => startRace('half'));
$<HTMLElement>('btnPlayAgain').addEventListener('click', () => startRace(currentMode));
$<HTMLElement>('btnPauseRestart').addEventListener('click', () => startRace(currentMode));
$<HTMLElement>('btnPause').addEventListener('click', () => togglePause(true));
$<HTMLElement>('btnResume').addEventListener('click', () => togglePause(false));
$<HTMLElement>('btnPauseMenu').addEventListener('click', goMenu);
$<HTMLElement>('btnFinishMenu').addEventListener('click', goMenu);

function toggleSound(): void {
  save.muted = !save.muted;
  audio.muted = save.muted;
  if (save.muted) audio.stopEngine();
  persistSave(save);
  syncTranslations();
}

$<HTMLElement>('btnMute').addEventListener('click', toggleSound);
$<HTMLElement>('btnMenuMute').addEventListener('click', toggleSound);

$<HTMLElement>('btnLang').addEventListener('click', () => {
  save.lang = save.lang === 'tr' ? 'en' : 'tr';
  persistSave(save);
  syncTranslations();
});

inputDriverName.addEventListener('change', () => {
  save.driverName = inputDriverName.value.trim() || 'Dyno Pilot';
  persistSave(save);
});

$<HTMLElement>('btnGarage').addEventListener('click', () => {
  renderGarage();
  garageModal.classList.remove('hidden');
});
$<HTMLElement>('btnCloseGarage').addEventListener('click', () => {
  garageModal.classList.add('hidden');
});

$<HTMLElement>('btnSeason').addEventListener('click', () => {
  renderSeason();
  seasonModal.classList.remove('hidden');
});
$<HTMLElement>('btnCloseSeason').addEventListener('click', () => {
  seasonModal.classList.add('hidden');
});

$<HTMLElement>('btnLeaders').addEventListener('click', () => {
  renderLeaders();
  leadersModal.classList.remove('hidden');
});
$<HTMLElement>('btnCloseLeaders').addEventListener('click', () => {
  leadersModal.classList.add('hidden');
});

document.querySelectorAll<HTMLElement>('[data-info]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const tab = (btn.dataset.info as InfoTab) || 'howto';
    openInfo(tab);
  });
});
$<HTMLElement>('btnCloseInfo').addEventListener('click', () => {
  infoModal.classList.add('hidden');
});

$<HTMLElement>('btnDownloadCard').addEventListener('click', () => {
  if (!lastRunStats) return;
  const car = getCarDef(save.equippedCar);
  const url = generateShareCard({
    driverName: save.driverName || 'Dyno Pilot',
    carName: car.name,
    stats: lastRunStats,
    lang: save.lang
  });
  downloadShareCard(url);
});

$<HTMLElement>('btnShareChallenge').addEventListener('click', async () => {
  const etSec = lastRunStats ? lastRunStats.etSec : save.bestEtSec || 11.5;
  const res = await shareOrCopyChallenge({
    driverName: save.driverName || 'Dyno Pilot',
    etSec,
    lang: save.lang
  });
  if (res === 'copied') {
    showToast(
      save.lang === 'tr'
        ? '📋 Meydan okuma linki kopyalandı!'
        : '📋 Challenge link copied!'
    );
  }
});

// Challenge query params check (?c=<ms>&n=<name>)
const params = new URLSearchParams(window.location.search);
const challengeMs = Number(params.get('c'));
const challengerName = params.get('n');
if (challengeMs > 0 && challengerName) {
  challengeBanner.textContent = TRANSLATIONS[save.lang].challengeText(challengerName, challengeMs);
  challengeBanner.classList.remove('hidden');
}

// Init audio, monetization stub, and render idle scene
audio.muted = save.muted;
monetization.init(save.vipAdFree);
syncTranslations();
game.renderIdle(save.equippedCar);

// Register PWA Service Worker
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}
