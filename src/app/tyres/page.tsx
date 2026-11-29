import { Suspense } from 'react'
import { listTyres } from '@/server/actions/tyres'
import { TyreTable } from './_components/tyre-table'
import { Button } from '@/components/ui/button'
import { ExportExcelButton } from '@/components/export-excel-button'
import { Plus } from 'lucide-react'
import Link from 'next/link'

interface TyresPageProps {
  searchParams: Promise<{ page?: string }>
}

export default async function TyresPage({ searchParams }: TyresPageProps) {
  const params = await searchParams
  const page = params.page ? Math.max(1, parseInt(params.page) || 1) : 1

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Tyre Management</h1>
          <p className="text-muted-foreground">Track tyre lifecycle and cost per KM</p>
        </div>
        <div className="flex items-center gap-2">
          <ExportExcelButton href="/api/exports/tyres" filename="tyres.xlsx" />
          <Link href="/tyres/new">
            <Button>
              <Plus className="mr-2 h-4 w-4" />
              Fit Tyre
            </Button>
          </Link>
        </div>
      </div>

      <Suspense fallback={<div>Loading tyres...</div>}>
        <TyresContent page={page} />
      </Suspense>
    </div>
  )
}

async function TyresContent({ page }: { page: number }) {
  const limit = 10
  const result = await listTyres({ page, limit })
  const tyres = (result.tyres || []).map((tyre: any) => ({
    ...tyre,
    purchaseCost: Number(tyre.purchaseCost),
    costPerKm: tyre.costPerKm == null ? undefined : Number(tyre.costPerKm),
    removalOdometer: tyre.removalOdometer ?? undefined,
    vehicle: tyre.vehicle
      ? { id: tyre.vehicle.id, vehicleNo: tyre.vehicle.vehicleNo }
      : undefined,
  }))

  return (
    <TyreTable
      tyres={tyres}
      page={result.page || page}
      total={result.total || 0}
      pageSize={limit}
    />
  )
}