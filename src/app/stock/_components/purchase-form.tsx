'use client'

import { useState, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { DatePicker } from '@/components/ui/date-picker'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { useToast } from '@/components/ui/toast'
import { listParts, listWarehouses } from '@/server/actions/stock'

interface PartOption { id: string; partNo: string; name: string; defaultCost: number }
interface WarehouseOption { id: string; name: string }

interface PurchaseFormProps {
  open: boolean
  onClose: () => void
  onSuccess: () => void
}

export function PurchaseForm({ open, onClose, onSuccess }: PurchaseFormProps) {
  const [loading, setLoading] = useState(false)
  const [parts, setParts] = useState<PartOption[]>([])
  const [warehouses, setWarehouses] = useState<WarehouseOption[]>([])
  const { toast } = useToast()

  const [formData, setFormData] = useState({
    partId: '',
    warehouseId: '',
    quantity: 0,
    unitCost: 0,
    movementDate: new Date().toISOString().slice(0, 10),
    notes: '',
  })
  const [errors, setErrors] = useState<Record<string, string>>({})

  useEffect(() => {
    async function load() {
      try {
        const [pRes, wRes] = await Promise.all([
          listParts({ page: 1, limit: 1000 }),
          listWarehouses({ page: 1, limit: 1000 }),
        ])
        if (pRes && 'parts' in pRes) {
          setParts(pRes.parts.map((p: any) => ({ id: p.id, partNo: p.partNo, name: p.name, defaultCost: Number(p.defaultCost) || 0 })))
        }
        if (wRes && 'warehouses' in wRes) {
          setWarehouses(wRes.warehouses.map((w: any) => ({ id: w.id, name: w.name })))
        }
      } catch {
        // ignore
      }
    }
    load()
  }, [])

  const validateForm = () => {
    const newErrors: Record<string, string> = {}
    if (!formData.partId) newErrors.partId = 'Part is required'
    if (!formData.warehouseId) newErrors.warehouseId = 'Warehouse is required'
    if (!formData.quantity || formData.quantity <= 0) newErrors.quantity = 'Quantity must be greater than 0'
    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!validateForm()) {
      toast({ title: 'Validation Error', description: 'Please fill required fields', variant: 'destructive' })
      return
    }
    setLoading(true)
    try {
      const res = await fetch('/api/stock/purchase', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          partId: formData.partId,
          warehouseId: formData.warehouseId,
          quantity: Number(formData.quantity),
          unitCost: formData.unitCost ? Number(formData.unitCost) : null,
          movementDate: formData.movementDate || null,
          notes: formData.notes || null,
        }),
      })
      if (!res.ok) {
        const err = await res.json()
        throw new Error(err.error || 'Failed to purchase stock')
      }
      toast({ title: 'Stock Purchased', description: 'Inventory increased' })
      onSuccess()
    } catch (err) {
      toast({ title: 'Error', description: err instanceof Error ? err.message : 'An error occurred', variant: 'destructive' })
    } finally {
      setLoading(false)
    }
  }

  const handleChange = (field: string, value: any) => {
    setFormData((prev) => ({ ...prev, [field]: value }))
    if (errors[field]) setErrors((prev) => ({ ...prev, [field]: '' }))
  }

  const selectedPart = parts.find((p) => p.id === formData.partId)

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Purchase Stock</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="partId">Part *</Label>
            <Select value={formData.partId} onValueChange={(value) => handleChange('partId', value)} disabled={loading}>
              <SelectTrigger><SelectValue placeholder="Select part" /></SelectTrigger>
              <SelectContent>
                {parts.map((p) => (
                  <SelectItem key={p.id} value={p.id}>{p.partNo} - {p.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            {errors.partId && <p className="text-sm text-destructive">{errors.partId}</p>}
          </div>
          <div className="space-y-2">
            <Label htmlFor="warehouseId">Warehouse *</Label>
            <Select value={formData.warehouseId} onValueChange={(value) => handleChange('warehouseId', value)} disabled={loading}>
              <SelectTrigger><SelectValue placeholder="Select warehouse" /></SelectTrigger>
              <SelectContent>
                {warehouses.map((w) => <SelectItem key={w.id} value={w.id}>{w.name}</SelectItem>)}
              </SelectContent>
            </Select>
            {errors.warehouseId && <p className="text-sm text-destructive">{errors.warehouseId}</p>}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label htmlFor="quantity">Quantity *</Label>
              <Input id="quantity" type="number" step="0.01" value={formData.quantity} onChange={(e) => handleChange('quantity', parseFloat(e.target.value) || 0)} disabled={loading} />
              {errors.quantity && <p className="text-sm text-destructive">{errors.quantity}</p>}
            </div>
            <div className="space-y-2">
              <Label htmlFor="unitCost">Unit Cost (INR)</Label>
              <Input id="unitCost" type="number" step="0.01" value={formData.unitCost} onChange={(e) => handleChange('unitCost', parseFloat(e.target.value) || 0)} disabled={loading} placeholder={selectedPart?.defaultCost ? selectedPart.defaultCost.toString() : '0'} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="movementDate">Date *</Label>
              <DatePicker
                id="movementDate"
                value={formData.movementDate}
                max={new Date().toISOString().slice(0, 10)}
                onChange={(value) => handleChange('movementDate', value)}
                disabled={loading}
              />
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="notes">Notes</Label>
            <Input id="notes" value={formData.notes} onChange={(e) => handleChange('notes', e.target.value)} disabled={loading} />
          </div>
          <div className="flex justify-end gap-2 pt-4">
            <Button type="button" variant="outline" onClick={onClose} disabled={loading}>Cancel</Button>
            <Button type="submit" disabled={loading}>{loading ? 'Purchasing...' : 'Purchase Stock'}</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
