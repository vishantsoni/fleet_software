import { Suspense } from 'react'
import { listDriversAction } from '@/server/actions/drivers'
import { DriverTable } from './_components/driver-table'
import { DriverFilterForm } from './_components/driver-filter-form'
import { Button } from '@/components/ui/button'
import Link from 'next/link'
import { ExportExcelButton } from '@/components/export-excel-button'

interface DriversPageProps {
  searchParams: Promise<{ page?: string; search?: string; status?: string }>
}

async function DriversList({ searchParams }: DriversPageProps) {
  const params = await searchParams
  const requestedPage = Number(params.page)
  const page = Number.isInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1
  const search = params.search || ''
  const status = params.status || ''

  const result = await listDriversAction(page, 10, search, status)

  if (!result.success || !('drivers' in result)) {
    return <div className="text-red-600">{result.success ? '' : result.error}</div>
  }

  const totalPages = Math.ceil(result.total / 10)
  const currentPage = totalPages === 0 ? 1 : Math.min(page, totalPages)
  let drivers = result.drivers

  if (currentPage !== page && totalPages > 0) {
    const pageResult = await listDriversAction(currentPage, 10, search, status)
    if (!pageResult.success || !('drivers' in pageResult)) {
      return <div className="text-red-600">{pageResult.success ? '' : pageResult.error}</div>
    }
    drivers = pageResult.drivers
  }

  return <DriverTable data={drivers} page={currentPage} total={result.total} />
}

export default async function DriversPage({ searchParams }: DriversPageProps) {
  const params = await searchParams
  const search = params.search || ''
  const status = params.status || ''
  const exportParams = new URLSearchParams()
  if (search) exportParams.set('search', search)
  if (status) exportParams.set('status', status)
  const exportHref = `/api/exports/drivers${exportParams.size ? `?${exportParams}` : ''}`

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Drivers</h1>
          <p className="text-muted-foreground">Manage your fleet drivers</p>
        </div>
        <div className="flex gap-2">
          <ExportExcelButton href={exportHref} filename="drivers.xlsx" />
          <Button asChild>
            <Link href="/drivers/new">New Driver</Link>
          </Button>
        </div>
      </div>

      <DriverFilterForm />

      <Suspense fallback={<div>Loading...</div>}>
        <DriversList searchParams={searchParams} />
      </Suspense>
    </div>
  )
}