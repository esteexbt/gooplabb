/**
 * Wallet Standard discovery (github.com/wallet-standard), written out so the app needs no extra
 * package. Every modern Solana wallet (Phantom, Solflare, Backpack, OKX, Coinbase, Trust, Glow…)
 * registers itself through these two window events. Browser only.
 */

export interface StandardWallet {
  name: string;
  icon: string;
  chains: readonly string[];
  features: Record<string, unknown>;
  accounts: readonly { address: string }[];
}

type ConnectFeature = { connect: (input?: { silent?: boolean }) => Promise<{ accounts: readonly { address: string }[] }> };
type DisconnectFeature = { disconnect: () => Promise<void> };

const found = new Set<StandardWallet>();
const listeners = new Set<() => void>();
let started = false;

function register(...wallets: StandardWallet[]) {
  for (const w of wallets) found.add(w);
  listeners.forEach((l) => l());
  return () => {
    for (const w of wallets) found.delete(w);
    listeners.forEach((l) => l());
  };
}

function start() {
  if (started || typeof window === "undefined") return;
  started = true;
  const api = Object.freeze({ register });
  window.addEventListener("wallet-standard:register-wallet", ((e: CustomEvent<(a: typeof api) => void>) => e.detail(api)) as EventListener);
  window.dispatchEvent(new CustomEvent("wallet-standard:app-ready", { detail: api }));
}

/** Solana wallets installed in this browser that can connect. */
export function solanaWallets(): StandardWallet[] {
  start();
  return [...found].filter((w) => w.chains.some((c) => c.startsWith("solana:")) && "standard:connect" in w.features);
}

export function onWalletsChange(fn: () => void): () => void {
  start();
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/** Asks the wallet to connect and returns the first account's address. */
export async function connectWallet(w: StandardWallet): Promise<string> {
  const { accounts } = await (w.features["standard:connect"] as ConnectFeature).connect();
  const address = accounts[0]?.address ?? w.accounts[0]?.address;
  if (!address) throw new Error("no account");
  return address;
}

/** Ends this site's connection in every wallet that supports it. */
export async function disconnectAll(): Promise<void> {
  for (const w of solanaWallets()) {
    const f = w.features["standard:disconnect"] as DisconnectFeature | undefined;
    try {
      await f?.disconnect();
    } catch {
      // Already disconnected.
    }
  }
}
