import { appConfig, CHATEVM_ADDRESS, addressUrl } from "../config/env";
import { useCopy } from "../hooks/useCopy";

interface Row {
  label: string;
  value: string;
  href: string;
  copyValue?: string;
  truncate?: boolean;
}

function truncateMiddle(value: string, start = 6, end = 4): string {
  if (value.length <= start + end + 3) return value;
  return `${value.slice(0, start)}\u2026${value.slice(-end)}`;
}

const rows: Row[] = [
  {
    label: "NFT (ERC721TL)",
    value: appConfig.nftContract,
    href: addressUrl(appConfig.nftContract),
    copyValue: appConfig.nftContract,
    truncate: true,
  },
  {
    label: "Mint",
    value: appConfig.mintContract,
    href: addressUrl(appConfig.mintContract),
    copyValue: appConfig.mintContract,
    truncate: true,
  },
  ...(appConfig.rendererContract
    ? [
        {
          label: "Renderer",
          value: appConfig.rendererContract,
          href: addressUrl(appConfig.rendererContract),
          copyValue: appConfig.rendererContract,
          truncate: true,
        },
      ]
    : []),
  {
    label: "ChatEVM (mainnet)",
    value: CHATEVM_ADDRESS,
    href: addressUrl(CHATEVM_ADDRESS, "https://etherscan.io"),
    copyValue: CHATEVM_ADDRESS,
    truncate: true,
  },
  ...(appConfig.rendererContract
    ? [
        {
          label: "Script (onchain)",
          value: "Renderer event logs",
          href: `${addressUrl(appConfig.rendererContract)}#events`,
        },
      ]
    : []),
  ...(appConfig.scriptUrl
    ? [
        {
          label: "Script (IPFS)",
          value: appConfig.scriptCid || appConfig.scriptUrl,
          href: appConfig.scriptUrl,
          copyValue: appConfig.scriptCid || appConfig.scriptUrl,
          truncate: true,
        },
      ]
    : []),
];

export function Contracts() {
  const { copied, copy } = useCopy();

  return (
    <section id="contracts" className="section">
      <h2 className="section-title">Contracts</h2>
      <div className="table-wrap">
        <table className="table table--contracts">
          <tbody>
            {rows.map((row) => (
              <tr key={row.label}>
                <th scope="row">{row.label}</th>
                <td className={row.truncate ? "mono" : undefined}>
                  <a href={row.href} target="_blank" rel="noreferrer" title={row.value}>
                    {row.truncate ? (
                      <>
                        <span className="addr-full">{row.value}</span>
                        <span className="addr-short">{truncateMiddle(row.value)}</span>
                      </>
                    ) : (
                      row.value
                    )}
                  </a>
                </td>
                <td className="table-action">
                  {row.copyValue && (
                    <button
                      type="button"
                      className="btn btn--sm"
                      onClick={() => copy(row.label, row.copyValue!)}
                    >
                      {copied === row.label ? "Copied" : "Copy"}
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
