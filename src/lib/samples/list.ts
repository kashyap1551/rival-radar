import type { Country } from "../report/types";

// The three sample reports (RR-06, part D5; docs/evals/SAMPLES-1.md): a market in each of the countries that come first. `npm run sample -- <id>` makes one and writes it to
// public/samples/<id>.json; the site shows it read-only. The ideas are written here once, for the script, the list page and the tests.

export type SampleInfo = { id: string; title: string; idea: string; countries: Country[] };

export const SAMPLES: readonly SampleInfo[] = [
  {
    id: "us-meeting-notes",
    title: "Meeting notes for sales teams (United States)",
    idea: "An app that records sales calls and meetings, writes the notes and action items, and sends them to the CRM, for small sales teams in the United States.",
    countries: ["US"],
  },
  {
    id: "in-gst-billing",
    title: "GST billing for small shops (India)",
    idea: "A GST billing and invoicing app for small shops and traders in India, with e-invoices, e-way bills and payment reminders on WhatsApp.",
    countries: ["IN"],
  },
  {
    id: "uk-mtd-bookkeeping",
    title: "Making Tax Digital bookkeeping (United Kingdom)",
    idea: "Bookkeeping software for UK sole traders and small landlords that keeps digital records and sends quarterly updates to HMRC for Making Tax Digital for Income Tax.",
    countries: ["GB"],
  },
];

export const sampleById = (id: string): SampleInfo | undefined => SAMPLES.find((s) => s.id === id);

/** Where the file of a sample is served from. */
export const sampleFile = (id: string) => `/samples/${id}.json`;
