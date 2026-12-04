'use client'

import { useEffect, useState } from 'react'
import { useSession } from 'next-auth/react'
import { usePathname, useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Label } from '@/components/ui/label'
import { DatePicker } from '@/components/ui/date-picker'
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

function getCurrentParams(resource: string, startDate: string, endDate: string) {
  const searchParams = new URLSearchParams(window.location.search)
  const params = new URLSearchParams()
  
  for (const param of exportResources.find(r => r.resource === resource)?.params || []) {
    if (param === 'startDate' || param === 'endDate' || param === 'dateFrom' || param === 'dateTo') {
      continue
    }
    const value = searchParams.get(param)
    if (value) params.set(param, value)
  }

  if (startDate) params.set('startDate', startDate)
  if (endDate) params.set('endDate', endDate)
  
  return params
}

export default function ExportsPage() {
  const { data: session } = useSession()
  const router = useRouter()
  const pathname = usePathname()
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [appliedRange, setAppliedRange] = useState({ startDate: '', endDate: '' })
  const permissions = session?.user?.permissions || []
  const isAdmin = session?.user?.role === 'ADMIN'
  const hasMasterAccess = permissions.includes('*')

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const initialStartDate = params.get('startDate') || params.get('dateFrom') || ''
    const initialEndDate = params.get('endDate') || params.get('dateTo') || ''
    setStartDate(initialStartDate)
    setEndDate(initialEndDate)
    setAppliedRange({ startDate: initialStartDate, endDate: initialEndDate })
  }, [])

  const updateDateQuery = (nextStartDate: string, nextEndDate: string) => {
    const params = new URLSearchParams(window.location.search)
    params.delete('startDate')
    params.delete('endDate')
    params.delete('dateFrom')
    params.delete('dateTo')
    if (nextStartDate) params.set('startDate', nextStartDate)
    if (nextEndDate) params.set('endDate', nextEndDate)
    const query = params.toString()
    router.replace(query ? `${pathname}?${query}` : pathname)
  }

  const applyDateRange = () => {
    if (invalidDateRange) return

    setAppliedRange({ startDate, endDate })
    updateDateQuery(startDate, endDate)
  }

  const clearDateRange = () => {
    setStartDate('')
    setEndDate('')
    setAppliedRange({ startDate: '', endDate: '' })
    updateDateQuery('', '')
  }

  const hasUnappliedChanges =
    startDate !== appliedRange.startDate || endDate !== appliedRange.endDate
  const invalidDateRange = Boolean(startDate && endDate && startDate > endDate)

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Exports</h1>
        <p className="text-muted-foreground">Export data to Excel files</p>
      </div>

      <Card>
        <CardContent className="space-y-4 p-6">
          <p className="text-sm text-muted-foreground">
            Choose a date range to apply it to every export. Each file uses its record date, such as trip,
            expense, entry, purchase, registration, or driver creation date.
          </p>
          <div className="flex flex-wrap items-end gap-3">
            <div className="space-y-1">
              <Label htmlFor="exportStartDate">From</Label>
              <DatePicker
                id="exportStartDate"
                value={startDate}
                onChange={setStartDate}
                className="w-48"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="exportEndDate">To</Label>
              <DatePicker
                id="exportEndDate"
                value={endDate}
                onChange={setEndDate}
                className="w-48"
              />
            </div>
            <Button
              type="button"
              onClick={applyDateRange}
              disabled={invalidDateRange || !hasUnappliedChanges}
            >
              Apply date range
            </Button>
            {(appliedRange.startDate || appliedRange.endDate || startDate || endDate) && (
              <Button type="button" variant="outline" onClick={clearDateRange}>
                Clear
              </Button>
            )}
          </div>
          {invalidDateRange && (
            <p className="text-sm text-destructive">Start date must be on or before end date.</p>
          )}
        </CardContent>
      </Card>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {exportResources.map(({ resource, label, icon: Icon }) => {
          const canExport = isAdmin || hasMasterAccess || hasPermission(permissions, resource, 'read') || hasPermission(permissions, 'exports', 'read')
          
          if (!canExport) return null
          
          const params = getCurrentParams(resource, appliedRange.startDate, appliedRange.endDate)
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