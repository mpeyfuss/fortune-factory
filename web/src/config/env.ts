const CHAINS: Record<number, { name: string; explorer: string }> = {
  1: { name: "Ethereum", explorer: "https://etherscan.io" },
  11155111: { name: "Sepolia", explorer: "https://sepolia.etherscan.io" },
};

const isTestnet = import.meta.env.VITE_TESTNET === "true";
const chainId = Number(import.meta.env.VITE_CHAIN_ID) || (isTestnet ? 11155111 : 1);
const chain = CHAINS[chainId] ?? { name: `Chain ${chainId}`, explorer: "https://etherscan.io" };

const scriptUrl = (import.meta.env.VITE_SCRIPT_URL ?? "").trim();

export const CHATEVM_ADDRESS = "0x3165Ad535cFde975687fcB1999a7b6F8E9b1C6D0";
export const CHATEVM_URL = "https://chatevm.abxfs.app/";

export const appConfig = {
  isTestnet,
  chainId,
  chainName: chain.name,
  explorerUrl: chain.explorer,
  nftContract: (import.meta.env.VITE_NFT_CONTRACT ?? "").trim(),
  mintContract: (import.meta.env.VITE_MINT_CONTRACT ?? "").trim(),
  rendererContract: (import.meta.env.VITE_RENDERER_CONTRACT ?? "").trim(),
  allowlistUrl: (import.meta.env.VITE_ALLOWLIST_URL ?? "").trim(),
  slug: (import.meta.env.VITE_TRANSIENT_SLUG ?? "").trim(),
  scriptUrl,
  scriptCid: scriptUrl.match(/\/ipfs\/([^/?#]+)/)?.[1] ?? "",
};

export function addressUrl(address: string, explorer = appConfig.explorerUrl): string {
  return `${explorer}/address/${address}`;
}
