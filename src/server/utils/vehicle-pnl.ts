import type { Prisma } from '@prisma/client'
import prisma from '@/lib/prisma'
import { calculateCPK, calculateRPK } from '@/server/utils/calculations'
import type { PnLEntryCategory, VehicleMonthlyPnL, VehiclePnLEntry } from '@/types/analytics'

export const PNL_ENTRY_CATEGORY_LABELS: Record<PnLEntryCategory, string> = {
  TRIP_REVENUE: 'Trip Revenue',
  FUEL: 'Fuel',
  MAINTENANCE: 'Maintenance',
  TYRE: 'Tyres',
  EXPENSE: 'Expenses',
  BATTERY: 'Batteries',
}

export async function getTargetVehicles(vehicleId?: string) {
  return prisma.vehicle.findMany({
    where: {
      deletedAt: null,
      ...(vehicleId ? { id: vehicleId } : { status: 'ACTIVE' }),
    },
    select: { id: true, vehicleNo: true },
  })
}

export async function fetchVehiclePnLRawData(
  vehicleIds: string[],
  dateFilter?: Prisma.DateTimeFilter
) {
  if (vehicleIds.length === 0) {
    return {
      trips: [],
      fuelEntries: [],
      maintenanceJobs: [],
      tyres: [],
      expenses: [],
      batteries: [],
    }
  }

  const [trips, fuelEntries, maintenanceJobs, tyres, expenses, batteries] = await Promise.all([
    prisma.trip.findMany({
      where: {
        vehicleId: { in: vehicleIds },
        status: 'COMPLETED',
        deletedAt: null,
        ...(dateFilter ? { tripDate: dateFilter } : {}),
      },
      select: {
        id: true,
        vehicleId: true,
        tripDate: true,
        origin: true,
        destination: true,
        socketNo: true,
        partyName: true,
        revenue: true,
        totalKm: true,
        driver: { select: { fullName: true } },
        customer: { select: { name: true } },
      },
      orderBy: { tripDate: 'desc' },
    }),
    prisma.fuelEntry.findMany({
      where: {
        vehicleId: { in: vehicleIds },
        deletedAt: null,
        ...(dateFilter ? { entryDate: dateFilter } : {}),
      },
      select: {
        id: true,
        vehicleId: true,
        entryDate: true,
        fuelType: true,
        litres: true,
        ratePerLitre: true,
        totalAmount: true,
        odometerReading: true,
        driver: { select: { fullName: true } },
        bankAccount: { select: { bankName: true } },
      },
      orderBy: { entryDate: 'desc' },
    }),
    prisma.maintenanceJob.findMany({
      where: {
        vehicleId: { in: vehicleIds },
        deletedAt: null,
        ...(dateFilter ? { jobDate: dateFilter } : {}),
      },
      select: {
        id: true,
        vehicleId: true,
        jobDate: true,
        jobType: true,
        description: true,
        partsCost: true,
        labourCost: true,
        totalCost: true,
        workshop: { select: { name: true } },
        driver: { select: { fullName: true } },
        bankAccount: { select: { bankName: true } },
      },
      orderBy: { jobDate: 'desc' },
    }),
    prisma.tyre.findMany({
      where: {
        vehicleId: { in: vehicleIds },
        deletedAt: null,
        ...(dateFilter ? { purchaseDate: dateFilter } : {}),
      },
      select: {
        id: true,
        vehicleId: true,
        purchaseDate: true,
        brand: true,
        size: true,
        axlePosition: true,
        tyreNumber: true,
        vendorName: true,
        purchaseCost: true,
        driver: { select: { fullName: true } },
        bankAccount: { select: { bankName: true } },
      },
      orderBy: { purchaseDate: 'desc' },
    }),
    prisma.expense.findMany({
      where: {
        vehicleId: { in: vehicleIds },
        deletedAt: null,
        ...(dateFilter ? { expenseDate: dateFilter } : {}),
      },
      select: {
        id: true,
        vehicleId: true,
        expenseDate: true,
        description: true,
        amount: true,
        paymentMode: true,
        paidBy: true,
        remark: true,
        driver: { select: { fullName: true } },
        bankAccount: { select: { bankName: true } },
      },
      orderBy: { expenseDate: 'desc' },
    }),
    prisma.battery.findMany({
      where: {
        vehicleId: { in: vehicleIds },
        deletedAt: null,
        ...(dateFilter ? { purchaseDate: dateFilter } : {}),
      },
      select: {
        id: true,
        vehicleId: true,
        purchaseDate: true,
        brand: true,
        model: true,
        batteryType: true,
        serialNumber: true,
        vendorName: true,
        purchaseCost: true,
        driver: { select: { fullName: true } },
        bankAccount: { select: { bankName: true } },
      },
      orderBy: { purchaseDate: 'desc' },
    }),
  ])

  return { trips, fuelEntries, maintenanceJobs, tyres, expenses, batteries }
}

type RawPnLData = Awaited<ReturnType<typeof fetchVehiclePnLRawData>>

export function computeVehicleMonthlyPnL(
  vehicles: { id: string; vehicleNo: string }[],
  raw: RawPnLData
): VehicleMonthlyPnL[] {
  const monthlyData = new Map<string, VehicleMonthlyPnL>()
  const vehicleMap = new Map(vehicles.map((v) => [v.id, v.vehicleNo]))

  function getOrCreateMonthRow(date: Date | string, vId: string) {
    const d = new Date(date)
    const year = d.getUTCFullYear()
    const monthNum = d.getUTCMonth() + 1
    const monthStr = `${year}-${String(monthNum).padStart(2, '0')}`
    const key = `${vId}-${monthStr}`

    if (!monthlyData.has(key)) {
      monthlyData.set(key, {
        vehicleId: vId,
        vehicleNo: vehicleMap.get(vId) || '',
        month: monthStr,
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

  for (const trip of raw.trips) {
    const data = getOrCreateMonthRow(trip.tripDate, trip.vehicleId)
    data.totalRevenue += Number(trip.revenue)
    data.totalKm += Number(trip.totalKm)
  }

  for (const entry of raw.fuelEntries) {
    const data = getOrCreateMonthRow(entry.entryDate, entry.vehicleId)
    data.fuelCost += Number(entry.totalAmount)
  }

  for (const job of raw.maintenanceJobs) {
    const data = getOrCreateMonthRow(job.jobDate, job.vehicleId)
    data.maintenanceCost += Number(job.totalCost)
  }

  for (const tyre of raw.tyres) {
    const data = getOrCreateMonthRow(tyre.purchaseDate, tyre.vehicleId)
    data.tyreCost += Number(tyre.purchaseCost)
  }

  for (const exp of raw.expenses) {
    if (!exp.vehicleId) continue
    const data = getOrCreateMonthRow(exp.expenseDate, exp.vehicleId)
    data.expenseCost += Number(exp.amount)
  }

  for (const bat of raw.batteries) {
    const data = getOrCreateMonthRow(bat.purchaseDate, bat.vehicleId)
    data.batteryCost += Number(bat.purchaseCost)
  }

  const result: VehicleMonthlyPnL[] = []
  for (const data of monthlyData.values()) {
    data.totalCost =
      data.fuelCost + data.maintenanceCost + data.tyreCost + data.expenseCost + data.batteryCost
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

export function summarizeVehicleMonthlyPnL(monthlyData: VehicleMonthlyPnL[]): VehicleMonthlyPnL[] {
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
    summary.profitMargin =
      summary.totalRevenue > 0 ? (summary.netProfit / summary.totalRevenue) * 100 : 0
    summary.cpk = calculateCPK(summary.totalCost, summary.totalKm)
    summary.rpk = calculateRPK(summary.totalRevenue, summary.totalKm)
  }

  return Array.from(summaryMap.values()).sort((a, b) => a.vehicleNo.localeCompare(b.vehicleNo))
}

export function buildVehiclePnLEntries(
  vehicles: { id: string; vehicleNo: string }[],
  raw: RawPnLData
): VehiclePnLEntry[] {
  const vehicleMap = new Map(vehicles.map((v) => [v.id, v.vehicleNo]))
  const entries: VehiclePnLEntry[] = []

  for (const trip of raw.trips) {
    entries.push({
      id: `trip-${trip.id}`,
      date: trip.tripDate.toISOString(),
      vehicleId: trip.vehicleId,
      vehicleNo: vehicleMap.get(trip.vehicleId) || '',
      category: 'TRIP_REVENUE',
      title: `${trip.origin} → ${trip.destination}`,
      details: trip.socketNo ? `Docket: ${trip.socketNo}` : 'Completed Trip',
      partyOrDriver: trip.partyName || trip.customer?.name || trip.driver?.fullName || null,
      paymentInfo: null,
      amount: Number(trip.revenue),
      totalKm: Number(trip.totalKm),
    })
  }

  for (const fuel of raw.fuelEntries) {
    entries.push({
      id: `fuel-${fuel.id}`,
      date: fuel.entryDate.toISOString(),
      vehicleId: fuel.vehicleId,
      vehicleNo: vehicleMap.get(fuel.vehicleId) || '',
      category: 'FUEL',
      title: `${fuel.fuelType} Fuel (${Number(fuel.litres).toFixed(2)} L)`,
      details: `₹${Number(fuel.ratePerLitre).toFixed(2)}/L · Odo: ${fuel.odometerReading.toLocaleString()} km`,
      partyOrDriver: fuel.driver?.fullName || null,
      paymentInfo: fuel.bankAccount?.bankName || null,
      amount: Number(fuel.totalAmount),
      totalKm: null,
    })
  }

  for (const job of raw.maintenanceJobs) {
    entries.push({
      id: `maint-${job.id}`,
      date: job.jobDate.toISOString(),
      vehicleId: job.vehicleId,
      vehicleNo: vehicleMap.get(job.vehicleId) || '',
      category: 'MAINTENANCE',
      title: `${job.jobType} Maintenance`,
      details:
        job.description ||
        `Parts: ₹${Number(job.partsCost).toFixed(2)} · Labour: ₹${Number(job.labourCost).toFixed(2)}`,
      partyOrDriver: job.workshop?.name || job.driver?.fullName || null,
      paymentInfo: job.bankAccount?.bankName || null,
      amount: Number(job.totalCost),
      totalKm: null,
    })
  }

  for (const tyre of raw.tyres) {
    entries.push({
      id: `tyre-${tyre.id}`,
      date: tyre.purchaseDate.toISOString(),
      vehicleId: tyre.vehicleId,
      vehicleNo: vehicleMap.get(tyre.vehicleId) || '',
      category: 'TYRE',
      title: `Tyre: ${tyre.brand} ${tyre.size}`,
      details: `Axle: ${tyre.axlePosition}${tyre.tyreNumber ? ` · No: ${tyre.tyreNumber}` : ''}`,
      partyOrDriver: tyre.vendorName || tyre.driver?.fullName || null,
      paymentInfo: tyre.bankAccount?.bankName || null,
      amount: Number(tyre.purchaseCost),
      totalKm: null,
    })
  }

  for (const exp of raw.expenses) {
    if (!exp.vehicleId) continue
    entries.push({
      id: `exp-${exp.id}`,
      date: exp.expenseDate.toISOString(),
      vehicleId: exp.vehicleId,
      vehicleNo: vehicleMap.get(exp.vehicleId) || '',
      category: 'EXPENSE',
      title: exp.description,
      details:
        [exp.remark, exp.paidBy ? `Paid by: ${exp.paidBy}` : null].filter(Boolean).join(' · ') ||
        'Vehicle Expense',
      partyOrDriver: exp.driver?.fullName || exp.paidBy || null,
      paymentInfo: [exp.paymentMode, exp.bankAccount?.bankName].filter(Boolean).join(' · ') || null,
      amount: Number(exp.amount),
      totalKm: null,
    })
  }

  for (const bat of raw.batteries) {
    entries.push({
      id: `bat-${bat.id}`,
      date: bat.purchaseDate.toISOString(),
      vehicleId: bat.vehicleId,
      vehicleNo: vehicleMap.get(bat.vehicleId) || '',
      category: 'BATTERY',
      title: `Battery: ${bat.brand}${bat.model ? ` ${bat.model}` : ''}`,
      details:
        [bat.batteryType, bat.serialNumber ? `S/N: ${bat.serialNumber}` : null]
          .filter(Boolean)
          .join(' · ') || 'Battery Purchase',
      partyOrDriver: bat.vendorName || bat.driver?.fullName || null,
      paymentInfo: bat.bankAccount?.bankName || null,
      amount: Number(bat.purchaseCost),
      totalKm: null,
    })
  }

  entries.sort((a, b) => {
    const dateDiff = b.date.localeCompare(a.date)
    if (dateDiff !== 0) return dateDiff
    return a.vehicleNo.localeCompare(b.vehicleNo)
  })

  return entries
}
