import { afterEach, beforeEach } from "vitest";

// No test may reach the network. Global fetch is replaced before every test; calling it without a mock rejects AND fails the test afterwards,
// so code that swallows the error cannot hide the attempt. Mock it with vi.stubGlobal("fetch", ...).

const attempts: string[] = [];

function hostOf(input: unknown): string {
  try {
    return new URL(input instanceof Request ? input.url : String(input)).host;
  } catch {
    return "an unreadable address";
  }
}

export const blockedFetch: typeof fetch = (input) => {
  const host = hostOf(input); // the host only: a full address could carry a key or a name
  attempts.push(host);
  return Promise.reject(new Error(`Network blocked in tests: fetch to ${host} without a mock`));
};

/** For the guard's own test: hands over the recorded attempts and forgets them. */
export function takeBlockedAttempts(): string[] {
  return attempts.splice(0);
}

globalThis.fetch = blockedFetch;

beforeEach(() => {
  attempts.length = 0;
  globalThis.fetch = blockedFetch;
});

afterEach(() => {
  const found = takeBlockedAttempts();
  if (found.length > 0) throw new Error(`Test called fetch without a mock: ${found.join(", ")}`);
});
