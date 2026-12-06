// What a run has used, per model. Plain data, so that it can be saved and continued.

export type Usage = { calls: number; promptTokens: number; completionTokens: number };

export type LedgerData = Record<string, Usage>;

const nothing = (): Usage => ({ calls: 0, promptTokens: 0, completionTokens: 0 });

export const tokensOf = (usage: Usage) => usage.promptTokens + usage.completionTokens;

export function addUsage(a: Usage, b: Usage): Usage {
  return { calls: a.calls + b.calls, promptTokens: a.promptTokens + b.promptTokens, completionTokens: a.completionTokens + b.completionTokens };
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

  record(model: string, promptTokens: number, completionTokens: number): void {
    this.models.set(model, addUsage(this.usage(model), { calls: 1, promptTokens, completionTokens }));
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
    const line = (name: string, u: Usage) => `${name}: ${u.calls} calls, ${u.promptTokens} prompt + ${u.completionTokens} completion = ${tokensOf(u)} tokens`;
    return [...[...this.models].sort(([a], [b]) => a.localeCompare(b)).map(([model, usage]) => line(model, usage)), line("total", this.total())];
  }
}
