import type { SlackBlock } from "@cheddar/exchange";
import { noticeBlocks } from "./notice";

export function outcomeRejectedBlocks(label: string, note?: string): SlackBlock[] {
  return noticeBlocks(
    "Outcome rejected",
    `Your suggestion “${label}” was rejected by a Cheesemonger.`,
    note ? `Note: ${note}` : "Thanks for improving Cheddar",
  );
}
