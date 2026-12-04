import prisma from '@/lib/prisma'
import { CreateDriverSchema, type CreateDriverInput, type DriverStatus } from '@/types/driver'
import { Decimal } from '@prisma/client/runtime/library'
import type { DocumentType as PrismaDocumentType } from '@prisma/client'
import { writeAuditLog } from '@/lib/audit-log'

export class DriverService {
  static async create(input: { fullName: string }) {
    const validated = CreateDriverSchema.parse(input)

    const licenseNumber = validated.licenseNumber.toUpperCase()
    const existing = await prisma.driver.findUnique({ where: { licenseNumber } })
    if (existing) {
      return { ...existing, baseSalary: Number(existing.baseSalary) }
    }
    const driver = await prisma.driver.create({
      data: {
        ...validated,
        licenseNumber,
        baseSalary: new Decimal(validated.baseSalary),
      },
    })

    await writeAuditLog({ entityType: 'Driver', entityId: driver.id, action: 'CREATE', after: driver })
    return {
      ...driver,
      baseSalary: Number(driver.baseSalary),
    }
  }

  static async update(id: string, input: Partial<CreateDriverInput>) {
    const validated = CreateDriverSchema.partial().parse({ ...input, id })
    const before = await prisma.driver.findUnique({ where: { id } })

    const data: Record<string, unknown> = { ...validated }
    if (data.licenseNumber) {
      data.licenseNumber = (data.licenseNumber as string).toUpperCase()
    }
    if (data.baseSalary !== undefined) {
      data.baseSalary = new Decimal(data.baseSalary as number)
    }

    const driver = await prisma.driver.update({
      where: { id },
      data,
    })

    await writeAuditLog({ entityType: 'Driver', entityId: id, action: 'DELETE', before, after: driver })
    return {
      ...driver,
      baseSalary: Number(driver.baseSalary),
    }
  }

  static async delete(id: string) {
    return this.setStatus(id, 'INACTIVE')
  }

  static async setStatus(id: string, status: DriverStatus) {
    const before = await prisma.driver.findFirst({ where: { id, deletedAt: null } })
    if (!before) {
      throw new Error('Driver not found')
    }

    if (before.status === status) {
      return before
    }

    if (status === 'INACTIVE') {
      const activeTrips = await prisma.trip.count({
        where: {
          driverId: id,
          status: { in: ['SCHEDULED', 'IN_PROGRESS'] },
        },
      })

      if (activeTrips > 0) {
        throw new Error('Cannot deactivate driver with active trips')
      }
    }

    const driver = await prisma.driver.update({
      where: { id },
      data: { status },
    })
    await writeAuditLog({ entityType: 'Driver', entityId: id, action: 'UPDATE', before, after: driver })
    return driver
  }

  static async findById(id: string) {
    const driver = await prisma.driver.findUnique({
      where: { id },
      include: {
        trips: {
          take: 10,
          orderBy: { tripDate: 'desc' },
          include: {
            driver: { select: { fullName: true } },
            vehicle: { select: { vehicleNo: true } },
            customer: { select: { name: true } },
            bankAccount: { select: { bankName: true, accountNumber: true } },
          },
        },
        driverDocuments: {
          orderBy: { expiryDate: 'asc' },
        },
      },
    })

    if (!driver) return null

    return {
      ...driver,
      baseSalary: Number(driver.baseSalary),
      trips: driver.trips.map((trip) => ({
        ...trip,
        totalKm: Number(trip.totalKm),
        freightAmount: Number(trip.freightAmount),
        revenue: Number(trip.revenue),
        advance: Number(trip.advance),
        commissionDeduct: Number(trip.commissionDeduct),
      })),
      driverDocuments: driver.driverDocuments.map((doc) => ({
        ...doc,
        renewalCost: Number(doc.renewalCost),
      })),
    }
  }

  static async findAll(page: number, limit: number) {
    const skip = (page - 1) * limit
    const [drivers, total] = await Promise.all([
      prisma.driver.findMany({
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
      }),
      prisma.driver.count(),
    ])

    return {
      drivers: drivers.map((d) => ({
        ...d,
        baseSalary: Number(d.baseSalary),
      })),
      total,
    }
  }

  static async search(
    page: number,
    limit: number,
    search?: string,
    status?: string
  ) {
    const now = new Date()
    const skip = (page - 1) * limit
    const where: Record<string, unknown> = {}

    if (search) {
      where.OR = [
        { fullName: { contains: search, mode: 'insensitive' } },
        { licenseNumber: { contains: search, mode: 'insensitive' } },
      ]
    }

    if (status) {
      where.status = status
    }

    const [drivers, total, salaryGroups, advanceGroups, allTimeSalaryGroups, allTimeAdvanceGroups] = await Promise.all([
      prisma.driver.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
      }),
      prisma.driver.count({ where }),
      prisma.driverSalaryPayment.groupBy({
        by: ['driverId'],
        where: { salaryYear: now.getFullYear(), salaryMonth: now.getMonth() + 1 },
        _sum: { netSalary: true },
      }),
      prisma.driverAdvance.groupBy({
        by: ['driverId'],
        where: {
          advanceDate: {
            gte: new Date(now.getFullYear(), now.getMonth(), 1),
            lte: new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999),
          },
        },
        _sum: { amount: true },
      }),
      prisma.driverSalaryPayment.groupBy({
        by: ['driverId'],
        _sum: { netSalary: true },
      }),
      prisma.driverAdvance.groupBy({
        by: ['driverId'],
        _sum: { amount: true },
      }),
    ])

    const salaryMap = new Map(
      salaryGroups.map((g) => [g.driverId, Number(g._sum.netSalary || 0)])
    )
    const advanceMap = new Map(
      advanceGroups.map((g) => [g.driverId, Number(g._sum.amount || 0)])
    )
    const allTimeSalaryMap = new Map(
      allTimeSalaryGroups.map((g) => [g.driverId, Number(g._sum.netSalary || 0)])
    )
    const allTimeAdvanceMap = new Map(
      allTimeAdvanceGroups.map((g) => [g.driverId, Number(g._sum.amount || 0)])
    )

    return {
      drivers: drivers.map((d) => {
        const baseSalary = Number(d.baseSalary)
        const allTimeSalary = allTimeSalaryMap.get(d.id) ?? 0
        const allTimeAdvances = allTimeAdvanceMap.get(d.id) ?? 0
        return {
          ...d,
          baseSalary,
          monthlySalary: salaryMap.get(d.id) ?? baseSalary,
          advancePay: advanceMap.get(d.id) ?? 0,
          totalCost: allTimeSalary + allTimeAdvances,
        }
      }),
      total,
    }
  }

  static async createDocument(input: {
    driverId: string
    documentType: PrismaDocumentType
    customType: string | null
    documentNumber: string | null
    issueDate: Date
    expiryDate: Date
    renewalCost: number
    fileUrl: string | null
    daysToExpiry: number
    alertStatus: 'GREEN' | 'AMBER' | 'RED'
  }) {
    const document = await prisma.driverDocument.create({
      data: {
        ...input,
        renewalCost: new Decimal(input.renewalCost),
        daysToExpiry: input.daysToExpiry,
        alertStatus: input.alertStatus,
      },
    })

    await writeAuditLog({
      entityType: 'DriverDocument',
      entityId: document.id,
      action: 'CREATE',
      after: document,
    })
    return {
      ...document,
      renewalCost: Number(document.renewalCost),
    }
  }

  static async updateDocument(id: string, input: Record<string, unknown>) {
    const data: Record<string, unknown> = { ...input }
    if (data.renewalCost !== undefined) {
      data.renewalCost = new Decimal(data.renewalCost as number)
    }

    const before = await prisma.driverDocument.findUnique({ where: { id } })
    const document = await prisma.driverDocument.update({
      where: { id },
      data,
    })

    await writeAuditLog({
      entityType: 'DriverDocument',
      entityId: id,
      action: 'UPDATE',
      before,
      after: document,
    })
    return {
      ...document,
      renewalCost: Number(document.renewalCost),
    }
  }

  static async getDocuments(driverId: string) {
    const documents = await prisma.driverDocument.findMany({
      where: { driverId },
      orderBy: { expiryDate: 'asc' },
    })

    return documents.map((doc) => ({
      ...doc,
      renewalCost: Number(doc.renewalCost),
    }))
  }
}