import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { sampleById, SAMPLES } from "@/lib/samples/list";
import { share } from "../../share";
import { SAMPLES_VIEW, UI } from "../../wording";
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
  return <SampleView id={sample.id} title={sample.title} />;
}
