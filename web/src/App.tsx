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
            Fortune Factory is an autonomous, onchain factory baking fortunes. Each mint produces a
            generative fortune cookie and a unique fortune using ChatEVM onchain intelligence.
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
