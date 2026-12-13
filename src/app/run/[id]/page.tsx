import type { Metadata } from "next";
import { battlecardsOffered } from "@/lib/ai/setting";
import { RunView } from "./RunView";
import { RUN, UI } from "../../wording";

export const metadata: Metadata = { title: `${RUN.title} - ${UI.title}` };

export default async function RunPage(props: PageProps<"/run/[id]">) {
  const { id } = await props.params;
  // Read on the server for each request: the browser is told only whether to show the button, never a setting (RR-40).
  return <RunView id={id} battlecards={battlecardsOffered()} />;
}
