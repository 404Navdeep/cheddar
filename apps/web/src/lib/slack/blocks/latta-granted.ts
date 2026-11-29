import type { SlackBlock } from "@cheddar/exchange";
import { noticeBlocks } from "./notice";

export function lattaGrantedBlocks(amount: string, reason: string): SlackBlock[] {
  return noticeBlocks("Latta granted", `You were granted *${amount} Lc*.`, `Reason: ${reason}`);
}
