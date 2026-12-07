'use client'

import { useState, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { DatePicker } from '@/components/ui/date-picker'
import { SearchableSelect } from '@/components/ui/searchable-select'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { listVehiclesAction, listDriversAction } from '@/server/actions'
import { listBankAccountsAction } from '@/server/actions/finance'
import { useToast } from '@/components/ui/toast'
import { uploadBill } from '@/lib/upload-bill'

interface BatteryFormProps { battery?: any; onClose: () => void; onSuccess: () => void }

export function BatteryForm({ battery, onClose, onSuccess }: BatteryFormProps) {
  const [loading, setLoading] = useState(false)
  const [vehicles, setVehicles] = useState<any[]>([])
  const [drivers, setDrivers] = useState<any[]>([])
  const [bankAccounts, setBankAccounts] = useState<{ id: string; bankName: string; accountNumber: string; isActive: boolean }[]>([])
  const [bankAccountError, setBankAccountError] = useState('')
  const { toast } = useToast()
  const [formData, setFormData] = useState({
    vehicleId: battery?.vehicleId || '',
    driverId: battery?.driverId || '',
    brand: battery?.brand || '',
    vendorName: battery?.vendorName || '',
    bankAccountId: battery?.bankAccountId || '',
    batteryType: battery?.batteryType || '',
    model: battery?.model || '',
    serialNumber: battery?.serialNumber || '',
    purchaseDate: battery?.purchaseDate ? new Date(battery.purchaseDate).toISOString().split('T')[0] : new Date().toISOString().split('T')[0],
    purchaseCost: parseFloat(battery?.purchaseCost) || 0,
    warrantyMonths: parseInt(battery?.warrantyMonths) || 0,
    fittedOdometer: parseInt(battery?.fittedOdometer) || 0,
    billUrl: battery?.billUrl || null,
  })
  const [billFile, setBillFile] = useState<File | null>(null)

  useEffect(() => {
    async function fetchData() {
      try {
        const [vehiclesResult, driversResult] = await Promise.all([
          listVehiclesAction(1, 1000, '', '', 'ACTIVE'),
          listDriversAction(1, 1000, '', 'ACTIVE'),
        ])
        if (vehiclesResult.success && 'vehicles' in vehiclesResult) {
          setVehicles(vehiclesResult.vehicles.map((v: any) => ({ id: v.id, vehicleNo: v.vehicleNo, makeModel: v.makeModel })))
        }
        if (driversResult.success && 'drivers' in driversResult) {
          setDrivers(driversResult.drivers)
        }
      } catch {}
    }
    fetchData()
    listBankAccountsAction(true)
      .then(setBankAccounts)
      .catch((error) => {
        setBankAccountError(error instanceof Error ? error.message : 'Please try again.')
      })
  }, [])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    try {
      const billUrl = billFile ? await uploadBill(billFile) : formData.billUrl
      const url = battery ? `/api/batteries/${battery.id}` : '/api/batteries'
      const method = battery ? 'PUT' : 'POST'
      const res = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...formData, billUrl, driverId: formData.driverId || null }) })
      if (!res.ok) { const err = await res.json(); throw new Error(err.error || 'Failed to save battery') }
      toast({ title: battery ? 'Battery updated' : 'Battery fitted', description: 'Successfully saved' })
      onSuccess()
    } catch (err) {
      toast({ title: 'Error', description: err instanceof Error ? err.message : 'An error occurred', variant: 'destructive' })
    } finally { setLoading(false) }
  }

  const handleChange = (field: string, value: any) => setFormData((prev: any) => ({ ...prev, [field]: value }))

  return (
    <Dialog open={true} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader><DialogTitle>{battery ? 'Edit Battery' : 'Fit New Battery'}</DialogTitle></DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Vehicle *</Label>
              <SearchableSelect
                value={formData.vehicleId}
                onChange={(v) => handleChange('vehicleId', v)}
                placeholder="Select vehicle"
                searchPlaceholder="Search vehicle..."
                emptyMessage="No vehicles found"
                disabled={loading}
                options={vehicles.map((v) => ({
                  value: v.id,
                  label: v.vehicleNo,
                  hint: v.makeModel,
                }))}
              />
            </div>
            <div className="space-y-2">
              <Label>Driver</Label>
              <SearchableSelect
                value={formData.driverId || 'none'}
                onChange={(v) => handleChange('driverId', v === 'none' ? '' : v)}
                placeholder="Select driver"
                searchPlaceholder="Search driver..."
                emptyMessage="No drivers found"
                disabled={loading}
                options={[
                  { value: 'none', label: 'Not selected' },
                  ...drivers.map((d: any) => ({
                    value: d.id,
                    label: d.fullName,
                    hint: d.licenseNumber,
                  })),
                ]}
              />
            </div>
            <div className="space-y-2">
              <Label>Brand *</Label>
              <Input value={formData.brand} onChange={(e) => handleChange('brand', e.target.value)} disabled={loading} />
            </div>
            <div className="space-y-2">
              <Label>Vendor Name</Label>
              <Input value={formData.vendorName} onChange={(e) => handleChange('vendorName', e.target.value)} disabled={loading} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="bankAccountId">Bank Account</Label>
              <Select
                value={formData.bankAccountId || 'none'}
                onValueChange={(value) => handleChange('bankAccountId', value === 'none' ? '' : value)}
                disabled={loading}
              >
                <SelectTrigger id="bankAccountId">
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
              {bankAccountError && <p className="text-sm text-destructive">Bank accounts unavailable: {bankAccountError}</p>}
            </div>
            <div className="space-y-2">
              <Label>Battery Type</Label>
              <Input value={formData.batteryType} onChange={(e) => handleChange('batteryType', e.target.value)} disabled={loading} />
            </div>
            <div className="space-y-2">
              <Label>Model</Label>
              <Input value={formData.model} onChange={(e) => handleChange('model', e.target.value)} disabled={loading} />
            </div>
            <div className="space-y-2">
              <Label>Serial Number</Label>
              <Input value={formData.serialNumber} onChange={(e) => handleChange('serialNumber', e.target.value)} disabled={loading} />
            </div>
            <div className="space-y-2">
              <Label>Purchase Date *</Label>
              <DatePicker value={formData.purchaseDate} onChange={(v) => handleChange('purchaseDate', v)} placeholder="Pick date" disabled={loading} />
            </div>
            <div className="space-y-2">
              <Label>Purchase Cost *</Label>
              <Input type="number" step="0.01" value={formData.purchaseCost} onChange={(e) => handleChange('purchaseCost', parseFloat(e.target.value) || 0)} disabled={loading} />
            </div>
            <div className="space-y-2">
              <Label>Warranty (months)</Label>
              <Input type="number" value={formData.warrantyMonths} onChange={(e) => handleChange('warrantyMonths', parseInt(e.target.value) || 0)} disabled={loading} />
            </div>
            <div className="space-y-2">
              <Label>Fitted Odometer *</Label>
              <Input type="number" value={formData.fittedOdometer} onChange={(e) => handleChange('fittedOdometer', parseInt(e.target.value) || 0)} disabled={loading} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="batteryBillFile">Purchase Bill (optional)</Label>
              <Input
                id="batteryBillFile"
                type="file"
                accept=".pdf,.jpeg,.jpg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp"
                onChange={(e) => setBillFile(e.target.files?.[0] || null)}
                disabled={loading}
              />
              <p className="text-sm text-muted-foreground">PDF or image, maximum 10 MB.</p>
              {billFile && <p className="text-sm">{billFile.name}</p>}
              {!billFile && formData.billUrl && (
                <a className="text-sm underline" href={formData.billUrl} target="_blank" rel="noreferrer">View current bill</a>
              )}
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-4">
            <Button type="button" variant="outline" onClick={onClose} disabled={loading}>Cancel</Button>
            <Button type="submit" disabled={loading}>{loading ? 'Saving...' : battery ? 'Update Battery' : 'Fit Battery'}</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
