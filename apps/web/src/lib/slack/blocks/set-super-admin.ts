import type { SlackBlock } from "@cheddar/exchange";
import { noticeBlocks } from "./notice";

export function setSuperAdminBlocks(isSuperAdmin: boolean): SlackBlock[] {
  return noticeBlocks(
    isSuperAdmin ? "You are now a super admin!" : "Super admin role removed",
    isSuperAdmin ? "You can manage users, Mouse funders, logs, and health." : "You are no longer a super admin.",
  );
}
