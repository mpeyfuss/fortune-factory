/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_TESTNET?: string;
  readonly VITE_CHAIN_ID?: string;
  readonly VITE_NFT_CONTRACT?: string;
  readonly VITE_MINT_CONTRACT?: string;
  readonly VITE_RENDERER_CONTRACT?: string;
  readonly VITE_ALLOWLIST_URL?: string;
  readonly VITE_TRANSIENT_SLUG?: string;
  readonly VITE_SCRIPT_URL?: string;
  readonly VITE_WALLETCONNECT_PROJECT_ID?: string;
  readonly VITE_MAINNET_RPC_URL?: string;
  readonly VITE_SEPOLIA_RPC_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
