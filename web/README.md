# Fortune Factory — Web

Vite + Bun frontend for the **Fortune Factory** onchain developer experiment.

## Quick Start

```bash
cd web
bun install
bun run dev
```

## Local Testnet vs Production

Vite automatically selects the environment file based on mode:

| Command | Mode | Env File | Network |
| --- | --- | --- | --- |
| `bun run dev` | `development` | `.env.development` | Ethereum Sepolia (`chainId: 11155111`, `tlConfig.testnet = true`) |
| `bun run dev:mainnet` | `production` | `.env.production` | Ethereum Mainnet (`chainId: 1`, `tlConfig.testnet = false`) |
| `bun run build` | `production` | `.env.production` | Ethereum Mainnet (`chainId: 1`, `tlConfig.testnet = false`) |
| `bun run build:testnet` | `development` | `.env.development` | Ethereum Sepolia (`chainId: 11155111`, `tlConfig.testnet = true`) |

To set personal overrides (such as `VITE_WALLETCONNECT_PROJECT_ID` or custom RPC URLs) without committing them, copy `.env.example` to `.env.local` (gitignored).

When you deploy to Ethereum Mainnet, update `VITE_NFT_CONTRACT` (and optionally `VITE_RENDERER_CONTRACT`, `VITE_ALLOWLIST_URL`, `VITE_TRANSIENT_SLUG`) in `.env.production` or your hosting provider's build environment variables.

## Transient Labs Embeds

`@transientlabs/tl-embeds` is pinned in `package.json` and served directly from `node_modules/@transientlabs/tl-embeds/dist/cdn` via the custom Vite plugin in `vite.config.mjs` (both in dev and copied into `dist/tl-embeds/` on build), with `window.tlConfig` injected ahead of the embed script.
