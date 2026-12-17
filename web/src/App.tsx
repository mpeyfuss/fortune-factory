import { TopBar } from "./components/TopBar";
import { Preview } from "./components/Preview";
import { MintPanel } from "./components/MintPanel";
import { HowItWorks } from "./components/HowItWorks";
import { Contracts } from "./components/Contracts";

export function App() {
  return (
    <div id="top">
      <TopBar />
      <main className="page">
        <header className="hero">
          <h1>Fortune Factory</h1>
          <p>
            Onchain generative fortune cookies. Each mint bakes a unique cookie and pulls its
            fortune straight from ChatEVM on Ethereum.
          </p>
          <p className="tagline">The future is freshly baked.</p>
        </header>

        <div className="main-grid">
          <Preview />
          <MintPanel />
        </div>

        <HowItWorks />
        <Contracts />
      </main>
    </div>
  );
}
