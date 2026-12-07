import { cardFor } from "@/lib/cards";
import { CARD_SIZES } from "@/lib/shareCard";

export const size = CARD_SIZES.wide;
export const contentType = "image/png";
export const alt = "Saved Gooplabb report: how this Solana token died, with its price chart and key numbers. Data by Coingecko API.";
export const maxDuration = 60;

export default async function Image(props: { params: Promise<{ address: string }> }) {
  const { address } = await props.params;
  return (await cardFor("snapshot", address, "wide")).image;
}
