// A hard cap on tokens. Before a request is sent, its largest possible size is set aside; if that would pass a cap, nothing is sent.

/** `model`: the cap counts only requests to that model (and `used` should count only its tokens). Left out: it counts every request. */
export type Cap = { label: string; limit: number; used: () => number; model?: string };

export class TokenCapError extends Error {
  constructor(
    readonly label: string,
    readonly limit: number,
    readonly used: number,
  ) {
    super(`The token cap for ${label} would be passed: ${used} of ${limit} tokens are used or set aside. Nothing more was sent.`);
    this.name = "TokenCapError";
  }
}

/** `parts`: the request's guessed input and its largest answer, for a cap that counts money (the two have different prices). */
export type Budget = { reserve: (tokens: number, model?: string, parts?: { input: number; output: number }) => () => void };

export function createBudget(caps: Cap[]): Budget {
  let inFlight = 0;
  const inFlightByModel = new Map<string, number>();
  return {
    reserve(tokens, model) {
      for (const cap of caps) {
        if (cap.model !== undefined && cap.model !== model) continue;
        const used = cap.used() + (cap.model === undefined ? inFlight : (inFlightByModel.get(cap.model) ?? 0));
        if (used + tokens > cap.limit) throw new TokenCapError(cap.label, cap.limit, used);
      }
      inFlight += tokens;
      if (model !== undefined) inFlightByModel.set(model, (inFlightByModel.get(model) ?? 0) + tokens);
      let released = false;
      return () => {
        if (released) return;
        released = true;
        inFlight -= tokens;
        if (model !== undefined) inFlightByModel.set(model, (inFlightByModel.get(model) ?? 0) - tokens);
      };
    },
  };
}
