// Types of the EUI modules that src/app/bundledIcons.ts imports from the folder `es/`.
// EUI 124 exports `appendIconComponentCache` and the icon files only from these module paths. It
// declares their types under `src/`, so this file gives the `es/` paths the same types.
declare module '@elastic/eui/es/components/icon/icon' {
  export { appendIconComponentCache } from '@elastic/eui/src/components/icon/icon';
}

// Each icon file has one export `icon`: a React component that renders the SVG. The type check
// does not know the files: a name that is not a file fails the build and the tests, not `tsc`.
declare module '@elastic/eui/es/components/icon/assets/*' {
  import type { ComponentType } from 'react';

  export const icon: ComponentType;
}
