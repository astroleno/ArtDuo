import { Suspense, type ReactNode } from "react";
import { DelayedExits } from "./exhibition-wait";

/** The first streamed HTML needs both the actual wish and usable links.
 * A direct visit can wait for the entire response before React takes over. */
export function ExhibitionPreparation({ query, children }: { query?: string | string[]; children: ReactNode }) {
  const wish = (Array.isArray(query) ? query[0] : query) ?? "";
  return <Suspense key={wish} fallback={
    <main className="artduo-experience experience-loading-frame">
      <DelayedExits query={wish} retryHref="" />
    </main>
  }>{children}</Suspense>;
}
