'use client'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { formatCurrency, formatDateTime } from '@/server/utils/formatters'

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

const TYPE_LABELS: Record<string, { label: string; variant: 'default' | 'outline' | 'destructive' | 'secondary' | 'success' | 'warning' | 'danger' }> = {
  PURCHASE: { label: 'Purchase', variant: 'success' },
  ISSUE: { label: 'Issue', variant: 'destructive' },
  RETURN: { label: 'Return', variant: 'secondary' },
  TRANSFER_IN: { label: 'Transfer In', variant: 'secondary' },
  TRANSFER_OUT: { label: 'Transfer Out', variant: 'warning' },
  ADJUSTMENT: { label: 'Adjustment', variant: 'outline' },
}

interface MovementsTableProps {
  items: MovementRow[]
  onEdit?: (movement: MovementRow) => void
  onDelete?: (movement: MovementRow) => void
  disabled?: boolean
}

export function MovementsTable({ items, onEdit, onDelete, disabled }: MovementsTableProps) {
  if (items.length === 0) {
    return (
      <div className="text-center py-8 text-muted-foreground border rounded-md">
        No stock movements found
      </div>
    )
  }

  return (
    <div className="rounded-md border overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b bg-muted/50">
            <th className="p-3 text-left font-medium">Date</th>
            <th className="p-3 text-left font-medium">Part</th>
            <th className="p-3 text-left font-medium">Warehouse</th>
            <th className="p-3 text-center font-medium">Type</th>
            <th className="p-3 text-right font-medium">Quantity</th>
            <th className="p-3 text-right font-medium">Unit Cost</th>
            <th className="p-3 text-right font-medium">Total Cost</th>
            <th className="p-3 text-left font-medium">Reference</th>
            <th className="p-3 text-left font-medium">Vehicle / Driver</th>
            <th className="p-3 text-left font-medium">Created By</th>
            <th className="p-3 text-center font-medium">Actions</th>
          </tr>
        </thead>
        <tbody>
          {items.map((m) => {
            const info = TYPE_LABELS[m.type] || { label: m.type, variant: 'outline' } as const
            const qty = Number(m.quantity)
            const canEdit = m.type === 'PURCHASE' || m.type === 'ISSUE' || m.type === 'TRANSFER_OUT' || m.type === 'TRANSFER_IN'
            return (
              <tr key={m.id} className="border-b hover:bg-muted/30">
                <td className="p-3">{formatDateTime(m.createdAt)}</td>
                <td className="p-3">{m.part.partNo} - {m.part.name}</td>
                <td className="p-3">{m.warehouse.name}</td>
                <td className="p-3 text-center">{<Badge variant={info.variant}>{info.label}</Badge>}</td>
                <td className="p-3 text-right">{qty >= 0 ? '+' : '-'}{Math.abs(qty).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                <td className="p-3 text-right">{m.unitCost != null ? formatCurrency(m.unitCost) : '—'}</td>
                <td className="p-3 text-right">{m.totalCost != null ? formatCurrency(m.totalCost) : '—'}</td>
                <td className="p-3">
                  {m.referenceType ? `${m.referenceType}${m.referenceId ? ` #${m.referenceId}` : ''}` : '—'}
                </td>
                <td className="p-3">
                  {m.vehicle ? m.vehicle.vehicleNo : '—'}{m.driver ? ` / ${m.driver.fullName}` : ''}
                </td>
                <td className="p-3">{m.createdBy.name || m.createdBy.email || '—'}</td>
                <td className="p-3 text-center">
                  {canEdit && onEdit ? (
                    <div className="flex items-center justify-center gap-1">
                      <Button variant="ghost" size="sm" onClick={() => onEdit(m)} disabled={disabled}>Edit</Button>
                      {onDelete && (
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-red-600 hover:text-red-600"
                          onClick={() => onDelete(m)}
                          disabled={disabled}
                        >
                          Delete
                        </Button>
                      )}
                    </div>
                  ) : (
                    <span className="text-xs text-muted-foreground">—</span>
                  )}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
