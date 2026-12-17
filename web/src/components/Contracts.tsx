import { appConfig, CHATEVM_ADDRESS, addressUrl } from "../config/env";
import { useCopy } from "../hooks/useCopy";

interface Row {
  label: string;
  value: string;
  href: string;
}

const rows: Row[] = [
  { label: "NFT (ERC721TL)", value: appConfig.nftContract, href: addressUrl(appConfig.nftContract) },
  { label: "Mint", value: appConfig.mintContract, href: addressUrl(appConfig.mintContract) },
  ...(appConfig.rendererContract
    ? [{ label: "Renderer", value: appConfig.rendererContract, href: addressUrl(appConfig.rendererContract) }]
    : []),
  { label: "ChatEVM (mainnet)", value: CHATEVM_ADDRESS, href: addressUrl(CHATEVM_ADDRESS, "https://etherscan.io") },
  { label: "Script (IPFS)", value: appConfig.scriptCid, href: appConfig.scriptUrl },
];

export function Contracts() {
  const { copied, copy } = useCopy();

  return (
    <section id="contracts" className="section">
      <h2 className="section-title">Contracts</h2>
      <div className="table-wrap">
        <table className="table">
          <tbody>
            {rows.map((row) => (
              <tr key={row.label}>
                <th scope="row">{row.label}</th>
                <td className="mono">
                  <a href={row.href} target="_blank" rel="noreferrer">
                    {row.value}
                  </a>
                </td>
                <td className="table-action">
                  <button type="button" className="btn btn--sm" onClick={() => copy(row.label, row.value)}>
                    {copied === row.label ? "Copied" : "Copy"}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
