import type { SlackBlock } from "@cheddar/exchange";
import { noticeBlocks } from "./notice";

export function proposalRejectedBlocks(note?: string): SlackBlock[] {
  return noticeBlocks(
    "Proposal rejected",
    "Your proposal was rejected by a Cheesemonger.",
    note ? `Note: ${note}` : "Thanks for improving Cheddar",
  );
}
