"use client";

import { useState } from "react";
import { tibiaLibraryImage, tibiaTradeImage, titleCase, wikiFilePath, wikiImage } from "@/lib/format";

/**
 * Ícone de monstro/item. Item: tibiatrade.gg, depois a CDN do TibiaWiki, depois o link do fandom.
 * Monstro: CDN do TibiaWiki, link do fandom, tibia.com. Se nada carregar, as iniciais.
 */
export function TibiaIcon({
  name,
  kind,
  size = 32,
  className = "",
}: {
  name: string;
  kind: "monster" | "item";
  size?: number;
  className?: string;
}) {
  const sources =
    kind === "monster"
      ? [wikiImage(name), wikiFilePath(name), tibiaLibraryImage(name)]
      : [tibiaTradeImage(name), wikiImage(name), wikiFilePath(name)];
  const [idx, setIdx] = useState(0);
  const current = idx;

  // Se a imagem já falhou antes da hidratação, o onError não dispara: checamos ao montar.
  function checkBroken(img: HTMLImageElement | null) {
    if (img && img.complete && img.naturalWidth === 0) {
      queueMicrotask(() => setIdx((i) => (i === current ? i + 1 : i)));
    }
  }

  if (idx >= sources.length) {
    const initials = titleCase(name)
      .split(" ")
      .filter((w) => /^[A-Z]/.test(w))
      .slice(0, 2)
      .map((w) => w[0])
      .join("");
    return (
      <span
        style={{ width: size, height: size }}
        className={`inline-flex shrink-0 items-center justify-center rounded bg-primaryVariant text-[10px] font-bold text-onSurface/80 ${className}`}
        title={titleCase(name)}
      >
        {initials}
      </span>
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      ref={checkBroken}
      key={sources[idx]}
      src={sources[idx]}
      alt=""
      title={titleCase(name)}
      width={size}
      height={size}
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={() => setIdx((i) => (i === current ? i + 1 : i))}
      style={{ width: size, height: size }}
      className={`pixelated shrink-0 overflow-hidden object-contain ${className}`}
    />
  );
}
