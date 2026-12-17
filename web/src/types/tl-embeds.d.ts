import type { DetailedHTMLProps, HTMLAttributes } from "react";

interface TLConnectButtonProps extends DetailedHTMLProps<HTMLAttributes<HTMLElement>, HTMLElement> {
  variant?: "default" | "destructive" | "outline" | "secondary" | "ghost" | "link";
}

interface TLMintPage721Props extends DetailedHTMLProps<HTMLAttributes<HTMLElement>, HTMLElement> {
  "chain-id": string | number;
  "contract-address": string;
  "mint-contract-address": string;
  "allowlist-url": string;
  slug: string;
  "refresh-interval": string | number;
  "view-on-transient"?: "true" | "false";
  "hide-success-dialog"?: "true" | "false";
  "minted-offset"?: string | number;
}

declare module "react" {
  namespace JSX {
    interface IntrinsicElements {
      "tl-connect-button": TLConnectButtonProps;
      "tl-mint-page-721": TLMintPage721Props;
    }
  }
}
