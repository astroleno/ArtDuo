import { preload } from "react-dom";
import { entryScripts } from "../../lib/entry-chunks";
import { preloadPainting } from "@artduo/ui";
import { ExperienceEntryClient } from "../../components/experience-entry-client";

// Unlike the old homepage this path stays on its original storage origin.
export default async function MemoriesPage({ searchParams }: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { paint, from } = await searchParams;
  if (preloadPainting(Array.isArray(paint) ? paint[0] : paint, Array.isArray(from) ? from[0] : from)) {
    for (const script of entryScripts("brush")) preload(script, { as:"script" });
  }
  return <ExperienceEntryClient openGallery />;
}
