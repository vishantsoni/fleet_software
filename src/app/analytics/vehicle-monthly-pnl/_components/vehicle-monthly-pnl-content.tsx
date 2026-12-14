'use client'

import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { PnLEntryCategory, VehicleMonthlyPnL, VehiclePnLEntry } from '@/types/analytics'
import { formatCurrency, formatDate } from '@/server/utils/formatters'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { DatePicker } from '@/components/ui/date-picker'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { SearchableSelect } from '@/components/ui/searchable-select'
import {
  ArrowLeft,
  ChevronDown,
  ChevronRight,
  Download,
  Filter,
  Loader2,
  Receipt,
  Search,
  X,
} from 'lucide-react'
import Link from 'next/link'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { listVehiclesAction } from '@/server/actions'
import { ExportExcelButton } from '@/components/export-excel-button'

interface VehicleMonthlyPnLContentProps {
  data?: VehicleMonthlyPnL[]
}

type ViewMode = 'summary' | 'monthly' | 'entries'
type EntryFilter = 'ALL_EXPENSES' | 'ALL' | PnLEntryCategory

interface VehicleTotals {
  totalRevenue: number
  fuelCost: number
  maintenanceCost: number
  tyreCost: number
  expenseCost: number
  batteryCost: number
  totalCost: number
  netProfit: number
  totalKm: number
}

const EMPTY_TOTALS: VehicleTotals = {
  totalRevenue: 0,
  fuelCost: 0,
  maintenanceCost: 0,
  tyreCost: 0,
  expenseCost: 0,
  batteryCost: 0,
  totalCost: 0,
  netProfit: 0,
  totalKm: 0,
}

const CATEGORY_META: Record<
  PnLEntryCategory,
  { label: string; className: string }
> = {
  TRIP_REVENUE: {
    label: 'Trip Revenue',
    className: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  },
  FUEL: {
    label: 'Fuel',
    className: 'bg-amber-100 text-amber-800 border-amber-200',
  },
  MAINTENANCE: {
    label: 'Maintenance',
    className: 'bg-blue-100 text-blue-800 border-blue-200',
  },
  TYRE: {
    label: 'Tyres',
    className: 'bg-purple-100 text-purple-800 border-purple-200',
  },
  EXPENSE: {
    label: 'Expenses',
    className: 'bg-rose-100 text-rose-800 border-rose-200',
  },
  BATTERY: {
    label: 'Batteries',
    className: 'bg-cyan-100 text-cyan-800 border-cyan-200',
  },
}

const ENTRY_FILTER_OPTIONS: { value: EntryFilter; label: string }[] = [
  { value: 'ALL_EXPENSES', label: 'All Expenses' },
  { value: 'FUEL', label: 'Fuel' },
  { value: 'BATTERY', label: 'Batteries' },
  { value: 'TYRE', label: 'Tyres' },
  { value: 'MAINTENANCE', label: 'Maintenance' },
  { value: 'EXPENSE', label: 'Expenses' },
  { value: 'TRIP_REVENUE', label: 'Trip Revenue' },
  { value: 'ALL', label: 'All Entries' },
]

function getDefaultPeriod() {
  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return {
    start: `${year}-${month}-01`,
    end: `${year}-${month}-${day}`,
  }
}

function escapeCsvCell(value: string | number) {
  const str = String(value)
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`
  }
  return str
}

function formatEntryDate(isoDate: string) {
  return formatDate(`${isoDate.slice(0, 10)}T12:00:00Z`)
}

function MarginBadge({ revenue, profit }: { revenue: number; profit: number }) {
  if (revenue <= 0) {
    return <Badge variant="secondary">N/A</Badge>
  }
  const margin = (profit / revenue) * 100
  return (
    <Badge variant={margin >= 0 ? 'success' : 'danger'}>
      {margin.toFixed(1)}%
    </Badge>
  )
}

function filterEntriesByCategory(entries: VehiclePnLEntry[], filter: EntryFilter) {
  if (filter === 'ALL') return entries
  if (filter === 'ALL_EXPENSES') {
    return entries.filter((entry) => entry.category !== 'TRIP_REVENUE')
  }
  return entries.filter((entry) => entry.category === filter)
}

function EntryCategoryBadge({ category }: { category: PnLEntryCategory }) {
  const meta = CATEGORY_META[category]
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium whitespace-nowrap ${meta.className}`}
    >
      {meta.label}
    </span>
  )
}

export function VehicleMonthlyPnLContent({ data }: VehicleMonthlyPnLContentProps) {
  const defaultPeriod = useMemo(() => getDefaultPeriod(), [])
  const [period, setPeriod] = useState(defaultPeriod)
  const [vehicleId, setVehicleId] = useState('')
  const [vehicles, setVehicles] = useState<{ id: string; vehicleNo: string }[]>([])
  const [loading, setLoading] = useState(false)
  const [hasSearched, setHasSearched] = useState(Boolean(data && data.length > 0))
  const [pnlData, setPnLData] = useState<VehicleMonthlyPnL[]>(data || [])
  const [viewMode, setViewMode] = useState<ViewMode>('summary')

  const [entries, setEntries] = useState<VehiclePnLEntry[]>([])
  const [entriesLoading, setEntriesLoading] = useState(false)
  const [entriesCacheKey, setEntriesCacheKey] = useState('')
  const [entryFilter, setEntryFilter] = useState<EntryFilter>('ALL_EXPENSES')
  const [entrySearch, setEntrySearch] = useState('')

  const [expandedVehicles, setExpandedVehicles] = useState<Record<string, boolean>>({})
  const [vehicleEntriesMap, setVehicleEntriesMap] = useState<Record<string, VehiclePnLEntry[]>>({})
  const [vehicleEntriesLoading, setVehicleEntriesLoading] = useState<Record<string, boolean>>({})
  const [inlineFilters, setInlineFilters] = useState<Record<string, EntryFilter>>({})

  const activeQueryRef = useRef(0)

  const fetchEntries = useCallback(
    async (start: string, end: string, targetVehicleId: string) => {
      if (!start || !end) return []
      const res = await fetch('/api/analytics', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: 'vehicle-pnl-entries',
          startDate: start,
          endDate: end,
          vehicleId: targetVehicleId || undefined,
        }),
      })
      if (!res.ok) {
        throw new Error('Failed to fetch vehicle entries')
      }
      const result = await res.json()
      return Array.isArray(result) ? (result as VehiclePnLEntry[]) : []
    },
    []
  )

  const runCalculation = useCallback(
    async (
      targetPeriod: { start: string; end: string },
      targetVehicleId: string,
      includeEntries: boolean
    ) => {
      if (!targetPeriod.start || !targetPeriod.end) return

      const requestId = ++activeQueryRef.current
      setLoading(true)
      setExpandedVehicles({})
      setVehicleEntriesMap({})
      setEntriesCacheKey('')

      try {
        const pnlPromise = fetch('/api/analytics', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            type: 'vehicle-monthly-pnl',
            startDate: targetPeriod.start,
            endDate: targetPeriod.end,
            vehicleId: targetVehicleId || undefined,
          }),
        }).then((res) => res.json())

        const entriesPromise = includeEntries
          ? fetchEntries(targetPeriod.start, targetPeriod.end, targetVehicleId)
          : Promise.resolve(null)

        const [pnlResult, entriesResult] = await Promise.all([pnlPromise, entriesPromise])
        if (requestId !== activeQueryRef.current) return

        setPnLData(Array.isArray(pnlResult) ? pnlResult : [])
        setHasSearched(true)

        if (entriesResult !== null) {
          setEntries(entriesResult)
          setEntriesCacheKey(`${targetPeriod.start}|${targetPeriod.end}|${targetVehicleId}`)
        } else {
          setEntries([])
        }
      } catch (error) {
        console.error('Failed to calculate vehicle P&L:', error)
      } finally {
        if (requestId === activeQueryRef.current) {
          setLoading(false)
        }
      }
    },
    [fetchEntries]
  )

  useEffect(() => {
    let cancelled = false
    listVehiclesAction(1, 1000).then((r: any) => {
      if (!cancelled && r.success && 'vehicles' in r) {
        setVehicles(r.vehicles)
      }
    })
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    if (!data) {
      runCalculation(defaultPeriod, '', false)
    }
  }, [data, defaultPeriod, runCalculation])

  const loadEntriesForTab = useCallback(
    async (start: string, end: string, targetVehicleId: string) => {
      const key = `${start}|${end}|${targetVehicleId}`
      if (!start || !end || entriesCacheKey === key) return

      setEntriesLoading(true)
      try {
        const result = await fetchEntries(start, end, targetVehicleId)
        setEntries(result)
        setEntriesCacheKey(key)
      } catch (error) {
        console.error('Failed to fetch expense entries:', error)
      } finally {
        setEntriesLoading(false)
      }
    },
    [entriesCacheKey, fetchEntries]
  )

  const handleTabChange = (nextTab: string) => {
    const mode = nextTab as ViewMode
    setViewMode(mode)
    if (mode === 'entries' && period.start && period.end) {
      loadEntriesForTab(period.start, period.end, vehicleId)
    }
  }

  const handleVehicleChange = (nextValue: string) => {
    const nextVehicleId = nextValue === 'all' ? '' : nextValue
    setVehicleId(nextVehicleId)
    if (period.start && period.end) {
      runCalculation(period, nextVehicleId, viewMode === 'entries')
    }
  }

  const toggleVehicleExpand = async (targetVehicleId: string) => {
    const nextExpanded = !expandedVehicles[targetVehicleId]
    setExpandedVehicles((prev) => ({ ...prev, [targetVehicleId]: nextExpanded }))

    if (!nextExpanded || vehicleEntriesMap[targetVehicleId] || !period.start || !period.end) {
      return
    }

    if (entriesCacheKey === `${period.start}|${period.end}|${vehicleId}`) {
      setVehicleEntriesMap((prev) => ({
        ...prev,
        [targetVehicleId]: entries.filter((e) => e.vehicleId === targetVehicleId),
      }))
      return
    }

    setVehicleEntriesLoading((prev) => ({ ...prev, [targetVehicleId]: true }))
    try {
      const result = await fetchEntries(period.start, period.end, targetVehicleId)
      setVehicleEntriesMap((prev) => ({ ...prev, [targetVehicleId]: result }))
    } catch (error) {
      console.error('Failed to load entries for vehicle:', error)
    } finally {
      setVehicleEntriesLoading((prev) => ({ ...prev, [targetVehicleId]: false }))
    }
  }

  const clearFilters = () => {
    setPeriod({ start: '', end: '' })
    setVehicleId('')
    setPnLData([])
    setEntries([])
    setEntriesCacheKey('')
    setExpandedVehicles({})
    setVehicleEntriesMap({})
    setHasSearched(false)
  }

  const vehicleGroups = useMemo(() => {
    return pnlData.reduce(
      (acc, item) => {
        if (!acc[item.vehicleId]) {
          acc[item.vehicleId] = {
            vehicleNo: item.vehicleNo,
            items: [],
            totals: { ...EMPTY_TOTALS },
          }
        }
        acc[item.vehicleId].items.push(item)
        const t = acc[item.vehicleId].totals
        t.totalRevenue += item.totalRevenue
        t.fuelCost += item.fuelCost
        t.maintenanceCost += item.maintenanceCost
        t.tyreCost += item.tyreCost
        t.expenseCost += item.expenseCost
        t.batteryCost += item.batteryCost
        t.totalCost += item.totalCost
        t.netProfit += item.netProfit
        t.totalKm += item.totalKm
        return acc
      },
      {} as Record<
        string,
        {
          vehicleNo: string
          items: VehicleMonthlyPnL[]
          totals: VehicleTotals
        }
      >
    )
  }, [pnlData])

  const overallTotals = useMemo(() => {
    return pnlData.reduce(
      (acc, item) => ({
        totalRevenue: acc.totalRevenue + item.totalRevenue,
        fuelCost: acc.fuelCost + item.fuelCost,
        maintenanceCost: acc.maintenanceCost + item.maintenanceCost,
        tyreCost: acc.tyreCost + item.tyreCost,
        expenseCost: acc.expenseCost + item.expenseCost,
        batteryCost: acc.batteryCost + item.batteryCost,
        totalCost: acc.totalCost + item.totalCost,
        netProfit: acc.netProfit + item.netProfit,
        totalKm: acc.totalKm + item.totalKm,
      }),
      { ...EMPTY_TOTALS }
    )
  }, [pnlData])

  const filteredEntries = useMemo(() => {
    const byCategory = filterEntriesByCategory(entries, entryFilter)
    const query = entrySearch.trim().toLowerCase()
    if (!query) return byCategory
    return byCategory.filter((entry) =>
      [
        entry.vehicleNo,
        entry.title,
        entry.details,
        entry.partyOrDriver || '',
        entry.paymentInfo || '',
        CATEGORY_META[entry.category].label,
      ]
        .join(' ')
        .toLowerCase()
        .includes(query)
    )
  }, [entries, entryFilter, entrySearch])

  const filteredEntriesTotal = useMemo(
    () => filteredEntries.reduce((sum, entry) => sum + entry.amount, 0),
    [filteredEntries]
  )

  const handleExportCsv = () => {
    let headers: string[] = []
    let rows: (string | number)[][] = []
    let filename = `vehicle-pnl-${period.start}-to-${period.end}.csv`

    if (viewMode === 'entries') {
      headers = [
        'Date',
        'Vehicle',
        'Category',
        'Title',
        'Details',
        'Driver / Party / Vendor',
        'Payment / Mode',
        'Amount',
        'KM',
      ]
      rows = filteredEntries.map((entry) => [
        entry.date.slice(0, 10),
        entry.vehicleNo,
        CATEGORY_META[entry.category].label,
        entry.title,
        entry.details,
        entry.partyOrDriver || '',
        entry.paymentInfo || '',
        entry.amount.toFixed(2),
        entry.totalKm !== null ? entry.totalKm : '',
      ])
      filename = `vehicle-expense-entries-${period.start}-to-${period.end}.csv`
    } else if (viewMode === 'summary') {
      headers = [
        'Vehicle',
        'Revenue',
        'Fuel Cost',
        'Maintenance Cost',
        'Tyre Cost',
        'Expense Cost',
        'Battery Cost',
        'Total Cost',
        'Net Profit',
        'Margin %',
        'Total KM',
        'CPK',
        'RPK',
      ]
      rows = Object.values(vehicleGroups).map(({ vehicleNo, totals }) => [
        vehicleNo,
        totals.totalRevenue.toFixed(2),
        totals.fuelCost.toFixed(2),
        totals.maintenanceCost.toFixed(2),
        totals.tyreCost.toFixed(2),
        totals.expenseCost.toFixed(2),
        totals.batteryCost.toFixed(2),
        totals.totalCost.toFixed(2),
        totals.netProfit.toFixed(2),
        totals.totalRevenue > 0
          ? ((totals.netProfit / totals.totalRevenue) * 100).toFixed(1) + '%'
          : 'N/A',
        totals.totalKm,
        totals.totalKm > 0 ? (totals.totalCost / totals.totalKm).toFixed(2) : 'N/A',
        totals.totalKm > 0 ? (totals.totalRevenue / totals.totalKm).toFixed(2) : 'N/A',
      ])
      filename = `vehicle-summary-pnl-${period.start}-to-${period.end}.csv`
    } else {
      headers = [
        'Vehicle',
        'Month',
        'Revenue',
        'Fuel Cost',
        'Maintenance Cost',
        'Tyre Cost',
        'Expense Cost',
        'Battery Cost',
        'Total Cost',
        'Net Profit',
        'Margin %',
        'Total KM',
        'CPK',
        'RPK',
      ]
      rows = pnlData.map((item) => [
        item.vehicleNo,
        item.month,
        item.totalRevenue.toFixed(2),
        item.fuelCost.toFixed(2),
        item.maintenanceCost.toFixed(2),
        item.tyreCost.toFixed(2),
        item.expenseCost.toFixed(2),
        item.batteryCost.toFixed(2),
        item.totalCost.toFixed(2),
        item.netProfit.toFixed(2),
        item.totalRevenue > 0 ? item.profitMargin.toFixed(1) + '%' : 'N/A',
        item.totalKm,
        item.cpk !== null ? item.cpk.toFixed(2) : 'N/A',
        item.rpk !== null ? item.rpk.toFixed(2) : 'N/A',
      ])
      filename = `vehicle-monthly-pnl-${period.start}-to-${period.end}.csv`
    }

    const csvContent = [
      headers.map(escapeCsvCell).join(','),
      ...rows.map((r) => r.map(escapeCsvCell).join(',')),
    ].join('\n')
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
    const link = document.createElement('a')
    link.href = URL.createObjectURL(blob)
    link.download = filename
    link.click()
  }

  const hasFilters = Boolean(period.start || period.end || vehicleId)

  const summaryCards = pnlData.length > 0 && (
    <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
      <div className="p-4 border rounded-lg">
        <p className="text-sm text-muted-foreground">Total Revenue (Trips)</p>
        <p className="text-xl font-bold whitespace-nowrap">{formatCurrency(overallTotals.totalRevenue)}</p>
      </div>
      <div className="p-4 border rounded-lg">
        <p className="text-sm text-muted-foreground">Total Cost</p>
        <p className="text-xl font-bold whitespace-nowrap">{formatCurrency(overallTotals.totalCost)}</p>
      </div>
      <div className="p-4 border rounded-lg">
        <p className="text-sm text-muted-foreground">Net Profit</p>
        <p
          className={`text-xl font-bold whitespace-nowrap ${
            overallTotals.netProfit >= 0 ? 'text-green-600' : 'text-red-600'
          }`}
        >
          {formatCurrency(overallTotals.netProfit)}
        </p>
      </div>
      <div className="p-4 border rounded-lg">
        <p className="text-sm text-muted-foreground">Total KM</p>
        <p className="text-xl font-bold whitespace-nowrap">{overallTotals.totalKm.toLocaleString()} km</p>
      </div>
    </div>
  )

  const emptyState = !loading && pnlData.length === 0 && (
    <div className="rounded-lg border border-dashed p-8 text-center text-muted-foreground">
      {hasSearched
        ? 'No trip revenue or expense records found for the selected date range and vehicle.'
        : 'Select From and To dates and click Calculate to view the vehicle-wise P&L report.'}
    </div>
  )

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <Link href="/analytics">
          <Button variant="ghost" size="sm">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to Analytics
          </Button>
        </Link>
        <div className="flex flex-wrap items-end gap-4">
          <div className="flex flex-wrap items-end gap-3">
            <div className="space-y-1">
              <Label htmlFor="filterStartDate">From</Label>
              <DatePicker
                id="filterStartDate"
                value={period.start}
                onChange={(start) => setPeriod((prev) => ({ ...prev, start }))}
                className="w-44"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="filterEndDate">To</Label>
              <DatePicker
                id="filterEndDate"
                value={period.end}
                onChange={(end) => setPeriod((prev) => ({ ...prev, end }))}
                className="w-44"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="filterVehicle">Vehicle</Label>
              <SearchableSelect
                id="filterVehicle"
                value={vehicleId || 'all'}
                onChange={handleVehicleChange}
                placeholder="All vehicles"
                searchPlaceholder="Search vehicle..."
                emptyMessage="No vehicles found"
                options={[
                  { value: 'all', label: 'All vehicles' },
                  ...vehicles.map((v) => ({ value: v.id, label: v.vehicleNo })),
                ]}
              />
            </div>
            <div className="flex items-end">
              <Button
                type="button"
                onClick={() => runCalculation(period, vehicleId, viewMode === 'entries')}
                disabled={loading || !period.start || !period.end}
                className="h-10 px-4"
              >
                {loading ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <Filter className="mr-2 h-4 w-4" />
                )}
                {loading ? 'Calculating...' : 'Calculate'}
              </Button>
              {hasFilters && (
                <Button type="button" onClick={clearFilters} variant="outline" size="sm" className="h-10 ml-2">
                  <X className="mr-2 h-4 w-4" />
                  Clear
                </Button>
              )}
            </div>
          </div>
          {(pnlData.length > 0 || (viewMode === 'entries' && filteredEntries.length > 0)) && (
            <div className="flex items-end gap-2">
              <Button variant="outline" onClick={handleExportCsv}>
                <Download className="mr-2 h-4 w-4" />
                Export CSV
              </Button>
              <ExportExcelButton
                href={`/api/exports/vehicle-monthly-pnl?${new URLSearchParams({
                  dateFrom: period.start,
                  dateTo: period.end,
                  ...(vehicleId ? { vehicleId } : {}),
                }).toString()}`}
                filename={`vehicle-monthly-pnl-${period.start}-to-${period.end}.xlsx`}
              />
            </div>
          )}
        </div>
      </div>

      <Tabs value={viewMode} onValueChange={handleTabChange}>
        <TabsList>
          <TabsTrigger value="summary">Vehicle Summary</TabsTrigger>
          <TabsTrigger value="monthly">Monthly Breakdown</TabsTrigger>
          <TabsTrigger value="entries">Expense &amp; Trip Entries</TabsTrigger>
        </TabsList>

        <TabsContent value="summary">
          {loading && pnlData.length === 0 ? (
            <div className="flex items-center justify-center py-12 text-muted-foreground">
              <Loader2 className="mr-2 h-5 w-5 animate-spin" />
              Loading vehicle summary...
            </div>
          ) : pnlData.length > 0 ? (
            <>
              {summaryCards}
              <p className="text-xs text-muted-foreground mb-2">
                Click any vehicle row to expand its individual Fuel, Battery, Tyre, Maintenance, Expense, and Trip entries.
              </p>
              <div className="rounded-md border overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-8"></TableHead>
                      <TableHead>Vehicle</TableHead>
                      <TableHead className="text-right whitespace-nowrap">Revenue (Trip)</TableHead>
                      <TableHead className="text-right whitespace-nowrap">Fuel</TableHead>
                      <TableHead className="text-right whitespace-nowrap">Maintenance</TableHead>
                      <TableHead className="text-right whitespace-nowrap">Tyres</TableHead>
                      <TableHead className="text-right whitespace-nowrap">Expenses</TableHead>
                      <TableHead className="text-right whitespace-nowrap">Batteries</TableHead>
                      <TableHead className="text-right whitespace-nowrap">Total Cost</TableHead>
                      <TableHead className="text-right whitespace-nowrap">Net Profit</TableHead>
                      <TableHead className="text-right whitespace-nowrap">Margin</TableHead>
                      <TableHead className="text-right whitespace-nowrap">Total KM</TableHead>
                      <TableHead className="text-right whitespace-nowrap">CPK</TableHead>
                      <TableHead className="text-right whitespace-nowrap">RPK</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {Object.entries(vehicleGroups).map(([vId, group]) => {
                      const isExpanded = Boolean(expandedVehicles[vId])
                      const isInlineLoading = Boolean(vehicleEntriesLoading[vId])
                      const rawInlineEntries = vehicleEntriesMap[vId] || []
                      const currentInlineFilter = inlineFilters[vId] || 'ALL_EXPENSES'
                      const visibleInlineEntries = filterEntriesByCategory(
                        rawInlineEntries,
                        currentInlineFilter
                      )

                      return (
                        <Fragment key={vId}>
                          <TableRow
                            className="cursor-pointer hover:bg-muted/50"
                            onClick={() => toggleVehicleExpand(vId)}
                          >
                            <TableCell className="w-8 pr-0">
                              {isExpanded ? (
                                <ChevronDown className="h-4 w-4 text-muted-foreground" />
                              ) : (
                                <ChevronRight className="h-4 w-4 text-muted-foreground" />
                              )}
                            </TableCell>
                            <TableCell className="font-medium whitespace-nowrap">
                              {group.vehicleNo}
                            </TableCell>
                            <TableCell className="text-right whitespace-nowrap">
                              {formatCurrency(group.totals.totalRevenue)}
                            </TableCell>
                            <TableCell className="text-right whitespace-nowrap">
                              {formatCurrency(group.totals.fuelCost)}
                            </TableCell>
                            <TableCell className="text-right whitespace-nowrap">
                              {formatCurrency(group.totals.maintenanceCost)}
                            </TableCell>
                            <TableCell className="text-right whitespace-nowrap">
                              {formatCurrency(group.totals.tyreCost)}
                            </TableCell>
                            <TableCell className="text-right whitespace-nowrap">
                              {formatCurrency(group.totals.expenseCost)}
                            </TableCell>
                            <TableCell className="text-right whitespace-nowrap">
                              {formatCurrency(group.totals.batteryCost)}
                            </TableCell>
                            <TableCell className="text-right font-medium whitespace-nowrap">
                              {formatCurrency(group.totals.totalCost)}
                            </TableCell>
                            <TableCell
                              className={`text-right font-medium whitespace-nowrap ${
                                group.totals.netProfit >= 0 ? 'text-green-600' : 'text-red-600'
                              }`}
                            >
                              {formatCurrency(group.totals.netProfit)}
                            </TableCell>
                            <TableCell className="text-right whitespace-nowrap">
                              <MarginBadge
                                revenue={group.totals.totalRevenue}
                                profit={group.totals.netProfit}
                              />
                            </TableCell>
                            <TableCell className="text-right whitespace-nowrap">
                              {group.totals.totalKm.toLocaleString()}
                            </TableCell>
                            <TableCell className="text-right whitespace-nowrap">
                              {group.totals.totalKm > 0
                                ? formatCurrency(group.totals.totalCost / group.totals.totalKm)
                                : 'N/A'}
                            </TableCell>
                            <TableCell className="text-right whitespace-nowrap">
                              {group.totals.totalKm > 0
                                ? formatCurrency(group.totals.totalRevenue / group.totals.totalKm)
                                : 'N/A'}
                            </TableCell>
                          </TableRow>
                          {isExpanded && (
                            <TableRow className="bg-muted/20 hover:bg-muted/20">
                              <TableCell colSpan={14} className="p-4">
                                <div className="space-y-3">
                                  <div className="flex flex-wrap items-center justify-between gap-2">
                                    <div className="flex items-center gap-2 text-sm font-semibold">
                                      <Receipt className="h-4 w-4 text-muted-foreground" />
                                      <span>{group.vehicleNo} — Entries</span>
                                    </div>
                                    <div className="flex flex-wrap gap-1.5">
                                      {ENTRY_FILTER_OPTIONS.map((opt) => (
                                        <Button
                                          key={opt.value}
                                          type="button"
                                          size="sm"
                                          variant={currentInlineFilter === opt.value ? 'default' : 'outline'}
                                          className="h-7 px-2.5 text-xs"
                                          onClick={(e) => {
                                            e.stopPropagation()
                                            setInlineFilters((prev) => ({
                                              ...prev,
                                              [vId]: opt.value,
                                            }))
                                          }}
                                        >
                                          {opt.label}
                                        </Button>
                                      ))}
                                    </div>
                                  </div>

                                  {isInlineLoading ? (
                                    <div className="flex items-center py-4 text-sm text-muted-foreground">
                                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                      Loading entries...
                                    </div>
                                  ) : visibleInlineEntries.length === 0 ? (
                                    <p className="text-sm text-muted-foreground py-2">
                                      No entries found for this filter.
                                    </p>
                                  ) : (
                                    <div className="rounded-md border bg-background overflow-x-auto">
                                      <Table>
                                        <TableHeader>
                                          <TableRow>
                                            <TableHead className="whitespace-nowrap">Date</TableHead>
                                            <TableHead>Category</TableHead>
                                            <TableHead>Description</TableHead>
                                            <TableHead>Details</TableHead>
                                            <TableHead>Driver / Party / Vendor</TableHead>
                                            <TableHead>Payment</TableHead>
                                            <TableHead className="text-right whitespace-nowrap">Amount</TableHead>
                                          </TableRow>
                                        </TableHeader>
                                        <TableBody>
                                          {visibleInlineEntries.map((entry) => (
                                            <TableRow key={entry.id}>
                                              <TableCell className="whitespace-nowrap text-xs">
                                                {formatEntryDate(entry.date)}
                                              </TableCell>
                                              <TableCell>
                                                <EntryCategoryBadge category={entry.category} />
                                              </TableCell>
                                              <TableCell className="font-medium text-sm">
                                                {entry.title}
                                              </TableCell>
                                              <TableCell className="text-xs text-muted-foreground">
                                                {entry.details}
                                              </TableCell>
                                              <TableCell className="text-xs">
                                                {entry.partyOrDriver || '-'}
                                              </TableCell>
                                              <TableCell className="text-xs">
                                                {entry.paymentInfo || '-'}
                                              </TableCell>
                                              <TableCell
                                                className={`text-right font-medium whitespace-nowrap ${
                                                  entry.category === 'TRIP_REVENUE'
                                                    ? 'text-emerald-600'
                                                    : ''
                                                }`}
                                              >
                                                {formatCurrency(entry.amount)}
                                              </TableCell>
                                            </TableRow>
                                          ))}
                                        </TableBody>
                                      </Table>
                                    </div>
                                  )}
                                </div>
                              </TableCell>
                            </TableRow>
                          )}
                        </Fragment>
                      )
                    })}
                    <TableRow className="bg-primary/10 font-bold">
                      <TableCell></TableCell>
                      <TableCell>Grand Total</TableCell>
                      <TableCell className="text-right whitespace-nowrap">
                        {formatCurrency(overallTotals.totalRevenue)}
                      </TableCell>
                      <TableCell className="text-right whitespace-nowrap">
                        {formatCurrency(overallTotals.fuelCost)}
                      </TableCell>
                      <TableCell className="text-right whitespace-nowrap">
                        {formatCurrency(overallTotals.maintenanceCost)}
                      </TableCell>
                      <TableCell className="text-right whitespace-nowrap">
                        {formatCurrency(overallTotals.tyreCost)}
                      </TableCell>
                      <TableCell className="text-right whitespace-nowrap">
                        {formatCurrency(overallTotals.expenseCost)}
                      </TableCell>
                      <TableCell className="text-right whitespace-nowrap">
                        {formatCurrency(overallTotals.batteryCost)}
                      </TableCell>
                      <TableCell className="text-right whitespace-nowrap">
                        {formatCurrency(overallTotals.totalCost)}
                      </TableCell>
                      <TableCell
                        className={`text-right whitespace-nowrap ${
                          overallTotals.netProfit >= 0 ? 'text-green-600' : 'text-red-600'
                        }`}
                      >
                        {formatCurrency(overallTotals.netProfit)}
                      </TableCell>
                      <TableCell className="text-right whitespace-nowrap">
                        <MarginBadge
                          revenue={overallTotals.totalRevenue}
                          profit={overallTotals.netProfit}
                        />
                      </TableCell>
                      <TableCell className="text-right whitespace-nowrap">
                        {overallTotals.totalKm.toLocaleString()}
                      </TableCell>
                      <TableCell className="text-right whitespace-nowrap">
                        {overallTotals.totalKm > 0
                          ? formatCurrency(overallTotals.totalCost / overallTotals.totalKm)
                          : 'N/A'}
                      </TableCell>
                      <TableCell className="text-right whitespace-nowrap">
                        {overallTotals.totalKm > 0
                          ? formatCurrency(overallTotals.totalRevenue / overallTotals.totalKm)
                          : 'N/A'}
                      </TableCell>
                    </TableRow>
                  </TableBody>
                </Table>
              </div>
            </>
          ) : (
            emptyState
          )}
        </TabsContent>

        <TabsContent value="monthly">
          {loading && pnlData.length === 0 ? (
            <div className="flex items-center justify-center py-12 text-muted-foreground">
              <Loader2 className="mr-2 h-5 w-5 animate-spin" />
              Loading monthly breakdown...
            </div>
          ) : pnlData.length > 0 ? (
            <>
              {summaryCards}
              <div className="rounded-md border overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Vehicle</TableHead>
                      <TableHead>Month</TableHead>
                      <TableHead className="text-right whitespace-nowrap">Revenue (Trip)</TableHead>
                      <TableHead className="text-right whitespace-nowrap">Fuel</TableHead>
                      <TableHead className="text-right whitespace-nowrap">Maintenance</TableHead>
                      <TableHead className="text-right whitespace-nowrap">Tyres</TableHead>
                      <TableHead className="text-right whitespace-nowrap">Expenses</TableHead>
                      <TableHead className="text-right whitespace-nowrap">Batteries</TableHead>
                      <TableHead className="text-right whitespace-nowrap">Total Cost</TableHead>
                      <TableHead className="text-right whitespace-nowrap">Net Profit</TableHead>
                      <TableHead className="text-right whitespace-nowrap">Margin</TableHead>
                      <TableHead className="text-right whitespace-nowrap">Total KM</TableHead>
                      <TableHead className="text-right whitespace-nowrap">CPK</TableHead>
                      <TableHead className="text-right whitespace-nowrap">RPK</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {Object.entries(vehicleGroups).map(([vId, group]) => (
                      <Fragment key={vId}>
                        {group.items.map((item) => (
                          <TableRow key={`${vId}-${item.month}`}>
                            <TableCell className="font-medium whitespace-nowrap">
                              {item.vehicleNo}
                            </TableCell>
                            <TableCell className="whitespace-nowrap">{item.month}</TableCell>
                            <TableCell className="text-right whitespace-nowrap">
                              {formatCurrency(item.totalRevenue)}
                            </TableCell>
                            <TableCell className="text-right whitespace-nowrap">
                              {formatCurrency(item.fuelCost)}
                            </TableCell>
                            <TableCell className="text-right whitespace-nowrap">
                              {formatCurrency(item.maintenanceCost)}
                            </TableCell>
                            <TableCell className="text-right whitespace-nowrap">
                              {formatCurrency(item.tyreCost)}
                            </TableCell>
                            <TableCell className="text-right whitespace-nowrap">
                              {formatCurrency(item.expenseCost)}
                            </TableCell>
                            <TableCell className="text-right whitespace-nowrap">
                              {formatCurrency(item.batteryCost)}
                            </TableCell>
                            <TableCell className="text-right whitespace-nowrap">
                              {formatCurrency(item.totalCost)}
                            </TableCell>
                            <TableCell
                              className={`text-right whitespace-nowrap ${
                                item.netProfit >= 0 ? 'text-green-600' : 'text-red-600'
                              }`}
                            >
                              {formatCurrency(item.netProfit)}
                            </TableCell>
                            <TableCell className="text-right whitespace-nowrap">
                              <MarginBadge
                                revenue={item.totalRevenue}
                                profit={item.netProfit}
                              />
                            </TableCell>
                            <TableCell className="text-right whitespace-nowrap">
                              {item.totalKm.toLocaleString()}
                            </TableCell>
                            <TableCell className="text-right whitespace-nowrap">
                              {item.cpk !== null ? formatCurrency(item.cpk) : 'N/A'}
                            </TableCell>
                            <TableCell className="text-right whitespace-nowrap">
                              {item.rpk !== null ? formatCurrency(item.rpk) : 'N/A'}
                            </TableCell>
                          </TableRow>
                        ))}
                        <TableRow className="bg-muted/50 font-semibold">
                          <TableCell className="whitespace-nowrap">{group.vehicleNo} Total</TableCell>
                          <TableCell></TableCell>
                          <TableCell className="text-right whitespace-nowrap">
                            {formatCurrency(group.totals.totalRevenue)}
                          </TableCell>
                          <TableCell className="text-right whitespace-nowrap">
                            {formatCurrency(group.totals.fuelCost)}
                          </TableCell>
                          <TableCell className="text-right whitespace-nowrap">
                            {formatCurrency(group.totals.maintenanceCost)}
                          </TableCell>
                          <TableCell className="text-right whitespace-nowrap">
                            {formatCurrency(group.totals.tyreCost)}
                          </TableCell>
                          <TableCell className="text-right whitespace-nowrap">
                            {formatCurrency(group.totals.expenseCost)}
                          </TableCell>
                          <TableCell className="text-right whitespace-nowrap">
                            {formatCurrency(group.totals.batteryCost)}
                          </TableCell>
                          <TableCell className="text-right whitespace-nowrap">
                            {formatCurrency(group.totals.totalCost)}
                          </TableCell>
                          <TableCell
                            className={`text-right whitespace-nowrap ${
                              group.totals.netProfit >= 0 ? 'text-green-600' : 'text-red-600'
                            }`}
                          >
                            {formatCurrency(group.totals.netProfit)}
                          </TableCell>
                          <TableCell className="text-right whitespace-nowrap">
                            <MarginBadge
                              revenue={group.totals.totalRevenue}
                              profit={group.totals.netProfit}
                            />
                          </TableCell>
                          <TableCell className="text-right whitespace-nowrap">
                            {group.totals.totalKm.toLocaleString()}
                          </TableCell>
                          <TableCell className="text-right whitespace-nowrap">
                            {group.totals.totalKm > 0
                              ? formatCurrency(group.totals.totalCost / group.totals.totalKm)
                              : 'N/A'}
                          </TableCell>
                          <TableCell className="text-right whitespace-nowrap">
                            {group.totals.totalKm > 0
                              ? formatCurrency(group.totals.totalRevenue / group.totals.totalKm)
                              : 'N/A'}
                          </TableCell>
                        </TableRow>
                      </Fragment>
                    ))}
                    <TableRow className="bg-primary/10 font-bold">
                      <TableCell>Grand Total</TableCell>
                      <TableCell></TableCell>
                      <TableCell className="text-right whitespace-nowrap">
                        {formatCurrency(overallTotals.totalRevenue)}
                      </TableCell>
                      <TableCell className="text-right whitespace-nowrap">
                        {formatCurrency(overallTotals.fuelCost)}
                      </TableCell>
                      <TableCell className="text-right whitespace-nowrap">
                        {formatCurrency(overallTotals.maintenanceCost)}
                      </TableCell>
                      <TableCell className="text-right whitespace-nowrap">
                        {formatCurrency(overallTotals.tyreCost)}
                      </TableCell>
                      <TableCell className="text-right whitespace-nowrap">
                        {formatCurrency(overallTotals.expenseCost)}
                      </TableCell>
                      <TableCell className="text-right whitespace-nowrap">
                        {formatCurrency(overallTotals.batteryCost)}
                      </TableCell>
                      <TableCell className="text-right whitespace-nowrap">
                        {formatCurrency(overallTotals.totalCost)}
                      </TableCell>
                      <TableCell
                        className={`text-right whitespace-nowrap ${
                          overallTotals.netProfit >= 0 ? 'text-green-600' : 'text-red-600'
                        }`}
                      >
                        {formatCurrency(overallTotals.netProfit)}
                      </TableCell>
                      <TableCell className="text-right whitespace-nowrap">
                        <MarginBadge
                          revenue={overallTotals.totalRevenue}
                          profit={overallTotals.netProfit}
                        />
                      </TableCell>
                      <TableCell className="text-right whitespace-nowrap">
                        {overallTotals.totalKm.toLocaleString()}
                      </TableCell>
                      <TableCell className="text-right whitespace-nowrap">
                        {overallTotals.totalKm > 0
                          ? formatCurrency(overallTotals.totalCost / overallTotals.totalKm)
                          : 'N/A'}
                      </TableCell>
                      <TableCell className="text-right whitespace-nowrap">
                        {overallTotals.totalKm > 0
                          ? formatCurrency(overallTotals.totalRevenue / overallTotals.totalKm)
                          : 'N/A'}
                      </TableCell>
                    </TableRow>
                  </TableBody>
                </Table>
              </div>
            </>
          ) : (
            emptyState
          )}
        </TabsContent>

        <TabsContent value="entries" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5">
              {ENTRY_FILTER_OPTIONS.map((opt) => (
                <Button
                  key={opt.value}
                  type="button"
                  size="sm"
                  variant={entryFilter === opt.value ? 'default' : 'outline'}
                  onClick={() => setEntryFilter(opt.value)}
                >
                  {opt.label}
                </Button>
              ))}
            </div>
            <div className="flex items-center gap-3">
              <div className="relative w-64">
                <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search vehicle, description..."
                  value={entrySearch}
                  onChange={(e) => setEntrySearch(e.target.value)}
                  className="pl-8 h-9"
                />
              </div>
              <div className="text-sm font-medium whitespace-nowrap">
                {filteredEntries.length} entries ·{' '}
                <span className="font-bold">{formatCurrency(filteredEntriesTotal)}</span>
              </div>
            </div>
          </div>

          {entriesLoading ? (
            <div className="flex items-center justify-center py-12 text-muted-foreground">
              <Loader2 className="mr-2 h-5 w-5 animate-spin" />
              Loading expense and trip entries...
            </div>
          ) : filteredEntries.length === 0 ? (
            <div className="rounded-lg border border-dashed p-8 text-center text-muted-foreground">
              {period.start && period.end
                ? 'No entries found for the selected filters.'
                : 'Select From and To dates and click Calculate to load entries.'}
            </div>
          ) : (
            <div className="rounded-md border overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="whitespace-nowrap">Date</TableHead>
                    <TableHead className="whitespace-nowrap">Vehicle</TableHead>
                    <TableHead>Category</TableHead>
                    <TableHead>Description</TableHead>
                    <TableHead>Details</TableHead>
                    <TableHead>Driver / Party / Vendor</TableHead>
                    <TableHead>Payment / Mode</TableHead>
                    <TableHead className="text-right whitespace-nowrap">KM</TableHead>
                    <TableHead className="text-right whitespace-nowrap">Amount</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredEntries.map((entry) => (
                    <TableRow key={entry.id}>
                      <TableCell className="whitespace-nowrap">
                        {formatEntryDate(entry.date)}
                      </TableCell>
                      <TableCell className="font-medium whitespace-nowrap">
                        {entry.vehicleNo}
                      </TableCell>
                      <TableCell>
                        <EntryCategoryBadge category={entry.category} />
                      </TableCell>
                      <TableCell className="font-medium">{entry.title}</TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {entry.details}
                      </TableCell>
                      <TableCell className="text-sm">{entry.partyOrDriver || '-'}</TableCell>
                      <TableCell className="text-sm">{entry.paymentInfo || '-'}</TableCell>
                      <TableCell className="text-right whitespace-nowrap">
                        {entry.totalKm !== null ? entry.totalKm.toLocaleString() : '-'}
                      </TableCell>
                      <TableCell
                        className={`text-right font-medium whitespace-nowrap ${
                          entry.category === 'TRIP_REVENUE' ? 'text-emerald-600' : ''
                        }`}
                      >
                        {formatCurrency(entry.amount)}
                      </TableCell>
                    </TableRow>
                  ))}
                  <TableRow className="bg-primary/10 font-bold">
                    <TableCell colSpan={8}>Filtered Total ({filteredEntries.length} entries)</TableCell>
                    <TableCell className="text-right whitespace-nowrap">
                      {formatCurrency(filteredEntriesTotal)}
                    </TableCell>
                  </TableRow>
                </TableBody>
              </Table>
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  )
}
