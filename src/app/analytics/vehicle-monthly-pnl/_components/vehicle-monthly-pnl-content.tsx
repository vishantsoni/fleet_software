'use client'

import { useEffect, useState } from 'react'
import { VehicleMonthlyPnL } from '@/types/analytics'
import { formatCurrency } from '@/server/utils/formatters'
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
import { Label } from '@/components/ui/label'
import { SearchableSelect } from '@/components/ui/searchable-select'
import { ArrowLeft, Download, Filter, X, FileSpreadsheet } from 'lucide-react'
import Link from 'next/link'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { listVehiclesAction } from '@/server/actions'
import { ExportExcelButton } from '@/components/export-excel-button'

interface VehicleMonthlyPnLContentProps {
  data?: VehicleMonthlyPnL[]
}

export function VehicleMonthlyPnLContent({ data }: VehicleMonthlyPnLContentProps) {
  const [period, setPeriod] = useState({ start: '', end: '' })
  const [vehicleId, setVehicleId] = useState('')
  const [vehicles, setVehicles] = useState<{ id: string; vehicleNo: string }[]>([])
  const [loading, setLoading] = useState(false)
  const [pnlData, setPnLData] = useState<VehicleMonthlyPnL[]>(data || [])
  const [viewMode, setViewMode] = useState<'monthly' | 'summary'>('monthly')

  useEffect(() => {
    listVehiclesAction(1, 1000).then((r: any) => {
      if (r.success && 'vehicles' in r) setVehicles(r.vehicles)
    })
  }, [])

  const hasFilters = Boolean(period.start || period.end || vehicleId)

  const handleCalculate = async () => {
    setLoading(true)
    try {
      const res = await fetch('/api/analytics', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: 'vehicle-monthly-pnl',
          ...period,
          vehicleId: vehicleId || undefined,
        }),
      })
      const result = await res.json()
      setPnLData(result || [])
    } catch (error) {
      console.error('Failed to calculate monthly P&L:', error)
    } finally {
      setLoading(false)
    }
  }

  const handleCalculateSummary = async () => {
    setLoading(true)
    try {
      const res = await fetch('/api/analytics', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: 'vehicle-monthly-pnl-summary',
          ...period,
          vehicleId: vehicleId || undefined,
        }),
      })
      const result = await res.json()
      setPnLData(result || [])
    } catch (error) {
      console.error('Failed to calculate monthly P&L summary:', error)
    } finally {
      setLoading(false)
    }
  }

  const clearFilters = () => {
    setPeriod({ start: '', end: '' })
    setVehicleId('')
    setPnLData([])
  }

  const handleExport = () => {
    const headers = [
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

    const rows = pnlData.map((item) => [
      item.vehicleNo,
      item.month,
      formatCurrency(item.totalRevenue),
      formatCurrency(item.fuelCost),
      formatCurrency(item.maintenanceCost),
      formatCurrency(item.tyreCost),
      formatCurrency(item.expenseCost),
      formatCurrency(item.batteryCost),
      formatCurrency(item.totalCost),
      formatCurrency(item.netProfit),
      item.profitMargin.toFixed(1) + '%',
      item.totalKm.toLocaleString(),
      item.cpk !== null ? formatCurrency(item.cpk) : 'N/A',
      item.rpk !== null ? formatCurrency(item.rpk) : 'N/A',
    ])

    const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n')
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
    const link = document.createElement('a')
    link.href = URL.createObjectURL(blob)
    link.download = `vehicle-monthly-pnl-${period.start}-to-${period.end}.csv`
    link.click()
  }

  const vehicleGroups = pnlData.reduce(
    (acc, item) => {
      if (!acc[item.vehicleId]) {
        acc[item.vehicleId] = {
          vehicleNo: item.vehicleNo,
          items: [],
          totals: {
            totalRevenue: 0,
            fuelCost: 0,
            maintenanceCost: 0,
            tyreCost: 0,
            expenseCost: 0,
            batteryCost: 0,
            totalCost: 0,
            netProfit: 0,
            totalKm: 0,
          },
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
        totals: {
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
      }
    >
  )

  const overallTotals = pnlData.reduce(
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
    {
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
  )

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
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
                value={period.start}
                onChange={(start) => setPeriod({ ...period, start })}
                className="w-44"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="filterEndDate">To</Label>
              <DatePicker
                value={period.end}
                onChange={(end) => setPeriod({ ...period, end })}
                className="w-44"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="filterVehicle">Vehicle</Label>
              <SearchableSelect
                id="filterVehicle"
                value={vehicleId || 'all'}
                onChange={(value) => setVehicleId(value === 'all' ? '' : value)}
                placeholder="All vehicles"
                searchPlaceholder="Search vehicle..."
                emptyMessage="No vehicles found"
                options={[{ value: 'all', label: 'All vehicles' }, ...vehicles.map((v) => ({ value: v.id, label: v.vehicleNo }))]}
              />
            </div>
            <div className="flex items-end">
              <Button
                type="button"
                onClick={viewMode === 'monthly' ? handleCalculate : handleCalculateSummary}
                disabled={loading || !period.start || !period.end}
                className="h-10 px-4"
              >
                <Filter className="mr-2 h-4 w-4" />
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
          {pnlData.length > 0 && (
            <div className="flex items-end gap-2">
              <Button variant="outline" onClick={handleExport}>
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

      <Tabs value={viewMode} onValueChange={setViewMode}>
        <TabsList>
          <TabsTrigger value="monthly">Monthly Breakdown</TabsTrigger>
          <TabsTrigger value="summary">Vehicle Summary</TabsTrigger>
        </TabsList>

        <TabsContent value="monthly">
          {pnlData.length > 0 && (
            <>
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
                <div className="p-4 border rounded-lg">
                  <p className="text-sm text-muted-foreground">Total Revenue</p>
                  <p className="text-xl font-bold">{formatCurrency(overallTotals.totalRevenue)}</p>
                </div>
                <div className="p-4 border rounded-lg">
                  <p className="text-sm text-muted-foreground">Total Cost</p>
                  <p className="text-xl font-bold">{formatCurrency(overallTotals.totalCost)}</p>
                </div>
                <div className="p-4 border rounded-lg">
                  <p className="text-sm text-muted-foreground">Net Profit</p>
                  <p className={`text-xl font-bold ${overallTotals.netProfit >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                    {formatCurrency(overallTotals.netProfit)}
                  </p>
                </div>
                <div className="p-4 border rounded-lg">
                  <p className="text-sm text-muted-foreground">Total KM</p>
                  <p className="text-xl font-bold">{overallTotals.totalKm.toLocaleString()} km</p>
                </div>
              </div>

              <div className="rounded-md border overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Vehicle</TableHead>
                      <TableHead>Month</TableHead>
                      <TableHead className="text-right">Revenue</TableHead>
                      <TableHead className="text-right">Fuel</TableHead>
                      <TableHead className="text-right">Maintenance</TableHead>
                      <TableHead className="text-right">Tyres</TableHead>
                      <TableHead className="text-right">Expenses</TableHead>
                      <TableHead className="text-right">Batteries</TableHead>
                      <TableHead className="text-right">Total Cost</TableHead>
                      <TableHead className="text-right">Net Profit</TableHead>
                      <TableHead className="text-right">Margin</TableHead>
                      <TableHead className="text-right">Total KM</TableHead>
                      <TableHead className="text-right">CPK</TableHead>
                      <TableHead className="text-right">RPK</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {Object.entries(vehicleGroups).map(([vehicleId, group]) => (
                      <>
                        {group.items.map((item) => (
                          <TableRow key={`${vehicleId}-${item.month}`}>
                            <TableCell className="font-medium">{item.vehicleNo}</TableCell>
                            <TableCell>{item.month}</TableCell>
                            <TableCell className="text-right">{formatCurrency(item.totalRevenue)}</TableCell>
                            <TableCell className="text-right">{formatCurrency(item.fuelCost)}</TableCell>
                            <TableCell className="text-right">{formatCurrency(item.maintenanceCost)}</TableCell>
                            <TableCell className="text-right">{formatCurrency(item.tyreCost)}</TableCell>
                            <TableCell className="text-right">{formatCurrency(item.expenseCost)}</TableCell>
                            <TableCell className="text-right">{formatCurrency(item.batteryCost)}</TableCell>
                            <TableCell className="text-right">{formatCurrency(item.totalCost)}</TableCell>
                            <TableCell className={`text-right ${item.netProfit >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                              {formatCurrency(item.netProfit)}
                            </TableCell>
                            <TableCell className="text-right">
                              <Badge variant={item.profitMargin >= 0 ? 'success' : 'danger'}>
                                {item.profitMargin.toFixed(1)}%
                              </Badge>
                            </TableCell>
                            <TableCell className="text-right">{item.totalKm.toLocaleString()}</TableCell>
                            <TableCell className="text-right">
                              {item.cpk !== null ? formatCurrency(item.cpk) : 'N/A'}
                            </TableCell>
                            <TableCell className="text-right">
                              {item.rpk !== null ? formatCurrency(item.rpk) : 'N/A'}
                            </TableCell>
                          </TableRow>
                        ))}
                        <TableRow className="bg-muted/50 font-semibold">
                          <TableCell>{group.vehicleNo} Total</TableCell>
                          <TableCell></TableCell>
                          <TableCell className="text-right">{formatCurrency(group.totals.totalRevenue)}</TableCell>
                          <TableCell className="text-right">{formatCurrency(group.totals.fuelCost)}</TableCell>
                          <TableCell className="text-right">{formatCurrency(group.totals.maintenanceCost)}</TableCell>
                          <TableCell className="text-right">{formatCurrency(group.totals.tyreCost)}</TableCell>
                          <TableCell className="text-right">{formatCurrency(group.totals.expenseCost)}</TableCell>
                          <TableCell className="text-right">{formatCurrency(group.totals.batteryCost)}</TableCell>
                          <TableCell className="text-right">{formatCurrency(group.totals.totalCost)}</TableCell>
                          <TableCell className={`text-right ${group.totals.netProfit >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                            {formatCurrency(group.totals.netProfit)}
                          </TableCell>
                          <TableCell className="text-right">
                            <Badge
                              variant={
                                group.totals.totalRevenue > 0 && group.totals.netProfit / group.totals.totalRevenue >= 0
                                  ? 'success'
                                  : 'danger'
                              }
                            >
                              {group.totals.totalRevenue > 0
                                ? ((group.totals.netProfit / group.totals.totalRevenue) * 100).toFixed(1) + '%'
                                : 'N/A'}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-right">{group.totals.totalKm.toLocaleString()}</TableCell>
                          <TableCell className="text-right">
                            {group.totals.totalKm > 0
                              ? formatCurrency(group.totals.totalCost / group.totals.totalKm)
                              : 'N/A'}
                          </TableCell>
                          <TableCell className="text-right">
                            {group.totals.totalKm > 0
                              ? formatCurrency(group.totals.totalRevenue / group.totals.totalKm)
                              : 'N/A'}
                          </TableCell>
                        </TableRow>
                      </>
                    ))}
                    <TableRow className="bg-primary/10 font-bold">
                      <TableCell>Grand Total</TableCell>
                      <TableCell></TableCell>
                      <TableCell className="text-right">{formatCurrency(overallTotals.totalRevenue)}</TableCell>
                      <TableCell className="text-right">{formatCurrency(overallTotals.fuelCost)}</TableCell>
                      <TableCell className="text-right">{formatCurrency(overallTotals.maintenanceCost)}</TableCell>
                      <TableCell className="text-right">{formatCurrency(overallTotals.tyreCost)}</TableCell>
                      <TableCell className="text-right">{formatCurrency(overallTotals.expenseCost)}</TableCell>
                      <TableCell className="text-right">{formatCurrency(overallTotals.batteryCost)}</TableCell>
                      <TableCell className="text-right">{formatCurrency(overallTotals.totalCost)}</TableCell>
                      <TableCell className={`text-right ${overallTotals.netProfit >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                        {formatCurrency(overallTotals.netProfit)}
                      </TableCell>
                      <TableCell className="text-right">
                        <Badge
                          variant={
                            overallTotals.totalRevenue > 0 && overallTotals.netProfit / overallTotals.totalRevenue >= 0
                              ? 'success'
                              : 'danger'
                          }
                        >
                          {overallTotals.totalRevenue > 0
                            ? ((overallTotals.netProfit / overallTotals.totalRevenue) * 100).toFixed(1) + '%'
                            : 'N/A'}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">{overallTotals.totalKm.toLocaleString()}</TableCell>
                      <TableCell className="text-right">
                        {overallTotals.totalKm > 0
                          ? formatCurrency(overallTotals.totalCost / overallTotals.totalKm)
                          : 'N/A'}
                      </TableCell>
                      <TableCell className="text-right">
                        {overallTotals.totalKm > 0
                          ? formatCurrency(overallTotals.totalRevenue / overallTotals.totalKm)
                          : 'N/A'}
                      </TableCell>
                    </TableRow>
                  </TableBody>
                </Table>
              </div>
            </>
          )}
        </TabsContent>

        <TabsContent value="summary">
          {pnlData.length > 0 && (
            <>
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
                <div className="p-4 border rounded-lg">
                  <p className="text-sm text-muted-foreground">Total Revenue</p>
                  <p className="text-xl font-bold">{formatCurrency(overallTotals.totalRevenue)}</p>
                </div>
                <div className="p-4 border rounded-lg">
                  <p className="text-sm text-muted-foreground">Total Cost</p>
                  <p className="text-xl font-bold">{formatCurrency(overallTotals.totalCost)}</p>
                </div>
                <div className="p-4 border rounded-lg">
                  <p className="text-sm text-muted-foreground">Net Profit</p>
                  <p className={`text-xl font-bold ${overallTotals.netProfit >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                    {formatCurrency(overallTotals.netProfit)}
                  </p>
                </div>
                <div className="p-4 border rounded-lg">
                  <p className="text-sm text-muted-foreground">Total KM</p>
                  <p className="text-xl font-bold">{overallTotals.totalKm.toLocaleString()} km</p>
                </div>
              </div>

              <div className="rounded-md border overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Vehicle</TableHead>
                      <TableHead className="text-right">Revenue</TableHead>
                      <TableHead className="text-right">Fuel</TableHead>
                      <TableHead className="text-right">Maintenance</TableHead>
                      <TableHead className="text-right">Tyres</TableHead>
                      <TableHead className="text-right">Expenses</TableHead>
                      <TableHead className="text-right">Batteries</TableHead>
                      <TableHead className="text-right">Total Cost</TableHead>
                      <TableHead className="text-right">Net Profit</TableHead>
                      <TableHead className="text-right">Margin</TableHead>
                      <TableHead className="text-right">Total KM</TableHead>
                      <TableHead className="text-right">CPK</TableHead>
                      <TableHead className="text-right">RPK</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {Object.entries(vehicleGroups).map(([vehicleId, group]) => (
                      <TableRow key={vehicleId}>
                        <TableCell className="font-medium">{group.vehicleNo}</TableCell>
                        <TableCell className="text-right">{formatCurrency(group.totals.totalRevenue)}</TableCell>
                        <TableCell className="text-right">{formatCurrency(group.totals.fuelCost)}</TableCell>
                        <TableCell className="text-right">{formatCurrency(group.totals.maintenanceCost)}</TableCell>
                        <TableCell className="text-right">{formatCurrency(group.totals.tyreCost)}</TableCell>
                        <TableCell className="text-right">{formatCurrency(group.totals.expenseCost)}</TableCell>
                        <TableCell className="text-right">{formatCurrency(group.totals.batteryCost)}</TableCell>
                        <TableCell className="text-right">{formatCurrency(group.totals.totalCost)}</TableCell>
                        <TableCell className={`text-right ${group.totals.netProfit >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                          {formatCurrency(group.totals.netProfit)}
                        </TableCell>
                        <TableCell className="text-right">
                          <Badge
                            variant={
                              group.totals.totalRevenue > 0 && group.totals.netProfit / group.totals.totalRevenue >= 0
                                ? 'success'
                                : 'danger'
                            }
                          >
                            {group.totals.totalRevenue > 0
                              ? ((group.totals.netProfit / group.totals.totalRevenue) * 100).toFixed(1) + '%'
                              : 'N/A'}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right">{group.totals.totalKm.toLocaleString()}</TableCell>
                        <TableCell className="text-right">
                          {group.totals.totalKm > 0
                            ? formatCurrency(group.totals.totalCost / group.totals.totalKm)
                            : 'N/A'}
                        </TableCell>
                        <TableCell className="text-right">
                          {group.totals.totalKm > 0
                            ? formatCurrency(group.totals.totalRevenue / group.totals.totalKm)
                            : 'N/A'}
                        </TableCell>
                      </TableRow>
                    ))}
                    <TableRow className="bg-primary/10 font-bold">
                      <TableCell>Grand Total</TableCell>
                      <TableCell className="text-right">{formatCurrency(overallTotals.totalRevenue)}</TableCell>
                      <TableCell className="text-right">{formatCurrency(overallTotals.fuelCost)}</TableCell>
                      <TableCell className="text-right">{formatCurrency(overallTotals.maintenanceCost)}</TableCell>
                      <TableCell className="text-right">{formatCurrency(overallTotals.tyreCost)}</TableCell>
                      <TableCell className="text-right">{formatCurrency(overallTotals.expenseCost)}</TableCell>
                      <TableCell className="text-right">{formatCurrency(overallTotals.batteryCost)}</TableCell>
                      <TableCell className="text-right">{formatCurrency(overallTotals.totalCost)}</TableCell>
                      <TableCell className={`text-right ${overallTotals.netProfit >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                        {formatCurrency(overallTotals.netProfit)}
                      </TableCell>
                      <TableCell className="text-right">
                        <Badge
                          variant={
                            overallTotals.totalRevenue > 0 && overallTotals.netProfit / overallTotals.totalRevenue >= 0
                              ? 'success'
                              : 'danger'
                          }
                        >
                          {overallTotals.totalRevenue > 0
                            ? ((overallTotals.netProfit / overallTotals.totalRevenue) * 100).toFixed(1) + '%'
                            : 'N/A'}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">{overallTotals.totalKm.toLocaleString()}</TableCell>
                      <TableCell className="text-right">
                        {overallTotals.totalKm > 0
                          ? formatCurrency(overallTotals.totalCost / overallTotals.totalKm)
                          : 'N/A'}
                      </TableCell>
                      <TableCell className="text-right">
                        {overallTotals.totalKm > 0
                          ? formatCurrency(overallTotals.totalRevenue / overallTotals.totalKm)
                          : 'N/A'}
                      </TableCell>
                    </TableRow>
                  </TableBody>
                </Table>
              </div>
            </>
          )}
        </TabsContent>
      </Tabs>
    </div>
  )
}