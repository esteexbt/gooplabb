import { CARD_SIZE } from "@/lib/shareCard";
import { snapshotCard } from "./card";

export const size = CARD_SIZE;
export const contentType = "image/png";
export const alt = "Saved Gooplabb report: how this Solana token died, with its price chart and key numbers. Data by Coingecko API.";
export const maxDuration = 60;

export default async function Image(props: { params: Promise<{ address: string }> }) {
  const { address } = await props.params;
  return snapshotCard(address);
}
