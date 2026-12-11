"use client";

import { useEffect, useRef } from "react";
import type { ExperienceUnit } from "./types";

export function ArtworkStrip({ units, current, onSelect }: {
  units: ExperienceUnit[]; current: string; onSelect: (unit: ExperienceUnit) => void;
}) {
  const selected = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const button = selected.current;
    const strip = button?.parentElement;
    if (button && strip) strip.scrollLeft += button.getBoundingClientRect().left - strip.getBoundingClientRect().left - (strip.clientWidth - button.offsetWidth) / 2;
  }, [current]);
  return <div className="artduo-artwork-strip">{units.map((unit, index) => {
    const active = unit.exhibition.unitId === current;
    return <button key={unit.exhibition.unitId} ref={active ? selected : undefined} type="button"
      aria-pressed={active} onClick={() => onSelect(unit)}>
      <img loading="lazy" src={unit.media.previewUrl} alt="" /><span>{index + 1} · {unit.artwork.metadata.title}</span>
    </button>;
  })}</div>;
}
