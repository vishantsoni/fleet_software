'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { useToast } from '@/components/ui/toast'

const UNITS = ['NOS', 'KG', 'LTR', 'PCS', 'SET']

interface PartFormProps {
  part?: any
  onClose: () => void
  onSuccess: () => void
}

export function PartForm({ part, onClose, onSuccess }: PartFormProps) {
  const [loading, setLoading] = useState(false)
  const { toast } = useToast()

  const [formData, setFormData] = useState({
    partNo: part?.partNo || '',
    name: part?.name || '',
    description: part?.description || '',
    category: part?.category || '',
    unit: part?.unit || 'NOS',
    minStockLevel: parseFloat(part?.minStockLevel) || 0,
    reorderLevel: parseFloat(part?.reorderLevel) || 0,
    defaultCost: parseFloat(part?.defaultCost) || 0,
    vendorName: part?.vendorName || '',
    isActive: part?.isActive ?? true,
  })

  const [errors, setErrors] = useState<Record<string, string>>({})

  const validateForm = () => {
    const newErrors: Record<string, string> = {}
    if (!formData.partNo.trim()) newErrors.partNo = 'Part number is required'
    if (!formData.name.trim()) newErrors.name = 'Part name is required'
    if (formData.minStockLevel < 0) newErrors.minStockLevel = 'Min stock level must be 0 or greater'
    if (formData.reorderLevel < 0) newErrors.reorderLevel = 'Reorder level must be 0 or greater'
    if (formData.defaultCost < 0) newErrors.defaultCost = 'Default cost must be 0 or greater'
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
      const url = part ? `/api/parts/${part.id}` : '/api/parts'
      const method = part ? 'PUT' : 'POST'
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          partNo: formData.partNo,
          name: formData.name,
          description: formData.description || null,
          category: formData.category || null,
          unit: formData.unit,
          minStockLevel: Number(formData.minStockLevel),
          reorderLevel: Number(formData.reorderLevel),
          defaultCost: Number(formData.defaultCost),
          vendorName: formData.vendorName || null,
          isActive: formData.isActive,
        }),
      })
      if (!res.ok) {
        const err = await res.json()
        throw new Error(err.error || 'Failed to save part')
      }
      toast({ title: part ? 'Part updated' : 'Part created', description: 'Successfully saved' })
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
    <Dialog open={true} onOpenChange={onClose}>
      <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{part ? 'Edit Part' : 'New Part'}</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="partNo">Part Number *</Label>
              <Input id="partNo" value={formData.partNo} onChange={(e) => handleChange('partNo', e.target.value.toUpperCase())} disabled={loading} />
              {errors.partNo && <p className="text-sm text-destructive">{errors.partNo}</p>}
            </div>
            <div className="space-y-2">
              <Label htmlFor="name">Part Name *</Label>
              <Input id="name" value={formData.name} onChange={(e) => handleChange('name', e.target.value)} disabled={loading} />
              {errors.name && <p className="text-sm text-destructive">{errors.name}</p>}
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="description">Description</Label>
            <Input id="description" value={formData.description} onChange={(e) => handleChange('description', e.target.value)} disabled={loading} />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="category">Category</Label>
              <Input id="category" value={formData.category} placeholder="e.g. Engine, Brake, Filter" onChange={(e) => handleChange('category', e.target.value)} disabled={loading} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="unit">Unit *</Label>
              <Select value={formData.unit} onValueChange={(value) => handleChange('unit', value)} disabled={loading}>
                <SelectTrigger><SelectValue placeholder="Select unit" /></SelectTrigger>
                <SelectContent>{UNITS.map((u) => <SelectItem key={u} value={u}>{u}</SelectItem>)}</SelectContent>
              </Select>
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label htmlFor="minStockLevel">Min Stock Level</Label>
              <Input id="minStockLevel" type="number" step="0.01" value={formData.minStockLevel} onChange={(e) => handleChange('minStockLevel', parseFloat(e.target.value) || 0)} disabled={loading} />
              {errors.minStockLevel && <p className="text-sm text-destructive">{errors.minStockLevel}</p>}
            </div>
            <div className="space-y-2">
              <Label htmlFor="reorderLevel">Reorder Level</Label>
              <Input id="reorderLevel" type="number" step="0.01" value={formData.reorderLevel} onChange={(e) => handleChange('reorderLevel', parseFloat(e.target.value) || 0)} disabled={loading} />
              {errors.reorderLevel && <p className="text-sm text-destructive">{errors.reorderLevel}</p>}
            </div>
            <div className="space-y-2">
              <Label htmlFor="defaultCost">Default Cost (INR)</Label>
              <Input id="defaultCost" type="number" step="0.01" value={formData.defaultCost} onChange={(e) => handleChange('defaultCost', parseFloat(e.target.value) || 0)} disabled={loading} />
              {errors.defaultCost && <p className="text-sm text-destructive">{errors.defaultCost}</p>}
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="vendorName">Vendor Name</Label>
            <Input id="vendorName" value={formData.vendorName} placeholder="e.g. ABC Spares" onChange={(e) => handleChange('vendorName', e.target.value)} disabled={loading} />
          </div>
          <div className="space-y-2">
            <label className="flex items-center gap-2">
              <input id="isActive" type="checkbox" checked={formData.isActive} onChange={(e) => handleChange('isActive', e.target.checked)} disabled={loading} />
              <span>Active</span>
            </label>
          </div>
          <div className="flex justify-end gap-2 pt-4">
            <Button type="button" variant="outline" onClick={onClose} disabled={loading}>Cancel</Button>
            <Button type="submit" disabled={loading}>{loading ? 'Saving...' : part ? 'Update Part' : 'Create Part'}</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
