import prisma from '@/lib/prisma'
import { createVehicleSchema } from '@/types/vehicle'
import { Decimal } from '@prisma/client/runtime/library'
import { writeAuditLog } from '@/lib/audit-log'

export class VehicleService {
  static async create(input: { vehicleNo: string }) {
    const validated = createVehicleSchema.parse(input)

    const vehicle = await prisma.vehicle.create({
      data: {
        ...validated,
        vehicleNo: validated.vehicleNo.toUpperCase(),
      },
    })

    await writeAuditLog({ entityType: 'Vehicle', entityId: vehicle.id, action: 'CREATE', after: vehicle })
    return {
      ...vehicle,
      capacityTonnage: Number(vehicle.capacityTonnage),
    }
  }

  static async update(id: string, input: { vehicleNo: string }) {
    const validated = createVehicleSchema.partial().parse({ ...input, id })
    const before = await prisma.vehicle.findUnique({ where: { id } })

    const data: Record<string, unknown> = { ...validated }
    if (data.vehicleNo) {
      data.vehicleNo = (data.vehicleNo as string).toUpperCase()
    }

    const vehicle = await prisma.vehicle.update({
      where: { id },
      data,
    })

    await writeAuditLog({ entityType: 'Vehicle', entityId: id, action: 'DELETE', before, after: vehicle })
    return {
      ...vehicle,
      capacityTonnage: Number(vehicle.capacityTonnage),
    }
  }

  static async delete(id: string) {
    const activeTrips = await prisma.trip.count({
      where: {
        vehicleId: id,
        status: { in: ['SCHEDULED', 'IN_PROGRESS'] },
      },
    })

    if (activeTrips > 0) {
      throw new Error('Cannot delete vehicle with active trips')
    }

    const before = await prisma.vehicle.findUnique({ where: { id } })
    const vehicle = await prisma.vehicle.update({
      where: { id },
      data: { status: 'INACTIVE' },
    })
    await writeAuditLog({ entityType: 'Vehicle', entityId: id, action: 'UPDATE', before, after: vehicle })
  }

  static async findById(id: string) {
    const vehicle = await prisma.vehicle.findUnique({
      where: { id },
      include: {
        trips: {
          take: 10,
          orderBy: { tripDate: 'desc' },
          include: {
            driver: { select: { fullName: true } },
            customer: { select: { name: true } },
            bankAccount: { select: { bankName: true, accountNumber: true } },
          },
        },
        fuelEntries: {
          take: 10,
          orderBy: { entryDate: 'desc' },
          include: {
            driver: { select: { id: true, fullName: true } },
          },
        },
        maintenanceJobs: {
          take: 10,
          orderBy: { jobDate: 'desc' },
        },
        tyres: {
          take: 10,
          orderBy: { purchaseDate: 'desc' },
        },
        batteries: {
          orderBy: { purchaseDate: 'desc' },
          include: {
            driver: { select: { fullName: true } },
          },
        },
        vehicleDocuments: {
          orderBy: { expiryDate: 'asc' },
        },
      },
    })

    if (!vehicle) return null

    return {
      ...vehicle,
      capacityTonnage: Number(vehicle.capacityTonnage),
      trips: vehicle.trips.map((trip) => ({
        ...trip,
        totalKm: Number(trip.totalKm),
        freightAmount: Number(trip.freightAmount),
        revenue: Number(trip.revenue),
        advance: Number(trip.advance),
        commissionDeduct: Number(trip.commissionDeduct),
      })),
      fuelEntries: vehicle.fuelEntries.map((entry) => ({
        ...entry,
        litres: Number(entry.litres),
        ratePerLitre: Number(entry.ratePerLitre),
        totalAmount: Number(entry.totalAmount),
        kmSinceLastFill: Number(entry.kmSinceLastFill),
        fuelEconomy: entry.fuelEconomy ? Number(entry.fuelEconomy) : null,
      })),
      maintenanceJobs: vehicle.maintenanceJobs.map((job) => ({
        ...job,
        partsCost: Number(job.partsCost),
        labourCost: Number(job.labourCost),
        totalCost: Number(job.totalCost),
      })),
      tyres: vehicle.tyres.map((tyre) => ({
        ...tyre,
        purchaseCost: Number(tyre.purchaseCost),
        costPerKm: tyre.costPerKm ? Number(tyre.costPerKm) : null,
      })),
      batteries: vehicle.batteries.map((battery) => ({
        ...battery,
        purchaseCost: Number(battery.purchaseCost),
      })),
      vehicleDocuments: vehicle.vehicleDocuments.map((document) => ({
        ...document,
        renewalCost: Number(document.renewalCost),
      })),
    }
  }

  static async findAll(page: number, limit: number) {
    const skip = (page - 1) * limit
    const [vehicles, total] = await Promise.all([
      prisma.vehicle.findMany({
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
      }),
      prisma.vehicle.count(),
    ])

    return {
      vehicles: vehicles.map((v) => ({
        ...v,
        capacityTonnage: Number(v.capacityTonnage),
      })),
      total,
    }
  }

  static async search(
    page: number,
    limit: number,
    search?: string,
    ownerType?: string,
    status?: string
  ) {
    const skip = (page - 1) * limit
    const where: Record<string, unknown> = {}

    if (search) {
      where.OR = [
        { vehicleNo: { contains: search, mode: 'insensitive' } },
        { makeModel: { contains: search, mode: 'insensitive' } },
      ]
    }

    if (ownerType) {
      where.ownerType = ownerType as 'OWNED' | 'MARKET'
    }

    if (status) {
      where.status = status
    }

    const [vehicles, total] = await Promise.all([
      prisma.vehicle.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
      }),
      prisma.vehicle.count({ where }),
    ])

    return {
      vehicles: vehicles.map((v) => ({
        ...v,
        capacityTonnage: Number(v.capacityTonnage),
      })),
      total,
    }
  }
}
