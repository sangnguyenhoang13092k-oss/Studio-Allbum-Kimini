import express from 'express';
import type { Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

function isValidDriveId(id: string): boolean {
  return /^[a-zA-Z0-9_-]{10,64}$/.test(id);
}

async function fetchTextWithTimeout(url: string, timeoutMs = 12000): Promise<string> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'vi-VN,vi;q=0.9,en-US;q=0.8,en;q=0.7',
      },
    });
    if (!res.ok) return '';
    return await res.text();
  } catch {
    return '';
  } finally {
    clearTimeout(timer);
  }
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '4mb' }));

  // Proxy lấy HTML thư mục Google Drive để trích xuất ảnh gốc không bị chặn CORS
  app.get('/api/drive/folder', async (req: Request, res: Response) => {
    const folderId = String(req.query.id || '').trim();
    if (!isValidDriveId(folderId)) {
      res.status(400).json({ error: 'Invalid folder id' });
      return;
    }

    const urls = [
      `https://drive.google.com/embeddedfolderview?id=${encodeURIComponent(folderId)}#list`,
      `https://drive.google.com/embeddedfolderview?id=${encodeURIComponent(folderId)}`,
      `https://drive.google.com/drive/folders/${encodeURIComponent(folderId)}`,
    ];

    for (const target of urls) {
      const html = await fetchTextWithTimeout(target);
      if (html && (html.includes('flip-entry') || html.includes('AF_initDataCallback') || html.includes('data-id'))) {
        res.json({ html });
        return;
      }
    }

    res.status(404).json({ error: 'Unable to fetch public folder listing' });
  });

  // Proxy lấy tên tệp thật từ trang chi tiết file Google Drive
  app.get('/api/drive/filename', async (req: Request, res: Response) => {
    const fileId = String(req.query.id || '').trim();
    if (!isValidDriveId(fileId)) {
      res.status(400).json({ error: 'Invalid file id' });
      return;
    }

    const targets = [
      `https://drive.google.com/file/d/${encodeURIComponent(fileId)}/view`,
      `https://drive.google.com/open?id=${encodeURIComponent(fileId)}`,
    ];

    for (const target of targets) {
      const html = await fetchTextWithTimeout(target, 9000);
      if (html) {
        res.json({ html });
        return;
      }
    }

    res.status(404).json({ error: 'File metadata unavailable' });
  });

  // Proxy tải ảnh Google Drive phục vụ ghép dải chân Studio lên Canvas mà không dính lỗi CORS
  app.get('/api/drive/image', async (req: Request, res: Response) => {
    const fileId = String(req.query.id || '').trim();
    if (!isValidDriveId(fileId)) {
      res.status(400).send('Invalid file id');
      return;
    }

    const candidates = [
      `https://lh3.googleusercontent.com/d/${encodeURIComponent(fileId)}=w2000`,
      `https://drive.google.com/thumbnail?id=${encodeURIComponent(fileId)}&sz=w2000`,
    ];

    for (const imgUrl of candidates) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 15000);
      try {
        const upstream = await fetch(imgUrl, {
          signal: controller.signal,
          headers: {
            'User-Agent': 'Mozilla/5.0',
          },
        });
        if (!upstream.ok) continue;
        const contentType = upstream.headers.get('content-type') || 'image/jpeg';
        if (!contentType.startsWith('image/')) continue;
        const arrayBuf = await upstream.arrayBuffer();
        res.setHeader('Content-Type', contentType);
        res.setHeader('Cache-Control', 'public, max-age=3600');
        res.send(Buffer.from(arrayBuf));
        clearTimeout(timer);
        return;
      } catch {
        // try next candidate
      } finally {
        clearTimeout(timer);
      }
    }

    res.status(502).send('Unable to fetch Drive image');
  });

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      const indexPath = path.join(distDir, 'index.html');
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(404).send('Build output not found');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
