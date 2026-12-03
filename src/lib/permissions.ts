export function hasPermission(permissions: string[], module: string, action: string): boolean {
  const key = `${module}:${action}`
  return permissions.includes(key) || permissions.includes('*') || permissions.includes(`${module}:*`)
}

export function requirePermission(
  permissions: string[],
  module: string,
  action: string,
  role?: string
): boolean {
  if (role === 'ADMIN') return true
  return hasPermission(permissions, module, action)
}

export function getModulePermissions(permissions: string[], module: string): string[] {
  const actions = ['read', 'create', 'update', 'delete'] as const
  return actions.filter(action => hasPermission(permissions, module, action))
}

export function isModuleFullyGranted(permissions: string[], module: string): boolean {
  const actions = ['read', 'create', 'update', 'delete'] as const
  return actions.every(action => hasPermission(permissions, module, action))
}

export function isModulePartiallyGranted(permissions: string[], module: string): boolean {
  const actions = ['read', 'create', 'update', 'delete'] as const
  const granted = actions.filter(action => hasPermission(permissions, module, action)).length
  return granted > 0 && granted < actions.length
}

export function createPermissionChecker(permissions: string[], role?: string) {
  return {
    check: (module: string, action: string) => requirePermission(permissions, module, action, role),
    hasRead: (module: string) => requirePermission(permissions, module, 'read', role),
    hasCreate: (module: string) => requirePermission(permissions, module, 'create', role),
    hasUpdate: (module: string) => requirePermission(permissions, module, 'update', role),
    hasDelete: (module: string) => requirePermission(permissions, module, 'delete', role),
    getModuleActions: (module: string) => getModulePermissions(permissions, module),
    isFull: (module: string) => isModuleFullyGranted(permissions, module),
    isPartial: (module: string) => isModulePartiallyGranted(permissions, module),
  }
}