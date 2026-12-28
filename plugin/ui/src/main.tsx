// Entry point of the app "Haushaltsbuch" (index.html). See src/mount.tsx for the EUI pages.
// The built page reads the book of the MCP server over HTTP (ADR 0011). `npm run dev` has no MCP
// server: it shows the demo data.
// First: the list registers the icons of the page before a component renders (spec #455, Q11).
import './app/bundledIcons';
import { App } from './app/App';
import type { DataSource } from './data/DataSource';
import { httpSource } from './data/httpSource';
import { mount } from './mount';

// The build replaces `import.meta.env.DEV` with `false` and drops the import. So the built page
// holds no demo data (spec #455, Q5). src/layers.test.ts checks the guard.
const source: Promise<DataSource> = import.meta.env.DEV ? import('./data/demoSource').then((module) => module.demoSource) : Promise.resolve(httpSource);

void source.then((loaded) => mount(<App source={loaded} />));
