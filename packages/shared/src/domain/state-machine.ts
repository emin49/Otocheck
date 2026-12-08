export interface Transition<S extends string, A extends string> {
  from: S | null;
  to: S;
  actors: readonly A[];
  /** Ön koşulların insan tarafından okunur özeti; zorlama backend servisindedir. */
  guard?: string;
}

export function allowedTargets<S extends string, A extends string>(
  transitions: readonly Transition<S, A>[],
  from: S,
  actor?: A,
): S[] {
  return transitions
    .filter((t) => t.from === from && (actor === undefined || t.actors.includes(actor)))
    .map((t) => t.to);
}

export function findTransition<S extends string, A extends string>(
  transitions: readonly Transition<S, A>[],
  from: S | null,
  to: S,
): Transition<S, A> | undefined {
  return transitions.find((t) => t.from === from && t.to === to);
}
