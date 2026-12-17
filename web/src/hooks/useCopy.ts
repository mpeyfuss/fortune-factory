import { useState } from "react";

/** Copies text to the clipboard and remembers which key was copied for a moment. */
export function useCopy(resetMs = 1500) {
  const [copied, setCopied] = useState<string | null>(null);

  function copy(key: string, text: string) {
    navigator.clipboard.writeText(text).then(() => {
      setCopied(key);
      window.setTimeout(() => setCopied((current) => (current === key ? null : current)), resetMs);
    });
  }

  return { copied, copy };
}
