import type { SlackBlock } from "@cheddar/exchange";
import { noticeBlocks } from "./notice";

export function accountSuspendedBlocks(reason: string): SlackBlock[] {
  return noticeBlocks("Account suspended", `Your Cheddar account has been suspended.\nReason: ${reason}`);
}
