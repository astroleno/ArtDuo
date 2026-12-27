import { appPath } from "@artduo/contracts";
import { ExperienceWaitingFrame } from "@artduo/ui";
import { EXPERIENCE_LOADING_LONG_WAIT_MS, EXPERIENCE_LOADING_RETRY_MS } from "../lib/experience-loading";
import { buildExperienceEntryHref } from "../lib/experience-navigation";

export function DelayedExits({ query, retryHref, arriving }: { query: string; retryHref: string; arriving?: boolean }) {
  return <ExperienceWaitingFrame arriving={arriving} query={query} tier="normal"
    returnHref={appPath(buildExperienceEntryHref(query))} retryHref={retryHref}
    delays={{ edit: EXPERIENCE_LOADING_LONG_WAIT_MS, retry: EXPERIENCE_LOADING_RETRY_MS }} />;
}
