import ExcelJS from 'exceljs'
import { getServerSession } from 'next-auth'
import { NextRequest, NextResponse } from 'next/server'
import { authOptions } from '@/server/auth/options'
import prisma from '@/lib/prisma'
import type { Prisma } from '@prisma/client'

export const runtime = 'nodejs'

type ExportValue = string | number | Date | null
type ExportRow = Record<string, ExportValue>
type ExportColumn = { header: string; key: string; width: number }
type ExportDateRange = { filter?: Prisma.DateTimeFilter; error?: string }

function parseExportDateRange(searchParams: URLSearchParams): ExportDateRange {
  const startValue = searchParams.get('startDate') || searchParams.get('dateFrom')
  const endValue = searchParams.get('endDate') || searchParams.get('dateTo')
  const filter: Prisma.DateTimeFilter = {}

  const parseDate = (value: string) => {
    const isDateOnly = /^\d{4}-\d{2}-\d{2}$/.test(value)
    const parsed = new Date(isDateOnly ? `${value}T00:00:00.000Z` : value)
    if (Number.isNaN(parsed.getTime())) return null
    if (isDateOnly && parsed.toISOString().slice(0, 10) !== value) return null
    return { date: parsed, isDateOnly }
  }

  const start = startValue ? parseDate(startValue) : null
  if (startValue && !start) {
    return { error: 'Invalid start date.' }
  }
  if (start) filter.gte = start.date

  const end = endValue ? parseDate(endValue) : null
  if (endValue && !end) {
    return { error: 'Invalid end date.' }
  }
  if (end) {
    let rangeEnd = end.date
    if (end.isDateOnly) {
      const endExclusive = new Date(end.date)
      endExclusive.setUTCDate(endExclusive.getUTCDate() + 1)
      filter.lt = endExclusive
      rangeEnd = endExclusive
    } else {
      filter.lte = end.date
    }

    if (start && rangeEnd && (end.isDateOnly ? start.date >= rangeEnd : start.date > rangeEnd)) {
      return { error: 'Start date must be on or before end date.' }
    }
  }

  return {
    filter: startValue || endValue ? filter : undefined,
  }
}

async function createWorkbook(
  filename: string,
  sheetName: string,
  columns: ExportColumn[],
  rows: ExportRow[]
) {
  const workbook = new ExcelJS.Workbook()
  const worksheet = workbook.addWorksheet(sheetName)
  worksheet.columns = columns
  worksheet.addRows(rows)
  worksheet.views = [{ state: 'frozen', ySplit: 1 }]
  worksheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } }
  worksheet.getRow(1).fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FF1F4E78' },
  }
  worksheet.autoFilter = {
    from: 'A1',
    to: `${String.fromCharCode(64 + columns.length)}1`,
  }

  const file = Buffer.from(await workbook.xlsx.writeBuffer())
  return new NextResponse(file, {
    headers: {
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="${filename}"`,
      'Cache-Control': 'no-store',
    },
  })
}

export async function GET(request: NextRequest, { params }: { params: { resource: string } }) {
  const session = await getServerSession(authOptions)
  if (!session) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 })
  }

  const permissions = session.user.permissions || []
  const resource = params.resource
  const hasPermission = session.user.role === 'ADMIN' 
    || permissions.includes('*') 
    || permissions.includes(`${resource}:read`) 
    || permissions.includes(`${resource}:*`)
    || permissions.includes('exports:read')
    || permissions.includes('exports:*')
  
  if (!hasPermission) {
    return NextResponse.json({ error: 'Insufficient permissions to export this data.' }, { status: 403 })
  }

  try {
    const searchParams = request.nextUrl.searchParams
    const dateRange = parseExportDateRange(searchParams)
    if (dateRange.error) {
      return NextResponse.json({ error: dateRange.error }, { status: 400 })
    }
    const dateFilter = dateRange.filter

    if (params.resource === 'vehicles') {
      const search = searchParams.get('search')
      const ownerType = searchParams.get('ownerType')
      const status = searchParams.get('status')
      const where: Record<string, unknown> = {}

      if (search) {
        where.OR = [
          { vehicleNo: { contains: search, mode: 'insensitive' } },
          { makeModel: { contains: search, mode: 'insensitive' } },
        ]
      }
      if (ownerType === 'OWNED' || ownerType === 'MARKET') where.ownerType = ownerType
      if (status) where.status = status
      if (dateFilter) where.registrationDate = dateFilter

      const vehicles = await prisma.vehicle.findMany({
        where,
        orderBy: { createdAt: 'desc' },
      })

      return createWorkbook('vehicles.xlsx', 'Vehicles', [
        { header: 'Vehicle No', key: 'vehicleNo', width: 18 },
        { header: 'Make/Model', key: 'makeModel', width: 24 },
        { header: 'Year', key: 'year', width: 10 },
        { header: 'Registration Date', key: 'registrationDate', width: 18 },
        { header: 'Capacity (T)', key: 'capacityTonnage', width: 14 },
        { header: 'Owner Type', key: 'ownerType', width: 14 },
        { header: 'Status', key: 'status', width: 14 },
        { header: 'Odometer (km)', key: 'currentOdometer', width: 16 },
        { header: 'Engine Ref', key: 'engineRef', width: 20 },
        { header: 'Chassis Ref', key: 'chassisRef', width: 20 },
      ], vehicles.map((vehicle) => ({
        vehicleNo: vehicle.vehicleNo,
        makeModel: vehicle.makeModel,
        year: vehicle.year,
        registrationDate: vehicle.registrationDate,
        capacityTonnage: Number(vehicle.capacityTonnage),
        ownerType: vehicle.ownerType,
        status: vehicle.status,
        currentOdometer: vehicle.currentOdometer,
        engineRef: vehicle.engineRef,
        chassisRef: vehicle.chassisRef,
      })))
    }

    if (params.resource === 'drivers') {
      const search = searchParams.get('search')
      const status = searchParams.get('status')
      const where: Record<string, unknown> = {}

      if (search) {
        where.OR = [
          { fullName: { contains: search, mode: 'insensitive' } },
          { licenseNumber: { contains: search, mode: 'insensitive' } },
        ]
      }
      if (status) where.status = status
      if (dateFilter) where.createdAt = dateFilter

      const drivers = await prisma.driver.findMany({
        where,
        orderBy: { createdAt: 'desc' },
      })

      return createWorkbook('drivers.xlsx', 'Drivers', [
        { header: 'Name', key: 'fullName', width: 24 },
        { header: 'License Number', key: 'licenseNumber', width: 22 },
        { header: 'License Expiry', key: 'licenseExpiry', width: 18 },
        { header: 'Phone', key: 'phone', width: 18 },
        { header: 'Status', key: 'status', width: 14 },
      ], drivers.map((driver) => ({
        fullName: driver.fullName,
        licenseNumber: driver.licenseNumber,
        licenseExpiry: driver.licenseExpiry,
        phone: driver.phone,
        status: driver.status,
      })))
    }

    if (params.resource === 'trips') {
      const where: Prisma.TripWhereInput = {}
      const tripType = searchParams.get('tripType')

      if (dateFilter) where.tripDate = dateFilter

      if (tripType === 'POINT_TO_POINT' || tripType === 'PACKAGE') {
        where.tripType = tripType
      }

      const trips = await prisma.trip.findMany({
        where,
        orderBy: { tripDate: 'desc' },
        include: {
          vehicle: { select: { vehicleNo: true, makeModel: true } },
          driver: { select: { fullName: true } },
          customer: { select: { name: true } },
        },
      })

      return createWorkbook('trips.xlsx', 'Trips', [
        { header: 'Date', key: 'tripDate', width: 18 },
        { header: 'Vehicle No', key: 'vehicleNo', width: 18 },
        { header: 'Vehicle Model', key: 'vehicleModel', width: 24 },
        { header: 'Driver', key: 'driver', width: 24 },
        { header: 'Party Name', key: 'partyName', width: 24 },
        { header: 'Docket No', key: 'socketNo', width: 18 },
        { header: 'Assigned By', key: 'assignedBy', width: 20 },
        { header: 'POD Status', key: 'podStatus', width: 16 },
        { header: 'Origin', key: 'origin', width: 22 },
        { header: 'Destination', key: 'destination', width: 22 },
        { header: 'KM', key: 'totalKm', width: 12 },
        { header: 'Freight Amount', key: 'freightAmount', width: 18 },
        { header: 'Advance', key: 'advance', width: 16 },
        { header: 'Commission Deduct', key: 'commissionDeduct', width: 20 },
        { header: 'Balance', key: 'balance', width: 16 },
        { header: 'Status', key: 'status', width: 16 },
        { header: 'Trip Type', key: 'tripType', width: 20 },
        { header: 'Narration', key: 'narration', width: 40 },
      ], trips.map((trip) => {
        const freight = Number(trip.freightAmount) || Number(trip.revenue)
        return {
          tripDate: trip.tripDate,
          vehicleNo: trip.vehicle.vehicleNo,
          vehicleModel: trip.vehicle.makeModel,
          driver: trip.driver.fullName,
          partyName: trip.partyName || trip.customer?.name || '',
          socketNo: trip.socketNo,
          assignedBy: trip.assignedBy || '',
          podStatus: trip.podStatus,
          origin: trip.origin,
          destination: trip.destination,
          totalKm: Number(trip.totalKm),
          freightAmount: freight,
          advance: Number(trip.advance),
          commissionDeduct: Number(trip.commissionDeduct),
          balance: freight - Number(trip.advance) - Number(trip.commissionDeduct),
          status: trip.status,
          tripType: trip.tripType,
          narration: trip.narration,
        }
      }))
    }

    if (params.resource === 'expenses') {
      const where: Prisma.ExpenseWhereInput = {}
      if (dateFilter) where.expenseDate = dateFilter

      const expenses = await prisma.expense.findMany({
        where,
        orderBy: { expenseDate: 'desc' },
        include: {
          vehicle: { select: { vehicleNo: true } },
          driver: { select: { fullName: true } },
          bankAccount: { select: { bankName: true, accountNumber: true } },
        },
      })

      return createWorkbook('expenses.xlsx', 'Expenses', [
        { header: 'Date', key: 'expenseDate', width: 18 },
        { header: 'Description', key: 'description', width: 30 },
        { header: 'Amount', key: 'amount', width: 16 },
        { header: 'Vehicle No', key: 'vehicleNo', width: 18 },
        { header: 'Driver', key: 'driver', width: 24 },
        { header: 'Paid By', key: 'paidBy', width: 18 },
        { header: 'Payment Mode', key: 'paymentMode', width: 16 },
        { header: 'Payment Time', key: 'paymentTime', width: 16 },
        { header: 'Bank Account', key: 'bankAccount', width: 24 },
        { header: 'Remark', key: 'remark', width: 30 },
      ], expenses.map((expense) => ({
        expenseDate: expense.expenseDate,
        description: expense.description,
        amount: Number(expense.amount),
        vehicleNo: expense.vehicle?.vehicleNo ?? '',
        driver: expense.driver?.fullName ?? '',
        paidBy: expense.paidBy,
        paymentMode: expense.paymentMode,
        paymentTime: expense.paymentTime,
        bankAccount: expense.bankAccount ? `${expense.bankAccount.bankName} - ${expense.bankAccount.accountNumber}` : '',
        remark: expense.remark,
      })))
    }

    if (params.resource === 'fuel') {
      const where: Prisma.FuelEntryWhereInput = {}
      const vehicleId = searchParams.get('vehicleId')
      const fuelType = searchParams.get('fuelType')

      if (vehicleId) where.vehicleId = vehicleId
      if (
        fuelType === 'DIESEL' ||
        fuelType === 'PETROL' ||
        fuelType === 'CNG' ||
        fuelType === 'ELECTRIC'
      ) {
        where.fuelType = fuelType
      }
      if (dateFilter) where.entryDate = dateFilter

      const entries = await prisma.fuelEntry.findMany({
        where,
        orderBy: { entryDate: 'desc' },
        include: {
          vehicle: { select: { vehicleNo: true, makeModel: true } },
          driver: { select: { fullName: true } },
          bankAccount: { select: { bankName: true, accountNumber: true } },
        },
      })

      return createWorkbook('fuel.xlsx', 'Fuel', [
        { header: 'Date', key: 'entryDate', width: 18 },
        { header: 'Vehicle No', key: 'vehicleNo', width: 18 },
        { header: 'Vehicle Model', key: 'vehicleModel', width: 24 },
        { header: 'Driver', key: 'driver', width: 24 },
        { header: 'Bank Account', key: 'bankAccount', width: 28 },
        { header: 'Fuel Type', key: 'fuelType', width: 14 },
        { header: 'Litres', key: 'litres', width: 14 },
        { header: 'Rate/Litre', key: 'ratePerLitre', width: 16 },
        { header: 'Total Amount', key: 'totalAmount', width: 18 },
        { header: 'Odometer', key: 'odometerReading', width: 16 },
        { header: 'KM Since Last Fill', key: 'kmSinceLastFill', width: 20 },
        { header: 'Fuel Economy (KM/L)', key: 'fuelEconomy', width: 22 },
      ], entries.map((entry) => ({
        entryDate: entry.entryDate,
        vehicleNo: entry.vehicle.vehicleNo,
        vehicleModel: entry.vehicle.makeModel,
        driver: entry.driver?.fullName ?? '',
        bankAccount: entry.bankAccount
          ? `${entry.bankAccount.bankName} - ${entry.bankAccount.accountNumber}`
          : '',
        fuelType: entry.fuelType,
        litres: Number(entry.litres),
        ratePerLitre: Number(entry.ratePerLitre),
        totalAmount: Number(entry.totalAmount),
        odometerReading: entry.odometerReading,
        kmSinceLastFill: Number(entry.kmSinceLastFill),
        fuelEconomy: entry.fuelEconomy === null ? null : Number(entry.fuelEconomy),
      })))
    }

    if (params.resource === 'maintenance') {
      const where: Prisma.MaintenanceJobWhereInput = {}
      const vehicleId = searchParams.get('vehicleId')
      const jobType = searchParams.get('jobType')

      if (vehicleId) where.vehicleId = vehicleId
      if (jobType === 'PREVENTATIVE' || jobType === 'BREAKDOWN') {
        where.jobType = jobType
      }
      if (dateFilter) where.jobDate = dateFilter

      const jobs = await prisma.maintenanceJob.findMany({
        where,
        orderBy: { jobDate: 'desc' },
        include: {
          vehicle: { select: { vehicleNo: true, makeModel: true } },
          workshop: { select: { name: true } },
        },
      })

      return createWorkbook('maintenance.xlsx', 'Maintenance', [
        { header: 'Date', key: 'jobDate', width: 18 },
        { header: 'Vehicle No', key: 'vehicleNo', width: 18 },
        { header: 'Vehicle Model', key: 'vehicleModel', width: 24 },
        { header: 'Odometer (km)', key: 'odometerAtService', width: 16 },
        { header: 'Job Type', key: 'jobType', width: 16 },
        { header: 'Workshop', key: 'workshop', width: 24 },
        { header: 'Parts Cost', key: 'partsCost', width: 16 },
        { header: 'Labour Cost', key: 'labourCost', width: 16 },
        { header: 'Total Cost', key: 'totalCost', width: 16 },
        { header: 'Description', key: 'description', width: 40 },
      ], jobs.map((job) => ({
        jobDate: job.jobDate,
        vehicleNo: job.vehicle.vehicleNo,
        vehicleModel: job.vehicle.makeModel,
        odometerAtService: job.odometerAtService,
        jobType: job.jobType,
        workshop: job.workshop?.name ?? '',
        partsCost: Number(job.partsCost),
        labourCost: Number(job.labourCost),
        totalCost: Number(job.totalCost),
        description: job.description ?? '',
      })))
    }

    if (params.resource === 'tyres') {
      const where: Prisma.TyreWhereInput = {}
      const vehicleId = searchParams.get('vehicleId')
      const status = searchParams.get('status')

      if (vehicleId) where.vehicleId = vehicleId
      if (status) where.status = status
      if (dateFilter) where.purchaseDate = dateFilter

      const tyres = await prisma.tyre.findMany({
        where,
        orderBy: { purchaseDate: 'desc' },
        include: {
          vehicle: { select: { vehicleNo: true, makeModel: true } },
          bankAccount: { select: { bankName: true, accountNumber: true } },
        },
      })

      return createWorkbook('tyres.xlsx', 'Tyres', [
        { header: 'Purchase Date', key: 'purchaseDate', width: 18 },
        { header: 'Vehicle No', key: 'vehicleNo', width: 18 },
        { header: 'Vehicle Model', key: 'vehicleModel', width: 24 },
        { header: 'Axle', key: 'axlePosition', width: 10 },
        { header: 'Brand', key: 'brand', width: 18 },
        { header: 'Size', key: 'size', width: 16 },
        { header: 'Vendor', key: 'vendorName', width: 24 },
        { header: 'Bank Account', key: 'bankAccount', width: 28 },
        { header: 'Purchase Cost', key: 'purchaseCost', width: 16 },
        { header: 'Fitted KM', key: 'fittedOdometer', width: 14 },
        { header: 'Removal KM', key: 'removalOdometer', width: 14 },
        { header: 'Cost/KM', key: 'costPerKm', width: 14 },
        { header: 'Status', key: 'status', width: 14 },
      ], tyres.map((tyre) => ({
        purchaseDate: tyre.purchaseDate,
        vehicleNo: tyre.vehicle.vehicleNo,
        vehicleModel: tyre.vehicle.makeModel,
        axlePosition: tyre.axlePosition,
        brand: tyre.brand,
        size: tyre.size,
        vendorName: tyre.vendorName ?? '',
        bankAccount: tyre.bankAccount
          ? `${tyre.bankAccount.bankName} - ${tyre.bankAccount.accountNumber}`
          : '',
        purchaseCost: Number(tyre.purchaseCost),
        fittedOdometer: tyre.fittedOdometer,
        removalOdometer: tyre.removalOdometer ?? '',
        costPerKm: tyre.costPerKm === null ? '' : Number(tyre.costPerKm),
        status: tyre.status,
      })))
    }

    if (params.resource === 'batteries') {
      const where: Prisma.BatteryWhereInput = {}
      if (dateFilter) where.purchaseDate = dateFilter

      const batteries = await prisma.battery.findMany({
        where,
        orderBy: { purchaseDate: 'desc' },
        include: {
          vehicle: { select: { vehicleNo: true, makeModel: true } },
          driver: { select: { fullName: true } },
        },
      })

      return createWorkbook('batteries.xlsx', 'Batteries', [
        { header: 'Purchase Date', key: 'purchaseDate', width: 18 },
        { header: 'Vehicle No', key: 'vehicleNo', width: 18 },
        { header: 'Vehicle Model', key: 'vehicleModel', width: 24 },
        { header: 'Driver', key: 'driver', width: 24 },
        { header: 'Brand', key: 'brand', width: 18 },
        { header: 'Vendor', key: 'vendorName', width: 24 },
        { header: 'Battery Type', key: 'batteryType', width: 18 },
        { header: 'Model', key: 'model', width: 18 },
        { header: 'Serial Number', key: 'serialNumber', width: 22 },
        { header: 'Purchase Cost', key: 'purchaseCost', width: 16 },
        { header: 'Warranty (Months)', key: 'warrantyMonths', width: 20 },
        { header: 'Warranty Expiry', key: 'warrantyExpiry', width: 18 },
        { header: 'Fitted KM', key: 'fittedOdometer', width: 14 },
        { header: 'Removal KM', key: 'removalOdometer', width: 14 },
        { header: 'Status', key: 'status', width: 14 },
      ], batteries.map((battery) => ({
        purchaseDate: battery.purchaseDate,
        vehicleNo: battery.vehicle.vehicleNo,
        vehicleModel: battery.vehicle.makeModel,
        driver: battery.driver?.fullName ?? '',
        brand: battery.brand,
        vendorName: battery.vendorName ?? '',
        batteryType: battery.batteryType ?? '',
        model: battery.model ?? '',
        serialNumber: battery.serialNumber ?? '',
        purchaseCost: Number(battery.purchaseCost),
        warrantyMonths: battery.warrantyMonths,
        warrantyExpiry: battery.warrantyExpiry,
        fittedOdometer: battery.fittedOdometer,
        removalOdometer: battery.removalOdometer ?? '',
        status: battery.status,
      })))
    }

    return NextResponse.json({ error: 'Export type not found.' }, { status: 404 })
  } catch (error) {
    console.error(`Failed to export ${params.resource}`, error)
    return NextResponse.json({ error: 'Could not create the Excel file.' }, { status: 500 })
  }
}
