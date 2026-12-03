'use client'

import { useState, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { PartForm } from '../_components/part-form'
import { listParts, deletePart } from '@/server/actions/stock'
import { Plus } from 'lucide-react'

interface PartRow {
  id: string
  partNo: string
  name: string
  description?: string | null
  category?: string | null
  unit: string
  minStockLevel: number
  reorderLevel: number
  defaultCost: number
  vendorName?: string | null
  isActive: boolean
  stockItems: number
}

export default function PartsPage() {
  const [parts, setParts] = useState<PartRow[]>([])
  const [editing, setEditing] = useState<PartRow | null>(null)
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    load()
  }, [])

  async function load() {
    setLoading(true)
    try {
      const res: any = await listParts({ page: 1, limit: 500 })
      setParts((res.parts || []).map((p: any) => ({
        id: p.id,
        partNo: p.partNo,
        name: p.name,
        description: p.description,
        category: p.category,
        unit: p.unit,
        minStockLevel: Number(p.minStockLevel),
        reorderLevel: Number(p.reorderLevel),
        defaultCost: Number(p.defaultCost),
        vendorName: p.vendorName,
        isActive: p.isActive,
        stockItems: p._count?.stockItems || 0,
      })))
    } catch {
      // ignore
    } finally {
      setLoading(false)
    }
  }

  async function handleDelete(id: string) {
    if (!confirm('Delete this part? Stock items must be empty.')) return
    try {
      await deletePart(id)
      load()
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Failed to delete part')
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Parts</h1>
          <p className="text-muted-foreground">Master catalog of spare parts and consumables</p>
        </div>
        <Button onClick={() => { setEditing(null); setOpen(true) }}>
          <span className="flex items-center gap-2"><Plus className="h-4 w-4" />New Part</span>
        </Button>
      </div>

      <div className="rounded-md border overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b bg-muted/50">
              <th className="p-3 text-left font-medium">Part No</th>
              <th className="p-3 text-left font-medium">Name</th>
              <th className="p-3 text-left font-medium">Category</th>
              <th className="p-3 text-center font-medium">Unit</th>
              <th className="p-3 text-right font-medium">Min Level</th>
              <th className="p-3 text-right font-medium">Reorder Level</th>
              <th className="p-3 text-right font-medium">Default Cost</th>
              <th className="p-3 text-center font-medium">Stock Items</th>
              <th className="p-3 text-center font-medium">Status</th>
              <th className="p-3 text-center font-medium">Actions</th>
            </tr>
          </thead>
          <tbody>
            {parts.length === 0 ? (
              <tr><td colSpan={10} className="p-6 text-center text-muted-foreground">No parts found</td></tr>
            ) : (
              parts.map((p) => (
                <tr key={p.id} className="border-b hover:bg-muted/30">
                  <td className="p-3">{p.partNo}</td>
                  <td className="p-3">{p.name}</td>
                  <td className="p-3">{p.category || '—'}</td>
                  <td className="p-3 text-center">{p.unit}</td>
                  <td className="p-3 text-right">{Number(p.minStockLevel).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                  <td className="p-3 text-right">{Number(p.reorderLevel).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                  <td className="p-3 text-right">{Number(p.defaultCost).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                  <td className="p-3 text-center">{p.stockItems}</td>
                  <td className="p-3 text-center">{p.isActive ? <span className="text-green-600">Active</span> : <span className="text-red-600">Inactive</span>}</td>
                  <td className="p-3">
                    <div className="flex items-center justify-center gap-2">
                      <Button variant="ghost" size="sm" onClick={() => { setEditing(p); setOpen(true) }}>Edit</Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-red-600 hover:text-red-600"
                        onClick={() => void handleDelete(p.id)}
                        disabled={loading}
                      >
                        Delete
                      </Button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {open && (
        <PartForm
          part={editing}
          onClose={() => { setOpen(false); setEditing(null) }}
          onSuccess={() => { setOpen(false); setEditing(null); load() }}
        />
      )}
    </div>
  )
}
