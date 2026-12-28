// The state file of one spec: .sandcastle/state-<spec-n>.json. It holds what GitHub does not show.
// The main file writes it before and after each step, so that a start after a kill can go on.

import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { z } from 'zod';
import { Refusal } from './refusal.mts';

const count = z.number().int().min(0);
const ticketSchema = z.strictObject({
  /** The round of the last step. */
  round: count,
  /** The last step, or null when no step counts for the next start. */
  step: z.enum(['build', 'merge', 'send-back', 'stop']).nullable(),
  /** False: the step started, and nothing tells that it ended. */
  done: z.boolean(),
  /** How often a gate gave the ticket back to the builder in this round. */
  tries: count,
  /** The commit that passed the gates in this round. */
  passedSha: z.string().nullable(),
  /** The key in `failures` of the finding that stopped the ticket. */
  stoppedBy: z.string().nullable(),
});
const stateSchema = z.strictObject({
  spec: z.number().int(),
  round: z.number().int().min(1),
  /** The last step for the spec branch. */
  start: z.strictObject({ step: z.enum(['spec-branch', 'fragment']), done: z.boolean() }).nullable(),
  tickets: z.record(z.string(), ticketSchema),
  /** How often each equal failure came back. The key names the failure. */
  failures: z.record(z.string(), count),
  /** The order of class 3: the ticket on the left starts only after its owner on the right. */
  owners: z.record(z.string(), z.number().int()),
});

export type TicketState = z.infer<typeof ticketSchema>;
export type State = z.infer<typeof stateSchema>;
export type TicketStep = NonNullable<TicketState['step']>;
export type StartStep = NonNullable<State['start']>['step'];

const NEW_TICKET: TicketState = { round: 0, step: null, done: true, tries: 0, passedSha: null, stoppedBy: null };

export class StateFile {
  readonly #folder: string;
  #state: State;

  private constructor(folder: string, state: State) {
    this.#folder = folder;
    this.#state = state;
  }

  /** The state file of a spec, or null when there is none. */
  static open(folder: string, spec: number): StateFile | null {
    const path = join(folder, `state-${spec}.json`);
    if (!existsSync(path)) return null;
    let value: unknown;
    try {
      value = JSON.parse(readFileSync(path, 'utf8'));
    } catch {
      throw new Refusal(`The state file ${path} is not JSON. Repair it, or delete it. Then only the round comes back.`);
    }
    const result = stateSchema.safeParse(value);
    if (!result.success || result.data.spec !== spec) {
      const problem = result.success ? `it is for spec #${result.data.spec}` : z.prettifyError(result.error);
      throw new Refusal(`The state file ${path} has an unknown form: ${problem}`);
    }
    return new StateFile(folder, result.data);
  }

  /** Writes a new state file. */
  static create(folder: string, spec: number, round: number): StateFile {
    const file = new StateFile(folder, { spec, round, start: null, tickets: {}, failures: {}, owners: {} });
    file.change({});
    return file;
  }

  get state(): Readonly<State> {
    return this.#state;
  }

  /** The state of a ticket. A ticket without a step has the values of a new one. */
  ticket(number: number): Readonly<TicketState> {
    return this.#state.tickets[number] ?? NEW_TICKET;
  }

  /** Changes the state and writes it. The rename makes sure that a kill leaves a complete file. */
  change(change: Partial<Omit<State, 'spec'>>): void {
    const state = stateSchema.parse({ ...this.#state, ...change });
    const path = join(this.#folder, `state-${state.spec}.json`);
    // git ignores this name too: a rest of it must not make the checkout "not clean".
    const next = join(this.#folder, `state-${state.spec}-new.json`);
    writeFileSync(next, `${JSON.stringify(state, null, 2)}\n`);
    renameSync(next, path);
    this.#state = state;
  }

  changeTicket(number: number, change: Partial<TicketState>): void {
    this.change({ tickets: { ...this.#state.tickets, [number]: { ...this.ticket(number), ...change } } });
  }

  /** Runs a step of a ticket and writes the state before and after it. `change` goes into the first. */
  async runStep(
    number: number,
    step: TicketStep,
    change: Partial<Pick<TicketState, 'passedSha' | 'stoppedBy'>>,
    action: () => Promise<void>,
  ): Promise<void> {
    const { round } = this.#state;
    // The tries and the commit of an earlier round do not count for this one.
    const reset = this.ticket(number).round === round ? {} : { tries: 0, passedSha: null, stoppedBy: null };
    this.changeTicket(number, { ...reset, ...change, round, step, done: false });
    await action();
    this.changeTicket(number, { done: true });
  }

  /** Runs a step for the spec branch and writes the state before and after it. */
  async runStartStep<T>(step: StartStep, action: () => Promise<T>): Promise<T> {
    this.change({ start: { step, done: false } });
    const result = await action();
    this.change({ start: { step, done: true } });
    return result;
  }
}
