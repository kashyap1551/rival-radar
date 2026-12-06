import type { Metadata } from "next";
import { RunView } from "./RunView";
import { RUN, UI } from "../../wording";

export const metadata: Metadata = { title: `${RUN.title} - ${UI.title}` };

export default async function RunPage(props: PageProps<"/run/[id]">) {
  const { id } = await props.params;
  return <RunView id={id} />;
}
