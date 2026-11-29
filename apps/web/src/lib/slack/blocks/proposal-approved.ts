import type { SlackBlock } from "@cheddar/exchange";
import { env } from "@/lib/env";
import { noticeBlocks } from "./notice";

export function proposalApprovedBlocks(title: string, slug: string): SlackBlock[] {
  const url = env.appUrl ? `${env.appUrl.replace(/\/$/, "")}/wheel/${slug}` : `/wheel/${slug}`;
  return noticeBlocks(
    "Proposal approved",
    `Your proposal “${title}” was approved and is now live: ${url}`,
    "Thanks for improving Cheddar",
  );
}
