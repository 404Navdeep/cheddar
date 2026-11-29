import type { SlackBlock } from "@cheddar/exchange";
import { noticeBlocks } from "./notice";

export function accountUnsuspendedBlocks(note?: string): SlackBlock[] {
  return noticeBlocks(
    "Account unsuspended",
    `Your Cheddar account has been unsuspended. You can trade again.${note ? `\nNote: ${note}` : ""}`,
  );
}
