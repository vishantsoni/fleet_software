import { Suspense } from 'react'
import { listStockItems, listStockMovements } from '@/server/actions/stock'
import { StockTable } from './_components/stock-table'
import { MovementsTable } from './_components/movements-table'
import { Button } from '@/components/ui/button'
import Link from 'next/link'
import { Plus, Truck, ArrowRightLeft, RotateCcw } from 'lucide-react'
import { PageShell } from '@/components/layout/page-shell'

interface StockPageProps {
  searchParams: Promise<{ page?: string }>
}

export default async function StockPage({ searchParams }: StockPageProps) {
  const params = await searchParams
  const page = params.page ? Math.max(1, parseInt(params.page) || 1) : 1

  return (
    <PageShell>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold">Stock Inventory</h1>
            <p className="text-muted-foreground">Track parts across warehouses, issues to vehicles, and transfers</p>
          </div>
          <div className="flex items-center gap-2">
            <Link href="/stock/warehouses"><Button variant="outline"><Plus className="mr-2 h-4 w-4" />Warehouses</Button></Link>
            <Link href="/stock/parts"><Button variant="outline"><Plus className="mr-2 h-4 w-4" />Parts</Button></Link>
            <Link href="/stock/purchase"><Button><Truck className="mr-2 h-4 w-4" />Purchase Stock</Button></Link>
            <Link href="/stock/issue"><Button><ArrowRightLeft className="mr-2 h-4 w-4" />Issue Stock</Button></Link>
            <Link href="/stock/transfer"><Button><RotateCcw className="mr-2 h-4 w-4" />Transfer Stock</Button></Link>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="col-span-1 lg:col-span-2">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold">Stock on Hand</h2>
              <Link href="/stock/movements" className="text-sm underline">View all movements</Link>
            </div>
            <Suspense fallback={<div>Loading stock...</div>}>
              <StockContent page={page} />
            </Suspense>
          </div>
          {/* <div className="lg:col-span-1">
            <div className="border rounded-lg p-4">
              <h3 className="text-sm font-semibold mb-3">Quick Actions</h3>
              <div className="space-y-2">
                <Link href="/stock/purchase">
                  <Button className="w-full justify-start" variant="outline"><Truck className="mr-2 h-4 w-4" />Purchase Stock</Button>
                </Link>
                <Link href="/stock/issue">
                  <Button className="w-full justify-start" variant="outline"><ArrowRightLeft className="mr-2 h-4 w-4" />Issue to Vehicle</Button>
                </Link>
                <Link href="/stock/transfer">
                  <Button className="w-full justify-start" variant="outline"><RotateCcw className="mr-2 h-4 w-4" />Warehouse Transfer</Button>
                </Link>
              </div>
            </div>
          </div> */}
        </div>

        <div className="col-span-1 lg:col-span-2">
          <h2 className="text-lg font-semibold">Recent Movements</h2>
          <Suspense fallback={<div>Loading movements...</div>}>
            <MovementsContent />
          </Suspense>
        </div>
      </div>
    </PageShell>
  )
}

async function StockContent({ page }: { page: number }) {
  const limit = 20
  const result = await listStockItems({ page, limit })
  const items = (result.items || []).map((item: any) => ({
    ...item,
    quantityOnHand: Number(item.quantityOnHand),
    part: {
      id: item.part.id,
      partNo: item.part.partNo,
      name: item.part.name,
      unit: item.part.unit,
      minStockLevel: Number(item.part.minStockLevel),
      reorderLevel: Number(item.part.reorderLevel),
    },
    warehouse: { id: item.warehouse.id, name: item.warehouse.name },
  }))
  return <StockTable items={items} />
}

async function MovementsContent() {
  const result = await listStockMovements({ page: 1, limit: 10 })
  const movements = (result.movements || []).map((m: any) => ({
    ...m,
    quantity: Number(m.quantity),
    unitCost: m.unitCost != null ? Number(m.unitCost) : null,
    totalCost: m.totalCost != null ? Number(m.totalCost) : null,
    part: { id: m.part.id, partNo: m.part.partNo, name: m.part.name },
    warehouse: { id: m.warehouse.id, name: m.warehouse.name },
    vehicle: m.vehicle ? { id: m.vehicle.id, vehicleNo: m.vehicle.vehicleNo } : null,
    driver: m.driver ? { id: m.driver.id, fullName: m.driver.fullName } : null,
    createdBy: { id: m.createdBy.id, name: m.createdBy.name, email: m.createdBy.email },
  }))
  return <MovementsTable items={movements} />
}
