// Docusaurus plugin: write LICENSES.txt with the licence notices of the packages on the site (#603).
//
// Reason: the scripts and styles of the site contain code of npm packages, and the build removes
// their licence comments. The licences ask for the text next to a copy of the code.
// The file comes from the modules that webpack puts into the files for the browser. So a new
// package gets its entry without a change here. The build fails for a package without a notice or
// without the name of its licence.
// The shipped page of the app has the same file: ui/scripts/pageLicenses.mjs (Vite). docs-site/
// does not import it: a change in ui/ changes the shipped page.

const { existsSync, readdirSync, readFileSync, statSync } = require('node:fs');
const { basename, dirname, join } = require('node:path');

const FILE = 'LICENSES.txt';
// The notices of the packages that do not contain one: <name>-<version>.txt, with "__" for "/".
const NOTICES = join(__dirname, 'notices');
// The works whose code is in a package that does not name them: package -> work. The notice is
// notices/<name>.txt. Remove an entry when the package has no copy or names the notice.
const COPIED_INTO = {
  // Version 2.9.0 has a copy of the styles of Infima in lib/theme/infima.styles.js.
  '@elastic/eui-docusaurus-theme': { name: 'infima', license: 'MIT' },
  // Version 3.6.0 has styles of Docusaurus in src/theme/SearchBar/: algolia.css and styles.css. Their
  // header names a LICENSE file that is not in the package.
  'docusaurus-lunr-search': { name: 'docusaurus', license: 'MIT' },
};
// The last folder node_modules of a path, and the package in it.
const PACKAGE = /^.*[\\/]node_modules[\\/](?:@[^\\/]+[\\/])?[^\\/]+(?=[\\/])/;
const NOTICE_FILE = /^(licen[sc]e|notice|copying)/i;
const RULE = '-'.repeat(78);

const readText = (path) => readFileSync(path, 'utf8').replaceAll('\r\n', '\n').trim();

/** The notice files of a package: the files in its root and the files of its folder `licenses`. */
function noticeFiles(directory) {
  return readdirSync(directory)
    .filter((name) => NOTICE_FILE.test(name))
    .sort()
    .map((name) => join(directory, name))
    .flatMap((path) =>
      statSync(path).isDirectory() ? readdirSync(path).sort().map((file) => join(path, file)) : [path],
    )
    .filter((path) => statSync(path).isFile());
}

/** The text below the heading "License" of the README, when it holds a copyright line. */
function noticeOfReadme(directory) {
  const readme = readdirSync(directory).find((name) => /^readme(\.md)?$/i.test(name));
  if (!readme) return [];
  const [, section] = readText(join(directory, readme)).split(/^#+ *licen[sc]e *#*$/im);
  const notice = section?.split(/^#+ /m)[0].trim() ?? '';
  return /copyright/i.test(notice) ? [notice] : [];
}

/** The path of the notice in plugins/notices/ of a package or a copied work. */
const ownNotice = (title) => join(NOTICES, `${title.replaceAll('/', '__').replace(' ', '-')}.txt`);

/** The notices of a package: its files, else its README, else the file in plugins/notices/. */
function noticesOf(directory, title) {
  const notices = noticeFiles(directory).map(readText).filter(Boolean);
  if (notices.length > 0) return notices;
  const own = ownNotice(title);
  return existsSync(own) ? [readText(own)] : noticeOfReadme(directory);
}

/**
 * The name of the licence in a package.json: `license`, or one of the two old forms of npm,
 * `license: { type }` and `licenses: [{ type }]`. Empty when the package names no licence.
 */
function licenceName({ license, licenses }) {
  return [license ?? licenses ?? []]
    .flat()
    .map((licence) => licence?.type ?? licence)
    .filter((name) => typeof name === 'string')
    .join(', ');
}

/** A module without code of its package in the scripts and styles. */
function isEmpty(module) {
  const loaders = module.loaders?.map(({ loader }) => loader) ?? [];
  // null-loader replaces a file with an empty one, for example the styles of Infima.
  if (loaders.some((loader) => /[\\/]null-loader[\\/]/.test(loader))) return true;
  // The script of a style file has only class names. The style itself is a module of its own.
  if (loaders.some((loader) => /[\\/]mini-css-extract-plugin[\\/]/.test(loader))) return true;
  return module.type === 'css/mini-extract' && module.size() === 0;
}

/** The folder of each package with code in the files that webpack writes. */
function packageFolders({ chunks, chunkGraph }) {
  const folders = new Set();
  const add = (module) => {
    // webpack joins modules into one. The parts name the packages.
    if (module.modules) return module.modules.forEach(add);
    // The code that loads the scripts is from webpack itself.
    if (module.type === 'runtime') return folders.add(dirname(require.resolve('webpack/package.json')));
    if (isEmpty(module)) return undefined;
    const folder = PACKAGE.exec(module.nameForCondition() ?? '')?.[0];
    return folder && folders.add(folder);
  };
  for (const chunk of chunks) for (const module of chunkGraph.getChunkModulesIterable(chunk)) add(module);
  return folders;
}

/** The text of the file, and an error for each package without a notice or the name of its licence. */
function licenceText(folders) {
  // One entry for each version: the site can have two versions of one package.
  const packages = new Map(); // "name version" -> its licence, its notices and the place for a missing one
  for (const folder of folders) {
    const manifest = JSON.parse(readFileSync(join(folder, 'package.json'), 'utf8'));
    const { name, version } = manifest;
    const title = `${name} ${version}`;
    packages.set(title, {
      license: licenceName(manifest),
      notices: noticesOf(folder, title),
      own: ownNotice(title),
    });
    const copy = COPIED_INTO[name];
    if (copy) {
      const own = ownNotice(copy.name);
      const notices = existsSync(own) ? [readText(own)] : [];
      packages.set(`${copy.name}, copied into ${title}`, { license: copy.license, notices, own });
    }
  }
  const seen = new Map(); // text of a notice -> the first package that has it
  const errors = [];
  const parts = [
    'Licences of the packages on this site\n\n' +
      'The scripts and styles in assets/ contain code of the npm packages below. The build of the\n' +
      'site writes this file (docs-site/plugins/siteLicenses.js). Do not change it by hand.',
  ];
  for (const title of [...packages.keys()].sort()) {
    const { license, notices, own } = packages.get(title);
    if (notices.length === 0) {
      errors.push(
        `the package ${title} has no licence notice. Copy the notice of its project into ` +
          `docs-site/plugins/notices/${basename(own)} (see siteLicenses.js).`,
      );
    }
    if (!license) {
      errors.push(
        `the package ${title} names no licence in its package.json. Look for the licence in its project. ` +
          'Then add the name to licenceName() in docs-site/plugins/siteLicenses.js, or remove the package.',
      );
    }
    const body = notices.map((notice) => {
      const first = seen.get(notice);
      if (first !== undefined && first !== title) return `The same text as for ${first}.`;
      seen.set(notice, title);
      return notice;
    });
    parts.push(`${title}\nLicence: ${license}\n\n${body.join('\n\n')}`);
  }
  return { text: `${parts.join(`\n\n${RULE}\n\n`)}\n`, errors };
}

class LicencesOfTheBundle {
  apply(compiler) {
    const { Compilation, sources } = compiler.webpack;
    compiler.hooks.thisCompilation.tap('site-licenses', (compilation) => {
      const stage = Compilation.PROCESS_ASSETS_STAGE_ADDITIONAL;
      compilation.hooks.processAssets.tap({ name: 'site-licenses', stage }, () => {
        const { text, errors } = licenceText(packageFolders(compilation));
        for (const error of errors) compilation.errors.push(new Error(`${FILE}: ${error}`));
        compilation.emitAsset(FILE, new sources.RawSource(text));
      });
    });
  }
}

module.exports = function siteLicenses() {
  return {
    name: 'site-licenses',
    configureWebpack(_config, isServer) {
      // The preview has other packages, for example for the reload. It publishes nothing.
      if (isServer || process.env.NODE_ENV !== 'production') return {};
      return { plugins: [new LicencesOfTheBundle()] };
    },
  };
};
