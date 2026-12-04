import type { Photo } from '../types/studio';

const IMAGE_EXT_RE = /\.(jpg|jpeg|png|webp|gif|bmp|heic|tif|tiff|cr2|cr3|nef|arw)$/i;

export function extractDriveId(url: string): string {
  if (!url) return '';
  const patterns = [
    /\/folders\/([a-zA-Z0-9_-]+)/,
    /\/file\/d\/([a-zA-Z0-9_-]+)/,
    /[?&]id=([a-zA-Z0-9_-]+)/,
  ];
  for (const p of patterns) {
    const match = url.match(p);
    if (match && match[1]) return match[1];
  }
  if (/^[a-zA-Z0-9_-]{15,}$/.test(url.trim())) return url.trim();
  return '';
}

export function extractPhotosFromDriveHtml(htmlText: string): Photo[] {
  const map = new Map<string, Photo>();
  const docHtml = new DOMParser().parseFromString(htmlText, 'text/html');

  // 1. Cấu trúc .flip-entry từ embeddedfolderview
  const entries = docHtml.querySelectorAll('.flip-entry');
  entries.forEach((entry) => {
    const fileId = (entry.getAttribute('id') || '').replace(/^entry-/, '').trim();
    const titleEl = entry.querySelector('.flip-entry-title');
    const fileName = titleEl ? (titleEl.textContent || '').trim() : '';
    if (fileId && fileName && IMAGE_EXT_RE.test(fileName)) {
      map.set(fileId, {
        id: `drv_${fileId}`,
        name: fileName,
        driveFileId: fileId,
        url: `https://drive.google.com/thumbnail?id=${fileId}&sz=w1600`,
      });
    }
  });

  // 2. Cấu trúc data-id từ trang Google Drive đầy đủ
  if (map.size === 0) {
    const dataIdNodes = docHtml.querySelectorAll('[data-id]');
    dataIdNodes.forEach((node) => {
      const fileId = node.getAttribute('data-id') || '';
      const label = node.getAttribute('aria-label') || node.getAttribute('data-tooltip') || node.textContent || '';
      const cleanName = label.trim().split('\n')[0].trim();
      if (fileId.length >= 15 && IMAGE_EXT_RE.test(cleanName)) {
        map.set(fileId, {
          id: `drv_${fileId}`,
          name: cleanName,
          driveFileId: fileId,
          url: `https://drive.google.com/thumbnail?id=${fileId}&sz=w1600`,
        });
      }
    });
  }

  // 3. Regex trích xuất cặp [ID, Tên_File_Ảnh] trong payload JSON của Google Drive
  if (map.size === 0) {
    const normalized = htmlText.replace(/\\u0022/g, '"').replace(/\\\//g, '/');
    const jsonRegex =
      /\["([a-zA-Z0-9_-]{20,45})"(?:,\[[^\]]*\])?,"([^"\\]+\.(?:jpg|jpeg|png|webp|gif|bmp|heic|tif|tiff|cr2|cr3|nef|arw))"/gi;
    let match: RegExpExecArray | null;
    while ((match = jsonRegex.exec(normalized)) !== null) {
      const fileId = match[1];
      const fileName = match[2].replace(/\\u003d/g, '=').replace(/\\u0026/g, '&').trim();
      if (!map.has(fileId)) {
        map.set(fileId, {
          id: `drv_${fileId}`,
          name: fileName,
          driveFileId: fileId,
          url: `https://drive.google.com/thumbnail?id=${fileId}&sz=w1600`,
        });
      }
    }
  }

  const results = Array.from(map.values());
  results.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' }));
  return results;
}

export function extractDriveFilenameFromFileHtml(htmlText: string): string {
  if (!htmlText) return '';
  const cleanTitle = (raw: string) => {
    if (!raw) return '';
    const decoded =
      new DOMParser().parseFromString(`<!doctype html><body>${raw}`, 'text/html').body.textContent || raw;
    return decoded.replace(/\s*-\s*Google Drive\s*$/i, '').trim();
  };

  const ogMatch =
    htmlText.match(/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)["']/i) ||
    htmlText.match(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:title["']/i);
  if (ogMatch && ogMatch[1]) {
    const name = cleanTitle(ogMatch[1]);
    if (name && name.toLowerCase() !== 'google drive') return name;
  }

  const itemPropMatch = htmlText.match(/<meta[^>]+itemprop=["']name["'][^>]+content=["']([^"']+)["']/i);
  if (itemPropMatch && itemPropMatch[1]) {
    const name = cleanTitle(itemPropMatch[1]);
    if (name && name.toLowerCase() !== 'google drive') return name;
  }

  const titleMatch = htmlText.match(/<title>([^<]+?)\s*-\s*Google Drive<\/title>/i);
  if (titleMatch && titleMatch[1]) {
    const name = cleanTitle(titleMatch[1]);
    if (name && name.toLowerCase() !== 'google drive') return name;
  }

  return '';
}

export async function fetchPhotosFromDriveFolder(folderId: string): Promise<Photo[]> {
  // 1. Ưu tiên gọi proxy backend nội bộ (/api/drive/folder)
  try {
    const res = await fetch(`/api/drive/folder?id=${encodeURIComponent(folderId)}`);
    if (res.ok) {
      const data = (await res.json()) as { html?: string };
      if (data.html) {
        const extracted = extractPhotosFromDriveHtml(data.html);
        if (extracted.length > 0) return extracted;
      }
    }
  } catch {
    // fallback below
  }

  // 2. Dự phòng nếu chạy ở chế độ HTML tĩnh trên GitHub / Google Sites
  const embeddedListUrl = `https://drive.google.com/embeddedfolderview?id=${encodeURIComponent(folderId)}#list`;
  const embeddedUrl = `https://drive.google.com/embeddedfolderview?id=${encodeURIComponent(folderId)}`;
  const fullFolderUrl = `https://drive.google.com/drive/folders/${encodeURIComponent(folderId)}`;

  const endpoints = [
    { url: `https://api.allorigins.win/get?url=${encodeURIComponent(embeddedListUrl)}`, isJson: true },
    { url: `https://api.codetabs.com/v1/proxy?quest=${encodeURIComponent(embeddedListUrl)}`, isJson: false },
    { url: `https://corsproxy.io/?${encodeURIComponent(embeddedUrl)}`, isJson: false },
    { url: `https://api.allorigins.win/get?url=${encodeURIComponent(fullFolderUrl)}`, isJson: true },
  ];

  for (const ep of endpoints) {
    try {
      const res = await fetch(ep.url);
      if (!res.ok) continue;
      let htmlText = '';
      if (ep.isJson) {
        const json = (await res.json()) as { contents?: string };
        htmlText = json?.contents || '';
      } else {
        htmlText = await res.text();
      }
      if (htmlText) {
        const found = extractPhotosFromDriveHtml(htmlText);
        if (found.length > 0) return found;
      }
    } catch {
      // continue
    }
  }

  return [];
}

export async function fetchSingleDriveFilename(fileId: string): Promise<string> {
  // 1. Ưu tiên backend proxy nội bộ
  try {
    const res = await fetch(`/api/drive/filename?id=${encodeURIComponent(fileId)}`);
    if (res.ok) {
      const data = (await res.json()) as { html?: string };
      if (data.html) {
        const name = extractDriveFilenameFromFileHtml(data.html);
        if (name) return name;
      }
    }
  } catch {
    // fallback below
  }

  // 2. Dự phòng CORS proxy công cộng
  const targetUrls = [
    `https://drive.google.com/file/d/${encodeURIComponent(fileId)}/view`,
    `https://drive.google.com/open?id=${encodeURIComponent(fileId)}`,
  ];

  for (const target of targetUrls) {
    const proxies = [
      { url: `https://api.allorigins.win/get?url=${encodeURIComponent(target)}`, isJson: true },
      { url: `https://api.codetabs.com/v1/proxy?quest=${encodeURIComponent(target)}`, isJson: false },
      { url: `https://corsproxy.io/?${encodeURIComponent(target)}`, isJson: false },
    ];

    for (const p of proxies) {
      try {
        const res = await fetch(p.url);
        if (!res.ok) continue;
        let html = '';
        if (p.isJson) {
          const data = (await res.json()) as { contents?: string };
          html = data?.contents || '';
        } else {
          html = await res.text();
        }
        const foundName = extractDriveFilenameFromFileHtml(html);
        if (foundName) return foundName;
      } catch {
        // continue
      }
    }
  }

  return '';
}

export function parseManualDriveInput(rawText: string): { photos: Photo[]; fromHtml: boolean } {
  const raw = rawText.trim();
  if (!raw) return { photos: [], fromHtml: false };

  const fromHtml = extractPhotosFromDriveHtml(raw);
  if (fromHtml.length > 0) {
    return { photos: fromHtml, fromHtml: true };
  }

  const items = raw
    .split(/[,\n]+/)
    .map((l) => l.trim())
    .filter(Boolean);

  const parsed: Photo[] = [];
  const seenIds = new Set<string>();

  items.forEach((item, idx) => {
    const parts = item.split('|').map((s) => s.trim());
    const fId = extractDriveId(parts.length >= 2 ? parts[1] : parts[0]);
    const link = parts.length >= 2 ? parts[1] : parts[0];
    const hasExplicitName = parts.length >= 2 && Boolean(parts[0]);

    const name = hasExplicitName
      ? parts[0]
      : fId
        ? `Drive_${fId.slice(0, 6)}.JPG`
        : `Anh_${idx + 1}.JPG`;

    const uniqueKey = fId || link;
    if ((fId || link.startsWith('http') || link.startsWith('/')) && !seenIds.has(uniqueKey)) {
      seenIds.add(uniqueKey);
      parsed.push({
        id: fId ? `drv_${fId}` : `man_${Date.now()}_${idx}`,
        name,
        driveFileId: fId || null,
        needsRealName: Boolean(fId && !hasExplicitName),
        url: fId ? `https://drive.google.com/thumbnail?id=${fId}&sz=w1600` : link,
      });
    }
  });

  return { photos: parsed, fromHtml: false };
}
