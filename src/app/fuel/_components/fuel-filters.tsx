'use client'

import { useEffect, useState, useCallback } from 'react'
import { useRouter, useSearchParams, usePathname } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { DatePicker } from '@/components/ui/date-picker'
import { SearchableSelect } from '@/components/ui/searchable-select'
import { Label } from '@/components/ui/label'
import { Search, Filter, X } from 'lucide-react'
import { listVehiclesAction } from '@/server/actions/vehicles'

interface FuelFiltersProps {
  initialVehicleId?: string
  initialFuelType?: string
  initialDateFrom?: string
  initialDateTo?: string
  initialSearch?: string
}

export function FuelFilters({
  initialVehicleId,
  initialFuelType,
  initialDateFrom,
  initialDateTo,
  initialSearch,
}: FuelFiltersProps) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()

  const [vehicleId, setVehicleId] = useState(initialVehicleId || '')
  const [fuelType, setFuelType] = useState(initialFuelType || '')
  const [dateFrom, setDateFrom] = useState(initialDateFrom || '')
  const [dateTo, setDateTo] = useState(initialDateTo || '')
  const [search, setSearch] = useState(initialSearch || '')
  const [vehicles, setVehicles] = useState<{ id: string; vehicleNo: string; makeModel?: string }[]>([])
  const [loading, setLoading] = useState(false)

  // Fetch vehicles on mount
  useEffect(() => {
    listVehiclesAction(1, 1000).then((r: any) => {
      if (r.success && 'vehicles' in r) setVehicles(r.vehicles)
    })
  }, [])

  const hasFilters = Boolean(vehicleId || fuelType || dateFrom || dateTo || search)

  const updateUrl = useCallback(() => {
    const params = new URLSearchParams(searchParams.toString())
    params.delete('page')
    if (vehicleId) params.set('vehicleId', vehicleId); else params.delete('vehicleId')
    if (fuelType) params.set('fuelType', fuelType); else params.delete('fuelType')
    if (dateFrom) params.set('dateFrom', dateFrom); else params.delete('dateFrom')
    if (dateTo) params.set('dateTo', dateTo); else params.delete('dateTo')
    if (search) params.set('search', search); else params.delete('search')
    const query = params.toString()
    router.push(query ? `${pathname}?${query}` : pathname)
  }, [router, pathname, searchParams, vehicleId, fuelType, dateFrom, dateTo, search])

  const clearFilters = () => {
    setVehicleId('')
    setFuelType('')
    setDateFrom('')
    setDateTo('')
    setSearch('')
    const params = new URLSearchParams(searchParams.toString())
    params.delete('page')
    params.delete('vehicleId')
    params.delete('fuelType')
    params.delete('dateFrom')
    params.delete('dateTo')
    params.delete('search')
    const query = params.toString()
    router.push(query ? `${pathname}?${query}` : pathname)
  }

  return (
    <div className="flex flex-wrap items-end gap-4">
      <div className="flex flex-wrap items-end gap-3">
        <div className="space-y-1 flex-1 min-w-[200px] max-w-sm">
          <Label htmlFor="fuelSearch">Search</Label>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <input
              id="fuelSearch"
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search entries..."
              className="flex h-10 w-full rounded-md border border-input bg-background pl-10 pr-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            />
          </div>
        </div>

        <div className="space-y-1">
          <Label htmlFor="filterVehicle">Vehicle</Label>
          <SearchableSelect
            id="filterVehicle"
            value={vehicleId}
            onChange={setVehicleId}
            placeholder="All Vehicles"
            searchPlaceholder="Search vehicle..."
            emptyMessage="No vehicles found"
            options={[
              { value: '', label: 'All Vehicles' },
              ...vehicles.map((v) => ({
                value: v.id,
                label: v.vehicleNo,
                hint: v.makeModel,
              })),
            ]}
          />
        </div>

        <div className="space-y-1">
          <Label htmlFor="filterFuelType">Fuel Type</Label>
          <select
            id="filterFuelType"
            value={fuelType}
            onChange={(e) => setFuelType(e.target.value)}
            className="h-10 rounded-md border border-input bg-background px-3 py-2 text-sm w-48"
          >
            <option value="">All Fuel Types</option>
            <option value="DIESEL">Diesel</option>
            <option value="PETROL">Petrol</option>
            <option value="CNG">CNG</option>
            <option value="ELECTRIC">Electric</option>
          </select>
        </div>

        <div className="space-y-1">
          <Label htmlFor="filterDateFrom">From</Label>
          <DatePicker
            id="filterDateFrom"
            value={dateFrom}
            onChange={setDateFrom}
            placeholder="From"
            className="w-40"
          />
        </div>

        <div className="space-y-1">
          <Label htmlFor="filterDateTo">To</Label>
          <DatePicker
            id="filterDateTo"
            value={dateTo}
            onChange={setDateTo}
            placeholder="To"
            className="w-40"
          />
        </div>

        <div className="flex items-end gap-2">
          <Button
            type="button"
            onClick={updateUrl}
            disabled={loading || !hasFilters}
            className="h-10 px-4"
          >
            <Filter className="mr-2 h-4 w-4" />
            Apply
          </Button>
          {hasFilters && (
            <Button type="button" onClick={clearFilters} variant="outline" size="sm" className="h-10">
              <X className="mr-2 h-4 w-4" />
              Clear
            </Button>
          )}
        </div>
      </div>
    </div>
  )
}