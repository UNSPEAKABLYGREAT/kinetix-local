const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { app, BrowserWindow, shell } = require('electron');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.woff2': 'font/woff2',
  '.wasm': 'application/wasm',
  '.onnx': 'application/octet-stream',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.mp3': 'audio/mpeg',
  '.webmanifest': 'application/manifest+json',
};

function resolveWwwDir() {
  if (app.isPackaged) {
    return path.join(process.resourcesPath, 'www');
  }
  const localWww = path.join(__dirname, 'www');
  if (fs.existsSync(localWww)) return localWww;
  return path.join(__dirname, '..', 'kinetix-local', 'dist');
}

function startStaticServer(wwwDir) {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      const reqUrl = decodeURIComponent((req.url || '/').split('?')[0]);
      let relPath = reqUrl === '/' ? 'index.html' : reqUrl.replace(/^\/+/, '');
      let filePath = path.join(wwwDir, relPath);

      if (!filePath.startsWith(wwwDir)) {
        res.writeHead(403);
        res.end('Forbidden');
        return;
      }

      if (!fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) {
        if (relPath.startsWith('models/')) {
          res.writeHead(404);
          res.end('Model file not found');
          return;
        }
        filePath = path.join(wwwDir, 'index.html');
      }

      const stat = fs.statSync(filePath);
      const ext = path.extname(filePath).toLowerCase();
      const mime = MIME_TYPES[ext] || 'application/octet-stream';

      const range = req.headers.range;
      if (range) {
        const match = /bytes=(\d+)-(\d*)/.exec(range);
        if (match) {
          const start = Number(match[1]);
          const end = match[2] ? Math.min(stat.size - 1, Number(match[2])) : stat.size - 1;
          res.writeHead(206, {
            'Content-Range': `bytes ${start}-${end}/${stat.size}`,
            'Accept-Ranges': 'bytes',
            'Content-Length': end - start + 1,
            'Content-Type': mime,
          });
          fs.createReadStream(filePath, { start, end }).pipe(res);
          return;
        }
      }

      res.writeHead(200, {
        'Content-Length': stat.size,
        'Content-Type': mime,
        'Accept-Ranges': 'bytes',
      });
      fs.createReadStream(filePath).pipe(res);
    });

    server.on('error', () => {
      // Fallback to ephemeral port if 41740 is busy
      server.listen(0, '127.0.0.1', () => {
        const addr = server.address();
        resolve({ server, port: typeof addr === 'object' && addr ? addr.port : 41740 });
      });
    });

    server.listen(41740, '127.0.0.1', () => {
      resolve({ server, port: 41740 });
    });
  });
}

let staticServer = null;

async function createMainWindow() {
  const wwwDir = resolveWwwDir();
  const started = await startStaticServer(wwwDir);
  staticServer = started.server;

  const win = new BrowserWindow({
    width: 1340,
    height: 860,
    minWidth: 380,
    minHeight: 620,
    title: 'Kinetix Local — Offline AI Video Caption Studio',
    backgroundColor: '#070708',
    autoHideMenuBar: true,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  win.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: 'deny' };
  });

  await win.loadURL(`http://127.0.0.1:${started.port}/`);
}

app.whenReady().then(() => {
  void createMainWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      void createMainWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (staticServer) {
    staticServer.close();
    staticServer = null;
  }
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
