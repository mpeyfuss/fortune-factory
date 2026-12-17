import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const TL_EMBEDS_CDN_DIR = path.resolve(
  __dirname,
  "node_modules/@transientlabs/tl-embeds/dist/cdn",
);

const MIME_TYPES = {
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".woff2": "font/woff2",
  ".wasm": "application/wasm",
};

/**
 * Serves the pinned @transientlabs/tl-embeds web component bundle locally from
 * node_modules during dev/preview, copies it into dist/tl-embeds on build, and
 * injects window.tlConfig into index.html before the embed script initializes.
 */
function transientEmbedsPlugin(env) {
  const isTestnet = env.VITE_TESTNET === "true";

  const rpcUrls = {};
  if (env.VITE_MAINNET_RPC_URL) rpcUrls.ethereum = env.VITE_MAINNET_RPC_URL;
  if (env.VITE_SEPOLIA_RPC_URL) rpcUrls.sepolia = env.VITE_SEPOLIA_RPC_URL;

  const tlConfig = {
    mode: "light",
    appName: "Fortune Factory",
    appDescription: "Onchain generative fortune cookies backed by ChatEVM.",
    testnet: isTestnet,
    ...(env.VITE_WALLETCONNECT_PROJECT_ID
      ? { walletConnectProjectId: env.VITE_WALLETCONNECT_PROJECT_ID }
      : {}),
    ...(Object.keys(rpcUrls).length > 0 ? { rpcUrls } : {}),
  };

  let outDir = path.resolve(__dirname, "dist");

  function createStaticMiddleware() {
    return (req, res, next) => {
      if (!req.url || !req.url.startsWith("/tl-embeds/")) return next();
      const rawPath = req.url.split("?")[0].slice("/tl-embeds/".length);
      const safeRelPath = path.normalize(rawPath).replace(/^(\.\.(\/|\\|$))+/, "");
      const filePath = path.join(TL_EMBEDS_CDN_DIR, safeRelPath);

      if (!filePath.startsWith(TL_EMBEDS_CDN_DIR) || !fs.existsSync(filePath)) {
        res.statusCode = 404;
        res.end("Not found");
        return;
      }

      const ext = path.extname(filePath).toLowerCase();
      res.setHeader("Content-Type", MIME_TYPES[ext] ?? "application/octet-stream");
      fs.createReadStream(filePath).pipe(res);
    };
  }

  return {
    name: "transient-embeds",
    configResolved(config) {
      outDir = path.resolve(config.root, config.build.outDir);
    },
    configureServer(server) {
      server.middlewares.use(createStaticMiddleware());
    },
    configurePreviewServer(server) {
      server.middlewares.use(createStaticMiddleware());
    },
    transformIndexHtml() {
      return [
        {
          tag: "script",
          children: `window.tlConfig = ${JSON.stringify(tlConfig)};`,
          injectTo: "head-prepend",
        },
        {
          tag: "link",
          attrs: {
            rel: "stylesheet",
            href: "/tl-embeds/index.css",
          },
          injectTo: "head-prepend",
        },
        {
          tag: "script",
          attrs: {
            type: "module",
            src: "/tl-embeds/index.js",
          },
          injectTo: "head-prepend",
        },
      ];
    },
    closeBundle() {
      if (!fs.existsSync(outDir) || !fs.existsSync(TL_EMBEDS_CDN_DIR)) return;
      const targetDir = path.join(outDir, "tl-embeds");
      fs.rmSync(targetDir, { recursive: true, force: true });
      fs.cpSync(TL_EMBEDS_CDN_DIR, targetDir, { recursive: true });
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, __dirname, "VITE_");

  return {
    plugins: [react(), transientEmbedsPlugin(env)],
    server: {
      port: 5173,
    },
  };
});
