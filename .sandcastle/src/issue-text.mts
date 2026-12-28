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
