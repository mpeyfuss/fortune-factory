import { appConfig } from "../config/env";
import type { TLMint721Log } from "../types/tl-embeds";

const TRANSFER_TOPIC =
  "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef";
const TOKEN_URI_SELECTOR = "0xc87b56dd";

const DEFAULT_RPC_URLS: Record<number, { key: string; url: string }> = {
  1: { key: "ethereum", url: "https://ethereum-rpc.publicnode.com" },
  11155111: { key: "sepolia", url: "https://ethereum-sepolia-rpc.publicnode.com" },
};

const CHAIN_SLUGS: Record<number, string> = {
  1: "ethereum",
  11155111: "sepolia",
  360: "shape",
  11011: "shape-sepolia",
  8453: "base",
  84532: "base-sepolia",
  42161: "arbitrum",
  421614: "arbitrum-sepolia",
  4663: "robinhood",
  46630: "robinhood-testnet",
};

const RETRY_DELAYS_MS = [3000, 5000, 7000, 10000, 10000];

export interface RevealedToken {
  tokenId: string;
  status: "loading" | "ready" | "error";
  title?: string;
  animationUrl?: string;
  imageUrl?: string;
}

export function resolveUri(uri: string): string {
  const trimmed = uri.trim();
  if (trimmed.startsWith("ipfs://")) {
    return trimmed.replace("ipfs://", "https://ipfs.transientusercontent.xyz/ipfs/");
  }
  if (trimmed.startsWith("https://ipfs.io/")) {
    return trimmed.replace("https://ipfs.io/", "https://ipfs.transientusercontent.xyz/");
  }
  if (trimmed.startsWith("ar://")) {
    return trimmed.replace("ar://", "https://arweave.net/");
  }
  return trimmed;
}

export function transientTokenUrl(
  chainId: number,
  contractAddress: string,
  tokenId?: string,
): string {
  const host = appConfig.isTestnet ? "https://dev.transient.xyz" : "https://transient.xyz";
  const slug = CHAIN_SLUGS[chainId] ?? "ethereum";
  const base = `${host}/nfts/${slug}/${contractAddress}`;
  return tokenId === undefined ? base : `${base}/${tokenId}`;
}

export function parseMintedTokenIds(logs: TLMint721Log[], contractAddress: string): string[] {
  const target = contractAddress.toLowerCase();
  const seen = new Set<string>();
  const ids: bigint[] = [];

  for (const log of logs) {
    const topic0 = log.topics?.[0]?.toLowerCase();
    const topic3 = log.topics?.[3];
    if (topic0 !== TRANSFER_TOPIC || !topic3) continue;
    if (log.address?.toLowerCase() !== target) continue;

    try {
      const id = BigInt(topic3);
      const key = id.toString();
      if (!seen.has(key)) {
        seen.add(key);
        ids.push(id);
      }
    } catch {
      // Ignore malformed log topics.
    }
  }

  ids.sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  return ids.map((id) => id.toString());
}

export function decodeAbiString(hexResult: string): string {
  const clean = hexResult.startsWith("0x") ? hexResult.slice(2) : hexResult;
  if (clean.length < 128) return "";

  const offsetBytes = Number.parseInt(clean.slice(0, 64), 16);
  if (!Number.isSafeInteger(offsetBytes) || offsetBytes < 0) return "";

  const lenStart = offsetBytes * 2;
  if (clean.length < lenStart + 64) return "";

  const byteLen = Number.parseInt(clean.slice(lenStart, lenStart + 64), 16);
  if (!Number.isSafeInteger(byteLen) || byteLen <= 0) return "";

  const dataStart = lenStart + 64;
  const dataEnd = dataStart + byteLen * 2;
  if (clean.length < dataEnd) return "";

  const bytes = new Uint8Array(byteLen);
  for (let i = 0; i < byteLen; i++) {
    bytes[i] = Number.parseInt(clean.slice(dataStart + i * 2, dataStart + i * 2 + 2), 16);
  }
  return new TextDecoder().decode(bytes);
}

function getRpcUrl(chainId: number): string {
  const entry = DEFAULT_RPC_URLS[chainId];
  const configured = entry ? window.tlConfig?.rpcUrls?.[entry.key] : undefined;
  return configured || entry?.url || "https://ethereum-rpc.publicnode.com";
}

async function callTokenUri(
  chainId: number,
  contractAddress: string,
  tokenId: string,
  signal?: AbortSignal,
): Promise<string> {
  const data = `${TOKEN_URI_SELECTOR}${BigInt(tokenId).toString(16).padStart(64, "0")}`;
  const res = await fetch(getRpcUrl(chainId), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      method: "eth_call",
      params: [{ to: contractAddress, data }, "latest"],
    }),
    signal,
  });

  if (!res.ok) throw new Error(`RPC error: ${res.status}`);
  const payload = (await res.json()) as { result?: string; error?: { message?: string } };
  if (payload.error || typeof payload.result !== "string") {
    throw new Error(payload.error?.message ?? "Missing eth_call result");
  }
  return decodeAbiString(payload.result);
}

async function fetchJsonMetadata(
  tokenUri: string,
  signal?: AbortSignal,
): Promise<Record<string, unknown>> {
  const resolved = resolveUri(tokenUri);
  if (resolved.startsWith("data:application/json")) {
    const commaIdx = resolved.indexOf(",");
    if (commaIdx === -1) throw new Error("Invalid data URI");
    const header = resolved.slice(0, commaIdx);
    const body = resolved.slice(commaIdx + 1);
    const text = header.includes(";base64")
      ? new TextDecoder().decode(Uint8Array.from(atob(body), (c) => c.charCodeAt(0)))
      : decodeURIComponent(body);
    return JSON.parse(text) as Record<string, unknown>;
  }

  const res = await fetch(resolved, { signal });
  if (!res.ok) throw new Error(`Metadata HTTP ${res.status}`);
  return (await res.json()) as Record<string, unknown>;
}

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException("Aborted", "AbortError"));
      return;
    }
    const timer = window.setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    function onAbort() {
      window.clearTimeout(timer);
      reject(new DOMException("Aborted", "AbortError"));
    }
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

export async function fetchTokenMetadata({
  chainId,
  contractAddress,
  tokenId,
  signal,
}: {
  chainId: number;
  contractAddress: string;
  tokenId: string;
  signal?: AbortSignal;
}): Promise<RevealedToken> {
  let fallback: RevealedToken | null = null;

  for (let attempt = 0; attempt <= RETRY_DELAYS_MS.length; attempt++) {
    if (signal?.aborted) {
      return { tokenId, status: "loading" };
    }

    try {
      const tokenUri = await callTokenUri(chainId, contractAddress, tokenId, signal);
      if (tokenUri) {
        const meta = await fetchJsonMetadata(tokenUri, signal);
        const title =
          typeof meta.name === "string" && meta.name.trim()
            ? meta.name.trim()
            : `Token #${tokenId}`;
        const rawAnimation =
          typeof meta.animation_url === "string" ? meta.animation_url.trim() : "";
        const rawImage = typeof meta.image === "string" ? meta.image.trim() : "";

        const animationUrl = rawAnimation ? resolveUri(rawAnimation) : undefined;
        const imageUrl = rawImage ? resolveUri(rawImage) : undefined;

        if (animationUrl) {
          return { tokenId, status: "ready", title, animationUrl, imageUrl };
        }
        if (imageUrl) {
          fallback = { tokenId, status: "ready", title, imageUrl };
        }
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        return { tokenId, status: "loading" };
      }
    }

    if (attempt < RETRY_DELAYS_MS.length) {
      try {
        await sleep(RETRY_DELAYS_MS[attempt], signal);
      } catch {
        return { tokenId, status: "loading" };
      }
    }
  }

  return fallback ?? { tokenId, status: "error" };
}
