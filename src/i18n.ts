export type Lang = 'tr' | 'en';
export type InfoTab = 'howto' | 'privacy' | 'legal';
export type RaceMode = 'circuit' | 'blitz';

export const TRANSLATIONS = {
  tr: {
    studioTag: 'YD DIGITAL STUDIO • ARCADE YARIŞ',
    subtitle: 'Virajlarda drift yap, trafikte yakın geçişlerle Nitro doldur ve 350+ km/s hıza çık!',
    playCircuit: 'KONTROL NOKTASI',
    playBlitz: 'SONSUZ OTOYOL',
    garage: 'Garaj & Tuning',
    seasonPass: 'Sezon Yolu',
    leaders: 'Sıralama',
    howToPlay: 'Nasıl Oynanır',
    privacy: 'Gizlilik',
    legal: 'Yasal',
    score: 'SKOR',
    speedUnit: 'KM/S',
    time: 'SÜRE',
    nitro: 'NİTRO',
    bestScore: 'EN YÜKSEK',
    credits: 'KREDİ',
    topSpeed: 'MAKS HIZ',
    nearMiss: '⚡ YAKIN GEÇİŞ!',
    checkpointHit: '🏁 KONTROL NOKTASI! +18 SN!',
    nitroReady: '🔥 NİTRO HAZIR!',
    garageTitle: '🏎️ Süper Araç Garajı & Tuning',
    seasonTitle: '🎖️ Neon Drift Sezon Yolu',
    leadersTitle: '🏆 Pist Rekorları',
    paused: 'Yarış Duraklatıldı',
    resume: 'Yarışa Dön',
    mainMenu: 'Garaja Dön',
    challengeFriends: 'Rakibe Meydan Oku',
    saveCard: 'Skor Kartını İndir',
    playAgain: 'Tekrar Yarış',
    newRecord: '🎉 YENİ PİST REKORU!',
    equipped: 'SEÇİLİ',
    equip: 'SEÇ',
    buy: 'AL',
    upgrade: 'GELİŞTİR',
    maxed: 'MAKS',
    claim: 'AL',
    claimed: 'ALINDI',
    playerPlaceholder: 'Sürücü Adın',
    storeStubNote: 'Reklam & Garaj IAP SDK altyapısı hazır (şu an devre dışı — saf ücretsiz yarış).',
    challengeText: (name: string, score: number) =>
      `🏎️ ${name} sana meydan okudu: ${score.toLocaleString('tr-TR')} puan! Bu hızı geçebilir misin?`,
    ranks: ['Sokak Çaylağı', 'Asfalt Avcısı', 'Drift Ustası', 'Apex Pilotu', 'Pist Efsanesi'],
    goTitles: ['🏁 Süre Bitti!', '💥 Sert Çarpışma!', '🏆 Efsanevi Sürüş!']
  },
  en: {
    studioTag: 'YD DIGITAL STUDIO • ARCADE RACING',
    subtitle: 'Drift sweeping neon corners, weave near-misses to charge Nitro & shatter 350+ km/h!',
    playCircuit: 'CHECKPOINT TOUR',
    playBlitz: 'HIGHWAY BLITZ',
    garage: 'Garage & Tuning',
    seasonPass: 'Season Track',
    leaders: 'Leaders',
    howToPlay: 'How to Play',
    privacy: 'Privacy',
    legal: 'Legal',
    score: 'SCORE',
    speedUnit: 'KM/H',
    time: 'TIME',
    nitro: 'NITRO',
    bestScore: 'BEST',
    credits: 'CREDITS',
    topSpeed: 'TOP SPEED',
    nearMiss: '⚡ NEAR MISS!',
    checkpointHit: '🏁 CHECKPOINT! +18s!',
    nitroReady: '🔥 NITRO READY!',
    garageTitle: '🏎️ Supercar Garage & Tuning',
    seasonTitle: '🎖️ Neon Drift Season Track',
    leadersTitle: '🏆 Track Records',
    paused: 'Race Paused',
    resume: 'Resume Race',
    mainMenu: 'Back to Garage',
    challengeFriends: 'Challenge Rivals',
    saveCard: 'Save Card',
    playAgain: 'Race Again',
    newRecord: '🎉 NEW TRACK RECORD!',
    equipped: 'SELECTED',
    equip: 'DRIVE',
    buy: 'BUY',
    upgrade: 'TUNE',
    maxed: 'MAX',
    claim: 'CLAIM',
    claimed: 'CLAIMED',
    playerPlaceholder: 'Driver Name',
    storeStubNote: 'Ad & Garage IAP SDK architecture ready (currently disabled — pure free racing).',
    challengeText: (name: string, score: number) =>
      `🏎️ ${name} challenged you: ${score.toLocaleString('en-US')} pts! Can you outdrive this run?`,
    ranks: ['Street Rookie', 'Asphalt Hunter', 'Drift Master', 'Apex Pilot', 'Track Legend'],
    goTitles: ['🏁 Time Up!', '💥 Heavy Impact!', '🏆 Legendary Run!']
  }
} as const;

export function getRankName(score: number, lang: Lang): string {
  const ranks = TRANSLATIONS[lang].ranks;
  if (score >= 30000) return ranks[4];
  if (score >= 15000) return ranks[3];
  if (score >= 6000) return ranks[2];
  if (score >= 2000) return ranks[1];
  return ranks[0];
}

export function getInfoHtml(tab: InfoTab, lang: Lang): { title: string; html: string } {
  if (lang === 'tr') {
    if (tab === 'howto') {
      return {
        title: '❓ Nasıl Oynanır',
        html: `
          <div class="info-section">
            <h3>🏎️ Kontroller (Mobil &amp; Masaüstü)</h3>
            <ul>
              <li><strong>Direksiyon:</strong> Ekranda parmağını/fareyi sağa sola kaydır veya <code>A/D</code> / <code>←/→</code> tuşlarını kullan.</li>
              <li><strong>Nitro Boost:</strong> Sağ alttaki <strong>🔥 NİTRO</strong> butonuna bas veya <code>SPACE</code> / <code>↑</code> tuşuna basılı tut!</li>
              <li><strong>Fren / Keskin Drift:</strong> <code>↓</code> / <code>S</code> veya sol alt fren butonu.</li>
            </ul>
          </div>
          <div class="info-section">
            <h3>⚡ Yakın Geçiş &amp; Drift Komboları</h3>
            <p>Trafik araçlarının hemen yanından hızla geçerek <strong>YAKIN GEÇİŞ</strong> bonusu + Nitro enerjisi kazan! Virajlarda kayarak drift puanı topla.</p>
          </div>
          <div class="info-section">
            <h3>🛠️ Garaj &amp; Modifikasyon</h3>
            <p>Yarışlardan kazandığın 🪙 Kredilerle <strong>Motor, Turbo, Nitro Tankı ve Yol Tutuş</strong> seviyelerini yükselt, 4 farklı süper aracı garajına ekle!</p>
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
            <p>Apex Velocity; rekorlarınızı, garaj araçlarınızı, tuning seviyelerinizi ve sürücü adınızı yalnızca kendi cihazınızda (<code>localStorage</code>) saklar. Kişisel veri satılmaz.</p>
          </div>
          <div class="info-section">
            <h3>💰 Reklam &amp; Satın Alma Altyapısı</h3>
            <p>Ödüllü video ve garaj satın alma SDK kancaları hazırdır ancak şu an devre dışıdır. Etkinleştirildiğinde Apple App Store ve Google Play kurallarına tam uyum sağlanır.</p>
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
          <p><strong>Apex Velocity: Neon Drift</strong> © 2026–2027 YD Digital Studio. Perspektif yarış motoru, araç tasarımları ve prosedürel motor sesleri YD Digital Studio'ya aittir.</p>
        </div>
        <div class="info-section">
          <h3>🌐 Platform &amp; İletişim</h3>
          <p>Web (PWA), iOS ve Android sürümleri Capacitor altyapısı ile çalışır. İletişim: <strong>destek@yddigitalstudio.com</strong></p>
        </div>
      `
    };
  }

  if (tab === 'howto') {
    return {
      title: '❓ How to Play',
      html: `
        <div class="info-section">
          <h3>🏎️ Controls</h3>
          <ul>
            <li><strong>Steer:</strong> Drag left/right on screen or use <code>A/D</code> / <code>←/→</code>.</li>
            <li><strong>Nitro Boost:</strong> Tap <strong>🔥 NITRO</strong> or hold <code>SPACE</code> / <code>↑</code>!</li>
            <li><strong>Brake / Drift:</strong> Hold <code>↓</code> / <code>S</code> or the brake button.</li>
          </ul>
        </div>
        <div class="info-section">
          <h3>⚡ Near-Miss &amp; Garage Tuning</h3>
          <p>Weave past traffic closely for <strong>NEAR MISS</strong> bonuses &amp; Nitro charge! Spend earned 🪙 Credits in the Garage to unlock 4 Supercars and tune Engine, Turbo, Nitro &amp; Handling.</p>
        </div>
      `
    };
  }
  if (tab === 'privacy') {
    return {
      title: '🔒 Privacy Policy',
      html: `
        <div class="info-section">
          <h3>📱 Local Storage &amp; SDKs</h3>
          <p>Progress is stored locally via <code>localStorage</code>. Ad &amp; IAP SDKs are pre-integrated and disabled by default. <a class="info-ext-link" href="./privacy_policy.html" target="_blank" rel="noopener">Full Privacy Policy ↗</a></p>
        </div>
      `
    };
  }
  return {
    title: '⚖️ Legal Notices',
    html: `
      <div class="info-section">
        <h3>© Copyright</h3>
        <p><strong>Apex Velocity: Neon Drift</strong> © 2026–2027 YD Digital Studio. Contact: <strong>destek@yddigitalstudio.com</strong></p>
      </div>
    `
  };
}
