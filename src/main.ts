import './style.css';
import { audio } from './audio';
import { ApexRaceGame, RaceRunStats } from './game';
import { getInfoHtml, InfoTab, RaceMode, TRANSLATIONS } from './i18n';
import { monetization } from './services/monetization';
import { downloadCard, renderShareCard, shareChallenge } from './shareCard';
import { loadSave, persistSave, SEASON_TIERS, SUPERCARS, TUNING_DEFS } from './storage';

const save = loadSave();
audio.muted = save.muted;
void monetization.init(save.vipAdFree);

const canvas = document.getElementById('gameCanvas') as HTMLCanvasElement;
const hud = document.getElementById('hud')!;
const hudScore = document.getElementById('hudScore')!;
const hudSpeed = document.getElementById('hudSpeed')!;
const hudSpeedLbl = document.getElementById('hudSpeedLbl')!;
const hudGear = document.getElementById('hudGear')!;
const rpmBar = document.getElementById('rpmBar')!;
const hudTimeWrap = document.getElementById('hudTimeWrap')!;
const hudTime = document.getElementById('hudTime')!;
const hudShield = document.getElementById('hudShield')!;
const nitroBar = document.getElementById('nitroBar')!;
const nitroPct = document.getElementById('nitroPct')!;
const toastBanner = document.getElementById('toastBanner')!;

const btnSteerLeft = document.getElementById('btnSteerLeft')!;
const btnSteerRight = document.getElementById('btnSteerRight')!;
const btnBrake = document.getElementById('btnBrake')!;
const btnNitro = document.getElementById('btnNitro')!;

const menuOverlay = document.getElementById('menuOverlay')!;
const garageOverlay = document.getElementById('garageOverlay')!;
const garageList = document.getElementById('garageList')!;
const garageCredits = document.getElementById('garageCredits')!;
const tabCars = document.getElementById('tabCars')!;
const tabTuning = document.getElementById('tabTuning')!;
const btnCloseGarage = document.getElementById('btnCloseGarage')!;

const seasonOverlay = document.getElementById('seasonOverlay')!;
const seasonList = document.getElementById('seasonList')!;
const seasonXpBadge = document.getElementById('seasonXpBadge')!;
const btnCloseSeason = document.getElementById('btnCloseSeason')!;

const leaderboardOverlay = document.getElementById('leaderboardOverlay')!;
const leaderboardList = document.getElementById('leaderboardList')!;
const btnCloseLeaderboard = document.getElementById('btnCloseLeaderboard')!;

const infoOverlay = document.getElementById('infoOverlay')!;
const infoModalTitle = document.getElementById('infoModalTitle')!;
const infoModalBody = document.getElementById('infoModalBody')!;
const btnCloseInfo = document.getElementById('btnCloseInfo')!;
const infoTabs = document.querySelectorAll<HTMLButtonElement>('#infoOverlay .info-tab');

const pauseOverlay = document.getElementById('pauseOverlay')!;
const gameOverOverlay = document.getElementById('gameOverOverlay')!;

const challengeBanner = document.getElementById('challengeBanner')!;
const menuBest = document.getElementById('menuBest')!;
const menuTopSpeed = document.getElementById('menuTopSpeed')!;
const menuCredits = document.getElementById('menuCredits')!;
const driverNameInput = document.getElementById('driverNameInput') as HTMLInputElement;

const btnPlayCircuit = document.getElementById('btnPlayCircuit')!;
const btnPlayBlitz = document.getElementById('btnPlayBlitz')!;
const btnGarage = document.getElementById('btnGarage')!;
const btnSeason = document.getElementById('btnSeason')!;
const btnLeaderboard = document.getElementById('btnLeaderboard')!;
const btnHowTo = document.getElementById('btnHowTo')!;
const btnPrivacy = document.getElementById('btnPrivacy')!;
const btnLegal = document.getElementById('btnLegal')!;
const btnLang = document.getElementById('btnLang')!;
const btnMute = document.getElementById('btnMute')!;
const btnMenuMute = document.getElementById('btnMenuMute')!;
const btnPause = document.getElementById('btnPause')!;
const btnResume = document.getElementById('btnResume')!;
const btnQuit = document.getElementById('btnQuit')!;

const goNewRecord = document.getElementById('goNewRecord')!;
const goTitle = document.getElementById('goTitle')!;
const goScore = document.getElementById('goScore')!;
const goSpeed = document.getElementById('goSpeed')!;
const goNearMiss = document.getElementById('goNearMiss')!;
const goCredits = document.getElementById('goCredits')!;
const shareCardCanvas = document.getElementById('shareCardCanvas') as HTMLCanvasElement;
const btnShareChallenge = document.getElementById('btnShareChallenge')!;
const btnDownloadCard = document.getElementById('btnDownloadCard')!;
const btnRetry = document.getElementById('btnRetry')!;
const btnGoMenu = document.getElementById('btnGoMenu')!;

let toastTimer: number | undefined;
let lastRunStats: RaceRunStats | null = null;
let lastMode: RaceMode = 'circuit';
let garageTab: 'cars' | 'tuning' = 'cars';

function showToast(msg: string): void {
  toastBanner.textContent = msg;
  toastBanner.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toastBanner.classList.add('hidden'), 2400);
}

const game = new ApexRaceGame(canvas, {
  onHud: (s) => {
    const t = TRANSLATIONS[save.lang];
    const loc = save.lang === 'tr' ? 'tr-TR' : 'en-US';
    hudScore.textContent = s.score.toLocaleString(loc);
    hudSpeed.textContent = String(s.speedKmh);
    hudSpeedLbl.textContent = t.speedUnit;
    hudGear.textContent = `G${s.gear}`;
    rpmBar.style.width = `${s.rpmPct}%`;
    hudShield.textContent = '🛡️'.repeat(Math.max(0, s.shield));
    nitroBar.style.width = `${s.nitroPct}%`;
    nitroPct.textContent = `${s.nitroPct}%`;
    if (s.mode === 'circuit') {
      hudTimeWrap.classList.remove('hidden');
      hudTime.textContent = `${s.timeLeft}s`;
    } else {
      hudTimeWrap.classList.add('hidden');
    }
  },
  onToast: showToast,
  onGameOver: handleGameOver
});

function idleLoop(): void {
  if (!game.running) game.renderIdle();
  requestAnimationFrame(idleLoop);
}
idleLoop();

function applyTranslations(): void {
  const t = TRANSLATIONS[save.lang];
  document.querySelectorAll<HTMLElement>('[data-i18n]').forEach((el) => {
    const k = el.dataset.i18n as keyof typeof t;
    const v = t[k];
    if (typeof v === 'string') el.textContent = v;
  });

  driverNameInput.placeholder = t.playerPlaceholder;
  driverNameInput.value = save.driverName;
  menuBest.textContent = save.bestScore.toLocaleString(save.lang === 'tr' ? 'tr-TR' : 'en-US');
  menuTopSpeed.textContent = `${save.bestSpeed} ${t.speedUnit.toLowerCase()}`;
  menuCredits.textContent = `🪙 ${save.credits}`;
  btnMute.textContent = save.muted ? '🔇' : '🔊';
  btnMenuMute.textContent = save.muted ? '🔇' : '🔊';

  const params = new URLSearchParams(window.location.search);
  const cScore = Number(params.get('c'));
  const cName = params.get('n');
  if (cScore > 0 && cName) {
    challengeBanner.textContent = t.challengeText(cName, cScore);
    challengeBanner.classList.remove('hidden');
  } else {
    challengeBanner.classList.add('hidden');
  }
}

function startRace(mode: RaceMode): void {
  lastMode = mode;
  audio.unlock();
  save.driverName = driverNameInput.value.trim() || save.driverName;
  persistSave(save);

  menuOverlay.classList.add('hidden');
  gameOverOverlay.classList.add('hidden');
  pauseOverlay.classList.add('hidden');
  hud.classList.remove('hidden');

  game.start(mode, save, save.lang);
}

function handleGameOver(stats: RaceRunStats): void {
  lastRunStats = stats;
  hud.classList.add('hidden');

  const isNew = stats.score > save.bestScore;
  if (isNew) save.bestScore = stats.score;
  save.bestSpeed = Math.max(save.bestSpeed, stats.topSpeedKmh);
  save.credits += stats.creditsEarned;
  save.seasonXp += stats.score;
  save.totalRaces += 1;

  save.localLeaderboard.push({
    name: save.driverName,
    score: stats.score,
    speed: stats.topSpeedKmh,
    date: new Date().toISOString().slice(0, 10)
  });
  save.localLeaderboard.sort((a, b) => b.score - a.score);
  save.localLeaderboard = save.localLeaderboard.slice(0, 10);

  persistSave(save);
  applyTranslations();
  void monetization.maybeShowInterstitial(save.totalRaces);

  const t = TRANSLATIONS[save.lang];
  goNewRecord.style.display = isNew ? 'inline-block' : 'none';
  goNewRecord.textContent = t.newRecord;
  goTitle.textContent =
    stats.score >= 12000 ? t.goTitles[2] : stats.reason === 'crash' ? t.goTitles[1] : t.goTitles[0];
  goScore.textContent = stats.score.toLocaleString(save.lang === 'tr' ? 'tr-TR' : 'en-US');
  goSpeed.textContent = `🚀 ${stats.topSpeedKmh} km/h`;
  goNearMiss.textContent = `⚡ ${stats.nearMisses}`;
  goCredits.textContent = `🪙 +${stats.creditsEarned}`;

  renderShareCard(shareCardCanvas, save.driverName, stats, save.lang);
  gameOverOverlay.classList.remove('hidden');
}

function renderGarage(): void {
  const t = TRANSLATIONS[save.lang];
  garageCredits.textContent = String(save.credits);
  tabCars.classList.toggle('active', garageTab === 'cars');
  tabTuning.classList.toggle('active', garageTab === 'tuning');
  garageList.innerHTML = '';

  if (garageTab === 'cars') {
    for (const car of SUPERCARS) {
      const owned = save.unlockedCars.includes(car.id);
      const eq = save.equippedCar === car.id;
      const div = document.createElement('div');
      div.className = `list-item ${eq ? 'equipped' : ''}`;
      div.innerHTML = `
        <div>
          <div class="item-title">${car.emoji} ${car.name}</div>
          <div class="item-desc">🚀 ${car.maxSpeedKmh} km/h • ⚡ Accel x${car.accelMult}</div>
        </div>
        <button class="btn-mini ${eq ? 'equipped' : owned ? 'owned' : ''}" ${!owned && save.credits < car.price ? 'disabled' : ''}>
          ${eq ? t.equipped : owned ? t.equip : `🪙 ${car.price} ${t.buy}`}
        </button>
      `;
      div.querySelector('button')!.addEventListener('click', () => {
        if (owned) {
          save.equippedCar = car.id;
          persistSave(save);
          renderGarage();
        } else if (save.credits >= car.price) {
          save.credits -= car.price;
          save.unlockedCars.push(car.id);
          save.equippedCar = car.id;
          audio.playCheckpoint();
          persistSave(save);
          applyTranslations();
          renderGarage();
        }
      });
      garageList.appendChild(div);
    }
  } else {
    for (const tu of TUNING_DEFS) {
      const lvl = save.tuning[tu.id];
      const maxed = lvl >= tu.maxLevel;
      const cost = tu.baseCost + lvl * 95;
      const div = document.createElement('div');
      div.className = 'list-item';
      div.innerHTML = `
        <div>
          <div class="item-title">${tu.emoji} ${save.lang === 'tr' ? tu.nameTr : tu.nameEn} (Lv.${lvl}/${tu.maxLevel})</div>
          <div class="item-desc">${save.lang === 'tr' ? tu.descTr : tu.descEn}</div>
        </div>
        <button class="btn-mini" ${maxed || save.credits < cost ? 'disabled' : ''}>
          ${maxed ? t.maxed : `🪙 ${cost} ${t.upgrade}`}
        </button>
      `;
      div.querySelector('button')!.addEventListener('click', () => {
        if (!maxed && save.credits >= cost) {
          save.credits -= cost;
          save.tuning[tu.id]++;
          audio.playCheckpoint();
          persistSave(save);
          applyTranslations();
          renderGarage();
        }
      });
      garageList.appendChild(div);
    }
  }
}

function renderSeason(): void {
  const t = TRANSLATIONS[save.lang];
  seasonXpBadge.textContent = save.seasonXp.toLocaleString(save.lang === 'tr' ? 'tr-TR' : 'en-US');
  seasonList.innerHTML = '';
  for (const m of SEASON_TIERS) {
    const claimed = save.claimedTiers.includes(m.id);
    const ready = !claimed && save.seasonXp >= m.xpReq;
    const div = document.createElement('div');
    div.className = 'list-item';
    div.innerHTML = `
      <div>
        <div class="item-title">${save.lang === 'tr' ? m.titleTr : m.titleEn}</div>
        <div class="item-desc">${Math.min(save.seasonXp, m.xpReq)} / ${m.xpReq} XP • 🪙 +${m.rewardCredits}</div>
      </div>
      <button class="btn-mini" ${!ready ? 'disabled' : ''}>${claimed ? t.claimed : t.claim}</button>
    `;
    if (ready) {
      div.querySelector('button')!.addEventListener('click', () => {
        save.claimedTiers.push(m.id);
        save.credits += m.rewardCredits;
        audio.playCheckpoint();
        persistSave(save);
        applyTranslations();
        renderSeason();
      });
    }
    seasonList.appendChild(div);
  }
}

function renderLeaderboard(): void {
  leaderboardList.innerHTML = '';
  save.localLeaderboard.forEach((e, i) => {
    const medal = i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : `#${i + 1}`;
    const div = document.createElement('div');
    div.className = 'list-item';
    div.innerHTML = `
      <div>
        <div class="item-title">${medal} ${e.name}</div>
        <div class="item-desc">${e.speed} km/h • ${e.date}</div>
      </div>
      <div class="stat-val">${e.score.toLocaleString(save.lang === 'tr' ? 'tr-TR' : 'en-US')}</div>
    `;
    leaderboardList.appendChild(div);
  });
}

function openInfoModal(tab: InfoTab): void {
  const c = getInfoHtml(tab, save.lang);
  infoModalTitle.textContent = c.title;
  infoModalBody.innerHTML = c.html;
  infoTabs.forEach((b) => b.classList.toggle('active', b.dataset.tab === tab));
  infoOverlay.classList.remove('hidden');
}

// Event Listeners
btnPlayCircuit.addEventListener('click', () => startRace('circuit'));
btnPlayBlitz.addEventListener('click', () => startRace('blitz'));
btnRetry.addEventListener('click', () => startRace(lastMode));
btnGoMenu.addEventListener('click', () => {
  gameOverOverlay.classList.add('hidden');
  menuOverlay.classList.remove('hidden');
});

btnLang.addEventListener('click', () => {
  save.lang = save.lang === 'tr' ? 'en' : 'tr';
  persistSave(save);
  applyTranslations();
});

function toggleMute(): void {
  save.muted = !save.muted;
  audio.muted = save.muted;
  persistSave(save);
  applyTranslations();
}
btnMute.addEventListener('click', toggleMute);
btnMenuMute.addEventListener('click', toggleMute);

btnPause.addEventListener('click', () => {
  game.setPaused(true);
  pauseOverlay.classList.remove('hidden');
});
btnResume.addEventListener('click', () => {
  pauseOverlay.classList.add('hidden');
  game.setPaused(false);
});
btnQuit.addEventListener('click', () => {
  game.stop();
  pauseOverlay.classList.add('hidden');
  hud.classList.add('hidden');
  menuOverlay.classList.remove('hidden');
});

btnGarage.addEventListener('click', () => {
  renderGarage();
  garageOverlay.classList.remove('hidden');
});
btnCloseGarage.addEventListener('click', () => garageOverlay.classList.add('hidden'));
tabCars.addEventListener('click', () => {
  garageTab = 'cars';
  renderGarage();
});
tabTuning.addEventListener('click', () => {
  garageTab = 'tuning';
  renderGarage();
});

btnSeason.addEventListener('click', () => {
  renderSeason();
  seasonOverlay.classList.remove('hidden');
});
btnCloseSeason.addEventListener('click', () => seasonOverlay.classList.add('hidden'));

btnLeaderboard.addEventListener('click', () => {
  renderLeaderboard();
  leaderboardOverlay.classList.remove('hidden');
});
btnCloseLeaderboard.addEventListener('click', () => leaderboardOverlay.classList.add('hidden'));

btnHowTo.addEventListener('click', () => openInfoModal('howto'));
btnPrivacy.addEventListener('click', () => openInfoModal('privacy'));
btnLegal.addEventListener('click', () => openInfoModal('legal'));
btnCloseInfo.addEventListener('click', () => infoOverlay.classList.add('hidden'));
infoTabs.forEach((b) =>
  b.addEventListener('click', () => openInfoModal((b.dataset.tab as InfoTab) || 'howto'))
);

btnShareChallenge.addEventListener('click', async () => {
  if (!lastRunStats) return;
  const ok = await shareChallenge(save.driverName, lastRunStats.score, save.lang);
  if (ok) showToast(save.lang === 'tr' ? '🔗 Meydan okuma linki hazır!' : '🔗 Challenge link ready!');
});
btnDownloadCard.addEventListener('click', () => downloadCard(shareCardCanvas));

// Controls: On-screen buttons, Drag Steering, Keyboard
btnSteerLeft.addEventListener('pointerdown', () => game.setSteer(-1));
btnSteerLeft.addEventListener('pointerup', () => game.setSteer(0));
btnSteerLeft.addEventListener('pointerleave', () => game.setSteer(0));

btnSteerRight.addEventListener('pointerdown', () => game.setSteer(1));
btnSteerRight.addEventListener('pointerup', () => game.setSteer(0));
btnSteerRight.addEventListener('pointerleave', () => game.setSteer(0));

btnBrake.addEventListener('pointerdown', () => game.setBraking(true));
btnBrake.addEventListener('pointerup', () => game.setBraking(false));
btnBrake.addEventListener('pointerleave', () => game.setBraking(false));

btnNitro.addEventListener('pointerdown', () => game.setNitro(true));
btnNitro.addEventListener('pointerup', () => game.setNitro(false));
btnNitro.addEventListener('pointerleave', () => game.setNitro(false));

let dragStartX = 0;
let dragSteer = false;
canvas.addEventListener('pointerdown', (e) => {
  if (!game.running || game.paused) return;
  dragStartX = e.clientX;
  dragSteer = true;
});
canvas.addEventListener('pointermove', (e) => {
  if (!dragSteer || !game.running || game.paused) return;
  const dx = e.clientX - dragStartX;
  game.setSteer(Math.max(-1, Math.min(1, dx / 75)));
});
canvas.addEventListener('pointerup', () => {
  dragSteer = false;
  game.setSteer(0);
});

const keys = new Set<string>();
function updateKeyControls(): void {
  let steer = 0;
  if (keys.has('ArrowLeft') || keys.has('KeyA')) steer -= 1;
  if (keys.has('ArrowRight') || keys.has('KeyD')) steer += 1;
  game.setSteer(steer);
  game.setBraking(keys.has('ArrowDown') || keys.has('KeyS'));
  game.setNitro(keys.has('Space') || keys.has('ArrowUp') || keys.has('KeyW'));
}
window.addEventListener('keydown', (e) => {
  if (!game.running || game.paused) return;
  keys.add(e.code);
  updateKeyControls();
});
window.addEventListener('keyup', (e) => {
  keys.delete(e.code);
  updateKeyControls();
});

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}

applyTranslations();
