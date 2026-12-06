const DEFAULT_CAMERA_FAVICON_SVG =
  'data:image/svg+xml,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">' +
      '<rect width="64" height="64" rx="16" fill="#18181b"/>' +
      '<rect x="14" y="21" width="36" height="26" rx="6" fill="#fbbf24"/>' +
      '<path d="M24 21l3-5h10l3 5z" fill="#fbbf24"/>' +
      '<circle cx="32" cy="34" r="8" fill="#18181b"/>' +
      '<circle cx="32" cy="34" r="4" fill="#fde68a"/>' +
    '</svg>',
  );

function upsertIconLink(id: string, rel: string, href: string, type?: string): void {
  if (typeof document === 'undefined') return;
  let link = document.getElementById(id) as HTMLLinkElement | null;
  if (!link) {
    link = document.createElement('link');
    link.id = id;
    link.rel = rel;
    document.head.appendChild(link);
  }
  if (type) {
    link.type = type;
  } else {
    link.removeAttribute('type');
  }
  link.href = href;
}

function setFaviconHref(href: string, type?: string): void {
  // Remove any stale icon links without our managed IDs so browser picks up updates reliably
  const existing = document.querySelectorAll('link[rel~="icon"], link[rel="apple-touch-icon"]');
  existing.forEach((el) => {
    if (
      el.id !== 'app-favicon' &&
      el.id !== 'app-shortcut-favicon' &&
      el.id !== 'app-apple-touch-icon'
    ) {
      el.parentNode?.removeChild(el);
    }
  });

  upsertIconLink('app-favicon', 'icon', href, type);
  upsertIconLink('app-shortcut-favicon', 'shortcut icon', href, type);
  upsertIconLink('app-apple-touch-icon', 'apple-touch-icon', href);
}

function renderRoundedFaviconDataUrl(logoSrc: string): Promise<string> {
  return new Promise((resolve) => {
    const img = new Image();
    if (!logoSrc.startsWith('data:') && !logoSrc.startsWith('blob:') && !logoSrc.startsWith('/')) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => {
      try {
        const size = 64;
        const radius = 14;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(logoSrc);
          return;
        }

        ctx.beginPath();
        ctx.moveTo(radius, 0);
        ctx.arcTo(size, 0, size, size, radius);
        ctx.arcTo(size, size, 0, size, radius);
        ctx.arcTo(0, size, 0, 0, radius);
        ctx.arcTo(0, 0, size, 0, radius);
        ctx.closePath();
        ctx.clip();

        ctx.fillStyle = '#18181b';
        ctx.fillRect(0, 0, size, size);

        const iw = img.naturalWidth || img.width || size;
        const ih = img.naturalHeight || img.height || size;
        const scale = Math.max(size / iw, size / ih);
        const drawW = iw * scale;
        const drawH = ih * scale;
        const dx = (size - drawW) / 2;
        const dy = (size - drawH) / 2;
        ctx.drawImage(img, dx, dy, drawW, drawH);

        resolve(canvas.toDataURL('image/png'));
      } catch {
        resolve(logoSrc);
      }
    };
    img.onerror = () => resolve(logoSrc);
    img.src = logoSrc;
  });
}

let faviconTaskCounter = 0;

export async function syncDocumentBrand(
  studioName: string,
  studioLogo: string,
  subtitle?: string,
): Promise<void> {
  if (typeof document === 'undefined') return;

  const cleanName = (studioName || '').trim() || 'Studio Album Proofing';
  const cleanSub = (subtitle || '').trim() || 'Chọn Ảnh Album & Ảnh Cổng';
  const fullTitle = `${cleanName} — ${cleanSub}`;

  document.title = fullTitle;

  const ogTitle = document.querySelector('meta[property="og:title"]');
  if (ogTitle) {
    ogTitle.setAttribute('content', fullTitle);
  }

  const currentTask = ++faviconTaskCounter;
  const trimmedLogo = (studioLogo || '').trim();

  if (!trimmedLogo) {
    setFaviconHref(DEFAULT_CAMERA_FAVICON_SVG, 'image/svg+xml');
    return;
  }

  const resolvedDataUrl = await renderRoundedFaviconDataUrl(trimmedLogo);
  if (currentTask !== faviconTaskCounter) return;

  const isPngData = resolvedDataUrl.startsWith('data:image/png');
  setFaviconHref(resolvedDataUrl, isPngData ? 'image/png' : undefined);
}
