// The prompts of the builder and of the reviewer: the rules of prompts/, the ticket, the spec and the
// comments of the developer (decisions Q11, F9 and F11 of spec #514).

import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { PROTECTED, PROTECTED_NAMES } from './gates.mts';
import type { Comment, Issue } from './github.mts';
import { isMachineText, withoutSection } from './issue-text.mts';
import { reportPath } from './report.mts';

/** What each agent gets about its ticket. */
export interface TicketInput {
  readonly ticket: Issue;
  readonly spec: Issue;
  readonly ticketComments: readonly Comment[];
  readonly specComments: readonly Comment[];
  /** The login of the developer. Comments of another login do not go into the prompt. */
  readonly developer: string;
}

export interface BuilderInput extends TicketInput {
  /** What the gate said about the last try, or null. */
  readonly failure: string | null;
}

export interface ReviewerInput extends TicketInput {
  /** The SHA where the work branch starts. */
  readonly base: string;
}

// A text cannot hold the code, so it cannot end its own part.
const newCode = () => randomBytes(8).toString('hex');

const partOf = (code: string, title: string, text: string) =>
  `----- ${code} begin: ${title}\n${text}\n----- ${code} end: ${title}`;

/** The rules of a file in prompts/, with a value for each name in "{{ }}". */
function readRules(name: string, values: Record<string, string>): string {
  const rules = readFileSync(join(import.meta.dirname, '..', 'prompts', name), 'utf8');
  return rules.replace(/\{\{(\w+)\}\}/g, (_, key: string) => values[key]!).trimEnd();
}

function describeTicket(code: string, { ticket, spec, ticketComments, specComments, developer }: TicketInput): string[] {
  const comments = (issue: Issue, list: readonly Comment[]) =>
    list
      .filter(({ author }) => author === developer)
      .map(({ body, createdAt }) =>
        isMachineText(body)
          ? partOf(code, `comment on #${issue.number}, ${createdAt}, data of a program`, body)
          : partOf(code, `comment of the developer on #${issue.number}, ${createdAt}`, body),
      );
  return [
    partOf(code, `ticket #${ticket.number}: ${ticket.title}`, withoutSection(ticket.body, 'Start prompt')),
    ...comments(ticket, ticketComments),
    partOf(code, `spec #${spec.number}: ${spec.title}`, spec.body),
    ...comments(spec, specComments),
  ];
}

const listOf = (names: readonly string[]) => names.map((name) => `\`${name}\``).join(', ');

export function createBuilderPrompt({ failure, ...input }: BuilderInput): string {
  const code = newCode();
  const rules = readRules('builder.md', {
    PROTECTED: listOf(PROTECTED),
    PROTECTED_NAMES: listOf(PROTECTED_NAMES),
    REPORT: reportPath(input.ticket.number),
    CODE: code,
  });
  const parts = [rules, ...describeTicket(code, input)];
  if (failure !== null) {
    parts.push(
      'You worked on this ticket before. Your commits are on the branch. A check of the main file failed. ' +
        'Repair the cause, commit, and write the report file again: the main file deleted the old one.',
      partOf(code, 'output of the check, data of a program', failure),
    );
  }
  return `${parts.join('\n\n')}\n`;
}

/** The prompt of the reviewer and the code of its answer, see `readAnswer`. */
export function createReviewerPrompt({ base, ...input }: ReviewerInput): { prompt: string; code: string } {
  const code = newCode();
  const rules = readRules('reviewer.md', { BASE: base, CODE: code });
  return { prompt: `${[rules, ...describeTicket(code, input)].join('\n\n')}\n`, code };
}
