import type { SlackBlock } from "@cheddar/exchange";

export function noticeBlocks(heading: string, body: string, footer?: string): SlackBlock[] {
  const blocks: SlackBlock[] = [
    { type: "header", text: { type: "plain_text", text: heading } },
    { type: "section", text: { type: "mrkdwn", text: body } },
  ];
  if (footer) {
    blocks.push({ type: "divider" }, { type: "context", elements: [{ type: "mrkdwn", text: footer }] });
  }
  return blocks;
}
