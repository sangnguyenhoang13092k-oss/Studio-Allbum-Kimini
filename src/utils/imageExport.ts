import { encodeWorkspaceParam } from '../services/storageService';
import type { Album, Photo, StudioSettings } from '../types/studio';

export function isSandboxOrIframeUrl(url: string): boolean {
  return !url || url.startsWith('blob:') || url.includes('googleusercontent.com') || url.includes('atari-embeds');
}

export function buildClientShareUrl(
  album: Album | null,
  publicSiteUrl: string,
  cloudWorkspaceUrl: string,
): string {
  if (!album) return '';
  const albumParam = encodeURIComponent(album.code || album.id);
  const wsParam = encodeWorkspaceParam(cloudWorkspaceUrl);
  const currentCleanUrl = typeof window !== 'undefined' ? window.location.href.split('?')[0].split('#')[0] : '';

  let baseUrl = (publicSiteUrl || '').trim().split('?')[0].split('#')[0];
  if (!baseUrl && !isSandboxOrIframeUrl(currentCleanUrl)) {
    baseUrl = currentCleanUrl;
  }

  if (baseUrl && baseUrl.includes('sites.google.com')) {
    return `${baseUrl}?album=${albumParam}`;
  }

  if (baseUrl) {
    const queryParts: string[] = [];
    if (wsParam) queryParts.push(`ws=${wsParam}`);
    queryParts.push(`album=${albumParam}`);
    return `${baseUrl}?${queryParts.join('&')}`;
  }

  if (currentCleanUrl.startsWith('http')) {
    const queryParts: string[] = [];
    if (wsParam) queryParts.push(`ws=${wsParam}`);
    queryParts.push(`album=${albumParam}`);
    return `${currentCleanUrl}?${queryParts.join('&')}`;
  }

  return '';
}

export async function copyTextToClipboard(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // fallback below
    }
  }

  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.style.position = 'fixed';
  textarea.style.opacity = '0';
  document.body.appendChild(textarea);
  textarea.select();
  let ok = false;
  try {
    ok = document.execCommand('copy');
  } catch {
    ok = false;
  }
  document.body.removeChild(textarea);
  return ok;
}

export function buildFullReportText(album: Album, studioName: string): string {
  const portalNames = (album.portalSelected || [])
    .map((id) => album.photos.find((p) => p.id === id)?.name)
    .filter(Boolean) as string[];
  const albumNames = (album.albumSelected || [])
    .map((id) => album.photos.find((p) => p.id === id)?.name)
    .filter(Boolean) as string[];

  let report = `=== KẾT QUẢ CHỌN ẢNH: ${album.title} (${studioName}) ===\n`;
  report += `Mã Album: ${album.code}\n`;
  report += `Khách hàng: ${album.clientName}\n`;
  report += `Thời gian lưu: ${album.lastSavedAt || 'Chưa lưu'}\n\n`;
  report += `1. ẢNH CỔNG (${portalNames.length}/${album.portalQuota}):\n${portalNames.join(', ') || '(Chưa chọn)'}\n\n`;
  report += `2. ẢNH ALBUM (${albumNames.length}/${album.albumQuota}):\n${albumNames.join(', ') || '(Chưa chọn)'}\n\n`;

  const notesEntries = Object.entries(album.photoNotes || {});
  report += `3. GÓP Ý CHỈNH SỬA TỪNG ẢNH (${notesEntries.length}):\n`;
  if (notesEntries.length === 0) {
    report += `(Không có)\n`;
  } else {
    notesEntries.forEach(([pid, note]) => {
      const pName = album.photos.find((p) => p.id === pid)?.name || pid;
      report += `- ${pName}: ${note}\n`;
    });
  }

  if (album.generalNote) {
    report += `\n4. GÓP Ý CHUNG:\n${album.generalNote}\n`;
  }

  return report;
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

async function loadCorsSafeImage(
  urlCandidates: string[],
): Promise<{ img: HTMLImageElement; revokeUrl: string | null }> {
  for (const srcUrl of urlCandidates) {
    if (!srcUrl) continue;
    const isSameOriginOrLocal =
      srcUrl.startsWith('data:') || srcUrl.startsWith('blob:') || srcUrl.startsWith('/');
    const img = await new Promise<HTMLImageElement | null>((resolve) => {
      const im = new Image();
      if (!isSameOriginOrLocal) {
        im.crossOrigin = 'anonymous';
      }
      im.onload = () => resolve(im);
      im.onerror = () => resolve(null);
      im.src = srcUrl;
    });
    if (img) return { img, revokeUrl: null };
  }

  const primaryUrl = urlCandidates.find((u) => u.startsWith('http'));
  if (!primaryUrl) {
    throw new Error('No image URL available');
  }

  const proxyUrls = [
    `https://corsproxy.io/?${encodeURIComponent(primaryUrl)}`,
    `https://api.codetabs.com/v1/proxy?quest=${encodeURIComponent(primaryUrl)}`,
  ];

  for (const pUrl of proxyUrls) {
    try {
      const res = await fetch(pUrl);
      if (!res.ok) continue;
      const blob = await res.blob();
      if (!blob || !blob.size) continue;
      const objUrl = URL.createObjectURL(blob);
      const blobImg = await new Promise<HTMLImageElement | null>((resolve) => {
        const im = new Image();
        im.onload = () => resolve(im);
        im.onerror = () => resolve(null);
        im.src = objUrl;
      });
      if (blobImg) return { img: blobImg, revokeUrl: objUrl };
      URL.revokeObjectURL(objUrl);
    } catch {
      // continue
    }
  }

  throw new Error('Unable to load image for export');
}

export async function downloadPhotoWithStudioBanner(
  photo: Photo,
  settings: StudioSettings,
): Promise<{ ok: boolean; fallbackUrl?: string }> {
  const candidates: string[] = [];
  if (photo.driveFileId) {
    // Ưu tiên proxy backend nội bộ không dính CORS
    candidates.push(`/api/drive/image?id=${encodeURIComponent(photo.driveFileId)}`);
    candidates.push(`https://lh3.googleusercontent.com/d/${photo.driveFileId}=w2000`);
    candidates.push(`https://drive.google.com/thumbnail?id=${photo.driveFileId}&sz=w2000`);
  }
  if (photo.url) {
    candidates.push(photo.url);
  }

  let loadedMain: { img: HTMLImageElement; revokeUrl: string | null } | null = null;
  let loadedLogo: { img: HTMLImageElement; revokeUrl: string | null } | null = null;

  try {
    loadedMain = await loadCorsSafeImage(candidates);
    const mainImg = loadedMain.img;

    if (settings.studioLogo) {
      try {
        loadedLogo = await loadCorsSafeImage([settings.studioLogo]);
      } catch {
        loadedLogo = null;
      }
    }

    const imgW = mainImg.naturalWidth || mainImg.width;
    const imgH = mainImg.naturalHeight || mainImg.height;
    const bannerH = Math.max(72, Math.round(Math.min(imgW, imgH) * 0.085));

    const canvas = document.createElement('canvas');
    canvas.width = imgW;
    canvas.height = imgH + bannerH;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas unavailable');

    ctx.drawImage(mainImg, 0, 0, imgW, imgH);
    ctx.fillStyle = '#18181B';
    ctx.fillRect(0, imgH, imgW, bannerH);

    const lineH = Math.max(2, Math.round(bannerH * 0.035));
    ctx.fillStyle = '#D97706';
    ctx.fillRect(0, imgH, imgW, lineH);

    const padX = Math.round(bannerH * 0.32);
    const logoSize = Math.round(bannerH * 0.64);
    const logoX = padX;
    const logoY = imgH + Math.round((bannerH - logoSize) / 2);

    ctx.save();
    drawRoundedRectPath(ctx, logoX, logoY, logoSize, logoSize, Math.round(logoSize * 0.2));
    ctx.fillStyle = '#27272A';
    ctx.fill();
    ctx.lineWidth = Math.max(1.5, logoSize * 0.03);
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.5)';
    ctx.stroke();
    ctx.clip();

    if (loadedLogo?.img) {
      ctx.drawImage(loadedLogo.img, logoX, logoY, logoSize, logoSize);
    } else {
      ctx.fillStyle = '#FBBF24';
      const iconW = logoSize * 0.5;
      const iconH = logoSize * 0.35;
      const ix = logoX + (logoSize - iconW) / 2;
      const iy = logoY + (logoSize - iconH) / 2 + logoSize * 0.03;
      drawRoundedRectPath(ctx, ix, iy, iconW, iconH, iconH * 0.18);
      ctx.fill();
      ctx.fillStyle = '#18181B';
      ctx.beginPath();
      ctx.arc(logoX + logoSize / 2, iy + iconH / 2, iconH * 0.25, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    const textX = logoX + logoSize + Math.round(bannerH * 0.26);
    const studioTitle = settings.studioName || 'Studio Album Proofing';
    const phoneLine = settings.studioPhone ? `Hotline: ${settings.studioPhone}` : settings.studioContactExtra || '';

    const titleFontSize = Math.max(16, Math.round(bannerH * 0.28));
    const subFontSize = Math.max(12, Math.round(bannerH * 0.21));

    ctx.textBaseline = 'middle';
    if (phoneLine) {
      ctx.font = `700 ${titleFontSize}px "Be Vietnam Pro", "Plus Jakarta Sans", sans-serif`;
      ctx.fillStyle = '#FCD34D';
      ctx.fillText(studioTitle, textX, imgH + bannerH * 0.37);

      ctx.font = `600 ${subFontSize}px "Plus Jakarta Sans", sans-serif`;
      ctx.fillStyle = '#E4E4E7';
      ctx.fillText(phoneLine, textX, imgH + bannerH * 0.69);
    } else {
      ctx.font = `700 ${titleFontSize}px "Be Vietnam Pro", "Plus Jakarta Sans", sans-serif`;
      ctx.fillStyle = '#FCD34D';
      ctx.fillText(studioTitle, textX, imgH + bannerH * 0.52);
    }

    const fileFontSize = Math.max(12, Math.round(bannerH * 0.22));
    ctx.font = `600 ${fileFontSize}px "JetBrains Mono", monospace`;
    ctx.fillStyle = '#A1A1AA';
    ctx.textAlign = 'right';
    ctx.fillText(photo.name, imgW - padX, imgH + bannerH * 0.52);

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((out) => resolve(out), 'image/jpeg', 0.94),
    );
    if (!blob) throw new Error('Canvas export failed');

    const dlUrl = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = dlUrl;
    const baseName = (photo.name || 'studio_photo.jpg').replace(/\.[^.]+$/, '');
    a.download = `${baseName}.jpg`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(dlUrl), 3000);
    return { ok: true };
  } catch {
    return { ok: false, fallbackUrl: photo.url };
  } finally {
    if (loadedMain?.revokeUrl) URL.revokeObjectURL(loadedMain.revokeUrl);
    if (loadedLogo?.revokeUrl) URL.revokeObjectURL(loadedLogo.revokeUrl);
  }
}

export function downloadConfiguredJsonBackup(settings: StudioSettings, albums: Album[]): void {
  const payload = {
    exportedAt: new Date().toISOString(),
    settings: {
      ...settings,
      adminPin: undefined,
    },
    albums,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `studio-backup-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
