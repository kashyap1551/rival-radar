// What a run has used, per model. Plain data, so that it can be saved and continued.

/** `guessed`: the part of the tokens that the client counted itself because Groq gave no count (RR-10, answer to RR-09 question 2). Left out when nothing was guessed. */
export type Usage = { calls: number; promptTokens: number; completionTokens: number; guessed?: number };

export type LedgerData = Record<string, Usage>;

const nothing = (): Usage => ({ calls: 0, promptTokens: 0, completionTokens: 0 });

export const tokensOf = (usage: Usage) => usage.promptTokens + usage.completionTokens;

/** How the guess is named wherever a total includes it (RR-10, part A). */
export const GUESSED = "guessed (Groq gave no count)";

/** The tokens of a usage that are a guess; 0 when none. */
export const guessedOf = (usage: Usage): number => usage.guessed ?? 0;

/** " (of which 7,870 guessed (Groq gave no count))" for a total that includes a guess, else an empty string. */
export const guessedNote = (usage: Usage): string => (guessedOf(usage) > 0 ? ` (of which ${guessedOf(usage).toLocaleString("en-US")} ${GUESSED})` : "");

export function addUsage(a: Usage, b: Usage): Usage {
  const guessed = guessedOf(a) + guessedOf(b);
  return { calls: a.calls + b.calls, promptTokens: a.promptTokens + b.promptTokens, completionTokens: a.completionTokens + b.completionTokens, ...(guessed > 0 ? { guessed } : {}) };
}

/** Two sets of usage added together, model by model. */
export function mergeUsage(a: LedgerData | undefined, b: LedgerData | undefined): LedgerData {
  const out: LedgerData = { ...(a ?? {}) };
  for (const [model, usage] of Object.entries(b ?? {})) out[model] = addUsage(out[model] ?? nothing(), usage);
  return out;
}

export class Ledger {
  private readonly models = new Map<string, Usage>();

  constructor(saved: LedgerData = {}) {
    for (const [model, usage] of Object.entries(saved)) this.models.set(model, { ...usage });
  }

  /** `guessed`: the client counted these tokens itself, because Groq gave no count for the request. */
  record(model: string, promptTokens: number, completionTokens: number, guessed = false): void {
    this.models.set(model, addUsage(this.usage(model), { calls: 1, promptTokens, completionTokens, ...(guessed ? { guessed: promptTokens + completionTokens } : {}) }));
  }

  usage(model: string): Usage {
    return { ...(this.models.get(model) ?? nothing()) };
  }

  total(): Usage {
    return [...this.models.values()].reduce(addUsage, nothing());
  }

  toJSON(): LedgerData {
    return Object.fromEntries([...this.models].map(([model, usage]) => [model, { ...usage }]));
  }

  /** One line per model and one for the total: what every live script prints. */
  lines(): string[] {
    const line = (name: string, u: Usage) => `${name}: ${u.calls} calls, ${u.promptTokens} prompt + ${u.completionTokens} completion = ${tokensOf(u)} tokens${guessedNote(u)}`;
    return [...[...this.models].sort(([a], [b]) => a.localeCompare(b)).map(([model, usage]) => line(model, usage)), line("total", this.total())];
  }
}
