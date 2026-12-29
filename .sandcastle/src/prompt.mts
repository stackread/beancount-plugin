// The prompt of the builder: the rules of prompts/builder.md, the ticket, the spec and the comments
// of the developer (decisions Q11 and F11 of spec #514).

import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { PROTECTED } from './gates.mts';
import type { Comment, Issue } from './github.mts';
import { isMachineText, withoutSection } from './issue-text.mts';
import { reportPath } from './report.mts';

export interface PromptInput {
  readonly ticket: Issue;
  readonly spec: Issue;
  readonly ticketComments: readonly Comment[];
  readonly specComments: readonly Comment[];
  /** The login of the developer. Comments of another login do not go into the prompt. */
  readonly developer: string;
  /** What the gate said about the last try, or null. */
  readonly failure: string | null;
}

const RULES = join(import.meta.dirname, '..', 'prompts', 'builder.md');

export function createPrompt({ ticket, spec, ticketComments, specComments, developer, failure }: PromptInput): string {
  // A text cannot hold the code, so it cannot end its own part.
  const code = randomBytes(8).toString('hex');
  const part = (title: string, text: string) => `----- ${code} begin: ${title}\n${text}\n----- ${code} end: ${title}`;
  const comments = (issue: Issue, list: readonly Comment[]) =>
    list
      .filter(({ author }) => author === developer)
      .map(({ body, createdAt }) =>
        isMachineText(body)
          ? part(`comment on #${issue.number}, ${createdAt}, data of a program`, body)
          : part(`comment of the developer on #${issue.number}, ${createdAt}`, body),
      );
  const values: Record<string, string> = {
    PROTECTED: PROTECTED.map((name) => `\`${name}\``).join(', '),
    REPORT: reportPath(ticket.number),
    CODE: code,
  };
  const rules = readFileSync(RULES, 'utf8').replace(/\{\{(\w+)\}\}/g, (_, name: string) => values[name]!);
  const parts = [
    rules.trimEnd(),
    part(`ticket #${ticket.number}: ${ticket.title}`, withoutSection(ticket.body, 'Start prompt')),
    ...comments(ticket, ticketComments),
    part(`spec #${spec.number}: ${spec.title}`, spec.body),
    ...comments(spec, specComments),
  ];
  if (failure !== null) {
    parts.push(
      'You worked on this ticket before. Your commits are on the branch. A check of the main file failed. ' +
        'Repair the cause, commit, and write the report file again: the main file deleted the old one.',
      part('output of the check, data of a program', failure),
    );
  }
  return `${parts.join('\n\n')}\n`;
}
