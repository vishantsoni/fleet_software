'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import {
  createFuelEntryAction,
  updateFuelEntryAction,
  listVehiclesAction,
  listDriversAction,
  listBankAccountsAction,
  previewFuelMetricsAction,
} from '@/server/actions'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { DatePicker } from '@/components/ui/date-picker'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { SearchableSelect } from '@/components/ui/searchable-select'
import { useToast } from '@/components/ui/toast'

interface FuelFormProps {
  entry?: {
    id: string
    entryDate: string | Date
    vehicleId: string
    driverId?: string | null
    bankAccountId?: string | null
    fuelType: string
    litres: number
    ratePerLitre: number
    totalAmount: number
    odometerReading: number
    kmSinceLastFill: number
    fuelEconomy?: number
  }
  onSuccess?: () => void
}

export function FuelForm({ entry, onSuccess }: FuelFormProps) {
  const router = useRouter()
  const { toast } = useToast()
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [vehicles, setVehicles] = useState<{ id: string; vehicleNo: string; makeModel: string }[]>([])
  const [drivers, setDrivers] = useState<{ id: string; fullName: string; licenseNumber: string }[]>([])
  const [bankAccounts, setBankAccounts] = useState<{ id: string; bankName: string; accountNumber: string; isActive: boolean }[]>([])
  const [calculatedKm, setCalculatedKm] = useState<number | null>(null)
  const [calculatedEconomy, setCalculatedEconomy] = useState<number | null>(null)
  const [hasPreviousFill, setHasPreviousFill] = useState(false)
  const [isCalculating, setIsCalculating] = useState(false)
  const [totalAmountInput, setTotalAmountInput] = useState<string>('')
  const [previewError, setPreviewError] = useState('')

  const [formData, setFormData] = useState({
    entryDate: entry?.entryDate
      ? new Date(entry.entryDate).toISOString().split('T')[0]
      : new Date().toISOString().split('T')[0],
    vehicleId: entry?.vehicleId || '',
    driverId: entry?.driverId || '',
    bankAccountId: entry?.bankAccountId || '',
    fuelType: (entry?.fuelType as 'DIESEL' | 'PETROL' | 'CNG' | 'ELECTRIC') || 'DIESEL',
    litres: entry?.litres || 0,
    ratePerLitre: entry?.ratePerLitre || 0,
    odometerReading: entry?.odometerReading || 0,
  })

  useEffect(() => {
    listVehiclesAction(1, 1000).then((result) => {
      if (result.success && 'vehicles' in result) {
        setVehicles(result.vehicles)
      }
    })
    listDriversAction(1, 1000, undefined, 'ACTIVE').then((result) => {
      if (result.success && 'drivers' in result) {
        setDrivers(result.drivers)
      }
    })
    listBankAccountsAction(true).then((accounts) => {
      setBankAccounts(accounts)
    })
  }, [])

  useEffect(() => {
    if (entry) {
      setFormData({
        entryDate: new Date(entry.entryDate).toISOString().split('T')[0],
        vehicleId: entry.vehicleId,
        driverId: entry.driverId || '',
        bankAccountId: entry.bankAccountId || '',
        fuelType: entry.fuelType as 'DIESEL' | 'PETROL' | 'CNG' | 'ELECTRIC',
        litres: entry.litres,
        ratePerLitre: entry.ratePerLitre,
        odometerReading: entry.odometerReading,
      })
    }
  }, [entry])

  useEffect(() => {
    if (!formData.vehicleId || formData.litres <= 0) {
      setCalculatedKm(null)
      setCalculatedEconomy(null)
      setHasPreviousFill(false)
      setPreviewError('')
      setIsCalculating(false)
      return
    }

    let active = true
    setIsCalculating(true)
    const timeout = setTimeout(async () => {
      try {
        const result = await previewFuelMetricsAction({
          vehicleId: formData.vehicleId,
          entryDate: new Date(formData.entryDate),
          odometerReading: formData.odometerReading,
          litres: formData.litres,
          entryId: entry?.id,
        })

        if (!active) return
        if (result.success) {
          setCalculatedKm(result.data.kmSinceLastFill)
          setCalculatedEconomy(result.data.fuelEconomy)
          setHasPreviousFill(result.data.kmSinceLastFill !== null)
          setPreviewError('')
          setErrors((previous) => {
            const next = { ...previous }
            delete next.odometerReading
            return next
          })
        } else {
          setCalculatedKm(null)
          setCalculatedEconomy(null)
          setHasPreviousFill(false)
          setPreviewError(result.error)
          setErrors((previous) => ({ ...previous, odometerReading: result.error }))
        }
      } catch (error) {
        if (!active) return
        const message = error instanceof Error ? error.message : 'Could not calculate fuel economy.'
        setCalculatedKm(null)
        setCalculatedEconomy(null)
        setHasPreviousFill(false)
        setPreviewError(message)
        setErrors((previous) => ({ ...previous, odometerReading: message }))
      } finally {
        if (active) setIsCalculating(false)
      }
    }, 250)

    return () => {
      active = false
      clearTimeout(timeout)
    }
  }, [entry?.id, formData.entryDate, formData.litres, formData.odometerReading, formData.vehicleId])

  const validate = (): boolean => {
    const newErrors: Record<string, string> = {}
    if (!formData.entryDate) newErrors.entryDate = 'Entry date is required'
    if (!formData.vehicleId) newErrors.vehicleId = 'Vehicle is required'
    if (formData.litres <= 0) newErrors.litres = 'Litres must be greater than 0'
    if (formData.ratePerLitre <= 0) newErrors.ratePerLitre = 'Rate per litre must be greater than 0'
    if (formData.odometerReading < 0) newErrors.odometerReading = 'Odometer reading must be non-negative'
    if (previewError) newErrors.odometerReading = previewError
    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!validate()) return

    setIsSubmitting(true)
    try {
      let result
      const payload = {
        ...formData,
        driverId: formData.driverId || null,
        bankAccountId: formData.bankAccountId || null,
      }
      if (entry) {
        result = await updateFuelEntryAction({ ...payload, id: entry.id })
      } else {
        result = await createFuelEntryAction(payload)
      }

      if (result.success) {
        toast({
          title: entry ? 'Fuel entry updated' : 'Fuel entry created',
          description: `Fuel entry has been ${entry ? 'updated' : 'created'} successfully.`,
        })
        onSuccess?.()
        router.push('/fuel')
        router.refresh()
      } else {
        toast({
          title: 'Error',
          description: result.error,
          variant: 'destructive',
        })
      }
    } catch {
      toast({
        title: 'Error',
        description: 'An unexpected error occurred.',
        variant: 'destructive',
      })
    } finally {
      setIsSubmitting(false)
    }
  }

  const totalAmount = formData.litres * formData.ratePerLitre

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor="entryDate">Entry Date</Label>
          <DatePicker
            value={formData.entryDate}
            onChange={(val) => setFormData({ ...formData, entryDate: val })}
            placeholder="Pick entry date"
            disabled={isSubmitting}
          />
          {errors.entryDate && <p className="text-sm text-red-600">{errors.entryDate}</p>}
        </div>

        <div className="space-y-2">
          <Label htmlFor="vehicleId">Vehicle</Label>
          <SearchableSelect
            id="vehicleId"
            value={formData.vehicleId}
            onChange={(value) => setFormData({ ...formData, vehicleId: value })}
            placeholder="Select vehicle"
            searchPlaceholder="Search vehicle..."
            emptyMessage="No vehicles found"
            options={vehicles.map((v) => ({
              value: v.id,
              label: v.vehicleNo,
              hint: v.makeModel,
            }))}
          />
          {errors.vehicleId && <p className="text-sm text-red-600">{errors.vehicleId}</p>}
        </div>

        <div className="space-y-2">
          <Label htmlFor="driverId">Driver</Label>
          <SearchableSelect
            id="driverId"
            value={formData.driverId || 'none'}
            onChange={(value) => setFormData({ ...formData, driverId: value === 'none' ? '' : value })}
            placeholder="Select driver"
            searchPlaceholder="Search driver..."
            emptyMessage="No drivers found"
            options={[
              { value: 'none', label: 'Not selected' },
              ...drivers.map((d) => ({
                value: d.id,
                label: d.fullName,
                hint: d.licenseNumber,
              })),
            ]}
          />
          {errors.driverId && <p className="text-sm text-red-600">{errors.driverId}</p>}
        </div>

        <div className="space-y-2">
          <Label htmlFor="bankAccountId">Bank Account</Label>
          <Select
            value={formData.bankAccountId || 'none'}
            onValueChange={(value) => setFormData({ ...formData, bankAccountId: value === 'none' ? '' : value })}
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
          {errors.bankAccountId && <p className="text-sm text-red-600">{errors.bankAccountId}</p>}
        </div>

        <div className="space-y-2">
          <Label htmlFor="fuelType">Fuel Type</Label>
          <Select
            value={formData.fuelType}
            onValueChange={(value: 'DIESEL' | 'PETROL' | 'CNG' | 'ELECTRIC') => setFormData({ ...formData, fuelType: value })}
          >
            <SelectTrigger>
              <SelectValue placeholder="Select fuel type" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="DIESEL">Diesel</SelectItem>
              <SelectItem value="PETROL">Petrol</SelectItem>
              <SelectItem value="CNG">CNG</SelectItem>
              <SelectItem value="ELECTRIC">Electric</SelectItem>
            </SelectContent>
          </Select>
          {errors.fuelType && <p className="text-sm text-red-600">{errors.fuelType}</p>}
        </div>

        <div className="space-y-2">
          <Label htmlFor="litres">Litres</Label>
          <Input
            id="litres"
            type="number"
            step="0.001"
            min="0.001"
            value={formData.litres}
            onChange={(e) => setFormData({ ...formData, litres: parseFloat((parseFloat(e.target.value) || 0).toFixed(3)) })}
          />
          {errors.litres && <p className="text-sm text-red-600">{errors.litres}</p>}
        </div>

        <div className="space-y-2">
          <Label htmlFor="ratePerLitre">Rate per Litre (₹)</Label>
          <Input
            id="ratePerLitre"
            type="number"
            step="0.001"
            min="0.001"
            value={formData.ratePerLitre}
            onChange={(e) => setFormData({ ...formData, ratePerLitre: parseFloat((parseFloat(e.target.value) || 0).toFixed(3)) })}
          />
          {errors.ratePerLitre && <p className="text-sm text-red-600">{errors.ratePerLitre}</p>}
        </div>

        <div className="space-y-2">
          <Label htmlFor="totalAmount">Total Amount (₹)</Label>
          <Input
            id="totalAmount"
            type="number"
            step="0.001"
            min="0"
            value={totalAmountInput}
            onChange={(e) => {
              setTotalAmountInput(e.target.value)
              const amount = parseFloat(e.target.value) || 0
              if (formData.ratePerLitre > 0) {
                setFormData({ ...formData, litres: parseFloat((amount / formData.ratePerLitre).toFixed(3)) })
              }
            }}
          />
          {errors.litres && <p className="text-sm text-red-600">{errors.litres}</p>}
        </div>

        <div className="space-y-2">
          <Label htmlFor="odometerReading">Odometer Reading (km)</Label>
          <Input
            id="odometerReading"
            type="number"
            min="0"
            value={formData.odometerReading}
            onChange={(e) => setFormData({ ...formData, odometerReading: parseInt(e.target.value) || 0 })}
          />
          {errors.odometerReading && <p className="text-sm text-red-600">{errors.odometerReading}</p>}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 p-4 bg-gray-50 rounded-lg">
        <div className="space-y-2">
          <Label>KM Since Last Fill</Label>
          <div className="text-2xl font-bold text-primary">
            {isCalculating
              ? 'Calculating...'
              : calculatedKm !== null
                ? calculatedKm.toFixed(3)
                : 'No previous fuel fill'}
          </div>
        </div>
        <div className="space-y-2">
          <Label>Fuel Economy (km/L)</Label>
          <div className="text-2xl font-bold text-primary">
            {isCalculating
              ? 'Calculating...'
              : calculatedEconomy !== null
                ? calculatedEconomy.toFixed(3)
                : hasPreviousFill
                  ? 'N/A'
                  : 'Available after next fill'}
          </div>
        </div>
      </div>

      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={() => router.back()}>
          Cancel
        </Button>
        <Button type="submit" disabled={isSubmitting || isCalculating}>
          {isSubmitting ? 'Saving...' : entry ? 'Update Fuel Entry' : 'Create Fuel Entry'}
        </Button>
      </div>
    </form>
  )
}

