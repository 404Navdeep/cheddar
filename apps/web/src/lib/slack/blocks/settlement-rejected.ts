import type { SlackBlock } from "@cheddar/exchange";
import { noticeBlocks } from "./notice";

export function settlementRejectedBlocks(note?: string): SlackBlock[] {
  return noticeBlocks(
    "Settlement rejected",
    "Your settlement request was rejected by a Cheesemonger.",
    note ? `Note: ${note}` : "Thanks for improving Cheddar",
  );
}
