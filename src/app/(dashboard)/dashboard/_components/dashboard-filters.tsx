'use client'

import { useCallback, useEffect, useState } from 'react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { DatePicker } from '@/components/ui/date-picker'
import { Label } from '@/components/ui/label'
import { Filter, X } from 'lucide-react'

interface DashboardFiltersProps {
  initialStartDate?: string
  initialEndDate?: string
}

export function DashboardFilters({ initialStartDate, initialEndDate }: DashboardFiltersProps) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const [startDate, setStartDate] = useState(initialStartDate || '')
  const [endDate, setEndDate] = useState(initialEndDate || '')

  useEffect(() => {
    setStartDate(initialStartDate || '')
    setEndDate(initialEndDate || '')
  }, [initialStartDate, initialEndDate])

  const hasFilters = Boolean(startDate || endDate)

  const updateUrl = useCallback(() => {
    const params = new URLSearchParams(searchParams.toString())
    params.delete('page')
    if (startDate) params.set('startDate', startDate); else params.delete('startDate')
    if (endDate) params.set('endDate', endDate); else params.delete('endDate')
    const query = params.toString()
    router.push(query ? `${pathname}?${query}` : pathname)
  }, [router, pathname, searchParams, startDate, endDate])

  const clearFilters = () => {
    setStartDate('')
    setEndDate('')
    const params = new URLSearchParams(searchParams.toString())
    params.delete('page')
    params.delete('startDate')
    params.delete('endDate')
    const query = params.toString()
    router.push(query ? `${pathname}?${query}` : pathname)
  }

  return (
    <div className="flex flex-wrap items-end gap-3">
      <div className="space-y-1">
        <Label htmlFor="dashboardStartDate">From</Label>
        <DatePicker
          value={startDate}
          onChange={setStartDate}
          placeholder="Start date"
          className="w-48"
        />
      </div>
      <div className="space-y-1">
        <Label htmlFor="dashboardEndDate">To</Label>
        <DatePicker
          value={endDate}
          onChange={setEndDate}
          placeholder="End date"
          className="w-48"
        />
      </div>
      <div className="flex items-end">
        <Button
          type="button"
          onClick={updateUrl}
          disabled={!startDate && !endDate}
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
  )
}