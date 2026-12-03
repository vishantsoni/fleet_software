'use client'

import { useState, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { WarehouseForm } from '../_components/warehouse-form'
import { listWarehouses, deleteWarehouse } from '@/server/actions/stock'
import { Plus } from 'lucide-react'

interface WarehouseRow {
  id: string
  name: string
  code?: string | null
  contactPerson?: string | null
  phone?: string | null
  isActive: boolean
  stockItems: number
}

export default function WarehousesPage() {
  const [warehouses, setWarehouses] = useState<WarehouseRow[]>([])
  const [editing, setEditing] = useState<WarehouseRow | null>(null)
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    load()
  }, [])

  async function load() {
    setLoading(true)
    try {
      const res: any = await listWarehouses({ page: 1, limit: 500 })
      setWarehouses((res.warehouses || []).map((w: any) => ({
        id: w.id,
        name: w.name,
        code: w.code,
        contactPerson: w.contactPerson,
        phone: w.phone,
        isActive: w.isActive,
        stockItems: w._count?.stockItems || 0,
      })))
    } catch {
      // ignore
    } finally {
      setLoading(false)
    }
  }

  async function handleDelete(id: string) {
    if (!confirm('Delete this warehouse? Stock items must be empty.')) return
    try {
      await deleteWarehouse(id)
      load()
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Failed to delete warehouse')
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Warehouses</h1>
          <p className="text-muted-foreground">Manage storage locations for parts inventory</p>
        </div>
        <Button onClick={() => { setEditing(null); setOpen(true) }}>
          <span className="flex items-center gap-2"><Plus className="h-4 w-4" />New Warehouse</span>
        </Button>
      </div>

      <div className="rounded-md border overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b bg-muted/50">
              <th className="p-3 text-left font-medium">Name</th>
              <th className="p-3 text-left font-medium">Code</th>
              <th className="p-3 text-left font-medium">Contact</th>
              <th className="p-3 text-left font-medium">Phone</th>
              <th className="p-3 text-center font-medium">Stock Items</th>
              <th className="p-3 text-center font-medium">Status</th>
              <th className="p-3 text-center font-medium">Actions</th>
            </tr>
          </thead>
          <tbody>
            {warehouses.length === 0 ? (
              <tr><td colSpan={7} className="p-6 text-center text-muted-foreground">No warehouses found</td></tr>
            ) : (
              warehouses.map((w) => (
                <tr key={w.id} className="border-b hover:bg-muted/30">
                  <td className="p-3">{w.name}</td>
                  <td className="p-3">{w.code || '—'}</td>
                  <td className="p-3">{w.contactPerson || '—'}</td>
                  <td className="p-3">{w.phone || '—'}</td>
                  <td className="p-3 text-center">{w.stockItems}</td>
                  <td className="p-3 text-center">{w.isActive ? <span className="text-green-600">Active</span> : <span className="text-red-600">Inactive</span>}</td>
                  <td className="p-3">
                    <div className="flex items-center justify-center gap-2">
                      <Button variant="ghost" size="sm" onClick={() => { setEditing(w); setOpen(true) }}>Edit</Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-red-600 hover:text-red-600"
                        onClick={() => void handleDelete(w.id)}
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
        <WarehouseForm
          warehouse={editing}
          onClose={() => { setOpen(false); setEditing(null) }}
          onSuccess={() => { setOpen(false); setEditing(null); load() }}
        />
      )}
    </div>
  )
}
