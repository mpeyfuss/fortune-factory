import { appConfig, CHATEVM_URL } from "../config/env";

const RENDERER_SNIPPET = `function getExtraParams(uint256 tokenId)
    external view returns (ExtraParams[] memory)
{
    string memory fortune = address(CHAT_MODEL) == address(0)
        ? FALLBACK_FORTUNE
        : string(CHAT_MODEL.replay(
            bytes(PROMPT), // "Tell me my fortune"
            keccak256(abi.encode(tokenId))
        ).reply);

    ExtraParams[] memory params = new ExtraParams[](1);
    params[0] = ExtraParams({name: PARAM_FORTUNE, value: fortune});
    return params;
}`;

const FLAVOR_TIERS = [
  { tier: "Common", odds: "60%" },
  { tier: "Uncommon", odds: "27%" },
  { tier: "Rare", odds: "10%" },
  { tier: "Epic", odds: "2.5%" },
  { tier: "Legendary", note: "Solid Gold", odds: "0.5%" },
];

const SPECIAL_EDITIONS = [
  { name: "Holo Foil", odds: "5%" },
  { name: "Misprint", odds: "2%" },
  { name: "Diamond Hands", odds: "1.25%" },
  { name: "Golden Ticket", odds: "1%" },
  { name: "Pencils", odds: "0.2%" },
  { name: "Cover Issue", odds: "0.1%" },
  { name: "Golden Age", odds: "1 in 3,000" },
];

const PRINT_STYLES = [
  {
    name: "Backdrop",
    details: "Sunburst, Ben-Day Dots, Speed Lines, Halftone Fade, Stripes, Checker",
    count: "6",
  },
  { name: "Ink palette", count: "8" },
  { name: "Print registration", count: "4" },
];

export function HowItWorks() {
  return (
    <section id="how-it-works" className="section">
      <h2 className="section-title">How it works</h2>

      <div className="two-col">
        <div className="prose">
          <h3>The fortune</h3>
          <p>
            Fortunes come from{" "}
            <a href={CHATEVM_URL} target="_blank" rel="noreferrer">
              ChatEVM
            </a>
            , a small language model that runs directly on Ethereum. When metadata is requested,
            the rendering contract calls <code>replay</code> with the prompt &ldquo;Tell me my
            fortune&rdquo; and a seed hashed from the token ID, so the same token always produces
            the same reply.
          </p>
          <p>
            Because the fortune is computed on read instead of written to storage at mint, minting
            costs normal ERC-721 gas.
          </p>

          <h3>The art</h3>
          <p>
            The artwork is a self-contained ~72 KB HTML file with inline fonts and zero external
            dependencies. The full script lives both onchain (chunked into event logs on the
            rendering contract so anyone can rebuild it from Ethereum history) and on{" "}
            <a href={appConfig.scriptUrl} target="_blank" rel="noreferrer">
              IPFS
            </a>{" "}
            for direct loading.
          </p>
          <p>
            Each token&apos;s ID and mint blockhash drive the random generator that picks its
            flavor, print style, and any special editions. Click the cookie (or press Enter or
            Space) to crack it open and read the ChatEVM fortune and six lucky numbers inside.
          </p>
        </div>

        <figure className="code-block">
          <figcaption>FortuneRenderingContract.sol</figcaption>
          <pre>
            <code>{RENDERER_SNIPPET}</code>
          </pre>
        </figure>
      </div>

      <h3 className="table-title">Traits</h3>
      <div className="traits-grid">
        <div className="table-wrap">
          <table className="table table--traits">
            <thead>
              <tr>
                <th scope="col">Flavor tier (22 total)</th>
                <th scope="col" className="num">
                  Odds
                </th>
              </tr>
            </thead>
            <tbody>
              {FLAVOR_TIERS.map((row) => (
                <tr key={row.tier}>
                  <td>
                    {row.tier}
                    {row.note && <span className="trait-note"> ({row.note})</span>}
                  </td>
                  <td className="num mono">{row.odds}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="table-wrap">
          <table className="table table--traits">
            <thead>
              <tr>
                <th scope="col">Special edition</th>
                <th scope="col" className="num">
                  Odds
                </th>
              </tr>
            </thead>
            <tbody>
              {SPECIAL_EDITIONS.map((row) => (
                <tr key={row.name}>
                  <td>{row.name}</td>
                  <td className="num mono">{row.odds}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="table-wrap traits-print">
        <table className="table table--traits">
          <thead>
            <tr>
              <th scope="col">Print style</th>
              <th scope="col" className="num">
                Variations
              </th>
            </tr>
          </thead>
          <tbody>
            {PRINT_STYLES.map((row) => (
              <tr key={row.name}>
                <td>
                  {row.name}
                  {row.details && <span className="trait-sub">{row.details}</span>}
                </td>
                <td className="num mono">{row.count}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
