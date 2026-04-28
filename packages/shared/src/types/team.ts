import type { AuditFields, EntityId } from "./common.js";

export type TeamStatus = "active" | "archived";
export type TeamMemberRole = "owner" | "member";

export interface TeamMember {
  userId: EntityId;
  playerId: EntityId;
  role: TeamMemberRole;
  joinedAt: string;
}

export interface Team extends AuditFields {
  id: EntityId;
  name: string;
  ownerUserId: EntityId;
  members: readonly TeamMember[];
  inviteCode?: string;
  status: TeamStatus;
}
