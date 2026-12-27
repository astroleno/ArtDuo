import { ExhibitionPreparation } from "../../../../components/exhibition-preparation";
import { PreparedExhibition, type ExhibitionParams } from "./prepared-exhibition";

export default async function ImmersivePage({ searchParams }: { searchParams?: Promise<ExhibitionParams> }) {
  const queryParams = (await searchParams) ?? {};
  return <ExhibitionPreparation query={queryParams.query}>
    <PreparedExhibition queryParams={queryParams} />
  </ExhibitionPreparation>;
}
