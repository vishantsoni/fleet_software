import { NextRequest, NextResponse } from 'next/server'
import {
  getFleetPnL,
  getVehiclePnL,
  getKPIs,
  getRevenueByPeriod,
  getVehicleMonthlyPnL,
  getVehicleMonthlyPnLSummary,
  getVehiclePnLEntries,
} from '@/server/actions/analytics'

function parseStartDate(value?: string) {
  if (!value) return new Date(0)
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return new Date(`${value}T00:00:00.000Z`)
  }
  return new Date(value)
}

function parseEndDate(value?: string) {
  if (!value) return new Date()
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return new Date(`${value}T23:59:59.999Z`)
  }
  const d = new Date(value)
  d.setHours(23, 59, 59, 999)
  return d
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const {
      type = 'kpis',
      vehicleId,
      workshopId,
      startDate,
      endDate,
      start: legacyStart,
      end: legacyEnd,
    } = body

    const resolvedStart = startDate || legacyStart || undefined
    const resolvedEnd = endDate || legacyEnd || undefined

    const start = parseStartDate(resolvedStart)
    const end = parseEndDate(resolvedEnd)

    switch (type) {
      case 'fleet-pnl': {
        const result = await getFleetPnL(start, end)
        return NextResponse.json(result)
      }
      case 'vehicle-pnl': {
        if (!vehicleId) {
          return NextResponse.json({ error: 'vehicleId required' }, { status: 400 })
        }
        const result = await getVehiclePnL(vehicleId, start, end)
        return NextResponse.json(result)
      }
      case 'vehicle-monthly-pnl': {
        const result = await getVehicleMonthlyPnL(start, end, vehicleId)
        return NextResponse.json(result)
      }
      case 'vehicle-monthly-pnl-summary': {
        const result = await getVehicleMonthlyPnLSummary(start, end, vehicleId)
        return NextResponse.json(result)
      }
      case 'vehicle-pnl-entries': {
        const result = await getVehiclePnLEntries(start, end, vehicleId)
        return NextResponse.json(result)
      }
      case 'revenue-by-period': {
        const result = await getRevenueByPeriod(start, end)
        return NextResponse.json(result)
      }
      case 'kpis':
      default: {
        const result = await getKPIs({
          workshopId,
          startDate: resolvedStart ? start : undefined,
          endDate: resolvedEnd ? end : undefined,
        })
        return NextResponse.json(result)
      }
    }
  } catch (error) {
    if (error instanceof Error && error.message === 'Insufficient permissions to view analytics') {
      return NextResponse.json(
        { error: error.message, code: 'ANALYTICS_PERMISSION_DENIED' },
        { status: 403 }
      )
    }

    console.error('Analytics POST error:', error)
    return NextResponse.json({ error: 'Failed to fetch analytics data' }, { status: 500 })
  }
}