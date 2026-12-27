"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { preload } from "react-dom";
import { useRouter } from "next/navigation";

import { appPath } from "@artduo/contracts";
import { Threshold, currentGallery, previousGalleries } from "@artduo/ui";
import { DelayedExits } from "./exhibition-wait";
import { beginExperienceTiming } from "../lib/experience-analytics";
import { restoreExperienceEntryQuery } from "../lib/experience-navigation";

const ENTRY_ACTION = "/gallery/local/immersive";
const ENTRY_FIELDS = { view: "experience", recipeVersion: "experience-v2", phase: "preface" };
const exhibitionHref = (query: string) => ENTRY_ACTION + "?" + new URLSearchParams({ query, ...ENTRY_FIELDS });

export function ExperienceEntryClient({ initialQuery = "", openGallery, scripts }: { initialQuery?: string; openGallery?: boolean; scripts?: string[] }) {
  const hinted = useRef(false);
  const prepareGallery = useCallback(() => {
    if (hinted.current || !scripts?.length || document.hidden || !navigator.onLine || previousGalleries.includes(location.origin)) return;
    const connection = (navigator as Navigator & { connection?: {saveData?: boolean; effectiveType?: string} }).connection;
    if (connection?.saveData || ["slow-2g","2g","3g"].includes(connection?.effectiveType ?? "")) return;
    hinted.current = true;
    for (const url of scripts) preload(url, { as:"script", fetchPriority:"low" });
  }, [scripts]);
  useEffect(() => {
    // A native form can already hold a wish before React sees its first
    // input event. Recover the hint without sending or changing that wish.
    const field = document.getElementById("experience-query");
    if (field instanceof HTMLInputElement && (field.value.trim() || document.activeElement === field)) prepareGallery();
  }, [prepareGallery]);
  const router = useRouter();
  const [entryQuery] = useState(() => restoreExperienceEntryQuery(initialQuery, typeof window === "undefined" ? undefined : window.location.href));
  const [busy, setBusy] = useState(false);
  const [submitted, setSubmitted] = useState("");
  useEffect(() => {
    const restore = (event: PageTransitionEvent) => { if (event.persisted) setBusy(false); };
    window.addEventListener("pageshow", restore);
    return () => window.removeEventListener("pageshow", restore);
  }, []);
  const onSubmit = (query: string) => {
    if (busy) return;
    setBusy(true);
    setSubmitted(query);
    beginExperienceTiming(query);
    // Back may reload this document instead of restoring its form state. Keep
    // the entry URL aligned with the submitted draft in either case.
    const entry = new URL(window.location.href);
    entry.searchParams.set("query", query);
    window.history.replaceState(window.history.state, "", `${entry.pathname}${entry.search}${entry.hash}`);
    const target = exhibitionHref(query);
    // The route chunk already contains ExperienceRouteClient. A second
    // dynamic import here transfers its own copy on a first visit.
    if (previousGalleries.includes(location.origin)) {
      window.location.assign(currentGallery + appPath(target));
      return;
    }
    prepareGallery();
    router.push(target);
  };
  const hintOnEdit = (event: React.SyntheticEvent) => {
    if (event.target instanceof HTMLInputElement && event.target.id === "experience-query") prepareGallery();
  };
  return <div onFocusCapture={hintOnEdit} onInputCapture={hintOnEdit} className={busy ? "experience-entry is-leaving" : "experience-entry"}>
    <Threshold openGallery={openGallery} busy={busy} formAction={ENTRY_ACTION} formFields={ENTRY_FIELDS} initialValue={entryQuery} onSubmit={onSubmit} />
    {/* The same frame the loading route and the preface continue, so the hand-offs do not cut. */}
    {busy ? <div className="experience-entry-waiting"><DelayedExits arriving query={submitted} retryHref={appPath(exhibitionHref(submitted))} /></div> : null}
  </div>;
}
