'use client'

import { useEffect, useState } from 'react'
import { useSession } from 'next-auth/react'
import { deleteRoleAction, listRolesAction, saveRoleAction } from '@/server/actions/staff'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { useToast } from '@/components/ui/toast'
import { ChevronDown, ChevronRight, Check, Minus } from 'lucide-react'
import { cn } from '@/lib/utils'

const crudActions = [
  { key: 'read', label: 'View', description: 'Read access' },
  { key: 'create', label: 'Create', description: 'Create new records' },
  { key: 'update', label: 'Edit', description: 'Modify existing records' },
  { key: 'delete', label: 'Delete', description: 'Remove records' },
] as const

const modules = [
  { key: 'vehicles', label: 'Vehicles', icon: 'Car' },
  { key: 'drivers', label: 'Drivers', icon: 'Users' },
  { key: 'trips', label: 'Trips', icon: 'ClipboardList' },
  { key: 'expenses', label: 'Expenses', icon: 'Wallet' },
  { key: 'bank_accounts', label: 'Bank Accounts', icon: 'Landmark' },
  { key: 'fuel', label: 'Fuel', icon: 'Fuel' },
  { key: 'maintenance', label: 'Maintenance', icon: 'Wrench' },
  { key: 'tyres', label: 'Tyres', icon: 'CircleDot' },
  { key: 'batteries', label: 'Batteries', icon: 'Zap' },
  { key: 'stock', label: 'Stock', icon: 'Box' },
  { key: 'compliance', label: 'Compliance', icon: 'FileCheck' },
  { key: 'analytics', label: 'Analytics', icon: 'BarChart3' },
  { key: 'exports', label: 'Exports', icon: 'Download' },
  { key: 'staff', label: 'Staff', icon: 'UserCog' },
  { key: 'roles', label: 'Roles', icon: 'ShieldCheck' },
  { key: 'dashboard', label: 'Dashboard', icon: 'LayoutDashboard' },
] as const

type PermissionKey = `${string}:${string}`

function getPermissionKey(module: string, action: string): PermissionKey {
  return `${module}:${action}`
}

function hasPermission(permissions: string[], module: string, action: string): boolean {
  const key = getPermissionKey(module, action)
  return permissions.includes(key) || permissions.includes('*') || permissions.includes(`${module}:*`)
}

function hasAnyPermission(permissions: string[], module: string): boolean {
  return crudActions.some(action => hasPermission(permissions, module, action.key))
}

function getModulePermissions(permissions: string[], module: string): string[] {
  return crudActions
    .filter(action => hasPermission(permissions, module, action.key))
    .map(action => action.key)
}

function isModuleFullyGranted(permissions: string[], module: string): boolean {
  return crudActions.every(action => hasPermission(permissions, module, action.key))
}

function isModulePartiallyGranted(permissions: string[], module: string): boolean {
  const granted = getModulePermissions(permissions, module).length
  return granted > 0 && granted < crudActions.length
}

export default function RolesPage() {
  const { data: session } = useSession()
  const { toast } = useToast()
  const [roles, setRoles] = useState<any[]>([])
  const [editing, setEditing] = useState<any | null>(null)
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [permissions, setPermissions] = useState<string[]>([])
  const [expandedModules, setExpandedModules] = useState<Set<string>>(new Set(modules.map(m => m.key)))

  async function load() {
    const result = await listRolesAction()
    if (result.success && 'roles' in result) setRoles(result.roles ?? [])
  }

  useEffect(() => { load() }, [])

  function edit(role?: any) {
    setEditing(role || null)
    setName(role?.name || '')
    setDescription(role?.description || '')
    setPermissions(role ? (Array.isArray(role.permissions) ? role.permissions : []) : [])
  }

  async function save() {
    const result = await saveRoleAction({
      id: editing?.id,
      name,
      description,
      permissions,
    })
    if (!result.success) {
      toast({ title: 'Error', description: result.error, variant: 'destructive' })
      return
    }
    toast({ title: 'Role saved' })
    edit(null)
    await load()
  }

  async function remove(id: string) {
    if (!confirm('Delete this role?')) return
    const result = await deleteRoleAction(id)
    if (!result.success) {
      toast({ title: 'Error', description: result.error, variant: 'destructive' })
      return
    }
    await load()
  }

  function toggleModulePermission(moduleKey: string, actionKey: string) {
    const permKey = getPermissionKey(moduleKey, actionKey)
    setPermissions(current => {
      if (current.includes(permKey) || current.includes('*') || current.includes(`${moduleKey}:*`)) {
        return current.filter(p => p !== permKey)
      }
      return [...current, permKey]
    })
  }

  function toggleModuleAll(moduleKey: string) {
    const allPerms = crudActions.map(a => getPermissionKey(moduleKey, a.key))
    const hasAll = allPerms.every(p => permissions.includes(p) || permissions.includes('*') || permissions.includes(`${moduleKey}:*`))
    
    setPermissions(current => {
      if (hasAll) {
        return current.filter(p => !allPerms.includes(p) && p !== `${moduleKey}:*`)
      }
      return [...current, ...allPerms]
    })
  }

  function toggleExpanded(moduleKey: string) {
    setExpandedModules(prev => {
      const next = new Set(prev)
      if (next.has(moduleKey)) next.delete(moduleKey)
      else next.add(moduleKey)
      return next
    })
  }

  function handleMasterToggle() {
    const hasAll = permissions.includes('*')
    setPermissions(current => hasAll ? [] : ['*'])
  }

  if (session?.user?.role !== 'ADMIN') {
    return <div className="text-red-600">Admin access required</div>
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Roles</h1>
        <p className="text-muted-foreground">Create roles and assign granular CRUD permissions per module</p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[380px_1fr]">
        <Card>
          <CardHeader><CardTitle>{editing ? 'Edit Role' : 'New Role'}</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label>Role name</Label>
              <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Fleet Manager" />
            </div>
            <div className="space-y-2">
              <Label>Description</Label>
              <Input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Role description" />
            </div>
            <div className="space-y-2">
              <Label>Master Access</Label>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={permissions.includes('*')}
                  onChange={handleMasterToggle}
                />
                Full access (all modules, all actions)
              </label>
            </div>
            <div className="space-y-2">
              <Label>Module permissions</Label>
              <div className="grid grid-cols-1 gap-2 rounded-md border p-3 max-h-[500px] overflow-y-auto">
                {modules.map((module) => {
                  const isExpanded = expandedModules.has(module.key)
                  const hasAll = isModuleFullyGranted(permissions, module.key)
                  const hasPartial = isModulePartiallyGranted(permissions, module.key)
                  const grantedActions = getModulePermissions(permissions, module.key)

                  return (
                    <div key={module.key} className="border rounded-md bg-background">
                      <button
                        type="button"
                        onClick={() => toggleExpanded(module.key)}
                        className="w-full flex items-center justify-between p-2 hover:bg-accent transition-colors"
                      >
                        <div className="flex items-center gap-2">
                          <span className={cn(
                            'h-4 w-4 flex items-center justify-center transition-transform',
                            isExpanded ? 'rotate-90' : ''
                          )}>
                            <ChevronRight className="h-3 w-3" />
                          </span>
                          <span className="font-medium text-sm">{module.label}</span>
                          {hasAll && <Badge variant="default" className="text-xs">Full</Badge>}
                          {hasPartial && !hasAll && <Badge variant="secondary" className="text-xs">{grantedActions.length}/4</Badge>}
                        </div>
                        <label className="flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={hasAll}
                            indeterminate={hasPartial}
                            onChange={() => toggleModuleAll(module.key)}
                            className="h-4 w-4 rounded border-input"
                          />
                        </label>
                      </button>
                      
                      {isExpanded && (
                        <div className="px-6 pb-3 border-t space-y-1">
                          {crudActions.map((action) => (
                            <label key={action.key} className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground cursor-pointer">
                              <input
                                type="checkbox"
                                checked={hasPermission(permissions, module.key, action.key) || permissions.includes('*')}
                                disabled={permissions.includes('*')}
                                onChange={() => toggleModulePermission(module.key, action.key)}
                                className="h-4 w-4 rounded border-input"
                              />
                              <span className="font-medium capitalize">{action.label}</span>
                              <span className="text-xs text-muted-foreground">({action.description})</span>
                            </label>
                          ))}
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            </div>
            <div className="flex gap-2">
              <Button onClick={save}>Save Role</Button>
              {editing && <Button variant="outline" onClick={() => edit()}>Cancel</Button>}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Configured Roles</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            {roles.map((role) => (
              <div key={role.id} className="flex items-start justify-between gap-3 rounded-md border p-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-medium">{role.name}</span>
                    {role.isSystem && <Badge variant="secondary">System</Badge>}
                  </div>
                  <p className="text-sm text-muted-foreground">{role.description || 'No description'}</p>
                  <p className="mt-1 text-xs">
                    {Array.isArray(role.permissions) && role.permissions.includes('*')
                      ? 'Full access (all modules, all actions)'
                      : Array.isArray(role.permissions)
                        ? `${role.permissions.filter((p: string) => p.includes(':')).length} granular permissions across ${new Set(role.permissions.filter((p: string) => p.includes(':')).map((p: string) => p.split(':')[0])).size} modules`
                        : 'No permissions'}
                  </p>
                </div>
                <div className="flex gap-2">
                  <Button variant="outline" size="sm" onClick={() => edit(role)}>Edit</Button>
                  {!role.isSystem && <Button variant="destructive" size="sm" onClick={() => remove(role.id)}>Delete</Button>}
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}