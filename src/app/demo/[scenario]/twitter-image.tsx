import { CARD_SIZE } from "@/lib/shareCard";
import { demoCard } from "./card";

export const size = CARD_SIZE;
export const contentType = "image/png";
export const alt = "Sample Gooplabb report built from generated data.";
export const maxDuration = 60;

export default async function Image(props: { params: Promise<{ scenario: string }> }) {
  const { scenario } = await props.params;
  return demoCard(scenario);
}
