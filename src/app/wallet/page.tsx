import type { Metadata } from "next";
import { Footer, Header } from "@/components/Chrome";
import { WalletEntry } from "@/components/WalletEntry";
import { WalletPasteForm } from "@/components/WalletPasteForm";

export const metadata: Metadata = {
  title: "Check your wallet",
  description: "Connect or paste a Solana wallet. Gooplabb checks every token in it: which already died and how, and which live ones show the conditions found in tokens that collapsed.",
};

export default function WalletIndex() {
  return (
    <>
      <Header current="wallet" search="dock" form={<WalletPasteForm compact />} />
      <main>
        <section className="method-hero">
          <h1>Check your wallet</h1>
          <p className="lede">
            Every token you hold, checked at once. See which ones already died and how, and which live ones show the conditions found in tokens that collapsed.
          </p>
          <WalletEntry />
        </section>
      </main>
      <Footer />
    </>
  );
}
