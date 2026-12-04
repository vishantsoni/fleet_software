'use client'

import * as React from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'

function formatDateKey(date: Date): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function parseDateValue(value: string): Date {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  if (match) {
    return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
  }
  return new Date(value)
}

interface DatePickerProps {
  id?: string
  name?: string
  value?: string
  onChange?: (value: string) => void
  placeholder?: string
  disabled?: boolean
  required?: boolean
  className?: string
  min?: string
  max?: string
}

export function DatePicker({
  id,
  name,
  value,
  onChange,
  placeholder = 'Pick a date',
  disabled,
  required,
  className,
  min,
  max,
}: DatePickerProps) {
  const [open, setOpen] = React.useState(false)
  const [viewDate, setViewDate] = React.useState(() => {
    if (value) {
      const d = parseDateValue(value)
      return isNaN(d.getTime()) ? new Date() : d
    }
    return new Date()
  })
  const [selected, setSelected] = React.useState<string | null>(value || null)
  const wrapperRef = React.useRef<HTMLDivElement>(null)
  const triggerRef = React.useRef<HTMLButtonElement>(null)

  React.useEffect(() => {
    if (value !== undefined) {
      setSelected(value || null)
      if (!value) return
      const d = parseDateValue(value)
      if (!isNaN(d.getTime())) setViewDate(d)
    }
  }, [value])

  React.useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target as Node)) {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  const year = viewDate.getFullYear()
  const month = viewDate.getMonth()
  const currentYear = new Date().getFullYear()
  const yearBounds = [year, currentYear - 100, currentYear + 50]
  for (const bound of [min, max]) {
    if (!bound) continue
    const date = parseDateValue(bound)
    if (!isNaN(date.getTime())) yearBounds.push(date.getFullYear())
  }
  const firstYear = Math.min(...yearBounds)
  const lastYear = Math.max(...yearBounds)
  const years = Array.from(
    { length: lastYear - firstYear + 1 },
    (_, index) => firstYear + index
  )
  const daysInMonth = new Date(year, month + 1, 0).getDate()
  const firstDay = new Date(year, month, 1).getDay()

  const days: (number | null)[] = []
  for (let i = 0; i < firstDay; i++) days.push(null)
  for (let d = 1; d <= daysInMonth; d++) days.push(d)

  const handleSelect = (day: number) => {
    const date = new Date(year, month, day)
    const formatted = formatDateKey(date)
    setSelected(formatted)
    onChange?.(formatted)
    setOpen(false)
  }

  const handleToday = () => {
    const today = new Date()
    setViewDate(today)
    const formatted = formatDateKey(today)
    setSelected(formatted)
    onChange?.(formatted)
    setOpen(false)
  }

  const handleClear = () => {
    setSelected(null)
    onChange?.('')
    setOpen(false)
  }

  const weekdayNames = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa']

  const isDisabled = (day: number) => {
    const date = new Date(year, month, day)
    const formatted = formatDateKey(date)
    if (min && formatted < min) return true
    if (max && formatted > max) return true
    return false
  }

  const isSelected = (day: number) => {
    if (!selected) return false
    const date = new Date(year, month, day)
    return formatDateKey(date) === selected
  }

  return (
    <div ref={wrapperRef} className={cn('relative', className)}>
      <Button
        ref={triggerRef}
        id={id}
        type="button"
        variant="outline"
        className={cn(
          'w-full justify-start text-left font-normal h-10 px-3 py-2 text-sm',
          !selected && 'text-muted-foreground'
        )}
        disabled={disabled}
        aria-required={required}
        onClick={() => setOpen(!open)}
      >
        {selected ? (
          <span>{parseDateValue(selected).toLocaleDateString('en-GB')}</span>
        ) : (
          <span>{placeholder}</span>
        )}
      </Button>
      {(name || required) && (
        <input
          type="text"
          name={name}
          value={selected || ''}
          onChange={() => {}}
          required={required}
          disabled={disabled}
          aria-hidden="true"
          tabIndex={-1}
          autoComplete="off"
          className="pointer-events-none absolute h-px w-px overflow-hidden opacity-0"
          onInvalid={(event) => {
            event.preventDefault()
            setOpen(true)
            triggerRef.current?.focus()
          }}
        />
      )}

      {open && (
        <div className="absolute z-50 mt-1 w-72 rounded-md border bg-popover p-3 shadow-lg">
          <div className="mb-2 flex items-center justify-between gap-1">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-7 w-7"
              onClick={() => setViewDate(new Date(year, month - 1, 1))}
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <div className="flex min-w-0 flex-1 items-center gap-1">
              <select
                aria-label="Month"
                value={month}
                onChange={(event) => setViewDate(new Date(year, Number(event.target.value), 1))}
                className="h-8 min-w-0 flex-1 rounded-md border bg-background px-2 text-sm"
              >
                {Array.from({ length: 12 }, (_, monthIndex) => (
                  <option key={monthIndex} value={monthIndex}>
                    {new Date(2020, monthIndex, 1).toLocaleString('default', { month: 'long' })}
                  </option>
                ))}
              </select>
              <select
                aria-label="Year"
                value={year}
                onChange={(event) => setViewDate(new Date(Number(event.target.value), month, 1))}
                className="h-8 w-[78px] rounded-md border bg-background px-2 text-sm"
              >
                {years.map((optionYear) => (
                  <option key={optionYear} value={optionYear}>
                    {optionYear}
                  </option>
                ))}
              </select>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-7 w-7"
              onClick={() => setViewDate(new Date(year, month + 1, 1))}
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center text-xs">
            {weekdayNames.map((wd) => (
              <div key={wd} className="text-muted-foreground py-1">
                {wd}
              </div>
            ))}
            {days.map((day, idx) =>
              day === null ? (
                <div key={`empty-${idx}`} />
              ) : (
                <Button
                  key={day}
                  type="button"
                  variant={isSelected(day) ? 'default' : 'ghost'}
                  size="icon"
                  className={cn(
                    'h-8 w-8 p-0 text-xs',
                    isDisabled(day) && 'opacity-40 cursor-not-allowed'
                  )}
                  disabled={isDisabled(day)}
                  onClick={() => handleSelect(day)}
                >
                  {day}
                </Button>
              )
            )}
          </div>

          <div className="flex items-center justify-between mt-3 pt-3 border-t">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleToday}
            >
              Today
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleClear}
            >
              Clear
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}