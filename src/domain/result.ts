/**
 * What a port or a use case gives back: the value, or the reason there is none. A failure is a value — the domain and
 * the presentation catch nothing; the data layer turns the browser's refusals into these at its edge.
 */
export type Result<Value, Failure> =
    { readonly ok: true; readonly value: Value } | { readonly ok: false; readonly failure: Failure };

export function succeeded<Value>(value: Value): Result<Value, never> {
    return { ok: true, value };
}

export function failed<Failure>(failure: Failure): Result<never, Failure> {
    return { ok: false, failure };
}
