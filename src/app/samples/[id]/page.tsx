import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { preload } from "react-dom";
import { savedSamples } from "@/lib/home/samples";
import { sampleById, sampleFile, SAMPLES } from "@/lib/samples/list";
import { share } from "../../share";
import { SAMPLES_VIEW, UI } from "../../wording";
import { Preview } from "./Preview";
import { SampleView } from "./SampleView";

export const dynamicParams = false;

export function generateStaticParams() {
  return SAMPLES.map((sample) => ({ id: sample.id }));
}

export async function generateMetadata({ params }: PageProps<"/samples/[id]">): Promise<Metadata> {
  const sample = sampleById((await params).id);
  return sample ? share(`${sample.title} - ${SAMPLES_VIEW.title} - ${UI.title}`, `/samples/${sample.id}`, sample.idea) : { title: UI.title };
}

export default async function SamplePage({ params }: PageProps<"/samples/[id]">) {
  const sample = sampleById((await params).id);
  if (!sample) notFound();
  // The report's file is asked for with the page itself, not after its script has run: on a slow phone that is a second saved (RR-71).
  preload(sampleFile(sample.id), { as: "fetch", crossOrigin: "anonymous" });
  const saved = savedSamples().find((s) => s.id === sample.id);
  return <SampleView id={sample.id} title={sample.title} preview={saved ? <Preview report={saved.report} /> : null} />;
}
