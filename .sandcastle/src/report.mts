// The report file: the builder tells the main file about its ticket. An agent writes it, so code
// checks each field.

import { z } from 'zod';

const text = z.string().trim().min(1).max(4000);
const list = z.array(text).max(50);

const reportSchema = z
  .strictObject({
    state: z.enum(['complete', 'blocked']),
    /** The question to the developer, for the state "blocked". */
    question: text.nullable(),
    assumptions: list,
    openProblems: list,
    /** Problems beside the ticket, not about security. */
    findings: z.array(z.strictObject({ title: text.max(200), description: text })).max(50),
    /** The details stay in this file. They never go to GitHub. */
    securityFinding: text.nullable(),
    /** What the builder ran as a user, and what it saw. */
    checkedPath: text,
    changedDocs: list,
    /** The test files that gate 3 runs also when the ticket does not change them. */
    testFiles: list,
  })
  .refine(({ state, question }) => state === 'complete' || question !== null, {
    path: ['question'],
    message: 'The state "blocked" needs a question',
  });

export type Report = z.infer<typeof reportSchema>;

/** The path of the report file, from the root of the worktree. git ignores it. */
export const reportPath = (ticket: number) => `.sandcastle/${reportName(ticket)}`;
export const reportName = (ticket: number) => `report-${ticket}.json`;

export type ReportResult =
  | { readonly kind: 'complete'; readonly report: Report }
  /** Class 1 at once: the builder must not get another try. */
  | { readonly kind: 'security' }
  | { readonly kind: 'blocked'; readonly question: string }
  | { readonly kind: 'invalid'; readonly problem: string };

/** True when a text that is not JSON shows the field "securityFinding" with a value. */
export const namesSecurityFinding = (text: string) => /"securityFinding"\s*:(?!\s*(?:null|""))/.test(text);

/** True when the field "securityFinding" has a value, also a value of a wrong type. */
export function hasSecurityFinding(value: unknown): boolean {
  if (typeof value !== 'object' || value === null) return false;
  const { securityFinding } = value as Record<string, unknown>;
  return ![undefined, null, false].includes(securityFinding as null) && String(securityFinding).trim() !== '';
}

/** Reads the text of a report file, or null when the builder wrote none. */
export function readReport(content: string | null): ReportResult {
  if (content === null) return { kind: 'invalid', problem: 'The report file is missing.' };
  let value: unknown;
  try {
    value = JSON.parse(content);
  } catch {
    // A file that is too long arrives without its start. It can still show a security finding.
    if (namesSecurityFinding(content)) return { kind: 'security' };
    return { kind: 'invalid', problem: 'The report file is not JSON, or it is too long.' };
  }
  // These two fields count also when another field is wrong. Another try could lose them.
  if (hasSecurityFinding(value)) return { kind: 'security' };
  const { state, question } = (typeof value === 'object' && value !== null ? value : {}) as Record<string, unknown>;
  if (state === 'blocked') {
    return { kind: 'blocked', question: typeof question === 'string' && question.trim() ? question.trim() : 'no question in the report' };
  }
  const result = reportSchema.safeParse(value);
  if (!result.success) {
    return { kind: 'invalid', problem: `The report file has a wrong form:\n${z.prettifyError(result.error)}` };
  }
  return { kind: 'complete', report: result.data };
}
