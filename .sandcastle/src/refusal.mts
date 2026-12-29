/** A reason that the developer can repair. The command prints it without a stack. */
export class Refusal extends Error {
  override name = 'Refusal';
}
