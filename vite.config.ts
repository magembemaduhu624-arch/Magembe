import fs from 'fs';
import path from 'path';
import {fileURLToPath} from 'url';
import {defineConfig} from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const htmlPages = [
  'index.html',
  'find-technician.html',
  'technician-profile.html',
  'technician-register.html',
  'customer-register.html',
  'login.html',
  'service-request.html',
  'customer-dashboard.html',
  'technician-dashboard.html',
  'admin-dashboard.html',
  'privacy.html',
  'terms.html',
];

const input = Object.fromEntries(
  htmlPages.map((page) => [
    page.replace(/\.html$/, ''),
    path.resolve(__dirname, page),
  ]),
);

export default defineConfig(() => {
  return {
    base: './',
    plugins: [
      {
        name: 'copy-static-public-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) return;
          const distDir = path.resolve(__dirname, 'dist');
          const cfgSrc = path.resolve(__dirname, 'firebase-applet-config.json');
          if (fs.existsSync(distDir) && fs.existsSync(cfgSrc)) {
            fs.copyFileSync(cfgSrc, path.resolve(distDir, 'firebase-applet-config.json'));
          }
        },
      },
    ],
    build: {
      rollupOptions: {
        input,
      },
    },
    server: {
      hmr: process.env.DISABLE_HMR !== 'true',
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
