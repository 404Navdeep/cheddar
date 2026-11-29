import type { SlackBlock } from "@cheddar/exchange";
import { noticeBlocks } from "./notice";

export function tradeReversedBlocks(): SlackBlock[] {
  return noticeBlocks(
    "Trade reversed",
    "A Cheesemonger undid a trade you were part of. Your cash and shares are back to what they were.",
  );
}
