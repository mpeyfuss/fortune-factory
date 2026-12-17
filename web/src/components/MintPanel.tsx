import { appConfig } from "../config/env";

export function MintPanel() {
  return (
    <aside id="mint" className="panel" aria-label="Mint">
      <div className="panel-header">
        <h2 className="panel-title">Mint</h2>
      </div>
      <div className="panel-body">
        <tl-mint-page-721
          chain-id={String(appConfig.chainId)}
          contract-address={appConfig.nftContract}
          mint-contract-address={appConfig.mintContract}
          allowlist-url={appConfig.allowlistUrl}
          slug={appConfig.slug}
          refresh-interval="10000"
          view-on-transient="true"
        />
      </div>
    </aside>
  );
}
