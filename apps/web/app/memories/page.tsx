import { preloadPainting } from "@artduo/ui";
import { ExperienceEntryClient } from "../../components/experience-entry-client";

// Unlike the old homepage this path stays on its original storage origin.
export default async function MemoriesPage({ searchParams }: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { paint, from } = await searchParams;
  preloadPainting(Array.isArray(paint) ? paint[0] : paint, Array.isArray(from) ? from[0] : from);
  return <ExperienceEntryClient openGallery />;
}
