'use client'

import * as React from 'react'
import { DatePicker } from '@/components/ui/date-picker'
import { Input } from '@/components/ui/input'

interface DateTimePickerProps {
  id?: string
  value?: Date | string | null
  onChange?: (value: string | undefined) => void
  disabled?: boolean
}

function getLocalDateTimeParts(value?: Date | string | null) {
  if (!value) return { date: '', time: '' }

  const parsed = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(parsed.getTime())) return { date: '', time: '' }

  const pad = (part: number) => String(part).padStart(2, '0')
  return {
    date: `${parsed.getFullYear()}-${pad(parsed.getMonth() + 1)}-${pad(parsed.getDate())}`,
    time: `${pad(parsed.getHours())}:${pad(parsed.getMinutes())}`,
  }
}

export function DateTimePicker({ id, value, onChange, disabled }: DateTimePickerProps) {
  const initialParts = getLocalDateTimeParts(value)
  const [date, setDate] = React.useState(initialParts.date)
  const [time, setTime] = React.useState(initialParts.time)

  React.useEffect(() => {
    const parts = getLocalDateTimeParts(value)
    setDate(parts.date)
    setTime(parts.time)
  }, [value])

  const updateValue = (nextDate: string, nextTime: string) => {
    onChange?.(nextDate && nextTime ? `${nextDate}T${nextTime}` : undefined)
  }

  return (
    <div className="flex gap-2">
      <DatePicker
        id={id}
        value={date}
        onChange={(nextDate) => {
          setDate(nextDate)
          updateValue(nextDate, time)
        }}
        disabled={disabled}
        className="min-w-0 flex-1"
      />
      <Input
        type="time"
        aria-label="Time"
        value={time}
        onChange={(event) => {
          const nextTime = event.target.value
          setTime(nextTime)
          updateValue(date, nextTime)
        }}
        disabled={disabled}
        className="w-32"
      />
    </div>
  )
}
