// A Vite plugin for the shipped page (`npm run build:page`): it writes each JavaScript file of
// assets/ as a gzip file (spec #455, Q7).
//
// Git holds the shipped page, and the JavaScript is the largest part of it. The size on the disk of
// the end user counts, so the server does not compress plain scripts for each answer.
// After the build wrote its files, the plugin writes `assets/<name>.js.gz` for each `assets/<name>.js` and removes the
// plain file. index.html still names `assets/<name>.js`: the server of the page answers that
// address with the bytes of the gzip file and `Content-Encoding: gzip`
// (plugin/mcp/beancount_mcp/webui.py, `_PageFiles`). The other files of the page stay plain.
//
// The same bytes of a script give the same bytes of the gzip file: tools/check_page_build.mjs
// compares the gzip files of the shipped page with a fresh build. So the gzip header has no time
// stamp, no file name and no operating system, and the level is fixed.
//
// The file is JavaScript: ui has no types of Node.js. pageGzip.d.mts gives the type.
import { readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';

/** The best compression of zlib. It adds less than one second to the page build. */
const LEVEL = 9;
/** Byte 9 of a gzip file: the operating system that wrote it (RFC 1952). 255 is "unknown". */
const OS_BYTE = 9;
const OS_UNKNOWN = 255;

/**
 * The gzip file of `source`. It depends only on the bytes of `source` and on the zlib of Node.js.
 * @param {Uint8Array} source
 * @returns {Buffer}
 */
export function gzipBytes(source) {
  // gzipSync writes no file name and the time stamp 0. It writes the operating system of the
  // computer of the build, so the plugin replaces that byte.
  const packed = gzipSync(source, { level: LEVEL });
  packed[OS_BYTE] = OS_UNKNOWN;
  return packed;
}

/** @returns {import('vite').Plugin} */
export function pageGzip() {
  return {
    name: 'page-gzip',
    // After the build wrote the files: index.html needs the scripts as chunks until then.
    writeBundle(options) {
      const assets = join(options.dir, 'assets');
      const scripts = readdirSync(assets, { recursive: true, withFileTypes: true })
        .filter((entry) => entry.isFile() && entry.name.endsWith('.js'))
        .map((entry) => join(entry.parentPath, entry.name));
      for (const script of scripts) {
        writeFileSync(`${script}.gz`, gzipBytes(readFileSync(script)));
        rmSync(script);
      }
    },
  };
}
