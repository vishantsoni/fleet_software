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
import { listVehiclesAction, listDriversAction } from '@/server/actions'

interface PartOption { id: string; partNo: string; name: string }
interface WarehouseOption { id: string; name: string }
interface VehicleOption { id: string; vehicleNo: string; makeModel: string }
interface DriverOption { id: string; fullName: string; licenseNumber: string }

interface IssueFormProps {
  open: boolean
  onClose: () => void
  onSuccess: () => void
}

export function IssueForm({ open, onClose, onSuccess }: IssueFormProps) {
  const [loading, setLoading] = useState(false)
  const [parts, setParts] = useState<PartOption[]>([])
  const [warehouses, setWarehouses] = useState<WarehouseOption[]>([])
  const [vehicles, setVehicles] = useState<VehicleOption[]>([])
  const [drivers, setDrivers] = useState<DriverOption[]>([])
  const { toast } = useToast()

  const [formData, setFormData] = useState({
    partId: '',
    warehouseId: '',
    quantity: 0,
    vehicleId: '',
    driverId: '',
    movementDate: new Date().toISOString().slice(0, 10),
    notes: '',
  })
  const [errors, setErrors] = useState<Record<string, string>>({})

  useEffect(() => {
    async function load() {
      try {
        const [pRes, wRes, vRes, dRes] = await Promise.all([
          listParts({ page: 1, limit: 1000 }),
          listWarehouses({ page: 1, limit: 1000 }),
          listVehiclesAction(1, 1000, '', '', 'ACTIVE'),
          listDriversAction(1, 1000, '', 'ACTIVE'),
        ])
        if (pRes && 'parts' in pRes) setParts(pRes.parts.map((p: any) => ({ id: p.id, partNo: p.partNo, name: p.name })))
        if (wRes && 'warehouses' in wRes) setWarehouses(wRes.warehouses.map((w: any) => ({ id: w.id, name: w.name })))
        if (vRes && 'vehicles' in vRes) setVehicles(vRes.vehicles.map((v: any) => ({ id: v.id, vehicleNo: v.vehicleNo, makeModel: v.makeModel })))
        if (dRes && 'drivers' in dRes) setDrivers(dRes.drivers.map((d: any) => ({ id: d.id, fullName: d.fullName, licenseNumber: d.licenseNumber })))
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
      const res = await fetch('/api/stock/issue', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          partId: formData.partId,
          warehouseId: formData.warehouseId,
          quantity: Number(formData.quantity),
          vehicleId: formData.vehicleId || null,
          driverId: formData.driverId || null,
          movementDate: formData.movementDate || null,
          notes: formData.notes || null,
        }),
      })
      if (!res.ok) {
        const err = await res.json()
        throw new Error(err.error || 'Failed to issue stock')
      }
      toast({ title: 'Stock Issued', description: 'Inventory reduced for vehicle/driver' })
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
          <DialogTitle>Issue Stock to Vehicle</DialogTitle>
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
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="vehicleId">Vehicle</Label>
              <Select value={formData.vehicleId || 'none'} onValueChange={(value) => handleChange('vehicleId', value === 'none' ? '' : value)} disabled={loading}>
                <SelectTrigger><SelectValue placeholder="Select vehicle" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Not selected</SelectItem>
                  {vehicles.map((v) => <SelectItem key={v.id} value={v.id}>{v.vehicleNo} - {v.makeModel}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="driverId">Driver</Label>
              <Select value={formData.driverId || 'none'} onValueChange={(value) => handleChange('driverId', value === 'none' ? '' : value)} disabled={loading}>
                <SelectTrigger><SelectValue placeholder="Select driver" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Not selected</SelectItem>
                  {drivers.map((d) => <SelectItem key={d.id} value={d.id}>{d.fullName} - {d.licenseNumber}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="notes">Notes</Label>
            <Input id="notes" value={formData.notes} onChange={(e) => handleChange('notes', e.target.value)} disabled={loading} />
          </div>
          <div className="flex justify-end gap-2 pt-4">
            <Button type="button" variant="outline" onClick={onClose} disabled={loading}>Cancel</Button>
            <Button type="submit" disabled={loading}>{loading ? 'Issuing...' : 'Issue Stock'}</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
