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

interface PartOption { id: string; partNo: string; name: string }
interface WarehouseOption { id: string; name: string }

interface TransferFormProps {
  open: boolean
  onClose: () => void
  onSuccess: () => void
}

export function TransferForm({ open, onClose, onSuccess }: TransferFormProps) {
  const [loading, setLoading] = useState(false)
  const [parts, setParts] = useState<PartOption[]>([])
  const [warehouses, setWarehouses] = useState<WarehouseOption[]>([])
  const { toast } = useToast()

  const [formData, setFormData] = useState({
    partId: '',
    fromWarehouseId: '',
    toWarehouseId: '',
    quantity: 0,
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
        if (pRes && 'parts' in pRes) setParts(pRes.parts.map((p: any) => ({ id: p.id, partNo: p.partNo, name: p.name })))
        if (wRes && 'warehouses' in wRes) setWarehouses(wRes.warehouses.map((w: any) => ({ id: w.id, name: w.name })))
      } catch {
        // ignore
      }
    }
    load()
  }, [])

  const validateForm = () => {
    const newErrors: Record<string, string> = {}
    if (!formData.partId) newErrors.partId = 'Part is required'
    if (!formData.fromWarehouseId) newErrors.fromWarehouseId = 'Source warehouse is required'
    if (!formData.toWarehouseId) newErrors.toWarehouseId = 'Destination warehouse is required'
    if (formData.fromWarehouseId === formData.toWarehouseId) newErrors.toWarehouseId = 'Destination must differ from source'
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
      const res = await fetch('/api/stock/transfer', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          partId: formData.partId,
          fromWarehouseId: formData.fromWarehouseId,
          toWarehouseId: formData.toWarehouseId,
          quantity: Number(formData.quantity),
          movementDate: formData.movementDate || null,
          notes: formData.notes || null,
        }),
      })
      if (!res.ok) {
        const err = await res.json()
        throw new Error(err.error || 'Failed to transfer stock')
      }
      toast({ title: 'Stock Transferred', description: 'Moved between warehouses' })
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

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Transfer Stock Between Warehouses</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="partId">Part *</Label>
            <Select value={formData.partId} onValueChange={(value) => handleChange('partId', value)} disabled={loading}>
              <SelectTrigger><SelectValue placeholder="Select part" /></SelectTrigger>
              <SelectContent>
                {parts.map((p) => <SelectItem key={p.id} value={p.id}>{p.partNo} - {p.name}</SelectItem>)}
              </SelectContent>
            </Select>
            {errors.partId && <p className="text-sm text-destructive">{errors.partId}</p>}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="fromWarehouseId">From Warehouse *</Label>
              <Select value={formData.fromWarehouseId} onValueChange={(value) => handleChange('fromWarehouseId', value)} disabled={loading}>
                <SelectTrigger><SelectValue placeholder="Source warehouse" /></SelectTrigger>
                <SelectContent>
                  {warehouses.map((w) => <SelectItem key={w.id} value={w.id}>{w.name}</SelectItem>)}
                </SelectContent>
              </Select>
              {errors.fromWarehouseId && <p className="text-sm text-destructive">{errors.fromWarehouseId}</p>}
            </div>
            <div className="space-y-2">
              <Label htmlFor="toWarehouseId">To Warehouse *</Label>
              <Select value={formData.toWarehouseId} onValueChange={(value) => handleChange('toWarehouseId', value)} disabled={loading}>
                <SelectTrigger><SelectValue placeholder="Destination warehouse" /></SelectTrigger>
                <SelectContent>
                  {warehouses.map((w) => <SelectItem key={w.id} value={w.id}>{w.name}</SelectItem>)}
                </SelectContent>
              </Select>
              {errors.toWarehouseId && <p className="text-sm text-destructive">{errors.toWarehouseId}</p>}
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="quantity">Quantity *</Label>
            <Input id="quantity" type="number" step="0.01" value={formData.quantity} onChange={(e) => handleChange('quantity', parseFloat(e.target.value) || 0)} disabled={loading} />
            {errors.quantity && <p className="text-sm text-destructive">{errors.quantity}</p>}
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
          <div className="space-y-2">
            <Label htmlFor="notes">Notes</Label>
            <Input id="notes" value={formData.notes} onChange={(e) => handleChange('notes', e.target.value)} disabled={loading} />
          </div>
          <div className="flex justify-end gap-2 pt-4">
            <Button type="button" variant="outline" onClick={onClose} disabled={loading}>Cancel</Button>
            <Button type="submit" disabled={loading}>{loading ? 'Transferring...' : 'Transfer Stock'}</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
