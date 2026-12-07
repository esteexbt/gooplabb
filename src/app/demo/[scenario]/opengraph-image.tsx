import { cardFor } from "@/lib/cards";
import { CARD_SIZES } from "@/lib/shareCard";

export const size = CARD_SIZES.wide;
export const contentType = "image/png";
export const alt = "Sample Gooplabb report built from generated data.";
export const maxDuration = 60;

export default async function Image(props: { params: Promise<{ scenario: string }> }) {
  const { scenario } = await props.params;
  return (await cardFor("demo", scenario, "wide")).image;
}
