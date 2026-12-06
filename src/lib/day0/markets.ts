import type { Market } from "./types";

// The two markets of the Day 0 test (docs/rounds/RR-00.md, part H).

export const MARKETS: Market[] = [
  {
    id: "us",
    name: "US: AI note-takers for sales calls",
    country: "US",
    countryName: "the United States",
    idea: "An AI note-taker that joins sales calls and writes CRM-ready notes for small sales teams.",
    voiceBar: 3,
  },
  {
    id: "in",
    name: "India: GST billing and invoicing apps",
    country: "IN",
    countryName: "India",
    idea: "A GST billing and invoicing app for small shops and traders in India.",
    voiceBar: 2,
  },
];
