'use server'

import { getServerSession } from 'next-auth'
import { authOptions } from '@/server/auth/options'
import { requirePermission } from '@/lib/permissions'
import {
  buildVehiclePnLEntries,
  computeVehicleMonthlyPnL,
  fetchVehiclePnLRawData,
  getTargetVehicles,
  summarizeVehicleMonthlyPnL,
} from '@/server/utils/vehicle-pnl'
import type { VehicleMonthlyPnL, VehiclePnLEntry } from '@/types/analytics'

export type { VehicleMonthlyPnL, VehiclePnLEntry }

async function checkAnalyticsAuth() {
  const session = await getServerSession(authOptions)
  if (!session) {
    throw new Error('Authentication required')
  }
  if (!requirePermission(session.user.permissions || [], 'analytics', 'read', session.user.role)) {
    throw new Error('Insufficient permissions to view analytics')
  }
}

export async function getVehicleMonthlyPnL(startDate: Date, endDate: Date, vehicleId?: string) {
  await checkAnalyticsAuth()

  const vehicles = await getTargetVehicles(vehicleId)
  if (vehicles.length === 0) return []

  const raw = await fetchVehiclePnLRawData(
    vehicles.map((v) => v.id),
    { gte: startDate, lte: endDate }
  )

  return computeVehicleMonthlyPnL(vehicles, raw)
}

export async function getVehicleMonthlyPnLSummary(startDate: Date, endDate: Date, vehicleId?: string) {
  await checkAnalyticsAuth()
  const monthlyData = await getVehicleMonthlyPnL(startDate, endDate, vehicleId)
  return summarizeVehicleMonthlyPnL(monthlyData)
}

export async function getVehiclePnLEntries(
  startDate: Date,
  endDate: Date,
  vehicleId?: string
): Promise<VehiclePnLEntry[]> {
  await checkAnalyticsAuth()

  const vehicles = await getTargetVehicles(vehicleId)
  if (vehicles.length === 0) return []

  const raw = await fetchVehiclePnLRawData(
    vehicles.map((v) => v.id),
    { gte: startDate, lte: endDate }
  )

  return buildVehiclePnLEntries(vehicles, raw)
}
