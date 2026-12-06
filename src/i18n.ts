export type Lang = 'tr' | 'en';
export type InfoTab = 'howto' | 'privacy' | 'legal';
export type RaceMode = 'quarter' | 'half';

export const TRANSLATIONS = {
  tr: {
    studioTag: 'YD DIGITAL STUDIO • DRAG & DYNO SİMÜLATÖRÜ',
    subtitle: 'Noel ağacı ışıklarında kalkış yap, LED vites ışıklarıyla manuel vites at, rakibini 1/4 milde geç!',
    playQuarter: '1/4 MİL DRAG SAVAŞI',
    playHalf: '1/2 MİL TOP SPEED',
    garage: 'Garaj & Dyno',
    seasonPass: 'Sezon Yolu',
    leaders: 'Sıralama',
    howToPlay: 'Nasıl Oynanır',
    privacy: 'Gizlilik',
    legal: 'Yasal',
    credits: 'KREDİ',
    bestEt: 'EN İYİ ET',
    bestZeroHundred: '0-100 KM/S',
    launchHold: 'GAZ PEDALINA BASILI TUT & YEŞİLİ BEKLE!',
    perfectLaunch: '⚡ MÜKEMMEL KALKIŞ!',
    goodLaunch: '✅ İYİ KALKIŞ!',
    foulLaunch: '❌ ERKEN KALKIŞ (FAUL) +0.5s!',
    perfectShift: '🔥 MÜKEMMEL VİTES! +BOOST',
    earlyShift: '⚠️ ERKEN VİTES',
    redlineWarn: '🔴 REDLINE! VİTES AT!',
    winTitle: '🏆 YARIŞI KAZANDIN!',
    loseTitle: '💨 RAKİP ÖNDE BİTİRDİ!',
    gearUp: 'VİTES +',
    gearDown: 'VİTES -',
    brake: 'FREN',
    throttle: 'GAZ',
    garageTitle: '🏎️ Araçlar & Dyno Tuning',
    seasonTitle: '🎖️ Drag Sezon İlerleme Yolu',
    leadersTitle: '🏆 1/4 Mil Pist Rekorları',
    paused: 'Yarış Duraklatıldı',
    resume: 'Yarışa Dön',
    mainMenu: 'Garaja Dön',
    challengeFriends: 'Rakibe Meydan Oku',
    saveCard: 'Kartı İndir',
    playAgain: 'Tekrar Kalkış',
    newRecord: '🎉 YENİ 1/4 MİL REKORU!',
    equipped: 'SEÇİLİ',
    equip: 'SEÇ',
    buy: 'AL',
    upgrade: 'TUNING',
    maxed: 'MAKS',
    claim: 'AL',
    claimed: 'ALINDI',
    playerPlaceholder: 'Pilot Adın',
    storeStubNote: 'Reklam & Garaj IAP SDK altyapısı hazır (şu an devre dışı — saf ücretsiz drag yarışı).',
    challengeText: (name: string, etMs: number) =>
      `🏁 ${name} 1/4 mili ${(etMs / 1000).toFixed(3)} saniyede geçti! Daha hızlı kalkabilir misin?`,
    ranks: ['Sokak Çaylağı', 'Dizel Savaşçısı', 'Dyno Ustası', 'Drag Şampiyonu', 'Strip Efsanesi']
  },
  en: {
    studioTag: 'YD DIGITAL STUDIO • DRAG & DYNO SIMULATOR',
    subtitle: 'Stage at the Christmas Tree, nail manual LED shifts, spool Turbo BAR & win the 1/4-mile battle!',
    playQuarter: '1/4 MILE DRAG BATTLE',
    playHalf: '1/2 MILE TOP SPEED',
    garage: 'Garage & Dyno',
    seasonPass: 'Season Track',
    leaders: 'Leaderboard',
    howToPlay: 'How to Play',
    privacy: 'Privacy',
    legal: 'Legal',
    credits: 'CREDITS',
    bestEt: 'BEST ET',
    bestZeroHundred: '0-100 KM/H',
    launchHold: 'HOLD THROTTLE IN LAUNCH ZONE & WATCH GREEN!',
    perfectLaunch: '⚡ PERFECT REACTION!',
    goodLaunch: '✅ CLEAN LAUNCH!',
    foulLaunch: '❌ FALSE START +0.5s!',
    perfectShift: '🔥 PERFECT SHIFT! +BOOST',
    earlyShift: '⚠️ EARLY SHIFT',
    redlineWarn: '🔴 REDLINE! SHIFT UP!',
    winTitle: '🏆 YOU WON THE DRAG!',
    loseTitle: '💨 RIVAL CROSSED FIRST!',
    gearUp: 'SHIFT +',
    gearDown: 'SHIFT -',
    brake: 'BRAKE',
    throttle: 'GAS',
    garageTitle: '🏎️ Garage & Dyno Tuning',
    seasonTitle: '🎖️ Drag Season Track',
    leadersTitle: '🏆 1/4 Mile Strip Records',
    paused: 'Race Paused',
    resume: 'Resume Race',
    mainMenu: 'Back to Garage',
    challengeFriends: 'Challenge Rivals',
    saveCard: 'Save Card',
    playAgain: 'Race Again',
    newRecord: '🎉 NEW 1/4-MILE RECORD!',
    equipped: 'SELECTED',
    equip: 'DRIVE',
    buy: 'BUY',
    upgrade: 'TUNE',
    maxed: 'MAX',
    claim: 'CLAIM',
    claimed: 'CLAIMED',
    playerPlaceholder: 'Driver Name',
    storeStubNote: 'Ad & Garage IAP SDK architecture ready (currently disabled — pure free drag racing).',
    challengeText: (name: string, etMs: number) =>
      `🏁 ${name} ran 1/4 mile in ${(etMs / 1000).toFixed(3)}s! Can your build beat this ET?`,
    ranks: ['Street Rookie', 'Diesel Brawler', 'Dyno Tuner', 'Drag Champion', 'Strip Legend']
  }
} as const;

export function getRankName(bestEtSec: number, lang: Lang): string {
  const ranks = TRANSLATIONS[lang].ranks;
  if (bestEtSec <= 0) return ranks[0];
  if (bestEtSec <= 9.2) return ranks[4];
  if (bestEtSec <= 10.5) return ranks[3];
  if (bestEtSec <= 12.0) return ranks[2];
  if (bestEtSec <= 13.5) return ranks[1];
  return ranks[0];
}

export function getInfoHtml(tab: InfoTab, lang: Lang): { title: string; html: string } {
  if (lang === 'tr') {
    if (tab === 'howto') {
      return {
        title: '❓ Nasıl Oynanır',
        html: `
          <div class="info-section">
            <h3>🚦 1. Kalkış (Christmas Tree)</h3>
            <p>Başlangıç ışıklarında sağdaki <strong>GAZ</strong> pedalına basılı tutarak devri yeşil kalkış bölgesinde tut. Işık <strong>YEŞİL</strong> yandığı an en hızlı Reaksiyon Süresi (<code>RT</code>) ile fırlarsın!</p>
          </div>
          <div class="info-section">
            <h3>⚡ 2. Manuel Vites &amp; LED Işıkları</h3>
            <ul>
              <li>Devir saatinin üstündeki <strong>10-LED Vites Işıkları</strong> sarı/kırmızıya yaklaştığında <strong>VİTES +</strong> butonuna (veya <code>SPACE</code> / <code>↑</code>) bas!</li>
              <li><strong>Mükemmel Vites:</strong> Turbo basıncını (<code>+BAR</code>) tepeye çıkarır ve egzoz patlamasıyla ekstra ivme verir.</li>
              <li><strong>Klavye:</strong> Gaz: <code>→</code> veya <code>W</code> | Vites +: <code>SPACE</code> veya <code>↑</code> | Vites -: <code>↓</code> | Fren: <code>←</code></li>
            </ul>
          </div>
          <div class="info-section">
            <h3>🔧 3. Garaj &amp; Dyno Tuning</h3>
            <p>Yarışlardan kazandığın kredilerle <strong>Turbo Basıncı, ECU Yazılımı, Kısa Şanzıman ve Drag Slick Lastikler</strong> geliştirerek <code>ET</code> ve <code>0-100 km/s</code> süreni düşür!</p>
          </div>
        `
      };
    }
    if (tab === 'privacy') {
      return {
        title: '🔒 Gizlilik Politikası',
        html: `
          <div class="info-section">
            <h3>📱 Yerel Veri Saklama</h3>
            <p>Apex Velocity; en iyi ET sürelerinizi, 0-100 km/s rekorlarınızı, garaj araçlarınızı ve tuning verilerinizi yalnızca kendi cihazınızda (<code>localStorage</code>) saklar.</p>
            <a class="info-ext-link" href="./privacy_policy.html" target="_blank" rel="noopener">Tam Gizlilik Politikası Sayfasını Aç ↗</a>
          </div>
        `
      };
    }
    return {
      title: '⚖️ Yasal Bildirimler',
      html: `
        <div class="info-section">
          <h3>© Telif Hakkı &amp; Stüdyo</h3>
          <p><strong>Apex Velocity: Drag &amp; Dyno</strong> © 2026–2027 YD Digital Studio. Web, iOS ve Android sürümleri Capacitor altyapısı ile sunulur. İletişim: <strong>destek@yddigitalstudio.com</strong></p>
        </div>
      `
    };
  }

  if (tab === 'howto') {
    return {
      title: '❓ How to Play',
      html: `
        <div class="info-section">
          <h3>🚦 1. Christmas Tree Launch</h3>
          <p>Hold <strong>GAS</strong> (<code>→</code> or <code>W</code>) during countdown to hold RPM in the green Launch Zone. Hit green with minimal Reaction Time (<code>RT</code>)!</p>
        </div>
        <div class="info-section">
          <h3>⚡ 2. Manual Shift Lights</h3>
          <p>Tap <strong>SHIFT +</strong> (<code>SPACE</code> or <code>↑</code>) when the 10-LED strip reaches the amber/red sweet spot for a <strong>Perfect Shift</strong> &amp; max Turbo BAR!</p>
        </div>
      `
    };
  }
  if (tab === 'privacy') {
    return {
      title: '🔒 Privacy Policy',
      html: `
        <div class="info-section">
          <p>Progress is stored locally via <code>localStorage</code>. Ad &amp; IAP SDKs are disabled by default. <a class="info-ext-link" href="./privacy_policy.html" target="_blank" rel="noopener">Full Privacy Policy ↗</a></p>
        </div>
      `
    };
  }
  return {
    title: '⚖️ Legal Notices',
    html: `<div class="info-section"><p>© 2026–2027 YD Digital Studio. Contact: <strong>destek@yddigitalstudio.com</strong></p></div>`
  };
}
