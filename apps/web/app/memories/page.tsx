import { ExperienceEntryClient } from "../../components/experience-entry-client";

// Unlike the old homepage this path stays on its original storage origin.
export default function MemoriesPage() {
  return <ExperienceEntryClient openGallery />;
}
