'use client'

import { useCallback, useEffect, useState } from 'react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { DatePicker } from '@/components/ui/date-picker'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Label } from '@/components/ui/label'
import { SearchableSelect } from '@/components/ui/searchable-select'
import { Calendar, Filter, X } from 'lucide-react'
import { listVehiclesAction } from '@/server/actions'
import { listDriversAction } from '@/server/actions'

interface TripFiltersProps {
  initialStartDate?: string
  initialEndDate?: string
  initialTripType?: string
}

export function TripFilters({ initialStartDate, initialEndDate, initialTripType }: TripFiltersProps) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const [startDate, setStartDate] = useState(initialStartDate || '')
  const [endDate, setEndDate] = useState(initialEndDate || '')
  const [tripType, setTripType] = useState(initialTripType || '')
  const [vehicleId, setVehicleId] = useState('')
  const [driverId, setDriverId] = useState('')
  const [vehicles, setVehicles] = useState<{ id: string; vehicleNo: string }[]>([])
  const [drivers, setDrivers] = useState<{ id: string; fullName: string }[]>([])

  useEffect(() => {
    listVehiclesAction(1, 1000).then((r: any) => { if (r.success && 'vehicles' in r) setVehicles(r.vehicles) })
    listDriversAction(1, 1000, undefined, 'ACTIVE').then((r: any) => { if (r.success && 'drivers' in r) setDrivers(r.drivers) })
  }, [])

  useEffect(() => {
    setStartDate(initialStartDate || '')
    setEndDate(initialEndDate || '')
    setTripType(initialTripType || '')
  }, [initialStartDate, initialEndDate, initialTripType])

  const hasFilters = Boolean(startDate || endDate || tripType || vehicleId || driverId)

  const updateUrl = useCallback(() => {
    const params = new URLSearchParams(searchParams.toString())
    params.delete('page')
    if (startDate) params.set('startDate', startDate); else params.delete('startDate')
    if (endDate) params.set('endDate', endDate); else params.delete('endDate')
    if (tripType) params.set('tripType', tripType); else params.delete('tripType')
    if (vehicleId) params.set('vehicleId', vehicleId); else params.delete('vehicleId')
    if (driverId) params.set('driverId', driverId); else params.delete('driverId')
    const query = params.toString()
    router.push(query ? `${pathname}?${query}` : pathname)
  }, [router, pathname, searchParams, startDate, endDate, tripType, vehicleId, driverId])

  const clearFilters = () => {
    setStartDate('')
    setEndDate('')
    setTripType('')
    setVehicleId('')
    setDriverId('')
    const params = new URLSearchParams(searchParams.toString())
    params.delete('page')
    params.delete('startDate')
    params.delete('endDate')
    params.delete('tripType')
    params.delete('vehicleId')
    params.delete('driverId')
    const query = params.toString()
    router.push(query ? `${pathname}?${query}` : pathname)
  }

  return (
    <div className="flex flex-wrap items-end gap-4 md:items-center">
      <div className="flex flex-wrap items-end gap-3">
        <div className="space-y-1">
          <Label htmlFor="filterStartDate">From</Label>
          <DatePicker
            value={startDate}
            onChange={setStartDate}
            placeholder="Start date"
            className="w-48"
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="filterEndDate">To</Label>
          <DatePicker
            value={endDate}
            onChange={setEndDate}
            placeholder="End date"
            className="w-48"
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="filterTripType">Type</Label>
          <Select
            value={tripType || 'all'}
            onValueChange={(value) => setTripType(value === 'all' ? '' : value)}
          >
            <SelectTrigger id="filterTripType" className="w-48">
              <SelectValue placeholder="All types" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All types</SelectItem>
              <SelectItem value="POINT_TO_POINT">Point to Point</SelectItem>
              <SelectItem value="PACKAGE">Package / Rental</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1">
          <Label htmlFor="filterVehicle">Vehicle</Label>
          <SearchableSelect
            id="filterVehicle"
            value={vehicleId || 'all'}
            onChange={(value) => setVehicleId(value === 'all' ? '' : value)}
            placeholder="All vehicles"
            searchPlaceholder="Search vehicle..."
            emptyMessage="No vehicles found"
            options={[{ value: 'all', label: 'All vehicles' }, ...vehicles.map((v) => ({ value: v.id, label: v.vehicleNo }))]}
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="filterDriver">Driver</Label>
          <SearchableSelect
            id="filterDriver"
            value={driverId || 'all'}
            onChange={(value) => setDriverId(value === 'all' ? '' : value)}
            placeholder="All drivers"
            searchPlaceholder="Search driver..."
            emptyMessage="No drivers found"
            options={[{ value: 'all', label: 'All drivers' }, ...drivers.map((d) => ({ value: d.id, label: d.fullName }))]}
          />
        </div>
        <div className="flex items-end">
          <Button
            type="button"
            onClick={updateUrl}
            disabled={!startDate && !endDate && !tripType && !vehicleId && !driverId}
            className="h-10 px-4"
          >
            <Filter className="mr-2 h-4 w-4" /> Apply
          </Button>
          {hasFilters && (
            <Button type="button" onClick={clearFilters} variant="outline" size="sm" className="h-10 ml-2">
              <X className="mr-2 h-4 w-4" /> Clear
            </Button>
          )}
        </div>
      </div>
    </div>
  )
}

