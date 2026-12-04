'use client'

import { useState, useEffect } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { CreateTripSchema } from '@/server/utils/validators'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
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
import { DatePicker } from '@/components/ui/date-picker'
import { DateTimePicker } from '@/components/ui/date-time-picker'
import { createTrip, listTripVehiclesAction, updateTrip } from '@/server/actions/trips'
import { listDriversAction } from '@/server/actions/drivers'
import { listBankAccountsAction } from '@/server/actions/finance'

interface TripFormProps {
  trip?: any
  onClose: () => void
  onSuccess: () => void
}

export function TripForm({ trip, onClose, onSuccess }: TripFormProps) {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [vehicles, setVehicles] = useState<{ id: string; vehicleNo: string; makeModel: string; status: string }[]>([])
  const [drivers, setDrivers] = useState<{ id: string; fullName: string; licenseNumber: string; status: string }[]>([])
  const [bankAccounts, setBankAccounts] = useState<{ id: string; bankName: string; accountNumber: string; isActive: boolean }[]>([])
  const [canReadBankAccounts, setCanReadBankAccounts] = useState(false)
  const [tripDate, setTripDate] = useState<string>(
    trip?.tripDate
      ? new Date(trip.tripDate).toISOString().split('T')[0]
      : new Date().toISOString().split('T')[0]
  )

  const {
    control,
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
    reset,
  } = useForm({
    resolver: zodResolver(CreateTripSchema.omit({ tripDate: true })),
    defaultValues: trip
      ? {
          tripType: trip.tripType,
          vehicleId: trip.vehicleId,
          driverId: trip.driverId,
          bankAccountId: trip.bankAccountId || null,
          partyName: trip.partyName || '',
          podStatus: trip.podStatus || 'PENDING',
          socketNo: trip.socketNo || '',
          origin: trip.origin,
          destination: trip.destination,
          totalKm: trip.totalKm,
          revenue: trip.revenue,
          advance: trip.advance ?? 0,
          commissionDeduct: trip.commissionDeduct ?? 0,
          narration: trip.narration || '',
          assignedBy: trip.assignedBy || '',
          rentalDays: trip.rentalDays,
          includedKm: trip.includedKm,
          baseAmount: trip.baseAmount,
          perKmRate: trip.perKmRate,
          startOdometer: trip.startOdometer,
          endOdometer: trip.endOdometer,
          startDateTime: trip.startDateTime ? new Date(trip.startDateTime) : undefined,
          endDateTime: trip.endDateTime ? new Date(trip.endDateTime) : undefined,
        }
      : {
          tripType: 'POINT_TO_POINT',
          vehicleId: '',
          driverId: '',
          bankAccountId: null,
          partyName: '',
          podStatus: 'PENDING',
          socketNo: '',
          origin: '',
          destination: '',
          totalKm: 0,
          revenue: 0,
          advance: 0,
          commissionDeduct: 0,
          narration: '',
          assignedBy: '',
          rentalDays: undefined,
          includedKm: undefined,
          baseAmount: undefined,
          perKmRate: undefined,
          startOdometer: undefined,
          endOdometer: undefined,
          startDateTime: undefined,
          endDateTime: undefined,
        },
  })

  const tripType = watch('tripType')
  const totalKm = Number(watch('totalKm') || 0)
  const effectiveRevenue = tripType === 'PACKAGE'
    ? Number(watch('baseAmount') || 0) +
      Math.max(0, totalKm - Number(watch('includedKm') || 0)) * Number(watch('perKmRate') || 0)
    : Number(watch('revenue') || 0)
  const tripBalance =
    effectiveRevenue - Number(watch('advance') || 0) - Number(watch('commissionDeduct') || 0)

  useEffect(() => {
    if (trip) {
      reset({
        tripType: trip.tripType,
        vehicleId: trip.vehicleId,
        driverId: trip.driverId,
        bankAccountId: trip.bankAccountId || null,
        partyName: trip.partyName || '',
        podStatus: trip.podStatus || 'PENDING',
        socketNo: trip.socketNo || '',
        origin: trip.origin,
        destination: trip.destination,
        totalKm: trip.totalKm,
        revenue: trip.revenue,
        advance: trip.advance ?? 0,
        commissionDeduct: trip.commissionDeduct ?? 0,
        narration: trip.narration || '',
        rentalDays: trip.rentalDays ?? undefined,
        includedKm: trip.includedKm ?? undefined,
        baseAmount: trip.baseAmount ?? undefined,
        perKmRate: trip.perKmRate ?? undefined,
        startOdometer: trip.startOdometer ?? undefined,
        endOdometer: trip.endOdometer ?? undefined,
        startDateTime: trip.startDateTime ? new Date(trip.startDateTime) : undefined,
        endDateTime: trip.endDateTime ? new Date(trip.endDateTime) : undefined,
      })
      setTripDate(new Date(trip.tripDate).toISOString().split('T')[0])
    }
  }, [trip, reset])

  useEffect(() => {
    const fetchOptions = async () => {
      try {
        const [vehiclesRes, driversRes, bankAccountsRes] = await Promise.all([
          listTripVehiclesAction(),
          listDriversAction(1, 100, undefined, 'ACTIVE'),
          listBankAccountsAction(true)
            .then((accounts) => ({ accounts, error: null }))
            .catch((error: unknown) => ({ accounts: [], error })),
        ])

        if (vehiclesRes.success && Array.isArray(vehiclesRes.vehicles)) {
          const vehicleOptions = vehiclesRes.vehicles.map(({ id, vehicleNo, makeModel, status }) => ({
            id,
            vehicleNo,
            makeModel,
            status,
          }))
          if (
            trip?.vehicle &&
            !vehicleOptions.some((vehicle) => vehicle.id === trip.vehicleId)
          ) {
            vehicleOptions.push({
              id: trip.vehicleId,
              vehicleNo: trip.vehicle.vehicleNo,
              makeModel: trip.vehicle.makeModel,
              status: trip.vehicle.status,
            })
          }
          setVehicles(vehicleOptions)
        } else {
          setError(vehiclesRes.error || 'Could not load vehicle options')
        }

        if (driversRes.success) {
          setDrivers((driversRes as any).drivers || (driversRes as any).data?.drivers || [])
        } else {
          setError(driversRes.error || 'Could not load driver options')
        }

        if (bankAccountsRes.error) {
          console.error('Could not load trip bank account options', bankAccountsRes.error)
          setCanReadBankAccounts(false)
        } else {
          const accountOptions = bankAccountsRes.accounts.filter((account) => account.isActive)
          if (trip?.bankAccount && !accountOptions.some((account) => account.id === trip.bankAccountId)) {
            accountOptions.push({ ...trip.bankAccount, isActive: false })
          }
          setBankAccounts(accountOptions)
          setCanReadBankAccounts(true)
        }
      } catch (err) {
        console.error('Failed to fetch trip form options:', err)
      }
    }
    fetchOptions()
  }, [trip])

  const onSubmit = async (data: any) => {
    setLoading(true)
    setError('')

    try {
      const payload = {
        ...data,
        tripDate: new Date(tripDate),
        totalKm: Number(data.totalKm),
        revenue: Number(data.revenue),
        advance: Number(data.advance ?? 0),
        commissionDeduct: Number(data.commissionDeduct ?? 0),
      }

      let result
      if (trip) {
        result = await updateTrip(trip.id, payload)
      } else {
        result = await createTrip(payload)
      }

      if (!result.success) {
        throw new Error(result.error || 'Failed to save trip')
      }

      onSuccess()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred')
    } finally {
      setLoading(false)
    }
  }

  const formContent = (
    <form onSubmit={handleSubmit(onSubmit, (validationErrors) => console.log(validationErrors))} className="space-y-4">
      {error && (
        <div className="p-3 text-sm text-destructive bg-destructive/10 rounded-md">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor="vehicleId">Vehicle ID</Label>
          <SearchableSelect
            id="vehicleId"
            value={watch('vehicleId')}
            onChange={(value) => {
              setValue('vehicleId', value, { shouldValidate: true })
            }}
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
          {errors.vehicleId && (
            <p className="text-sm text-destructive">{errors.vehicleId.message as string}</p>
          )}
        </div>

        <div className="space-y-2">
          <Label htmlFor="driverId">Driver ID</Label>
          <SearchableSelect
            id="driverId"
            value={watch('driverId')}
            onChange={(value) => {
              setValue('driverId', value, { shouldValidate: true })
            }}
            placeholder="Select driver"
            searchPlaceholder="Search driver..."
            emptyMessage="No drivers found"
            disabled={loading}
            options={drivers.map((driver) => ({
              value: driver.id,
              label: driver.fullName,
              hint: driver.licenseNumber,
            }))}
          />
          {errors.driverId && (
            <p className="text-sm text-destructive">{errors.driverId.message as string}</p>
          )}
        </div>

        <div className="space-y-2">
          <Label htmlFor="advance">Advance (INR)</Label>
          <Input
            id="advance"
            type="number"
            min="0"
            step="0.01"
            {...register('advance', { valueAsNumber: true })}
            disabled={loading}
          />
          {errors.advance && (
            <p className="text-sm text-destructive">{errors.advance.message as string}</p>
          )}
        </div>

        {canReadBankAccounts && (
          <div className="space-y-2">
            <Label htmlFor="bankAccountId">Payment received in</Label>
            <Select
              value={watch('bankAccountId') || 'none'}
              onValueChange={(value) => setValue('bankAccountId', value === 'none' ? null : value, { shouldValidate: true })}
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
          </div>
        )}

        <div className="space-y-2">
          <Label htmlFor="commissionDeduct">Commission deduct (INR)</Label>
          <Input
            id="commissionDeduct"
            type="number"
            min="0"
            step="0.01"
            {...register('commissionDeduct', { valueAsNumber: true })}
            disabled={loading}
          />
          {errors.commissionDeduct && (
            <p className="text-sm text-destructive">{errors.commissionDeduct.message as string}</p>
          )}
        </div>

        <div className="space-y-2">
          <Label htmlFor="balance">Balance (INR)</Label>
          <Input id="balance" value={tripBalance.toFixed(2)} readOnly />
          <p className="text-xs text-muted-foreground">
            Revenue − advance − commission deduct
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor="partyName">Party Name</Label>
          <Input
            id="partyName"
            {...register('partyName')}
            maxLength={200}
            disabled={loading}
          />
          {errors.partyName && (
            <p className="text-sm text-destructive">{errors.partyName.message as string}</p>
          )}
        </div>

        <div className="space-y-2">
          <Label htmlFor="socketNo">Docket No</Label>
          <Input
            id="socketNo"
            {...register('socketNo')}
            maxLength={100}
            disabled={loading}
          />
          {errors.socketNo && (
            <p className="text-sm text-destructive">{errors.socketNo.message as string}</p>
          )}
        </div>

        <div className="space-y-2">
          <Label htmlFor="assignedBy">Assigned By</Label>
          <Input
            id="assignedBy"
            {...register('assignedBy')}
            maxLength={100}
            disabled={loading}
          />
          {errors.assignedBy && (
            <p className="text-sm text-destructive">{errors.assignedBy.message as string}</p>
          )}
        </div>

        <div className="space-y-2">
          <Label htmlFor="podStatus">POD Status</Label>
          <Select
            value={watch('podStatus') || 'PENDING'}
            onValueChange={(value: 'PENDING' | 'SENT' | 'RECEIVED') =>
              setValue('podStatus', value, { shouldValidate: true })
            }
            disabled={loading}
          >
            <SelectTrigger id="podStatus">
              <SelectValue placeholder="Select POD status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="PENDING">Pending</SelectItem>
              <SelectItem value="SENT">Sent</SelectItem>
              <SelectItem value="RECEIVED">Received</SelectItem>
            </SelectContent>
          </Select>
          {errors.podStatus && (
            <p className="text-sm text-destructive">{errors.podStatus.message as string}</p>
          )}
        </div>

        <div className="space-y-2">
          <Label htmlFor="origin">Origin</Label>
          <Input
            id="origin"
            {...register('origin')}
            disabled={loading}
          />
          {errors.origin && (
            <p className="text-sm text-destructive">{errors.origin.message as string}</p>
          )}
        </div>

        <div className="space-y-2">
          <Label htmlFor="destination">Destination</Label>
          <Input
            id="destination"
            {...register('destination')}
            disabled={loading}
          />
          {errors.destination && (
            <p className="text-sm text-destructive">{errors.destination.message as string}</p>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor="tripDate">Trip Date</Label>
          <DatePicker
            value={tripDate}
            onChange={setTripDate}
            placeholder="Pick trip date"
            max={new Date().toISOString().split('T')[0]}
            disabled={loading}
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="totalKm">Total KM</Label>
          <Input
            id="totalKm"
            type="number"
            step="0.01"
            {...register('totalKm', { valueAsNumber: true })}
            disabled={loading}
          />
          {errors.totalKm && (
            <p className="text-sm text-destructive">{errors.totalKm.message as string}</p>
          )}
        </div>

        <div className="space-y-2">
          <Label htmlFor="revenue">Revenue (INR)</Label>
          <Input
            id="revenue"
            type="number"
            step="0.01"
            {...register('revenue', { valueAsNumber: true })}
            disabled={loading}
          />
          {errors.revenue && (
            <p className="text-sm text-destructive">{errors.revenue.message as string}</p>
          )}
        </div>
      </div>

      {/* Package / Rental Mode */}
      <div className="space-y-2">
        <Label htmlFor="tripType">Trip Type</Label>
        <Select
          value={watch('tripType') as 'POINT_TO_POINT' | 'PACKAGE' | undefined}
          onValueChange={(value) => {
            setValue('tripType', value as 'POINT_TO_POINT' | 'PACKAGE', { shouldValidate: true })
          }}
          disabled={loading}
        >
          <SelectTrigger>
            <SelectValue placeholder="Select trip type" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem key="POINT_TO_POINT" value="POINT_TO_POINT">
              Point to Point
            </SelectItem>
            <SelectItem key="PACKAGE" value="PACKAGE">
              Package / Rental
            </SelectItem>
          </SelectContent>
        </Select>
      </div>

      {tripType === 'PACKAGE' && (
        <fieldset className="border p-4 rounded-lg bg-muted/50">
          <legend className="text-sm font-semibold px-2">Package / Rental Details</legend>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="rentalDays">Rental Days</Label>
              <Input
                id="rentalDays"
                type="number"
                step="1"
                {...register('rentalDays', { valueAsNumber: true })}
                disabled={loading}
              />
              {errors.rentalDays && (
                <p className="text-sm text-destructive">{errors.rentalDays.message as string}</p>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="includedKm">Included KM</Label>
              <Input
                id="includedKm"
                type="number"
                step="0.01"
                {...register('includedKm', { valueAsNumber: true })}
                disabled={loading}
              />
              {errors.includedKm && (
                <p className="text-sm text-destructive">{errors.includedKm.message as string}</p>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="baseAmount">Base Amount (INR)</Label>
              <Input
                id="baseAmount"
                type="number"
                step="0.01"
                {...register('baseAmount', { valueAsNumber: true })}
                disabled={loading}
              />
              {errors.baseAmount && (
                <p className="text-sm text-destructive">{errors.baseAmount.message as string}</p>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="perKmRate">Per KM Rate (INR)</Label>
              <Input
                id="perKmRate"
                type="number"
                step="0.01"
                {...register('perKmRate', { valueAsNumber: true })}
                disabled={loading}
              />
              {errors.perKmRate && (
                <p className="text-sm text-destructive">{errors.perKmRate.message as string}</p>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="startOdometer">Start Odometer</Label>
              <Input
                id="startOdometer"
                type="number"
                step="1"
                {...register('startOdometer', { valueAsNumber: true })}
                disabled={loading}
              />
              {errors.startOdometer && (
                <p className="text-sm text-destructive">{errors.startOdometer.message as string}</p>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="endOdometer">End Odometer</Label>
              <Input
                id="endOdometer"
                type="number"
                step="1"
                {...register('endOdometer', { valueAsNumber: true })}
                disabled={loading}
              />
              {errors.endOdometer && (
                <p className="text-sm text-destructive">{errors.endOdometer.message as string}</p>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="startDateTime">Start Date Time</Label>
              <Controller
                name="startDateTime"
                control={control}
                render={({ field }) => (
                  <DateTimePicker
                    id="startDateTime"
                    value={field.value}
                    onChange={field.onChange}
                    disabled={loading}
                  />
                )}
              />
              {errors.startDateTime && (
                <p className="text-sm text-destructive">{errors.startDateTime.message as string}</p>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="endDateTime">End Date Time</Label>
              <Controller
                name="endDateTime"
                control={control}
                render={({ field }) => (
                  <DateTimePicker
                    id="endDateTime"
                    value={field.value}
                    onChange={field.onChange}
                    disabled={loading}
                  />
                )}
              />
              {errors.endDateTime && (
                <p className="text-sm text-destructive">{errors.endDateTime.message as string}</p>
              )}
            </div>
          </div>
        </fieldset>
      )}

      <div className="space-y-2">
        <Label htmlFor="narration">Narration</Label>
        <textarea
          id="narration"
          {...register('narration')}
          maxLength={1000}
          rows={3}
          disabled={loading}
          className="flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
        />
        {errors.narration && (
          <p className="text-sm text-destructive">{errors.narration.message as string}</p>
        )}
      </div>

      <div className="flex justify-end gap-2 pt-4">
        <Button type="button" variant="outline" onClick={onClose} disabled={loading}>
          Cancel
        </Button>
        <Button type="submit" disabled={loading}>
          {loading ? 'Saving...' : trip ? 'Update Trip' : 'Create Trip'}
        </Button>
      </div>
    </form>
  )

  if (trip) {
    return (
      <Dialog open={!!trip} onOpenChange={onClose}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Edit Trip</DialogTitle>
          </DialogHeader>
          {formContent}
        </DialogContent>
      </Dialog>
    )
  }

  return formContent
}