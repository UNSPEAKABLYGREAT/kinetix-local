import fs from 'node:fs';
import path from 'node:path';
import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

function localModels404Plugin(): Plugin {
  return {
    name: 'local-models-404',
    configureServer(server) {
      server.middlewares.use('/models', (req, res, next) => {
        const cleanUrl = decodeURIComponent((req.url || '').split('?')[0]);
        const filePath = path.join(__dirname, 'public', 'models', cleanUrl);
        if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
          return next();
        }
        res.statusCode = 404;
        res.end('Model file not found');
      });
    },
  };
}

function localReleasesPlugin(): Plugin {
  const repoRoot = path.resolve(__dirname, '..');
  const allowedFiles: Record<string, { diskName: string; mime: string }> = {
    '/KinetixLocal.apk': {
      diskName: 'KinetixLocal.apk',
      mime: 'application/vnd.android.package-archive',
    },
    '/KinetixLocal-Setup-1.0.0.exe': {
      diskName: 'KinetixLocal-Setup-1.0.0.exe',
      mime: 'application/vnd.microsoft.portable-executable',
    },
  };

  const attachMiddleware = (middlewares: { use: Function }) => {
    middlewares.use('/releases', (req: { url?: string }, res: any, next: Function) => {
      const cleanUrl = decodeURIComponent((req.url || '').split('?')[0]);
      const match = allowedFiles[cleanUrl];
      if (!match) return next();
      const absPath = path.join(repoRoot, match.diskName);
      if (!fs.existsSync(absPath)) {
        res.statusCode = 404;
        res.end(`${match.diskName} not built yet`);
        return;
      }
      const stat = fs.statSync(absPath);
      res.setHeader('Content-Type', match.mime);
      res.setHeader('Content-Length', stat.size);
      res.setHeader('Content-Disposition', `attachment; filename="${match.diskName}"`);
      fs.createReadStream(absPath).pipe(res);
    });
  };

  return {
    name: 'local-releases-stream',
    configureServer(server) {
      attachMiddleware(server.middlewares);
    },
    configurePreviewServer(server) {
      attachMiddleware(server.middlewares);
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const apiKey = env.VITE_GEMINI_API_KEY || env.GEMINI_API_KEY || '';

  return {
    plugins: [react(), tailwindcss(), localModels404Plugin(), localReleasesPlugin()],
    define: {
      'process.env.GEMINI_API_KEY': JSON.stringify(apiKey),
    },
    server: {
      watch: {
        ignored: ['**/public/models/**', '**/public/ort/**', '**/public/samples/**', '**/public/advert/**'],
      },
    },
    build: {
      target: 'esnext',
    },
    worker: {
      format: 'es',
    },
    optimizeDeps: {
      exclude: ['@huggingface/transformers'],
    },
  };
});
