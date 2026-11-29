import type { SlackBlock } from "@cheddar/exchange";
import { formatLatta } from "@/lib/format";
import { noticeBlocks } from "./notice";

export function settlementApprovedBlocks(paidTicks: number, proof?: string): SlackBlock[] {
  return noticeBlocks(
    "Settlement approved",
    `Your settlement request was approved — paid out *${formatLatta(paidTicks)}*.`,
    proof ? `*Proof:* ${proof}` : "Thanks for improving Cheddar",
  );
}
