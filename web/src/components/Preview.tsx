import { useMemo, useState } from "react";
import { appConfig } from "../config/env";

const SAMPLE_FORTUNES = [
  "A small detour will turn out to be the best part of your week.",
  "You are about to find something you forgot you were looking for.",
  "Take the afternoon off. Your future self will thank you.",
  "Good news will arrive sooner than you expect.",
  "Try the thing you have been putting off since Tuesday.",
  "An old friend is thinking about you today.",
];

function randomHex(bytes: number): string {
  const buf = crypto.getRandomValues(new Uint8Array(bytes));
  return "0x" + Array.from(buf, (b) => b.toString(16).padStart(2, "0")).join("");
}

function pick<T>(items: T[]): T {
  return items[Math.floor(Math.random() * items.length)];
}

interface Params {
  tokenId: string;
  blockhash: string;
  fortune: string;
}

const INITIAL: Params = {
  tokenId: "1",
  blockhash: "0x7f4c9a12b83e04d5a6f2e19c48b7a3015d2e9c8f7a6b5c4d3e2f1a0b9c8d7e6f",
  fortune: SAMPLE_FORTUNES[0],
};

export function Preview() {
  const [params, setParams] = useState<Params>(INITIAL);
  const [reloadKey, setReloadKey] = useState(0);

  const iframeUrl = useMemo(() => `${appConfig.scriptUrl}?${new URLSearchParams({ ...params })}`, [params]);

  function randomize() {
    setParams({
      tokenId: String(Math.floor(Math.random() * 9999) + 1),
      blockhash: randomHex(32),
      fortune: pick(SAMPLE_FORTUNES),
    });
  }

  return (
    <section className="panel" aria-label="Preview">
      <div className="panel-header">
        <h2 className="panel-title">Preview</h2>
        <div className="panel-actions">
          <button type="button" className="btn btn--accent" onClick={randomize}>
            Randomize
          </button>
          <button type="button" className="btn" onClick={() => setReloadKey((n) => n + 1)}>
            Reset
          </button>
          <a className="btn" href={iframeUrl} target="_blank" rel="noreferrer">
            Open ↗
          </a>
        </div>
      </div>

      <div className="panel-body">
        <div className="preview-stage">
          <iframe
            key={`${iframeUrl}#${reloadKey}`}
            src={iframeUrl}
            title="Fortune cookie preview"
            sandbox="allow-scripts allow-same-origin"
          />
        </div>
        <div className="preview-caption">
          <p>Click the cookie to crack it open.</p>
          <p className="preview-caption-note">Sample fortunes only. Minted tokens get theirs from ChatEVM.</p>
        </div>
      </div>
    </section>
  );
}
