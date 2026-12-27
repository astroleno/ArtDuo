import { appPath } from "@artduo/contracts";
import { buildExperienceEntryHref } from "../lib/experience-navigation";

export function IncompleteWish({ query }: { query: string }) {
  return <main className="artduo-experience experience-empty" data-testid="experience-empty">
    <h1>你想看什么？</h1>
    <p>写一个心情或画面就可以，比如「海浪」。</p>
    <a className="experience-primary" href={appPath(buildExperienceEntryHref(query))}>修改原句</a>
    <a className="experience-text-button" href={appPath(buildExperienceEntryHref())}>清空输入</a>
  </main>;
}
