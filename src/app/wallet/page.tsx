import type { Metadata } from "next";
import { Footer, Header } from "@/components/Chrome";
import { GoopMark } from "@/components/GoopMark";
import { HeroStage } from "@/components/HeroStage";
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
        <HeroStage>
          <section className="hero">
            <GoopMark size={68} className="hero-mark" />
            <h1>Check your wallet</h1>
            <p className="lede">
              Every token you hold, checked at once. See which ones already died and how, and which live ones show the conditions found in tokens that collapsed.
            </p>
            <WalletEntry />
          </section>
        </HeroStage>
      </main>
      <Footer />
    </>
  );
}
