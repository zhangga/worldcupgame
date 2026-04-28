import type {
  AuditFields,
  EntityId,
  IsoDateTimeString,
  OpenId,
  UnionId,
} from "./common.js";

export type UserStatus = "active" | "banned" | "deleted";

export interface UserProfile {
  nickname?: string;
  avatarUrl?: string;
  countryCode?: string;
}

export interface User extends AuditFields {
  id: EntityId;
  openid: OpenId;
  unionid?: UnionId;
  profile: UserProfile;
  playerId?: EntityId;
  currentTeamId?: EntityId;
  onboardingCompleted: boolean;
  status: UserStatus;
  lastLoginAt?: IsoDateTimeString;
}
