import { createGroqClient, GROQ_URL } from "@/lib/ai/groq";
import { Ledger } from "@/lib/ai/ledger";
import { fakeClock, fakeFetch, jsonResponse } from "./fakeNet";

// The real Groq client on an invented network: the answers come from a list, one for each request (the last one repeats), and every request is kept. No network, no AI.

export type FakeAnswer = object | ((user: string) => object) | "unusable";

export function fakeGroq(answers: FakeAnswer[], usage = { prompt_tokens: 500, completion_tokens: 100 }) {
  const time = fakeClock();
  let next = 0;
  const sent: { model: string; system: string; user: string; label: string }[] = [];
  const net = fakeFetch((url, init) => {
    if (url !== GROQ_URL) return undefined;
    const body = JSON.parse(String(init?.body));
    sent.push({ model: body.model, system: body.messages[0].content, user: body.messages[1].content, label: "" });
    const answer = answers[Math.min(next++, answers.length - 1)];
    const content = answer === "unusable" ? "this is not json" : JSON.stringify(typeof answer === "function" ? answer(body.messages[1].content) : answer);
    return jsonResponse({ choices: [{ message: { content }, finish_reason: "stop" }], usage });
  }, time.clock.now);
  const ledger = new Ledger();
  const ai = createGroqClient({ apiKey: "invented-key-never-real", fetcher: net.fetcher, clock: time.clock, ledger });
  return { ai, sent, ledger };
}
