'use server'

import { getServerSession } from 'next-auth'
import { authOptions } from '@/server/auth/options'
import prisma from '@/lib/prisma'
import { requirePermission } from '@/lib/permissions'
import { calculateCPK, calculateRPK } from '@/server/utils/calculations'

async function checkAnalyticsAuth() {
  const session = await getServerSession(authOptions)
  if (!session) {
    throw new Error('Authentication required')
  }
  if (!requirePermission(session.user.permissions || [], 'analytics', 'read', session.user.role)) {
    throw new Error('Insufficient permissions to view analytics')
  }
}

export interface VehicleMonthlyPnL {
  vehicleId: string
  vehicleNo: string
  month: string
  year: number
  totalRevenue: number
  fuelCost: number
  maintenanceCost: number
  tyreCost: number
  expenseCost: number
  batteryCost: number
  totalCost: number
  netProfit: number
  profitMargin: number
  totalKm: number
  cpk: number | null
  rpk: number | null
}

export async function getVehicleMonthlyPnL(startDate: Date, endDate: Date, vehicleId?: string) {
  await checkAnalyticsAuth()

  const vehicles = await prisma.vehicle.findMany({
    where: { 
      status: 'ACTIVE',
      ...(vehicleId ? { id: vehicleId } : {}),
    },
    select: { id: true, vehicleNo: true },
  })

  const vehicleIds = vehicles.map((v) => v.id)

  const [trips, fuelEntries, maintenanceJobs, tyres, expenses, batteries] = await Promise.all([
    prisma.trip.findMany({
      where: {
        vehicleId: { in: vehicleIds },
        status: 'COMPLETED',
        tripDate: { gte: startDate, lte: endDate },
      },
      select: { vehicleId: true, revenue: true, totalKm: true, tripDate: true },
    }),
    prisma.fuelEntry.findMany({
      where: {
        vehicleId: { in: vehicleIds },
        entryDate: { gte: startDate, lte: endDate },
      },
      select: { vehicleId: true, totalAmount: true, entryDate: true },
    }),
    prisma.maintenanceJob.findMany({
      where: {
        vehicleId: { in: vehicleIds },
        jobDate: { gte: startDate, lte: endDate },
      },
      select: { vehicleId: true, totalCost: true, jobDate: true },
    }),
    prisma.tyre.findMany({
      where: {
        vehicleId: { in: vehicleIds },
        purchaseDate: { gte: startDate, lte: endDate },
      },
      select: { vehicleId: true, purchaseCost: true, purchaseDate: true },
    }),
    prisma.expense.findMany({
      where: {
        vehicleId: { in: vehicleIds },
        expenseDate: { gte: startDate, lte: endDate },
      },
      select: { vehicleId: true, amount: true, expenseDate: true },
    }),
    prisma.battery.findMany({
      where: {
        vehicleId: { in: vehicleIds },
        purchaseDate: { gte: startDate, lte: endDate },
      },
      select: { vehicleId: true, purchaseCost: true, purchaseDate: true },
    }),
  ])

  const monthlyData = new Map<string, VehicleMonthlyPnL>()

  const vehicleMap = new Map(vehicles.map((v) => [v.id, v.vehicleNo]))

  function getMonthKey(date: Date | string, vehicleId: string) {
    const d = new Date(date)
    const year = d.getFullYear()
    const month = String(d.getMonth() + 1).padStart(2, '0')
    return `${vehicleId}-${year}-${month}`
  }

  function initMonthData(key: string, vehicleId: string, year: number, month: number) {
    if (!monthlyData.has(key)) {
      monthlyData.set(key, {
        vehicleId,
        vehicleNo: vehicleMap.get(vehicleId) || '',
        month: `${year}-${String(month).padStart(2, '0')}`,
        year,
        totalRevenue: 0,
        fuelCost: 0,
        maintenanceCost: 0,
        tyreCost: 0,
        expenseCost: 0,
        batteryCost: 0,
        totalCost: 0,
        netProfit: 0,
        profitMargin: 0,
        totalKm: 0,
        cpk: null,
        rpk: null,
      })
    }
    return monthlyData.get(key)!
  }

  for (const trip of trips) {
    const key = getMonthKey(trip.tripDate, trip.vehicleId)
    const d = new Date(trip.tripDate)
    const data = initMonthData(key, trip.vehicleId, d.getFullYear(), d.getMonth() + 1)
    data.totalRevenue += Number(trip.revenue)
    data.totalKm += Number(trip.totalKm)
  }

  for (const entry of fuelEntries) {
    const key = getMonthKey(entry.entryDate, entry.vehicleId)
    const d = new Date(entry.entryDate)
    const data = initMonthData(key, entry.vehicleId, d.getFullYear(), d.getMonth() + 1)
    data.fuelCost += Number(entry.totalAmount)
  }

  for (const job of maintenanceJobs) {
    const key = getMonthKey(job.jobDate, job.vehicleId)
    const d = new Date(job.jobDate)
    const data = initMonthData(key, job.vehicleId, d.getFullYear(), d.getMonth() + 1)
    data.maintenanceCost += Number(job.totalCost)
  }

  for (const tyre of tyres) {
    const key = getMonthKey(tyre.purchaseDate, tyre.vehicleId)
    const d = new Date(tyre.purchaseDate)
    const data = initMonthData(key, tyre.vehicleId, d.getFullYear(), d.getMonth() + 1)
    data.tyreCost += Number(tyre.purchaseCost)
  }

  for (const exp of expenses) {
    const key = getMonthKey(exp.expenseDate, exp.vehicleId)
    const d = new Date(exp.expenseDate)
    const data = initMonthData(key, exp.vehicleId, d.getFullYear(), d.getMonth() + 1)
    data.expenseCost += Number(exp.amount)
  }

  for (const bat of batteries) {
    const key = getMonthKey(bat.purchaseDate, bat.vehicleId)
    const d = new Date(bat.purchaseDate)
    const data = initMonthData(key, bat.vehicleId, d.getFullYear(), d.getMonth() + 1)
    data.batteryCost += Number(bat.purchaseCost)
  }

  const result: VehicleMonthlyPnL[] = []
  for (const data of monthlyData.values()) {
    data.totalCost = data.fuelCost + data.maintenanceCost + data.tyreCost + data.expenseCost + data.batteryCost
    data.netProfit = data.totalRevenue - data.totalCost
    data.profitMargin = data.totalRevenue > 0 ? (data.netProfit / data.totalRevenue) * 100 : 0
    data.cpk = calculateCPK(data.totalCost, data.totalKm)
    data.rpk = calculateRPK(data.totalRevenue, data.totalKm)
    result.push(data)
  }

  result.sort((a, b) => {
    if (a.vehicleNo !== b.vehicleNo) return a.vehicleNo.localeCompare(b.vehicleNo)
    return a.month.localeCompare(b.month)
  })

  return result
}

export async function getVehicleMonthlyPnLSummary(startDate: Date, endDate: Date, vehicleId?: string) {
  await checkAnalyticsAuth()

  const monthlyData = await getVehicleMonthlyPnL(startDate, endDate, vehicleId)

  const summaryMap = new Map<string, VehicleMonthlyPnL>()

  for (const item of monthlyData) {
    const key = item.vehicleId
    if (!summaryMap.has(key)) {
      summaryMap.set(key, {
        ...item,
        month: 'Total',
        year: 0,
      })
    } else {
      const summary = summaryMap.get(key)!
      summary.totalRevenue += item.totalRevenue
      summary.fuelCost += item.fuelCost
      summary.maintenanceCost += item.maintenanceCost
      summary.tyreCost += item.tyreCost
      summary.expenseCost += item.expenseCost
      summary.batteryCost += item.batteryCost
      summary.totalCost += item.totalCost
      summary.netProfit += item.netProfit
      summary.totalKm += item.totalKm
    }
  }

  for (const summary of summaryMap.values()) {
    summary.profitMargin = summary.totalRevenue > 0 ? (summary.netProfit / summary.totalRevenue) * 100 : 0
    summary.cpk = calculateCPK(summary.totalCost, summary.totalKm)
    summary.rpk = calculateRPK(summary.totalRevenue, summary.totalKm)
  }

  return Array.from(summaryMap.values()).sort((a, b) => a.vehicleNo.localeCompare(b.vehicleNo))
}