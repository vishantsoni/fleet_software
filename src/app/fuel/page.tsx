import { Suspense } from 'react'
import { listFuelEntriesAction } from '@/server/actions/fuel'
import { FuelTable } from './_components/fuel-table'
import { Button } from '@/components/ui/button'
import { ExportExcelButton } from '@/components/export-excel-button'
import { FuelFilters } from './_components/fuel-filters'
import Link from 'next/link'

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
  const vehicleId = params.vehicleId || ''
  const fuelType = params.fuelType || ''
  const dateFrom = params.dateFrom || ''
  const dateTo = params.dateTo || ''
  const search = params.search || ''

  const exportParams = new URLSearchParams()
  if (vehicleId) exportParams.set('vehicleId', vehicleId)
  if (fuelType) exportParams.set('fuelType', fuelType)
  if (dateFrom) exportParams.set('dateFrom', dateFrom)
  if (dateTo) exportParams.set('dateTo', dateTo)
  if (search) exportParams.set('search', search)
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

      <FuelFilters
        initialVehicleId={vehicleId}
        initialFuelType={fuelType}
        initialDateFrom={dateFrom}
        initialDateTo={dateTo}
        initialSearch={search}
      />

      <Suspense fallback={<div className="text-center py-8">Loading...</div>}>
        <FuelList searchParams={searchParams} />
      </Suspense>
    </div>
  )
}