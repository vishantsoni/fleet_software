import { Suspense } from 'react'
import { listFuelEntriesAction } from '@/server/actions/fuel'
import { listVehiclesAction } from '@/server/actions/vehicles'
import { FuelTable } from './_components/fuel-table'
import { Button } from '@/components/ui/button'
import { ExportExcelButton } from '@/components/export-excel-button'
import { VehicleFilterSelect } from '@/components/vehicle-filter-select'
import { DatePicker } from '@/components/ui/date-picker'
import Link from 'next/link'
import { Search, Filter, ChevronDown } from 'lucide-react'

interface FuelPageProps {
  searchParams: Promise<{
    page?: string
    vehicleId?: string
    fuelType?: string
    dateFrom?: string
    dateTo?: string
  }>
}

async function FuelList({ searchParams }: FuelPageProps) {
  const params = await searchParams
  const requestedPage = Number(params.page)
  const page = Number.isInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1
  const vehicleId = params.vehicleId || ''
  const fuelType = params.fuelType || ''
  const dateFrom = params.dateFrom || ''
  const dateTo = params.dateTo || ''

  const filters = {
    vehicleId,
    fuelType: fuelType as 'DIESEL' | 'PETROL' | 'CNG' | 'ELECTRIC',
    dateFrom,
    dateTo,
  }

  const result = await listFuelEntriesAction(page, 10, filters)

  if (!result.success) {
    return <div className="text-red-600">{result.error}</div>
  }

  const totalPages = Math.max(1, Math.ceil(result.total / 10))
  const currentPage = totalPages === 0 ? 1 : Math.min(page, totalPages)
  let entries = result.entries as any

  if (currentPage !== page && totalPages > 0) {
    const pageResult = await listFuelEntriesAction(currentPage, 10, filters)
    if (!pageResult.success) {
      return <div className="text-red-600">{pageResult.error}</div>
    }
    entries = pageResult.entries as any
  }

  return (
    <FuelTable data={entries} page={currentPage} total={result.total} />
  )
}

export default async function FuelPage({ searchParams }: FuelPageProps) {
  const params = await searchParams
  const page = params.page ? parseInt(params.page) : 1
  const vehicleId = params.vehicleId || ''
  const fuelType = params.fuelType || ''
  const dateFrom = params.dateFrom || ''
  const dateTo = params.dateTo || ''

  const vehiclesResult = await listVehiclesAction(1, 1000)
  const exportParams = new URLSearchParams()
  if (vehicleId) exportParams.set('vehicleId', vehicleId)
  if (fuelType) exportParams.set('fuelType', fuelType)
  if (dateFrom) exportParams.set('dateFrom', dateFrom)
  if (dateTo) exportParams.set('dateTo', dateTo)
  const exportQuery = exportParams.toString()
  const exportHref = exportQuery ? `/api/exports/fuel?${exportQuery}` : '/api/exports/fuel'

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Fuel Register</h1>
          <p className="text-muted-foreground">Manage fuel entries for your fleet</p>
        </div>
        <div className="flex gap-2">
          <ExportExcelButton href={exportHref} filename="fuel.xlsx" />
          <Button asChild>
            <Link href="/fuel/new">New Entry</Link>
          </Button>
        </div>
      </div>

      <form className="flex flex-wrap items-center gap-4" method="GET">
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <input
            type="text"
            name="search"
            placeholder="Search entries..."
            className="flex h-10 w-full rounded-md border border-input bg-background pl-10 pr-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          />
        </div>

        <div className="w-full sm:w-auto">
          <VehicleFilterSelect
            defaultValue={vehicleId}
            vehicles={
              vehiclesResult.success && 'vehicles' in vehiclesResult
                ? vehiclesResult.vehicles.map((v: any) => ({
                    id: v.id,
                    vehicleNo: v.vehicleNo,
                    makeModel: v.makeModel,
                  }))
                : []
            }
          />
        </div>

        <select
          name="fuelType"
          value={fuelType}
          className="h-10 rounded-md border border-input bg-background px-3 py-2 text-sm"
        >
          <option value="">All Fuel Types</option>
          <option value="DIESEL">Diesel</option>
          <option value="PETROL">Petrol</option>
          <option value="CNG">CNG</option>
          <option value="ELECTRIC">Electric</option>
        </select>

        <DatePicker
          name="dateFrom"
          value={dateFrom}
          placeholder="From"
          className="w-40"
        />
        <DatePicker
          name="dateTo"
          value={dateTo}
          placeholder="To"
          className="w-40"
        />

        <button type="submit" className="hidden" />
      </form>

      <Suspense fallback={<div className="text-center py-8">Loading...</div>}>
        <FuelList searchParams={searchParams} />
      </Suspense>
    </div>
  )
}