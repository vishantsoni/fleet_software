'use client'

import { Badge } from '@/components/ui/badge'
import { formatCurrency, formatDate } from '@/server/utils/formatters'

interface StockItemRow {
  id: string
  partId: string
  warehouseId: string
  quantityOnHand: number
  reservedQuantity: number
  lastMovementDate?: Date | null
  part: {
    id: string
    partNo: string
    name: string
    unit: string
    minStockLevel: number
    reorderLevel: number
  }
  warehouse: {
    id: string
    name: string
  }
}

export function StockTable({ items }: { items: StockItemRow[] }) {
  const getStatusBadge = (item: StockItemRow) => {
    const qty = Number(item.quantityOnHand)
    if (item.part.minStockLevel > 0 && qty <= item.part.minStockLevel) {
      return <Badge variant="destructive">Low Stock</Badge>
    }
    if (item.part.reorderLevel > 0 && qty <= item.part.reorderLevel) {
      return <Badge variant="warning">Reorder</Badge>
    }
    return <Badge variant="success">OK</Badge>
  }

  if (items.length === 0) {
    return (
      <div className="text-center py-8 text-muted-foreground border rounded-md">
        No stock items found
      </div>
    )
  }

  return (
    <div className="rounded-md border overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b bg-muted/50">
            <th className="p-3 text-left font-medium">Part</th>
            <th className="p-3 text-left font-medium">Unit</th>
            <th className="p-3 text-left font-medium">Warehouse</th>
            <th className="p-3 text-right font-medium">Qty On Hand</th>
            <th className="p-3 text-right font-medium">Min Level</th>
            <th className="p-3 text-right font-medium">Reorder Level</th>
            <th className="p-3 text-left font-medium">Status</th>
            <th className="p-3 text-left font-medium">Last Movement</th>
          </tr>
        </thead>
        <tbody>
          {items.map((item) => (
            <tr key={item.id} className="border-b hover:bg-muted/30">
              <td className="p-3">{item.part.partNo} - {item.part.name}</td>
              <td className="p-3">{item.part.unit}</td>
              <td className="p-3">{item.warehouse.name}</td>
              <td className="p-3 text-right">{Number(item.quantityOnHand).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
              <td className="p-3 text-right">{Number(item.part.minStockLevel).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
              <td className="p-3 text-right">{Number(item.part.reorderLevel).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
              <td className="p-3">{getStatusBadge(item)}</td>
              <td className="p-3">{item.lastMovementDate ? formatDate(item.lastMovementDate) : '—'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
