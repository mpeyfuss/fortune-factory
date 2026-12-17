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

export function HowItWorks() {
  return (
    <section id="how-it-works" className="section">
      <h2 className="section-title">How it works</h2>

      <div className="two-col">
        <div className="prose">
          <h3>The fortune</h3>
          <p>
            Each token&apos;s fortune comes from{" "}
            <a href={CHATEVM_URL} target="_blank" rel="noreferrer">
              ChatEVM
            </a>
            , a small language model that runs inside the EVM. The rendering contract asks it
            &ldquo;Tell me my fortune&rdquo; using <code>replay</code> with a seed derived from the
            token ID, so the same token always gets the same answer. No API, no oracle.
          </p>
          <p>
            Minting costs the same as any other NFT. The fortune isn&apos;t saved in storage at
            mint. It&apos;s generated fresh whenever the token is viewed, and it always comes out
            the same.
          </p>

          <h3>The art</h3>
          <p>
            The artwork is a single ~72 KB HTML file with its fonts inlined and no external
            requests. It&apos;s stored on Ethereum in chunks as event logs, which anyone can fetch
            and concatenate to rebuild the file. An{" "}
            <a href={appConfig.scriptUrl} target="_blank" rel="noreferrer">
              IPFS copy
            </a>{" "}
            is there for convenience.
          </p>
          <p>
            Token ID and blockhash seed the PRNG that picks the traits. The ChatEVM fortune is
            printed on the slip inside.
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
      <div className="table-wrap">
        <table className="table">
          <tbody>
            <tr>
              <th scope="row">Flavors</th>
              <td>
                22 flavors in five tiers: Common 60%, Uncommon 27%, Rare 10%, Epic 2.5%, and
                Legendary 0.5% (Solid Gold).
              </td>
            </tr>
            <tr>
              <th scope="row">Print style</th>
              <td>
                6 backdrops (Sunburst, Ben-Day Dots, Speed Lines, Halftone Fade, Stripes,
                Checker), 8 ink palettes, and 4 print registrations.
              </td>
            </tr>
            <tr>
              <th scope="row">Special editions</th>
              <td>
                Holo Foil 5%, Misprint 2%, Diamond Hands 1.25%, Golden Ticket 1%, Pencils 0.2%,
                Cover Issue 0.1%, Golden Age 1 in 3,000.
              </td>
            </tr>
            <tr>
              <th scope="row">Reveal</th>
              <td>
                Click, or press Enter or Space, to crack the cookie and reveal the fortune and six
                lucky numbers.
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  );
}
