'use client'

import { useState } from 'react'
import { SearchableSelect } from '@/components/ui/searchable-select'

interface VehicleFilterSelectProps {
  name?: string
  defaultValue?: string
  vehicles: { id: string; vehicleNo: string; makeModel?: string }[]
  allLabel?: string
  placeholder?: string
}

export function VehicleFilterSelect({
  name = 'vehicleId',
  defaultValue = '',
  vehicles,
  allLabel = 'All Vehicles',
  placeholder = 'All Vehicles',
}: VehicleFilterSelectProps) {
  const [value, setValue] = useState(defaultValue)

  return (
    <>
      <input type="hidden" name={name} value={value} />
      <SearchableSelect
        value={value}
        onChange={setValue}
        placeholder={placeholder}
        searchPlaceholder="Search vehicle..."
        emptyMessage="No vehicles found"
        options={[
          { value: '', label: allLabel },
          ...vehicles.map((vehicle) => ({
            value: vehicle.id,
            label: vehicle.vehicleNo,
            hint: vehicle.makeModel,
          })),
        ]}
      />
    </>
  )
}