'use server'

import { getServerSession } from 'next-auth'
import { authOptions } from '@/server/auth/options'
import prisma from '@/lib/prisma'
import {
  calculateCPK,
  calculateRPK,
} from '@/server/utils/calculations'
import { requirePermission } from '@/lib/permissions'

interface GetKPIsOptions {
  workshopId?: string
  startDate?: Date
  endDate?: Date
}

export async function getKPIs({ workshopId, startDate, endDate }: GetKPIsOptions = {}) {
  const session = await getServerSession(authOptions)
  if (!session) {
    throw new Error('Authentication required')
  }
  
  if (!requirePermission(session.user.permissions || [], 'analytics', 'read', session.user.role)) {
    throw new Error('Insufficient permissions to view analytics')
  }

  const hasDateFilter = Boolean(startDate || endDate)
  const dateRange = {
    ...(startDate ? { gte: startDate } : {}),
    ...(endDate ? { lte: endDate } : {}),
  }

  const [vehicleCount, activeVehicleCount, activeDriverCount, trips] = await Promise.all([
    prisma.vehicle.count(),
    prisma.vehicle.count({ where: { status: 'ACTIVE' } }),
    prisma.driver.count({ where: { status: 'ACTIVE' } }),
    prisma.trip.findMany({
      where: {
        status: 'COMPLETED',
        ...(hasDateFilter ? { tripDate: dateRange } : {}),
      },
      include: { vehicle: true },
    }),
  ])

  const totalRevenue = trips.reduce((sum, trip) => sum + Number(trip.revenue), 0)
  const totalKm = trips.reduce((sum, trip) => sum + Number(trip.totalKm), 0)

  const [
    fuelAgg,
    maintenanceAgg,
    tyreAgg,
    expenseAgg,
    batteryAgg,
    driverSalaryAgg,
    staffSalaryAgg,
    driverAdvanceAgg,
    staffAdvanceAgg,
  ] = await Promise.all([
    prisma.fuelEntry.aggregate({
      where: hasDateFilter ? { entryDate: dateRange } : undefined,
      _sum: { totalAmount: true },
    }),
    prisma.maintenanceJob.aggregate({
      where: {
        ...(workshopId ? { workshopId } : {}),
        ...(hasDateFilter ? { jobDate: dateRange } : {}),
      },
      _sum: { totalCost: true },
    }),
    prisma.tyre.aggregate({
      where: hasDateFilter ? { purchaseDate: dateRange } : undefined,
      _sum: { purchaseCost: true },
    }),
    prisma.expense.aggregate({
      where: hasDateFilter ? { expenseDate: dateRange } : undefined,
      _sum: { amount: true },
    }),
    prisma.battery.aggregate({
      where: hasDateFilter ? { purchaseDate: dateRange } : undefined,
      _sum: { purchaseCost: true },
    }),
    prisma.driverSalaryPayment.aggregate({
      where: hasDateFilter ? { paidAt: dateRange } : undefined,
      _sum: { netSalary: true },
    }),
    prisma.staffSalaryPayment.aggregate({
      where: hasDateFilter ? { paidAt: dateRange } : undefined,
      _sum: { netSalary: true },
    }),
    prisma.driverAdvance.aggregate({
      where: hasDateFilter ? { advanceDate: dateRange } : undefined,
      _sum: { amount: true },
    }),
    prisma.staffAdvance.aggregate({
      where: hasDateFilter ? { advanceDate: dateRange } : undefined,
      _sum: { amount: true },
    }),
  ])

  const driverSalaryCost = Number(driverSalaryAgg._sum.netSalary || 0)
  const staffSalaryCost = Number(staffSalaryAgg._sum.netSalary || 0)
  const driverAdvanceCost = Number(driverAdvanceAgg._sum.amount || 0)
  const staffAdvanceCost = Number(staffAdvanceAgg._sum.amount || 0)

  const fuelCost = Number(fuelAgg._sum.totalAmount || 0)
  const maintenanceCost = Number(maintenanceAgg._sum.totalCost || 0)
  const tyreCost = Number(tyreAgg._sum.purchaseCost || 0)
  const expenseCost = Number(expenseAgg._sum.amount || 0)
  const batteryCost = Number(batteryAgg._sum.purchaseCost || 0)

  const totalCost =
    fuelCost +
    maintenanceCost +
    tyreCost +
    expenseCost +
    batteryCost +
    driverSalaryCost +
    staffSalaryCost +
    driverAdvanceCost +
    staffAdvanceCost

  const netProfit = totalRevenue - totalCost
  const fleetCpk = calculateCPK(totalCost, totalKm)
  const fleetRpk = calculateRPK(totalRevenue, totalKm)

  return {
    totalRevenue,
    totalCost,
    netProfit,
    totalKm,
    fleetCpk,
    fleetRpk,
    vehicleCount,
    activeVehicleCount,
    activeDriverCount,
    driverSalaryCost,
    staffSalaryCost,
    driverAdvanceCost,
    staffAdvanceCost,
    breakdown: {
      fuel: fuelCost,
      maintenance: maintenanceCost,
      tyres: tyreCost,
      expenses: expenseCost,
      batteries: batteryCost,
      driverSalary: driverSalaryCost,
      staffSalary: staffSalaryCost,
      driverAdvance: driverAdvanceCost,
      staffAdvance: staffAdvanceCost,
    },
  }
}