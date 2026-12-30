// A Vite plugin for the shipped page (`vite build --mode page`): it writes the bytes of each
// package of the bundle into a JSON file (ticket #496, spec #455).
//
// tools/check_size.mjs names the largest packages when the built page is above its size limit.
// The plugin works only when the environment variable PAGE_PACKAGES_FILE names a file outside the
// page. `npm run build:page` does not set it, so the shipped page does not change.
//
// The file is one object: the name of a package → the bytes of its code in the bundle. The bytes
// are the code after tree shaking, before the minifier and gzip. The code of `src/` has the name
// "ui/src". Each other module has the name "(other)".
//
// The file is JavaScript: ui has no types of Node.js. pagePackages.d.mts gives the type.
import { writeFileSync } from 'node:fs';

const PACKAGE = /[\\/]node_modules[\\/]((?:@[^\\/]+[\\/])?[^\\/]+)[\\/]/g;
const SOURCE = /[\\/]ui[\\/]src[\\/]/;

/** The name of the package of a module: the last `node_modules` folder of its path. */
export function packageOf(id) {
  const matches = [...id.matchAll(PACKAGE)];
  if (matches.length > 0) return matches.at(-1)[1].replaceAll('\\', '/');
  return SOURCE.test(id) ? 'ui/src' : '(other)';
}

/** @returns {import('vite').Plugin} */
export function pagePackages() {
  return {
    name: 'page-packages',
    generateBundle(_options, bundle) {
      const file = process.env.PAGE_PACKAGES_FILE;
      if (!file) return;
      const bytes = {};
      for (const chunk of Object.values(bundle)) {
        if (chunk.type !== 'chunk') continue;
        for (const [id, module] of Object.entries(chunk.modules)) {
          const name = packageOf(id);
          bytes[name] = (bytes[name] ?? 0) + module.renderedLength;
        }
      }
      writeFileSync(file, `${JSON.stringify(bytes, null, 2)}\n`);
    },
  };
}
