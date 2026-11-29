import type { SlackBlock } from "@cheddar/exchange";
import { noticeBlocks } from "./notice";

export function setCheesemongerBlocks(isCheesemonger: boolean): SlackBlock[] {
  return noticeBlocks(
    isCheesemonger ? "You are now a Cheesemonger!" : "Cheesemonger role removed",
    isCheesemonger
      ? "You can review proposals, outcomes, settlements, and moderate wheels."
      : "You are no longer a Cheesemonger.",
  );
}
