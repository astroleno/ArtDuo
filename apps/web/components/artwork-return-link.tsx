"use client";

import Link from "next/link";
import { appPath } from "@artduo/contracts";
import { rememberArtworkDeparture } from "@artduo/ui";
import { useCallback, useEffect, type ReactNode } from "react";

export function ArtworkReturnLink({ artworkId, href, children }: { artworkId: string; href: string; children: ReactNode }) {
  const capture = useCallback(() => rememberArtworkDeparture(artworkId, "wall",
    document.querySelector<HTMLImageElement>(".experience-artwork-page img.detail-artwork-image")), [artworkId]);
  useEffect(() => {
    function back() { if (location.pathname + location.search === appPath(href)) capture(); }
    window.addEventListener("popstate", back);
    return () => window.removeEventListener("popstate", back);
  }, [capture, href]);
  return <Link className="detail-return-link" href={href} prefetch={false} onNavigate={capture}>{children}</Link>;
}
