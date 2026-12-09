import fs from 'node:fs';
import path from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

function finalizeStorefrontOutput(): Plugin {
  return {
    name: 'finalize-storefront-output',
    closeBundle() {
      const outDir = path.resolve(__dirname, 'dist-storefront');
      const srcHtml = path.join(outDir, 'storefront.html');
      const dstHtml = path.join(outDir, 'index.html');
      if (fs.existsSync(srcHtml)) {
        fs.renameSync(srcHtml, dstHtml);
      }
      const iconSrc = path.resolve(__dirname, 'public', 'icon.svg');
      if (fs.existsSync(iconSrc)) {
        fs.copyFileSync(iconSrc, path.join(outDir, 'icon.svg'));
      }
      fs.writeFileSync(path.join(outDir, '.nojekyll'), '');
    },
  };
}

export default defineConfig({
  base: '/kinetix-local/',
  publicDir: false,
  plugins: [react(), tailwindcss(), finalizeStorefrontOutput()],
  build: {
    outDir: 'dist-storefront',
    emptyOutDir: true,
    target: 'esnext',
    rollupOptions: {
      input: path.resolve(__dirname, 'storefront.html'),
    },
  },
});
