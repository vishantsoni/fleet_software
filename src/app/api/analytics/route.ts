import { NextRequest, NextResponse } from 'next/server'
import {
  getFleetPnL,
  getVehiclePnL,
  getKPIs,
  getRevenueByPeriod,
  getVehicleMonthlyPnL,
  getVehicleMonthlyPnLSummary,
} from '@/server/actions/analytics'

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { type = 'kpis', vehicleId, workshopId, period = 'month', startDate, endDate } = body

    const start = startDate ? new Date(startDate) : new Date(0)
    const end = endDate ? (() => { const d = new Date(endDate); d.setHours(23, 59, 59, 999); return d })() : new Date()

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
      case 'revenue-by-period': {
        const result = await getRevenueByPeriod(start, end)
        return NextResponse.json(result)
      }
      case 'kpis':
      default: {
        const result = await getKPIs({
          workshopId,
          startDate: startDate ? start : undefined,
          endDate: endDate ? end : undefined,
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