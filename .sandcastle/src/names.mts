// The names of the branches (decisions Q29 and F1 of spec #514).

const MAX_WORDS = 5;
const MAX_LENGTH = 50;

/** At most 5 words of a title, in lower case, with hyphens, without "claude". */
export function slugOf(title: string): string {
  const words = title
    .replace(/^\s*spec:/i, '')
    .replaceAll('ß', 'ss')
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replaceAll('claude', 'agent')
    .split(/[^a-z0-9]+/)
    .filter((word) => word !== '');
  const slug = words.slice(0, MAX_WORDS).join('-').slice(0, MAX_LENGTH).replace(/-$/, '');
  return slug || 'work';
}

export const specBranchPrefix = (spec: number) => `spec/${spec}-`;
export const specBranchName = (spec: number, title: string) => `${specBranchPrefix(spec)}${slugOf(title)}`;
export const fragmentBranchName = (spec: number) => `sandcastle/fragment-${spec}`;
export const ticketBranchPrefix = (ticket: number) => `sandcastle/ticket-${ticket}-`;

/** The work branch of a ticket. The round is in the name: Sandcastle continues an existing branch. */
export const ticketBranchName = (ticket: number, title: string, round: number) =>
  `${ticketBranchPrefix(ticket)}${slugOf(title)}-r${round}`;

/** The ticket and the round of a work branch, or null for another branch. */
export function readTicketBranch(name: string): { ticket: number; round: number } | null {
  const match = name.match(/^sandcastle\/ticket-([1-9]\d{0,8})-[a-z0-9-]+-r([1-9]\d?)$/);
  return match ? { ticket: Number(match[1]), round: Number(match[2]) } : null;
}

/** True for a branch that only the main file makes. The adapters delete no other branch. */
export const isWorkBranch = (name: string) =>
  readTicketBranch(name) !== null || /^sandcastle\/fragment-[1-9]\d{0,8}$/.test(name);
