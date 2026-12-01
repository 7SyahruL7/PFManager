import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { build as viteBuild } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import esbuild from 'esbuild';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');
const tmpDistDir = path.resolve(rootDir, '.gas-dist');
const gasDir = path.resolve(rootDir, 'gas');
const publicGasDir = path.resolve(rootDir, 'public/gas');

async function main() {
  fs.rmSync(tmpDistDir, { recursive: true, force: true });

  await viteBuild({
    configFile: false,
    root: rootDir,
    publicDir: false,
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: {
        '@': rootDir,
      },
    },
    build: {
      outDir: tmpDistDir,
      emptyOutDir: true,
      cssCodeSplit: false,
      assetsInlineLimit: 10 * 1024 * 1024,
      rollupOptions: {
        output: {
          inlineDynamicImports: true,
        },
      },
    },
  });

  const assetsDir = path.join(tmpDistDir, 'assets');
  const assetFiles = fs.existsSync(assetsDir) ? fs.readdirSync(assetsDir) : [];

  const cssChunks = assetFiles
    .filter((f) => f.endsWith('.css'))
    .map((f) => fs.readFileSync(path.join(assetsDir, f), 'utf8'));

  const jsEntry = assetFiles.find((f) => f.endsWith('.js'));
  if (!jsEntry) {
    throw new Error('Tidak ditemukan bundle JS di .gas-dist/assets');
  }

  const jsBundleResult = esbuild.buildSync({
    entryPoints: [path.join(assetsDir, jsEntry)],
    bundle: true,
    minify: true,
    format: 'iife',
    target: 'es2020',
    write: false,
  });

  const rawJs = jsBundleResult.outputFiles[0].text;
  // Prevent premature </script> or HTML comment parsing inside inline <script>
  const safeJs = rawJs
    .replace(/<\/script/gi, '<\\/script')
    .replace(/<!--/g, '<\\!--');

  const safeCss = cssChunks
    .join('\n')
    .replace(/<\/style/gi, '<\\/style');

  const singleHtml = `<!doctype html>
<html lang="id">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
    <title>Personal Financial Manager</title>
    <meta name="description" content="Aplikasi pencatatan keuangan pribadi dan bersama dengan akuntansi double-entry, tabungan target, dan template transaksi per user." />
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap" rel="stylesheet" />
    <style>${safeCss}</style>
  </head>
  <body>
    <div id="root"></div>
    <script>${safeJs}</script>
  </body>
</html>
`;

  fs.mkdirSync(gasDir, { recursive: true });
  fs.mkdirSync(publicGasDir, { recursive: true });

  fs.writeFileSync(path.join(gasDir, 'index.html'), singleHtml, 'utf8');
  fs.writeFileSync(path.join(publicGasDir, 'index.html'), singleHtml, 'utf8');

  const kodeGsPath = path.join(gasDir, 'Kode.gs');
  if (fs.existsSync(kodeGsPath)) {
    fs.copyFileSync(kodeGsPath, path.join(publicGasDir, 'Kode.gs'));
  }

  fs.rmSync(tmpDistDir, { recursive: true, force: true });

  const sizeKb = (Buffer.byteLength(singleHtml, 'utf8') / 1024).toFixed(1);
  console.log(`GAS single-file index.html generated (${sizeKb} KB) -> gas/index.html & public/gas/index.html`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
