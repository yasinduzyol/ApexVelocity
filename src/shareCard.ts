import { Share } from '@capacitor/share';
import { RaceRunStats } from './game';
import { getRankName, Lang } from './i18n';

export function renderShareCard(
  canvas: HTMLCanvasElement,
  driverName: string,
  stats: RaceRunStats,
  lang: Lang
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;

  const grad = ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, '#070414');
  grad.addColorStop(0.5, '#2b0d47');
  grad.addColorStop(1, '#0c234d');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = '#f72585';
  ctx.lineWidth = 4;
  ctx.strokeRect(10, 10, w - 20, h - 20);

  ctx.fillStyle = '#38bdf8';
  ctx.font = '800 13px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('YD DIGITAL STUDIO • NEON DRIFT', w / 2, 36);

  ctx.fillStyle = '#ffd166';
  ctx.font = '900 25px sans-serif';
  ctx.fillText('🏎️ APEX VELOCITY 🔥', w / 2, 68);

  const rank = getRankName(stats.score, lang);
  ctx.fillStyle = '#bae6fd';
  ctx.font = '700 17px sans-serif';
  ctx.fillText(`${driverName} • ${rank}`, w / 2, 102);

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 62px sans-serif';
  ctx.fillText(stats.score.toLocaleString(lang === 'tr' ? 'tr-TR' : 'en-US'), w / 2, 178);

  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.beginPath();
  ctx.roundRect(50, 206, w - 100, 48, 24);
  ctx.fill();

  ctx.fillStyle = '#f8fafc';
  ctx.font = '800 17px sans-serif';
  ctx.fillText(
    `🚀 ${stats.topSpeedKmh} km/h   |   ⚡ ${stats.nearMisses} Near Miss   |   🪙 +${stats.creditsEarned}`,
    w / 2,
    236
  );

  ctx.fillStyle = '#ffd166';
  ctx.font = '800 16px sans-serif';
  ctx.fillText(
    lang === 'tr' ? '🔥 BU HIZI GEÇEBİLİR MİSİN? HEMEN YARIŞ!' : '🔥 CAN YOU BEAT THIS TOP SPEED?',
    w / 2,
    296
  );
}

export async function shareChallenge(driverName: string, score: number, lang: Lang): Promise<boolean> {
  const baseUrl = window.location.origin + window.location.pathname;
  const url = `${baseUrl}?c=${score}&n=${encodeURIComponent(driverName)}`;
  const text =
    lang === 'tr'
      ? `🏎️ Apex Velocity'de ${score.toLocaleString('tr-TR')} puan yaptım! Bu hızı geçebilir misin? 🔥`
      : `🏎️ I scored ${score.toLocaleString('en-US')} in Apex Velocity! Can you outdrive me? 🔥`;

  try {
    await Share.share({
      title: 'Apex Velocity: Neon Drift',
      text,
      url,
      dialogTitle: lang === 'tr' ? 'Rakibe Meydan Oku' : 'Challenge Rivals'
    });
    return true;
  } catch {
    if (navigator.share) {
      try {
        await navigator.share({ title: 'Apex Velocity', text, url });
        return true;
      } catch {
        // cancelled
      }
    }
    try {
      await navigator.clipboard.writeText(`${text}\n${url}`);
      return true;
    } catch {
      return false;
    }
  }
}

export function downloadCard(canvas: HTMLCanvasElement): void {
  const link = document.createElement('a');
  link.download = 'apex-velocity-score.png';
  link.href = canvas.toDataURL('image/png');
  link.click();
}
