'use client'

import { useSession } from 'next-auth/react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { ExportExcelButton } from '@/components/export-excel-button'
import {
  Car,
  Users,
  ClipboardList,
  Wallet,
  Fuel,
  Wrench,
  CircleDot,
  Zap,
} from 'lucide-react'

function hasPermission(permissions: string[], module: string, action: string): boolean {
  const key = `${module}:${action}`
  return permissions.includes(key) || permissions.includes('*') || permissions.includes(`${module}:*`)
}

const exportResources = [
  { resource: 'vehicles', label: 'Vehicles', icon: Car, params: ['search', 'ownerType', 'status'] },
  { resource: 'drivers', label: 'Drivers', icon: Users, params: ['search', 'status'] },
  { resource: 'trips', label: 'Trips', icon: ClipboardList, params: ['startDate', 'endDate', 'tripType'] },
  { resource: 'expenses', label: 'Expenses', icon: Wallet, params: [] },
  { resource: 'fuel', label: 'Fuel', icon: Fuel, params: ['vehicleId', 'fuelType', 'dateFrom', 'dateTo'] },
  { resource: 'maintenance', label: 'Maintenance', icon: Wrench, params: ['vehicleId', 'jobType', 'dateFrom', 'dateTo'] },
  { resource: 'tyres', label: 'Tyres', icon: CircleDot, params: ['vehicleId', 'status'] },
  { resource: 'batteries', label: 'Batteries', icon: Zap, params: [] },
] as const

function getCurrentParams(resource: string) {
  const searchParams = new URLSearchParams(window.location.search)
  const params = new URLSearchParams()
  
  for (const param of exportResources.find(r => r.resource === resource)?.params || []) {
    const value = searchParams.get(param)
    if (value) params.set(param, value)
  }
  
  return params
}

export default function ExportsPage() {
  const { data: session } = useSession()
  const permissions = session?.user?.permissions || []
  const isAdmin = session?.user?.role === 'ADMIN'
  const hasMasterAccess = permissions.includes('*')

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Exports</h1>
        <p className="text-muted-foreground">Export data to Excel files</p>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {exportResources.map(({ resource, label, icon: Icon }) => {
          const canExport = isAdmin || hasMasterAccess || hasPermission(permissions, resource, 'read') || hasPermission(permissions, 'exports', 'read')
          
          if (!canExport) return null
          
          const params = getCurrentParams(resource)
          const exportHref = `/api/exports/${resource}${params.size ? `?${params}` : ''}`
          
          return (
            <Card key={resource} className="hover:shadow-md transition-shadow cursor-pointer">
              <CardHeader>
                <div className="flex items-center gap-3">
                  <Icon className="h-6 w-6 text-primary" />
                  <CardTitle className="text-lg">{label}</CardTitle>
                </div>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground mb-4">
                  Export {label.toLowerCase()} data to Excel
                </p>
                <ExportExcelButton href={exportHref} filename={`${resource}.xlsx`} />
              </CardContent>
            </Card>
          )
        })}
      </div>
    </div>
  )
}