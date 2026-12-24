import type { AuthUser } from "@/types/api";

export function hasPermission(
  user: AuthUser | null | undefined,
  permission: string
): boolean {
  if (!user) return false;
  if (user.role === "superadmin") return true;
  return Boolean(user.permissions?.includes(permission));
}

export function hasAnyPermission(
  user: AuthUser | null | undefined,
  permissions: string[]
): boolean {
  if (!user) return false;
  if (user.role === "superadmin") return true;
  return permissions.some((p) => user.permissions?.includes(p));
}
