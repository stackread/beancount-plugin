import type { Plugin } from 'vite';

/** The name of the package of a module, "ui/src" for the code of `src/`, or "(other)". */
export function packageOf(id: string): string;

/** Writes the bytes of each package of the bundle into the file of PAGE_PACKAGES_FILE, if set. */
export function pagePackages(): Plugin;
