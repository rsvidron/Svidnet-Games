"use client";

import { useState } from "react";
import { Check, Link2 } from "lucide-react";

// Copies the short event URL (just /wrestling/<slug>) to the clipboard
// with a quick visual check for feedback. Host comes from the current
// window so it works correctly in prod, preview deploys and local dev.
export default function CopyLink({ slug }: { slug: string }) {
  const [copied, setCopied] = useState(false);

  async function handleClick() {
    const url =
      typeof window !== "undefined"
        ? `${window.location.origin}/wrestling/${slug}`
        : `/wrestling/${slug}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard permissions can fail silently; surface to the user.
      // Fallback: prompt() lets them copy manually.
      window.prompt("Copy this link:", url);
    }
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      className="inline-flex items-center gap-1.5 rounded-full bg-bg/80 text-white ring-1 ring-white/20 backdrop-blur px-3 py-1 text-xs font-semibold hover:bg-bg/90 transition-colors"
      aria-label="Copy event link"
    >
      {copied ? (
        <>
          <Check className="w-3.5 h-3.5" />
          Copied
        </>
      ) : (
        <>
          <Link2 className="w-3.5 h-3.5" />
          Copy link
        </>
      )}
    </button>
  );
}
