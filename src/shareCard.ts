import { getRankName, Lang, TRANSLATIONS } from './i18n';
import { DragRunStats } from './game';

export function generateShareCard(params: {
  driverName: string;
  carName: string;
  stats: DragRunStats;
  lang: Lang;
}): string {
  const { driverName, carName, stats, lang } = params;
  const c = document.createElement('canvas');
  c.width = 960;
  c.height = 540;
  const ctx = c.getContext('2d');
  if (!ctx) return '';

  // Background gradient
  const bg = ctx.createLinearGradient(0, 0, 960, 540);
  bg.addColorStop(0, '#050811');
  bg.addColorStop(0.55, '#0f172a');
  bg.addColorStop(1, '#111827');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 960, 540);

  // Subtle strip grid
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.08)';
  ctx.lineWidth = 1;
  for (let x = 0; x < 960; x += 40) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 540);
    ctx.stroke();
  }

  // Outer neon border
  ctx.strokeStyle = stats.won ? '#38bdf8' : '#f59e0b';
  ctx.lineWidth = 4;
  ctx.strokeRect(20, 20, 920, 500);

  // Header
  ctx.fillStyle = '#38bdf8';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText('YD DIGITAL STUDIO • APEX VELOCITY TIME SLIP', 52, 68);

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 44px sans-serif';
  ctx.fillText(driverName.toUpperCase(), 52, 126);

  ctx.fillStyle = '#fbbf24';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText(`${carName}  •  ${getRankName(stats.etSec, lang)}`, 52, 162);

  // Distance badge
  const distLabel = stats.mode === 'quarter' ? '1/4 MILE (402m)' : '1/2 MILE (804m)';
  ctx.fillStyle = 'rgba(56, 189, 248, 0.16)';
  ctx.fillRect(670, 52, 238, 44);
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(670, 52, 238, 44);
  ctx.fillStyle = '#e0f2fe';
  ctx.font = 'bold 18px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(distLabel, 789, 80);
  ctx.textAlign = 'left';

  // Metric cards
  const metrics = [
    { label: stats.mode === 'quarter' ? '1/4 ET' : '1/2 ET', val: `${stats.etSec.toFixed(3)} s`, hi: true },
    { label: 'RT (TEPKİ)', val: `${stats.rtSec.toFixed(3)} s`, hi: false },
    { label: '0-100 KM/H', val: stats.zeroHundredSec > 0 ? `${stats.zeroHundredSec.toFixed(2)} s` : '—', hi: false },
    { label: 'TRAP SPEED', val: `${Math.round(stats.trapKmh)} km/h`, hi: false },
    { label: 'MAX TURBO', val: `+${stats.maxBar.toFixed(2)} BAR`, hi: false },
    { label: 'RESULT', val: stats.won ? (lang === 'tr' ? 'KAZANDI 🏆' : 'WIN 🏆') : (lang === 'tr' ? '2. SIRA' : '2ND'), hi: stats.won }
  ];

  metrics.forEach((m, idx) => {
    const col = idx % 3;
    const row = Math.floor(idx / 3);
    const x = 52 + col * 290;
    const y = 205 + row * 125;
    ctx.fillStyle = m.hi ? 'rgba(14, 116, 144, 0.28)' : 'rgba(30, 41, 59, 0.72)';
    ctx.fillRect(x, y, 270, 102);
    ctx.strokeStyle = m.hi ? '#38bdf8' : 'rgba(148, 163, 184, 0.3)';
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, 270, 102);

    ctx.fillStyle = '#94a3b8';
    ctx.font = 'bold 15px sans-serif';
    ctx.fillText(m.label, x + 18, y + 34);

    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 34px sans-serif';
    ctx.fillText(m.val, x + 18, y + 78);
  });

  // Footer URL
  ctx.fillStyle = '#64748b';
  ctx.font = '16px sans-serif';
  ctx.fillText('yddigitalstudio.com/oyunlar  •  Mobile & Web Drag Simulator', 52, 492);

  return c.toDataURL('image/png');
}

export function downloadShareCard(dataUrl: string, filename = 'apex-velocity-timeslip.png'): void {
  if (!dataUrl) return;
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

export async function shareOrCopyChallenge(params: {
  driverName: string;
  etSec: number;
  lang: Lang;
}): Promise<'shared' | 'copied'> {
  const { driverName, etSec, lang } = params;
  const etMs = Math.round(etSec * 1000);
  const url = `${window.location.origin}${window.location.pathname}?c=${etMs}&n=${encodeURIComponent(driverName)}`;
  const text = `${TRANSLATIONS[lang].challengeText(driverName, etMs)}\n${url}`;

  if (navigator.share) {
    try {
      await navigator.share({
        title: 'Apex Velocity — 1/4 Mile Challenge',
        text,
        url
      });
      return 'shared';
    } catch {
      // fall back to clipboard
    }
  }
  if (navigator.clipboard) {
    await navigator.clipboard.writeText(text);
  }
  return 'copied';
}
