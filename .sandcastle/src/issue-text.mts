// Reads the facts that the text of a spec or a ticket holds.

/** The text of the section "## <heading>", or an empty text. A heading in a code block is text. */
export function sectionOf(body: string, heading: string): string {
  const section: string[] = [];
  let inSection = false;
  let fence: string | null = null;
  for (const line of body.split('\n')) {
    const marker = line.match(/^ {0,3}(`{3,}|~{3,})/)?.[1];
    if (fence !== null) {
      if (marker?.startsWith(fence) && line.trim() === marker) fence = null;
    } else if (marker) {
      fence = marker;
    } else if (/^##? /.test(line)) {
      inSection = line.trim() === `## ${heading}`;
      continue;
    }
    if (inSection) section.push(line);
  }
  return section.join('\n');
}

/** True when the section "Tickets" has the line "Build: Sandcastle" (decision F12 of spec #514). */
export function selectsSandcastle(specBody: string): boolean {
  return /^(?:[-*] )?Build: Sandcastle\.?[ \t]*$/m.test(sectionOf(specBody, 'Tickets'));
}

/** The numbers of the section "Blocked by". "owner/repo#12" is an issue of another repository. */
export function blockersOf(ticketBody: string): number[] {
  const matches = sectionOf(ticketBody, 'Blocked by').matchAll(/(?<![\w/.-])#(\d+)\b/g);
  return [...new Set([...matches].map((match) => Number(match[1])))];
}

/** True when the section "Blocked by" names an issue with its repository or its address. */
export function namesOtherRepository(ticketBody: string): boolean {
  return /[\w.-]+\/[\w.-]+#\d|\/(?:issues|pull)\/\d/.test(sectionOf(ticketBody, 'Blocked by'));
}

export type ReleaseImpact = 'none' | 'patch' | 'minor' | 'major';

/** The level of the line "Release impact" in the section "Classification", or null. */
export function releaseImpactOf(specBody: string): ReleaseImpact | null {
  const lines = sectionOf(specBody, 'Classification').matchAll(/^(?:[-*] )?Release impact: *(\w+)(.*)$/gm);
  const [first, second] = [...lines];
  if (!first || second || /^ *\|/.test(first[2]!)) return null;
  const level = first[1]!;
  return level === 'none' || level === 'patch' || level === 'minor' || level === 'major' ? level : null;
}

/** The round in the fixed first line of a machine comment, or null for another comment. */
export function machineRoundOf(comment: string): number | null {
  const match = comment.match(/^Machine text: [^\n]*\bround ([1-9]\d?)\.?[ \t]*(?:\n|$)/);
  return match ? Number(match[1]) : null;
}
