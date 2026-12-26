"use client";

import { useEffect, useRef, useState } from "react";
import type { ExperienceUnit } from "./types";

export function ArtworkStrip({ units, current, onSelect }: {
  units: ExperienceUnit[]; current: string; onSelect: (unit: ExperienceUnit) => void;
}) {
  const root = useRef<HTMLDivElement>(null);
  const [seen, setSeen] = useState(() => new Set<string>());
  const selected = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const button = selected.current;
    const strip = button?.parentElement;
    if (button && strip) strip.scrollLeft += button.getBoundingClientRect().left - strip.getBoundingClientRect().left - (strip.clientWidth - button.offsetWidth) / 2;
  }, [current]);
  // Native lazy loading may request the entire horizontal strip. Keep titles
  // and buttons available immediately, and share previews with the walk.
  useEffect(() => {
    const strip = root.current;
    if (!strip) return;
    if (typeof IntersectionObserver === "undefined") {
      setSeen(new Set(units.map(unit => unit.media.previewUrl)));
      return;
    }
    const observer = new IntersectionObserver(entries => {
      const visible = entries.filter(entry => entry.isIntersecting);
      if (!visible.length) return;
      const urls = visible.map(({ target }) => {
        observer.unobserve(target);
        return (target as HTMLImageElement).dataset.preview!;
      });
      setSeen(previous => new Set([...previous, ...urls]));
    }, { root: strip, rootMargin: "0px 48px" });
    strip.querySelectorAll("img[data-preview]").forEach(image => observer.observe(image));
    return () => observer.disconnect();
  }, [units]);
  return <div ref={root} className="artduo-artwork-strip">{units.map((unit, index) => {
    const active = unit.exhibition.unitId === current;
    return <button key={unit.exhibition.unitId} ref={active ? selected : undefined} type="button"
      aria-pressed={active} onClick={() => onSelect(unit)}>
      <img crossOrigin="anonymous" decoding="async" fetchPriority="low" data-preview={unit.media.previewUrl}
        src={active || seen.has(unit.media.previewUrl) ? unit.media.previewUrl : undefined} alt="" />
      <span>{index + 1} · {unit.artwork.metadata.title}</span>
    </button>;
  })}</div>;
}
