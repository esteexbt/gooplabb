"use client";

import { useRouter } from "next/navigation";
import { disconnectAll } from "@/lib/walletStandard";

/** Ends the site's connection in the wallet and goes back to the wallet page. */
export function WalletSwitch() {
  const router = useRouter();
  return (
    <button
      type="button"
      className="wallet-switch"
      onClick={async () => {
        await disconnectAll();
        router.push("/wallet");
      }}
    >
      Disconnect or check another wallet
    </button>
  );
}
