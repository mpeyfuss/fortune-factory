import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { appConfig } from "../config/env";
import {
  fetchTokenMetadata,
  parseMintedTokenIds,
  transientTokenUrl,
  type RevealedToken,
} from "../lib/tokenMetadata";
import type { TLMint721EventDetail } from "../types/tl-embeds";

interface RevealSession {
  chainId: number;
  contractAddress: string;
  tokens: RevealedToken[];
}

export function RevealModal() {
  const [session, setSession] = useState<RevealSession | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const controllerRef = useRef<AbortController | null>(null);

  const loadToken = useCallback(
    (chainId: number, contractAddress: string, tokenId: string, signal: AbortSignal) => {
      fetchTokenMetadata({ chainId, contractAddress, tokenId, signal }).then((result) => {
        if (signal.aborted) return;
        setSession((prev) =>
          prev
            ? {
                ...prev,
                tokens: prev.tokens.map((t) => (t.tokenId === tokenId ? result : t)),
              }
            : null,
        );
      });
    },
    [],
  );

  const close = useCallback(() => {
    controllerRef.current?.abort();
    controllerRef.current = null;
    setSession(null);
    setActiveIndex(0);
  }, []);

  useEffect(() => {
    function onMint(event: Event) {
      const detail = (event as CustomEvent<TLMint721EventDetail>).detail;
      if (!detail?.contractAddress) return;
      if (
        appConfig.nftContract &&
        detail.contractAddress.toLowerCase() !== appConfig.nftContract.toLowerCase()
      ) {
        return;
      }

      controllerRef.current?.abort();
      const controller = new AbortController();
      controllerRef.current = controller;

      const tokenIds = parseMintedTokenIds(detail.logs ?? [], detail.contractAddress);
      const initialTokens: RevealedToken[] = tokenIds.map((tokenId) => ({
        tokenId,
        status: "loading",
      }));

      setActiveIndex(0);
      setSession({
        chainId: detail.chainId || appConfig.chainId,
        contractAddress: detail.contractAddress,
        tokens: initialTokens,
      });

      for (const tokenId of tokenIds) {
        loadToken(
          detail.chainId || appConfig.chainId,
          detail.contractAddress,
          tokenId,
          controller.signal,
        );
      }
    }

    document.addEventListener("tl-mint-721", onMint);
    return () => {
      document.removeEventListener("tl-mint-721", onMint);
      controllerRef.current?.abort();
    };
  }, [loadToken]);

  useEffect(() => {
    if (!session) return;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") close();
    }
    window.addEventListener("keydown", onKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [session, close]);

  if (!session) return null;

  const activeToken = session.tokens[activeIndex];
  const heading = session.tokens.length > 1 ? "Your Minted Cookies" : "Your Minted Cookie";

  function retryActive() {
    if (!session || !activeToken) return;
    if (!controllerRef.current || controllerRef.current.signal.aborted) {
      controllerRef.current = new AbortController();
    }
    const signal = controllerRef.current.signal;
    const tokenId = activeToken.tokenId;

    setSession((prev) =>
      prev
        ? {
            ...prev,
            tokens: prev.tokens.map((t) =>
              t.tokenId === tokenId ? { tokenId, status: "loading" } : t,
            ),
          }
        : null,
    );
    loadToken(session.chainId, session.contractAddress, tokenId, signal);
  }

  return createPortal(
    <div
      className="reveal-backdrop"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div
        className="reveal-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="reveal-dialog-title"
      >
        <div className="panel-header">
          <h2 id="reveal-dialog-title" className="panel-title">
            {heading}
          </h2>
          <button
            type="button"
            className="btn btn--sm"
            onClick={close}
            aria-label="Close reveal dialog"
          >
            Close
          </button>
        </div>

        <div className="panel-body">
          {session.tokens.length > 1 && (
            <div className="reveal-tabs" role="tablist" aria-label="Minted tokens">
              {session.tokens.map((token, idx) => (
                <button
                  key={token.tokenId}
                  type="button"
                  role="tab"
                  aria-selected={idx === activeIndex}
                  className={`btn btn--sm${idx === activeIndex ? " btn--accent" : ""}`}
                  onClick={() => setActiveIndex(idx)}
                >
                  #{token.tokenId}
                </button>
              ))}
            </div>
          )}

          {activeToken ? (
            <>
              <div className="preview-stage reveal-stage">
                {activeToken.status === "loading" && (
                  <div className="reveal-placeholder" aria-label="Baking your cookie" />
                )}

                {activeToken.status === "ready" && activeToken.animationUrl && (
                  <iframe
                    key={activeToken.tokenId}
                    src={activeToken.animationUrl}
                    title={activeToken.title ?? `Token #${activeToken.tokenId}`}
                    sandbox="allow-scripts allow-same-origin"
                  />
                )}

                {activeToken.status === "ready" &&
                  !activeToken.animationUrl &&
                  activeToken.imageUrl && (
                    <img
                      src={activeToken.imageUrl}
                      alt={activeToken.title ?? `Token #${activeToken.tokenId}`}
                    />
                  )}

                {activeToken.status === "error" && (
                  <div className="reveal-fallback">
                    <p>Still baking onchain. Give it a moment and try again.</p>
                    <button type="button" className="btn btn--accent" onClick={retryActive}>
                      Retry
                    </button>
                  </div>
                )}
              </div>

              <div className="reveal-footer">
                <div className="reveal-meta">
                  <p className="reveal-token-title">
                    {activeToken.title ?? `Token #${activeToken.tokenId}`}
                  </p>
                  {activeToken.status === "ready" && activeToken.animationUrl && (
                    <p className="reveal-hint">Click the cookie to crack it open.</p>
                  )}
                  {activeToken.status === "loading" && (
                    <p className="reveal-hint">Fetching your token and fortune...</p>
                  )}
                </div>

                <div className="panel-actions">
                  {activeToken.animationUrl && (
                    <a
                      className="btn btn--sm"
                      href={activeToken.animationUrl}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Open ↗
                    </a>
                  )}
                  <a
                    className="btn btn--sm"
                    href={transientTokenUrl(
                      session.chainId,
                      session.contractAddress,
                      activeToken.tokenId,
                    )}
                    target="_blank"
                    rel="noreferrer"
                  >
                    View on Transient ↗
                  </a>
                </div>
              </div>
            </>
          ) : (
            <div className="reveal-empty">
              <p>Your cookie has been minted.</p>
              <a
                className="btn btn--accent"
                href={transientTokenUrl(session.chainId, session.contractAddress)}
                target="_blank"
                rel="noreferrer"
              >
                View on Transient ↗
              </a>
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}
