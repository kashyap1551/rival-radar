import inGstBilling from "../../../public/samples/in-gst-billing.json";
import ukMtdBookkeeping from "../../../public/samples/uk-mtd-bookkeeping.json";
import usMeetingNotes from "../../../public/samples/us-meeting-notes.json";
import { reportSchema } from "../report/file";
import { SAMPLES } from "../samples/list";
import type { Saved } from "./facts";

// The three saved samples, for the home page (RR-19, part C2). They are read when the site is built and checked against the report's schema; a visitor's browser gets only what the
// page draws.

const FILES: Record<string, { report: unknown }> = { "us-meeting-notes": usMeetingNotes, "in-gst-billing": inGstBilling, "uk-mtd-bookkeeping": ukMtdBookkeeping };

export const savedSamples = (): Saved[] => SAMPLES.map(({ id }) => ({ id, report: reportSchema.parse(FILES[id].report) }));
