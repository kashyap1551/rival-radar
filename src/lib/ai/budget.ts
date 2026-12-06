// A hard cap on tokens. Before a request is sent, its largest possible size is set aside; if that would pass a cap, nothing is sent.

export type Cap = { label: string; limit: number; used: () => number };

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

export type Budget = { reserve: (tokens: number) => () => void };

export function createBudget(caps: Cap[]): Budget {
  let inFlight = 0;
  return {
    reserve(tokens) {
      for (const cap of caps) {
        const used = cap.used() + inFlight;
        if (used + tokens > cap.limit) throw new TokenCapError(cap.label, cap.limit, used);
      }
      inFlight += tokens;
      let released = false;
      return () => {
        if (!released) inFlight -= tokens;
        released = true;
      };
    },
  };
}
