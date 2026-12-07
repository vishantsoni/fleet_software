'use client'

import { useState, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { DatePicker } from '@/components/ui/date-picker'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { SearchableSelect } from '@/components/ui/searchable-select'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { listVehiclesAction, listDriversAction } from '@/server/actions'
import { listBankAccountsAction } from '@/server/actions/finance'
import { useToast } from '@/components/ui/toast'
import { uploadBill } from '@/lib/upload-bill'

const AXLE_POSITIONS = [
  'FL', 'FR', 'RL', 'RR',
  'FLI', 'FRI', 'RLI', 'RRI',
  'Spare', 'Other'
]

interface VehicleOption {
  id: string
  vehicleNo: string
  makeModel: string
}

interface TyreFormProps {
  tyre?: any
  onClose: () => void
  onSuccess: () => void
}

export function TyreForm({ tyre, onClose, onSuccess }: TyreFormProps) {
  const [loading, setLoading] = useState(false)
  const [vehicles, setVehicles] = useState<VehicleOption[]>([])
  const [drivers, setDrivers] = useState<{ id: string; fullName: string; licenseNumber: string }[]>([])
  const [bankAccounts, setBankAccounts] = useState<{ id: string; bankName: string; accountNumber: string; isActive: boolean }[]>([])
  const { toast } = useToast()

  const [formData, setFormData] = useState({
    vehicleId: tyre?.vehicleId || '',
    driverId: tyre?.driverId || '',
    axlePosition: tyre?.axlePosition || '',
    brand: tyre?.brand || '',
    size: tyre?.size || '',
    tyreNumber: tyre?.tyreNumber || '',
    vendorName: tyre?.vendorName || '',
    bankAccountId: tyre?.bankAccountId || '',
    purchaseDate: tyre?.purchaseDate
      ? new Date(tyre.purchaseDate).toISOString().split('T')[0]
      : new Date().toISOString().split('T')[0],
    purchaseCost: parseFloat(tyre?.purchaseCost) || 0,
    billUrl: tyre?.billUrl || null,
    fittedOdometer: parseInt(tyre?.fittedOdometer) || 0,
    removalOdometer: tyre?.removalOdometer == null ? '' : String(tyre.removalOdometer),
  })

  const [billFile, setBillFile] = useState<File | null>(null)
  const [errors, setErrors] = useState<Record<string, string>>({})

  useEffect(() => {
    if (tyre) {
      setFormData({
        vehicleId: tyre.vehicleId || '',
        driverId: tyre.driverId || '',
        axlePosition: tyre.axlePosition || '',
        brand: tyre.brand || '',
        size: tyre.size || '',
        tyreNumber: tyre.tyreNumber || '',
        vendorName: tyre.vendorName || '',
        bankAccountId: tyre.bankAccountId || '',
        purchaseDate: tyre.purchaseDate
          ? new Date(tyre.purchaseDate).toISOString().split('T')[0]
          : new Date().toISOString().split('T')[0],
        purchaseCost: tyre.purchaseCost || 0,
        billUrl: tyre.billUrl || null,
        fittedOdometer: tyre.fittedOdometer || 0,
        removalOdometer: tyre.removalOdometer == null ? '' : String(tyre.removalOdometer),
      })
    }
  }, [tyre])

  useEffect(() => {
    async function fetchData() {
      try {
        const [vehiclesResult, driversResult] = await Promise.all([
          listVehiclesAction(1, 1000, '', '', 'ACTIVE'),
          listDriversAction(1, 1000, '', 'ACTIVE'),
        ])
        if (vehiclesResult.success && 'vehicles' in vehiclesResult) {
          setVehicles(
            vehiclesResult.vehicles.map((v) => ({
              id: v.id,
              vehicleNo: v.vehicleNo,
              makeModel: v.makeModel,
            }))
          )
        }
        if (driversResult.success && 'drivers' in driversResult) {
          setDrivers(driversResult.drivers)
        }
      } catch {
        // Silently fail - vehicles will be empty
      }
    }
    fetchData()
    listBankAccountsAction(true)
      .then((accounts) => setBankAccounts(accounts))
      .catch(() => {
        // Silently fail - bank list will be empty
      })
  }, [])

  const validateForm = () => {
    const newErrors: Record<string, string> = {}

    if (!formData.vehicleId) newErrors.vehicleId = 'Vehicle is required'
    if (!formData.axlePosition) newErrors.axlePosition = 'Axle position is required'
    if (!formData.brand) newErrors.brand = 'Brand is required'
    if (!formData.size) newErrors.size = 'Size is required'
    if (!formData.purchaseDate) newErrors.purchaseDate = 'Purchase date is required'
    if (formData.purchaseCost <= 0) newErrors.purchaseCost = 'Purchase cost must be greater than 0'
    if (formData.fittedOdometer < 0) newErrors.fittedOdometer = 'Fitted odometer must be 0 or greater'
    if (formData.removalOdometer !== '') {
      const removalOdometer = Number(formData.removalOdometer)
      if (!Number.isInteger(removalOdometer) || removalOdometer <= formData.fittedOdometer) {
        newErrors.removalOdometer = 'Removal KM must be a whole number greater than fitted KM'
      }
    }

    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!validateForm()) {
      toast({
        title: 'Validation Error',
        description: 'Please fill all required fields',
        variant: 'destructive',
      })
      return
    }

    setLoading(true)

    try {
      const billUrl = billFile ? await uploadBill(billFile) : formData.billUrl
      const payload = {
        vehicleId: formData.vehicleId,
        driverId: formData.driverId || null,
        axlePosition: formData.axlePosition,
        brand: formData.brand,
        size: formData.size,
        tyreNumber: formData.tyreNumber || null,
        vendorName: formData.vendorName || null,
        bankAccountId: formData.bankAccountId || null,
        purchaseDate: new Date(formData.purchaseDate).toISOString(),
        purchaseCost: Number(formData.purchaseCost),
        billUrl,
        fittedOdometer: Number(formData.fittedOdometer),
        removalOdometer: formData.removalOdometer === '' ? null : Number(formData.removalOdometer),
      }

      const url = tyre ? `/api/tyres/${tyre.id}` : '/api/tyres'
      const method = tyre ? 'PUT' : 'POST'

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })

      if (!res.ok) {
        const err = await res.json()
        throw new Error(err.error || 'Failed to save tyre')
      }

      toast({ title: tyre ? 'Tyre updated' : 'Tyre fitted', description: 'Successfully saved' })
      onSuccess()
    } catch (err) {
      const message = err instanceof Error ? err.message : 'An error occurred'
      toast({ title: 'Error', description: message, variant: 'destructive' })
    } finally {
      setLoading(false)
    }
  }

  const handleChange = (field: string, value: any) => {
    setFormData((prev) => ({ ...prev, [field]: value }))
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: '' }))
    }
  }

  return (
    <Dialog open={true} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{tyre ? 'Edit Tyre' : 'Fit New Tyre'}</DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="vehicleId">Vehicle *</Label>
              <SearchableSelect
                id="vehicleId"
                value={formData.vehicleId}
                onChange={(value) => handleChange('vehicleId', value)}
                placeholder="Select vehicle"
                searchPlaceholder="Search vehicle..."
                emptyMessage="No vehicles found"
                disabled={loading}
                options={vehicles.map((vehicle) => ({
                  value: vehicle.id,
                  label: vehicle.vehicleNo,
                  hint: vehicle.makeModel,
                }))}
              />
              {errors.vehicleId && <p className="text-sm text-destructive">{errors.vehicleId}</p>}
            </div>

            <div className="space-y-2">
              <Label htmlFor="driverId">Driver (optional)</Label>
              <SearchableSelect
                id="driverId"
                value={formData.driverId || 'none'}
                onChange={(value) => handleChange('driverId', value === 'none' ? '' : value)}
                placeholder="Select driver"
                searchPlaceholder="Search driver..."
                emptyMessage="No drivers found"
                disabled={loading}
                options={[
                  { value: 'none', label: 'Not selected' },
                  ...drivers.map((driver) => ({
                    value: driver.id,
                    label: driver.fullName,
                    hint: driver.licenseNumber,
                  })),
                ]}
              />
              {errors.driverId && <p className="text-sm text-destructive">{errors.driverId}</p>}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="axlePosition">Axle Position *</Label>
              <Select value={formData.axlePosition} onValueChange={(value) => handleChange('axlePosition', value)} disabled={loading}>
                <SelectTrigger>
                  <SelectValue placeholder="Select axle position" />
                </SelectTrigger>
                <SelectContent>
                  {AXLE_POSITIONS.map((position) => (
                    <SelectItem key={position} value={position}>
                      {position}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {errors.axlePosition && <p className="text-sm text-destructive">{errors.axlePosition}</p>}
            </div>
          </div>

           <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
             <div className="space-y-2">
               <Label htmlFor="brand">Brand *</Label>
               <Input
                 id="brand"
                 value={formData.brand}
                 onChange={(e) => handleChange('brand', e.target.value)}
                 disabled={loading}
               />
               {errors.brand && <p className="text-sm text-destructive">{errors.brand}</p>}
             </div>

             <div className="space-y-2">
               <Label htmlFor="size">Size *</Label>
               <Input
                 id="size"
                 value={formData.size}
                 onChange={(e) => handleChange('size', e.target.value)}
                 disabled={loading}
               />
               {errors.size && <p className="text-sm text-destructive">{errors.size}</p>}
             </div>
           </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="tyreNumber">Tyre Number</Label>
                <Input
                  id="tyreNumber"
                  value={formData.tyreNumber}
                  onChange={(e) => handleChange('tyreNumber', e.target.value)}
                  placeholder="e.g. TN-001"
                  disabled={loading}
                />
                {errors.tyreNumber && <p className="text-sm text-destructive">{errors.tyreNumber}</p>}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="vendorName">Vendor Name</Label>
              <Input
                id="vendorName"
                value={formData.vendorName}
                onChange={(e) => handleChange('vendorName', e.target.value)}
                placeholder="e.g. MRF Tyre Dealer"
                disabled={loading}
              />
              {errors.vendorName && <p className="text-sm text-destructive">{errors.vendorName}</p>}
            </div>

            <div className="space-y-2">
              <Label htmlFor="bankAccountId">Bank Account</Label>
              <Select
                value={formData.bankAccountId || 'none'}
                onValueChange={(value) => handleChange('bankAccountId', value === 'none' ? '' : value)}
                disabled={loading}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select bank account" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Not selected</SelectItem>
                  {bankAccounts.map((account) => (
                    <SelectItem key={account.id} value={account.id}>
                      {account.bankName} - {account.accountNumber}{account.isActive ? '' : ' (Inactive)'}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {errors.bankAccountId && <p className="text-sm text-destructive">{errors.bankAccountId}</p>}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label htmlFor="purchaseDate">Purchase Date *</Label>
              <DatePicker
                value={formData.purchaseDate}
                onChange={(value) => handleChange('purchaseDate', value)}
                placeholder="Pick purchase date"
                disabled={loading}
              />
              {errors.purchaseDate && <p className="text-sm text-destructive">{errors.purchaseDate}</p>}
            </div>

            <div className="space-y-2">
              <Label htmlFor="purchaseCost">Purchase Cost (INR) *</Label>
              <Input
                id="purchaseCost"
                type="number"
                step="0.01"
                value={formData.purchaseCost}
                onChange={(e) => handleChange('purchaseCost', parseFloat(e.target.value) || 0)}
                disabled={loading}
              />
              {errors.purchaseCost && <p className="text-sm text-destructive">{errors.purchaseCost}</p>}
            </div>

            <div className="space-y-2">
              <Label htmlFor="fittedOdometer">Fitted Odometer *</Label>
              <Input
                id="fittedOdometer"
                type="number"
                value={formData.fittedOdometer}
                onChange={(e) => handleChange('fittedOdometer', parseInt(e.target.value) || 0)}
                disabled={loading}
              />
              {errors.fittedOdometer && <p className="text-sm text-destructive">{errors.fittedOdometer}</p>}
            </div>

            <div className="space-y-2">
              <Label htmlFor="removalOdometer">Removal KM (optional)</Label>
              <Input
                id="removalOdometer"
                type="number"
                min={formData.fittedOdometer + 1}
                step="1"
                value={formData.removalOdometer}
                onChange={(e) => handleChange('removalOdometer', e.target.value)}
                disabled={loading}
              />
              {errors.removalOdometer && <p className="text-sm text-destructive">{errors.removalOdometer}</p>}
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="billFile">Purchase Bill (optional)</Label>
            <Input
              id="billFile"
              type="file"
              accept=".pdf,.jpeg,.jpg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp"
              onChange={(event) => setBillFile(event.target.files?.[0] || null)}
              disabled={loading}
            />
            <p className="text-sm text-muted-foreground">PDF or image, maximum 10 MB.</p>
            {billFile && <p className="text-sm">{billFile.name}</p>}
            {!billFile && formData.billUrl && (
              <a className="text-sm underline" href={formData.billUrl} target="_blank" rel="noreferrer">View current bill</a>
            )}
          </div>

          <div className="flex justify-end gap-2 pt-4">
            <Button type="button" variant="outline" onClick={onClose} disabled={loading}>
              Cancel
            </Button>
            <Button type="submit" disabled={loading}>
              {loading ? 'Saving...' : tyre ? 'Update Tyre' : 'Fit Tyre'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}