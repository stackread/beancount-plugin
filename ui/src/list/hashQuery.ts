// The search text of a table in the URL hash (spec #81 Q7, spec #247 Q4, PG-3):
// "#buchungen?q=betrag%3E100", "#bericht/unterschiede?jahr=2025&q=kategorie%3Aauto".
// A reload and a link keep the search. No EUI component.
//
// The hash has two parts: the path of the page ("#buchungen/b-60") and, after "?", the parameters
// of the page. The parameter "q" holds the search text. A second table with its own search has its
// own parameter: "schulden" for "Schulden im Plan" (spec #451). Other parameters stay as they are,
// for example "jahr=" of the page "Bericht". useHashParam.ts keeps a parameter as the state of a
// page. The router of the catalog reads only the path (`splitHashQuery`). The router of the app
// gives a page the part after "?" in its sub path.

/** The parameter of the search text of the table of a page. */
const SEARCH_PARAM = 'q';

/** The path of a hash and its parameters as they stand in the hash: ["jahr=2025", "q=a%20b"]. */
function hashParts(hash: string): { path: string; params: string[] } {
  const index = hash.indexOf('?');
  if (index < 0) return { path: hash, params: [] };
  return { path: hash.slice(0, index), params: hash.slice(index + 1).split('&').filter((part) => part !== '') };
}

/** The text of the parameter `name` of a hash, or "" without it. */
function hashParam(hash: string, name: string): string {
  return new URLSearchParams(hashParts(hash).params.join('&')).get(name) ?? '';
}

/**
 * The hash with `text` in the parameter `name`. Each other parameter stays as it is. An empty or
 * blank text removes the parameter: "#plan/aktiv?q=giro", "schulden" and "zinssatz>4" give
 * "#plan/aktiv?q=giro&schulden=zinssatz%3E4".
 */
export function withHashParam(hash: string, name: string, text: string): string {
  const { path, params } = hashParts(hash);
  const parts = params.filter((part) => part.split('=')[0] !== name);
  // The parameter is last and is encoded with encodeURIComponent: a space is "%20".
  if (text.trim() !== '') parts.push(`${name}=${encodeURIComponent(text)}`);
  return parts.length === 0 ? path : `${path}?${parts.join('&')}`;
}

/** The text of the parameter `name` of the current hash, or "" without it. */
export function readHashParam(name: string): string {
  return hashParam(window.location.hash, name);
}

/**
 * Writes `text` into the parameter `name` of the current hash and keeps each other parameter. An
 * empty text removes the parameter. The function uses `replaceHash`.
 */
export function writeHashParam(name: string, text: string): void {
  replaceHash(withHashParam(window.location.hash || '#', name, text));
}

/** "#buchungen/b-60?q=betrag%3E100" → the path "#buchungen/b-60" and the search text "betrag>100". */
export function splitHashQuery(hash: string): { path: string; query: string } {
  return { path: hashParts(hash).path, query: hashParam(hash, SEARCH_PARAM) };
}

/** `withHashParam` for the search text in "q". */
export function withHashQuery(hash: string, query: string): string {
  return withHashParam(hash, SEARCH_PARAM, query);
}

/** The path with the search text: "#buchungen" and "betrag>100" give "#buchungen?q=betrag%3E100". */
export function joinHashQuery(path: string, query: string): string {
  return withHashQuery(path, query);
}

/** The search text of the current hash, or "" without "q". */
export function readHashQuery(): string {
  return readHashParam(SEARCH_PARAM);
}

/**
 * Replaces the current hash with `hash`. The function uses `history.replaceState`: the browser
 * history gets no entry for each key, and no "hashchange" event fires.
 */
export function replaceHash(hash: string): void {
  // "#" alone is the URL without a hash.
  const next = `${window.location.pathname}${window.location.search}${hash === '#' || hash === '' ? '' : hash}`;
  window.history.replaceState(window.history.state, '', next);
}

/** `writeHashParam` for the search text in "q". */
export function writeHashQuery(query: string): void {
  writeHashParam(SEARCH_PARAM, query);
}

/**
 * A new path with the parameters of the current hash, "q" included. A parameter of `path` replaces
 * the one of the current hash. A page uses it when it changes its path.
 */
export function keepHashQuery(path: string): string {
  const current = window.location.hash;
  const index = current.indexOf('?');
  if (index < 0) return path;
  const params = new URLSearchParams(current.slice(index + 1));
  const pathIndex = path.indexOf('?');
  if (pathIndex >= 0) new URLSearchParams(path.slice(pathIndex + 1)).forEach((value, key) => params.set(key, value));
  const base = pathIndex < 0 ? path : path.slice(0, pathIndex);
  const query = params.get('q') ?? '';
  params.delete('q');
  const text = params.toString();
  return withHashQuery(text === '' ? base : `${base}?${text}`, query);
}
