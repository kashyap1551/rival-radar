import type { Topic } from "../report/types";

// Whether a review's own words name the topic the AI filed it under (RR-76). A word list, so it can miss a way of saying it: what is shown then is only that the words do not
// plainly name the topic. It moves and removes nothing, and no count changes. "other" is not a topic with words. Pure.

const WORDS: Partial<Record<Topic, RegExp>> = {
  "ease of use": /\beas(?:y|ier|ily|e)\b|simpl|intuitive|user[- ]?friendly|friendly|confus|complicat|difficult|hard to|\bux\b|\bui\b|longer|clunky|interface|navigat/i,
  price: /pric|cost|charg|expensive|cheap|\bfree\b|\bpaid\b|\bpay|money|subscri|cancel|rip[- ]?off|refund|billing plan|[£$₹]\s?\d/i,
  bugs: /\bbug|crash|error|freez|stuck|broke|\bfail|issue|problem|glitch|closed|wrong|blank|screw|not (?:work|send|sent|open|load|refresh|able)|doesn.t|does not|cannot|can.t|removed/i,
  speed: /slow|\bfast|quick|(?<!playback )speed|\blag|load|\btime\b|delay|instant|snappy/i,
  support: /support|customer (?:care|service)|\bservice\b|help ?desk|helpline|respon|\breply|contact/i,
  "missing features": /\bno\b|not\b|n.t\b|lack|missing|wish|need|\badd\b|option|without|only allow/i,
  integrations: /integrat|connect|sync|import|export|\bapi\b|\bbank|\bcrm\b|zoom|salesforce|hubspot|webhook/i,
  accuracy: /accura|wrong|mistake|error|correct|transcri|distinguish|\bare not\b|\bis not\b/i,
};

export function namesTopic(topic: Topic, words: string): boolean {
  return WORDS[topic]?.test(words) ?? true;
}
