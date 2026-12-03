'use client'

import { useState, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { ExportExcelButton } from '@/components/export-excel-button'
import { RefreshCw } from 'lucide-react'
import Link from 'next/link'
import { PageShell } from '@/components/layout/page-shell'
import { MovementsTable } from '../_components/movements-table'
import { EditPurchaseForm } from '../_components/edit-purchase-form'
import { EditIssueForm } from '../_components/edit-issue-form'
import { EditTransferForm } from '../_components/edit-transfer-form'
import { useToast } from '@/components/ui/toast'
import { listStockMovements } from '@/server/actions/stock'

interface MovementRow {
  id: string
  type: string
  quantity: number
  unitCost?: number | null
  totalCost?: number | null
  referenceType?: string | null
  referenceId?: string | null
  vehicleId?: string | null
  driverId?: string | null
  notes?: string | null
  createdAt: Date
  part: { id: string; partNo: string; name: string }
  warehouse: { id: string; name: string }
  vehicle?: { id: string; vehicleNo: string } | null
  driver?: { id: string; fullName: string } | null
  createdBy: { id: string; name?: string | null; email?: string | null }
}

export default function MovementsPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const [movements, setMovements] = useState<MovementRow[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(false)
  const [editingMovement, setEditingMovement] = useState<MovementRow | null>(null)
  const [editOpen, setEditOpen] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const { toast } = useToast()
  const limit = 20

  useEffect(() => {
    let cancelled = false
    async function load() {
      setLoading(true)
      try {
        const params = await searchParams
        if (cancelled) return
        const p = params.page ? Math.max(1, parseInt(params.page) || 1) : 1
        setPage(p)
        const result: any = await listStockMovements({ page: p, limit })
        if (cancelled) return
        setMovements((result.movements || []).map((m: any) => ({
          ...m,
          quantity: Number(m.quantity),
          unitCost: m.unitCost != null ? Number(m.unitCost) : null,
          totalCost: m.totalCost != null ? Number(m.totalCost) : null,
          part: { id: m.part.id, partNo: m.part.partNo, name: m.part.name },
          warehouse: { id: m.warehouse.id, name: m.warehouse.name },
          vehicle: m.vehicle ? { id: m.vehicle.id, vehicleNo: m.vehicle.vehicleNo } : null,
          driver: m.driver ? { id: m.driver.id, fullName: m.driver.fullName } : null,
          createdBy: { id: m.createdBy.id, name: m.createdBy.name, email: m.createdBy.email },
        })))
        setTotal(result.total || 0)
      } catch {
        // ignore
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    load()
    return () => { cancelled = true }
  }, [page, searchParams, limit])

  function EditFormFor(movement: MovementRow) {
    switch (movement.type) {
      case 'ISSUE': return <EditIssueForm movement={movement} onClose={handleEditClose} onSuccess={handleEditSuccess} />
      case 'TRANSFER_OUT':
      case 'TRANSFER_IN': return <EditTransferForm movement={movement} onClose={handleEditClose} onSuccess={handleEditSuccess} />
      default: return <EditPurchaseForm movement={movement} onClose={handleEditClose} onSuccess={handleEditSuccess} />
    }
  }

  function handleEditClose() {
    setEditOpen(false)
    setEditingMovement(null)
  }

  function handleEditSuccess() {
    setEditOpen(false)
    setEditingMovement(null)
    window.location.reload()
  }

  async function handleDelete(movement: MovementRow) {
    if (!confirm('Are you sure you want to delete this movement? Stock levels will be adjusted.')) return
    setDeleting(true)
    try {
      const res = await fetch(`/api/stock/movements/${movement.id}`, { method: 'DELETE' })
      if (!res.ok) {
        const err = await res.json()
        throw new Error(err.error || 'Failed to delete movement')
      }
      toast({ title: 'Movement Deleted', description: 'Stock levels adjusted' })
      window.location.reload()
    } catch (err) {
      toast({ title: 'Error', description: err instanceof Error ? err.message : 'An error occurred', variant: 'destructive' })
    } finally {
      setDeleting(false)
    }
  }

  return (
    <PageShell>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold">Stock Movements</h1>
            <p className="text-muted-foreground">Inventory ledger: purchases, issues, returns, and warehouse transfers</p>
          </div>
          <div className="flex items-center gap-2">
            <ExportExcelButton href="/api/exports/stock-movements" filename="stock-movements.xlsx" />
            <Button onClick={() => window.location.reload()}><RefreshCw className="mr-2 h-4 w-4" />Refresh</Button>
          </div>
        </div>

        {loading ? (
          <div>Loading movements...</div>
        ) : (
          <MovementsTable items={movements} onEdit={(m) => { setEditingMovement(m); setEditOpen(true) }} onDelete={(m) => void handleDelete(m)} disabled={deleting} />
        )}

        {editOpen && editingMovement && EditFormFor(editingMovement)}
      </div>
    </PageShell>
  )
}
