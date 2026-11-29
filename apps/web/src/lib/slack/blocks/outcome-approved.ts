import type { SlackBlock } from "@cheddar/exchange";
import { noticeBlocks } from "./notice";

export function outcomeApprovedBlocks(label: string): SlackBlock[] {
  return noticeBlocks(
    "Outcome approved",
    `Your suggestion “${label}” was approved and added to the wheel.`,
    "Thanks for improving Cheddar",
  );
}
