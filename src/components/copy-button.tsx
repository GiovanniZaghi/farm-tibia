"use client";

import { useRef, useState } from "react";
import { Check, Copy } from "lucide-react";

/** Copia para a área de transferência (funciona também fora de HTTPS, via textarea). */
export async function copyToClipboard(text: string | Promise<string>) {
  if (navigator.clipboard && window.isSecureContext) {
    // ClipboardItem com Promise mantém o "gesto do usuário" no Safari enquanto o texto vem do servidor.
    if (typeof ClipboardItem !== "undefined" && typeof text !== "string") {
      try {
        await navigator.clipboard.write([
          new ClipboardItem({ "text/plain": text.then((t) => new Blob([t], { type: "text/plain" })) }),
        ]);
        return;
      } catch {}
    }
    await navigator.clipboard.writeText(await text);
    return;
  }
  const ta = document.createElement("textarea");
  ta.value = await text;
  ta.style.position = "fixed";
  ta.style.opacity = "0";
  document.body.appendChild(ta);
  ta.select();
  document.execCommand("copy");
  ta.remove();
}

/** Botão de copiar com ✓ verde por um instante. `text` fixo, ou `getText` para buscar na hora. */
export function CopyButton({
  label,
  text,
  getText,
}: {
  label: string;
  text?: string;
  getText?: () => string | Promise<string>;
}) {
  const [state, setState] = useState<"idle" | "ok" | "error">("idle");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  return (
    <button
      type="button"
      title={`Copiar ${label}`}
      aria-label={`Copiar ${label}`}
      onClick={async () => {
        clearTimeout(timer.current);
        try {
          await copyToClipboard(getText ? getText() : (text ?? ""));
          setState("ok");
        } catch {
          setState("error");
        }
        timer.current = setTimeout(() => setState("idle"), 1500);
      }}
      className={`shrink-0 rounded-md p-1.5 transition ${
        state === "ok"
          ? "bg-green/15 text-green dark:text-greenHighlight"
          : state === "error"
            ? "bg-red/10 text-red"
            : "text-onSurface/60 hover:bg-primary/10 hover:text-primary dark:hover:text-primaryHighlight"
      }`}
    >
      {state === "ok" ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
    </button>
  );
}
