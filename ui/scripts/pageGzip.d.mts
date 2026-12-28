import type { Plugin } from 'vite';

/** The gzip file of `source`: no time stamp, no file name, no operating system, a fixed level. */
export function gzipBytes(source: Uint8Array): Uint8Array;

/** Writes each `assets/<name>.js` of the build as `assets/<name>.js.gz` and removes the plain file. */
export function pageGzip(): Plugin;
