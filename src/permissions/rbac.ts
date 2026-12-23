import type {ModuleSetting, UserRole} from '../types/gtc';

export function isAdminRole(role?: UserRole | null): boolean {
  return role === 'admin';
}

export function canAdminMutate(role?: UserRole | null): boolean {
  return role === 'admin';
}

export function isModuleEnabledForRole(
  modules: ModuleSetting[] | undefined,
  moduleKey: string,
  role?: UserRole | null
): boolean {
  if (!role) return false;
  const mod = (modules || []).find((m) => m.key === moduleKey);
  if (!mod) return true;
  if (!mod.isEnabled) return false;
  return mod.allowedRoles.includes(role);
}
