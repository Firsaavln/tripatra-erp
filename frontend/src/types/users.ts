import type { PagedResult } from "@/types/master";

export interface UserSummary {
  total: number;
  active: number;
  inactive: number;
  superadminCount: number;
  totalRoles: number;
}

export interface UserItem {
  id: number;
  name: string;
  email: string;
  role: string;
  roleName: string;
  isActive: boolean;
  tokenVersion: number;
  createdAt: string;
  updatedAt: string;
}

export interface UserListResponse {
  summary: UserSummary;
  data: PagedResult<UserItem>;
}

export interface CreateUserPayload {
  name: string;
  email: string;
  password: string;
  role: string;
  isActive: boolean;
}

export interface UpdateUserPayload {
  name: string;
  email: string;
  role: string;
  isActive: boolean;
  reason: string | null;
}

export interface ResetUserPasswordPayload {
  newPassword: string;
  reason: string | null;
}

export interface RevokeSessionPayload {
  reason: string | null;
}

export interface PermissionItem {
  id: number;
  code: string;
  module: string;
  name: string;
  description: string;
}

export interface RoleItem {
  id: number;
  code: string;
  name: string;
  description: string;
  isSystem: boolean;
  userCount: number;
  permissions: string[];
}

export interface RolesMatrixResponse {
  roles: RoleItem[];
  allPermissions: PermissionItem[];
}

export interface UpsertRolePayload {
  code: string;
  name: string;
  description: string | null;
  permissions: string[];
}

export interface AuditLogItem {
  id: number;
  createdAt: string;
  actorUserId: number | null;
  actorName: string;
  actorEmail: string | null;
  actorRole: string;
  module: string;
  action: string;
  entityName: string;
  entityId: string | null;
  entityReference: string | null;
  reason: string | null;
  oldValuesJson: string | null;
  newValuesJson: string | null;
  ipAddress: string | null;
}
