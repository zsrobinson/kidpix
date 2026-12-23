import { defineConfig } from 'vite';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

const { version } = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'));
function revision() {
  try { return execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); }
  catch { return null; }
}

export default defineConfig(({ mode, command }) => ({
  base: './',
  define: { __APP_VERSION__: JSON.stringify(command === 'serve' ? `${version}-dev` : version) },
  plugins: [{
    name: 'kidpix-version',
    transformIndexHtml: html => ({
      // Development and test loads are not visits. Shipped builds keep the tag.
      html: command === 'serve' || process.env.KIDPIX_VISIT_COUNT === 'off' ? html.replace(/\s*<script async src="[^"]*\/rabbit\.js"><\/script>/, '') : html,
      tags: command === 'build' ? [{ tag: 'link', attrs: { rel: 'manifest', href: './manifest.webmanifest' }, injectTo: 'head' }] : [],
    }),
    generateBundle() {
      // Installed from the Home Screen, the studio opens without browser bars.
      this.emitFile({ type: 'asset', fileName: 'icon-512.png', source: readFileSync(new URL('./src/icons/icon-512.png', import.meta.url)) });
      this.emitFile({ type: 'asset', fileName: 'manifest.webmanifest', source: JSON.stringify({
        name: 'KID PIX 3D', short_name: 'Kid Pix', start_url: './', scope: './', display: 'standalone', orientation: 'landscape',
        background_color: '#080b15', theme_color: '#23436e', icons: [{ src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' }],
      }) + '\n' });
      this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ version, revision: revision(), builtAt: new Date().toISOString() }) + '\n' });
    },
  }],
  // Cloudflare serves the original library from R2, independently of app builds.
  publicDir: mode === 'cloudflare' ? false : 'public',
  build: { outDir: mode === 'cloudflare' ? 'dist-cloudflare' : 'dist' },
  cacheDir: '.vite-cache',
  optimizeDeps: { noDiscovery: true, include: ['nspell'] },
  // Research outputs can contain Wine drive mappings and large extracted trees.
  // Keep them out of source watching and never follow their host symlinks.
  server: { watch: { ignored: ['**/artifacts/**', '**/parity/**', '**/dist/**', '**/dist-cloudflare/**'], followSymlinks: false } },
}));
