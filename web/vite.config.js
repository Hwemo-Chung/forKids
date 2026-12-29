import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const here = import.meta.dirname;
const ON_DEMAND = /gowun-all/;

function serviceWorker() {
  return {
    name: 'service-worker',
    apply: 'build',
    enforce: 'post',
    generateBundle: {
      order: 'post',
      handler(_, bundle) {
        const shared = ['manifest.webmanifest', ...fs.readdirSync(path.join(here, 'public/icons')).map((f) => `icons/${f}`)];
        const files = [...Object.keys(bundle).filter((f) => !ON_DEMAND.test(f)), ...shared].sort();
        const hash = crypto.createHash('sha256').update(files.join()).update(bundle['index.html'].source);
        shared.forEach((f) => hash.update(fs.readFileSync(path.join(here, 'public', f))));
        const source = fs.readFileSync(path.join(here, 'src/sw.js'), 'utf8')
          .replace('__VERSION__', hash.digest('hex').slice(0, 12)).replace('__FILES__', JSON.stringify(files));
        this.emitFile({ type: 'asset', fileName: 'sw.js', source });
      },
    },
  };
}

export default {
  base: './',
  build: { outDir: '../dist', emptyOutDir: true, assetsInlineLimit: 0, modulePreload: { polyfill: false } },
  plugins: [serviceWorker()],
};
