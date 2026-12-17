import { appConfig } from "../config/env";

export function TopBar() {
  return (
    <header className="topbar">
      <div className="topbar-inner">
        <a className="brand" href="#top">
          <img src="/favicon.svg" alt="" width={28} height={28} />
          Fortune Factory
        </a>
        <nav className="nav-links" aria-label="Sections">
          <a href="#mint">Mint</a>
          <a href="#how-it-works">How it works</a>
          <a href="#contracts">Contracts</a>
        </nav>
        <div className="topbar-right">
          {appConfig.isTestnet && <span className="testnet-badge">{appConfig.chainName}</span>}
          <tl-connect-button variant="outline" />
        </div>
      </div>
    </header>
  );
}
