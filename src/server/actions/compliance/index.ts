'use server'

import { getServerSession } from 'next-auth'
import { authOptions } from '@/server/auth/options'
import { z } from 'zod'
import path from 'path'
import prisma from '@/lib/prisma'
import { revalidatePath } from 'next/cache'
import { CreateDocumentSchema, UpdateDocumentSchema } from '@/server/utils/validators'
import { calculateDaysToExpiry, calculateAlertStatus } from '@/server/utils/calculations'
import { requirePermission } from '@/lib/permissions'
import { writeAuditLog } from '@/lib/audit-log'

async function checkComplianceAuth(action: 'read' | 'create' | 'update' | 'delete', entityModule?: 'drivers' | 'vehicles') {
  const session = await getServerSession(authOptions)
  if (!session) {
    return { success: false, error: 'Authentication required', session: null }
  }
  const permissions = session.user.permissions || []
  const hasCompliance = requirePermission(permissions, 'compliance', action, session.user.role)
  const hasEntityPermission = entityModule
    ? requirePermission(permissions, entityModule, action, session.user.role)
    : false
  if (!hasCompliance && !hasEntityPermission) {
    return { success: false, error: `Insufficient permissions to ${action} compliance documents`, session: null }
  }
  return { success: true, session }
}

export async function createVehicleDocument(
  vehicleId: string,
  input: z.infer<typeof CreateDocumentSchema>
) {
  const auth = await checkComplianceAuth('create', 'vehicles')
  if (!auth.success) throw new Error(auth.error)

  const validated = CreateDocumentSchema.parse(input)

  const daysToExpiry = calculateDaysToExpiry(validated.expiryDate)
  const alertStatus = calculateAlertStatus(daysToExpiry)

  const document = await prisma.vehicleDocument.create({
    data: {
      ...validated,
      vehicleId,
      daysToExpiry,
      alertStatus,
    },
    include: {
      vehicle: true,
    },
  })

  await writeAuditLog({ entityType: 'VehicleDocument', entityId: document.id, action: 'CREATE', after: document })
  revalidatePath('/compliance')
  revalidatePath(`/vehicles/${vehicleId}`)

  return document
}

export async function deleteVehicleDocument(id: string) {
  const auth = await checkComplianceAuth('delete', 'vehicles')
  if (!auth.success) throw new Error(auth.error)

  const document = await prisma.vehicleDocument.findUnique({ where: { id } })
  if (!document) throw new Error('Document not found')

  await prisma.vehicleDocument.delete({ where: { id } })
  await writeAuditLog({ entityType: 'VehicleDocument', entityId: id, action: 'DELETE', before: document })

  if (document.fileUrl) {
    const filename = document.fileUrl.split('/').pop()
    if (filename) {
      const uploadDirectory = path.join(process.env.DOCUMENT_UPLOAD_DIR || path.join(process.cwd(), 'uploads'), 'vehicle-documents')
      const { rm } = await import('fs/promises')
      try {
        await rm(path.join(uploadDirectory, filename), { force: true })
      } catch {}
    }
  }

  revalidatePath('/compliance')
  revalidatePath(`/vehicles/${document.vehicleId}`)

  return { success: true }
}

export async function createDriverDocument(
  driverId: string,
  input: z.infer<typeof CreateDocumentSchema>
) {
  const auth = await checkComplianceAuth('create', 'drivers')
  if (!auth.success) throw new Error(auth.error)

  const validated = CreateDocumentSchema.parse(input)

  const daysToExpiry = calculateDaysToExpiry(validated.expiryDate)
  const alertStatus = calculateAlertStatus(daysToExpiry)

  const document = await prisma.driverDocument.create({
    data: {
      ...validated,
      driverId,
      daysToExpiry,
      alertStatus,
    },
    include: {
      driver: true,
    },
  })

  await writeAuditLog({ entityType: 'DriverDocument', entityId: document.id, action: 'CREATE', after: document })
  revalidatePath('/compliance')
  revalidatePath(`/drivers/${driverId}`)

  return document
}

export async function updateDocument(
  id: string,
  entityType: 'VEHICLE' | 'DRIVER',
  input: z.infer<typeof UpdateDocumentSchema>
) {
  const auth = await checkComplianceAuth('update', entityType === 'VEHICLE' ? 'vehicles' : 'drivers')
  if (!auth.success) throw new Error(auth.error)

  const validated = UpdateDocumentSchema.parse(input)

  const data = { ...validated }
  if (validated.expiryDate) {
    const daysToExpiry = calculateDaysToExpiry(validated.expiryDate)
    const alertStatus = calculateAlertStatus(daysToExpiry)
    Object.assign(data, { daysToExpiry, alertStatus })
  }

  if (entityType === 'VEHICLE') {
    const before = await prisma.vehicleDocument.findUnique({ where: { id } })
    const document = await prisma.vehicleDocument.update({
      where: { id },
      data,
      include: {
        vehicle: true,
      },
    })

    await writeAuditLog({ entityType: 'VehicleDocument', entityId: id, action: 'UPDATE', before, after: document })
    revalidatePath('/compliance')
    revalidatePath(`/vehicles/${document.vehicleId}`)

    return document
  } else {
    const before = await prisma.driverDocument.findUnique({ where: { id } })
    const document = await prisma.driverDocument.update({
      where: { id },
      data,
      include: {
        driver: true,
      },
    })

    await writeAuditLog({ entityType: 'DriverDocument', entityId: id, action: 'UPDATE', before, after: document })
    revalidatePath('/compliance')
    revalidatePath(`/drivers/${document.driverId}`)

    return document
  }
}

export async function renewDocument(
  id: string,
  entityType: 'VEHICLE' | 'DRIVER',
  newExpiryDate: Date
) {
  const auth = await checkComplianceAuth('update', entityType === 'VEHICLE' ? 'vehicles' : 'drivers')
  if (!auth.success) throw new Error(auth.error)

  const today = new Date()

  const daysToExpiry = calculateDaysToExpiry(newExpiryDate)
  const alertStatus = calculateAlertStatus(daysToExpiry)

  if (entityType === 'VEHICLE') {
    const before = await prisma.vehicleDocument.findUnique({ where: { id } })
    const document = await prisma.vehicleDocument.update({
      where: { id },
      data: {
        issueDate: today,
        expiryDate: newExpiryDate,
        daysToExpiry,
        alertStatus,
      },
      include: {
        vehicle: true,
      },
    })

    await writeAuditLog({ entityType: 'VehicleDocument', entityId: id, action: 'UPDATE', before, after: document })
    revalidatePath('/compliance')
    revalidatePath(`/vehicles/${document.vehicleId}`)

    return document
  } else {
    const before = await prisma.driverDocument.findUnique({ where: { id } })
    const document = await prisma.driverDocument.update({
      where: { id },
      data: {
        issueDate: today,
        expiryDate: newExpiryDate,
        daysToExpiry,
        alertStatus,
      },
      include: {
        driver: true,
      },
    })

    await writeAuditLog({ entityType: 'DriverDocument', entityId: id, action: 'UPDATE', before, after: document })
    revalidatePath('/compliance')
    revalidatePath(`/drivers/${document.driverId}`)

    return document
  }
}

export async function listVehicleDocuments(filters: {
  vehicleId?: string
  documentType?: string
  alertStatus?: string
  page?: number
  limit?: number
}) {
  const auth = await checkComplianceAuth('read', 'vehicles')
  if (!auth.success) throw new Error(auth.error)

  const { vehicleId, documentType, alertStatus, page = 1, limit = 20 } = filters

  const where: any = {}

  if (vehicleId) where.vehicleId = vehicleId
  if (documentType) where.documentType = documentType
  if (alertStatus) where.alertStatus = alertStatus

  const [documents, total] = await Promise.all([
    prisma.vehicleDocument.findMany({
      where,
      skip: (page - 1) * limit,
      take: limit,
      orderBy: { expiryDate: 'asc' },
      include: {
        vehicle: true,
      },
    }),
    prisma.vehicleDocument.count({ where }),
  ])

  return {
    documents,
    total,
    page,
    limit,
    totalPages: Math.ceil(total / limit),
  }
}

export async function deleteDriverDocument(id: string) {
  const auth = await checkComplianceAuth('delete', 'drivers')
  if (!auth.success) throw new Error(auth.error)

  const document = await prisma.driverDocument.findUnique({ where: { id } })
  if (!document) throw new Error('Document not found')

  await prisma.driverDocument.delete({ where: { id } })
  await writeAuditLog({ entityType: 'DriverDocument', entityId: id, action: 'DELETE', before: document })

  if (document.fileUrl) {
    const filename = document.fileUrl.split('/').pop()
    if (filename) {
      const uploadDirectory = path.join(process.env.DOCUMENT_UPLOAD_DIR || path.join(process.cwd(), 'uploads'), 'driver-documents')
      const { rm } = await import('fs/promises')
      try {
        await rm(path.join(uploadDirectory, filename), { force: true })
      } catch {}
    }
  }

  revalidatePath('/compliance')
  revalidatePath(`/drivers/${document.driverId}`)

  return { success: true }
}

export async function listDriverDocuments(filters: {
  driverId?: string
  documentType?: string
  alertStatus?: string
  page?: number
  limit?: number
}) {
  const auth = await checkComplianceAuth('read', 'drivers')
  if (!auth.success) throw new Error(auth.error)

  const { driverId, documentType, alertStatus, page = 1, limit = 20 } = filters

  const where: any = {}

  if (driverId) where.driverId = driverId
  if (documentType) where.documentType = documentType
  if (alertStatus) where.alertStatus = alertStatus

  const [documents, total] = await Promise.all([
    prisma.driverDocument.findMany({
      where,
      skip: (page - 1) * limit,
      take: limit,
      orderBy: { expiryDate: 'asc' },
      include: {
        driver: true,
      },
    }),
    prisma.driverDocument.count({ where }),
  ])

  return {
    documents,
    total,
    page,
    limit,
    totalPages: Math.ceil(total / limit),
  }
}

export async function getExpiryAlerts() {
  const auth = await checkComplianceAuth('read')
  if (!auth.success) throw new Error(auth.error)

  const vehicleDocuments = await prisma.vehicleDocument.findMany({
    where: {
      alertStatus: { in: ['RED', 'AMBER'] },
    },
    include: {
      vehicle: true,
    },
  })

  const driverDocuments = await prisma.driverDocument.findMany({
    where: {
      alertStatus: { in: ['RED', 'AMBER'] },
    },
    include: {
      driver: true,
    },
  })

  const alerts = [
    ...vehicleDocuments.map((doc) => ({
      documentId: doc.id,
      documentType: (doc.customType || doc.documentType).replace(/_/g, ' '),
      entityId: doc.vehicleId,
      entityType: 'VEHICLE' as const,
      entityName: doc.vehicle.vehicleNo,
      expiryDate: doc.expiryDate,
      daysToExpiry: doc.daysToExpiry ?? 0,
      alertStatus: doc.alertStatus,
    })),
    ...driverDocuments.map((doc) => ({
      documentId: doc.id,
      documentType: (doc.customType || doc.documentType).replace(/_/g, ' '),
      entityId: doc.driverId,
      entityType: 'DRIVER' as const,
      entityName: doc.driver.fullName,
      expiryDate: doc.expiryDate,
      daysToExpiry: doc.daysToExpiry ?? 0,
      alertStatus: doc.alertStatus,
    })),
  ]

  alerts.sort((a, b) => a.daysToExpiry - b.daysToExpiry)

  return alerts
}

async function buildExpiryAlerts(where: { expiryDate: { gte?: Date; lt?: Date } }) {
  const [vehicleDocuments, driverDocuments] = await Promise.all([
    prisma.vehicleDocument.findMany({
      where,
      include: { vehicle: true },
    }),
    prisma.driverDocument.findMany({
      where,
      include: { driver: true },
    }),
  ])

  const alerts = [
    ...vehicleDocuments.map((doc) => {
      const daysToExpiry = calculateDaysToExpiry(doc.expiryDate)
      return {
        documentId: doc.id,
        documentType: (doc.customType || doc.documentType).replace(/_/g, ' '),
        entityId: doc.vehicleId,
        entityType: 'VEHICLE' as const,
        entityName: doc.vehicle.vehicleNo,
        expiryDate: doc.expiryDate,
        daysToExpiry,
        alertStatus: calculateAlertStatus(daysToExpiry),
      }
    }),
    ...driverDocuments.map((doc) => {
      const daysToExpiry = calculateDaysToExpiry(doc.expiryDate)
      return {
        documentId: doc.id,
        documentType: (doc.customType || doc.documentType).replace(/_/g, ' '),
        entityId: doc.driverId,
        entityType: 'DRIVER' as const,
        entityName: doc.driver.fullName,
        expiryDate: doc.expiryDate,
        daysToExpiry,
        alertStatus: calculateAlertStatus(daysToExpiry),
      }
    }),
  ]

  return alerts
}

export async function getUpcomingExpiries() {
  const auth = await checkComplianceAuth('read')
  if (!auth.success) throw new Error(auth.error)

  const today = new Date()
  today.setHours(0, 0, 0, 0)

  const alerts = await buildExpiryAlerts({ expiryDate: { gte: today } })
  alerts.sort((a, b) => a.daysToExpiry - b.daysToExpiry)
  return alerts
}

export async function getExpiredExpiries() {
  const auth = await checkComplianceAuth('read')
  if (!auth.success) throw new Error(auth.error)

  const today = new Date()
  today.setHours(0, 0, 0, 0)

  const alerts = await buildExpiryAlerts({ expiryDate: { lt: today } })
  alerts.sort((a, b) => b.daysToExpiry - a.daysToExpiry)
  return alerts
}

export async function recalculateAlerts() {
  const auth = await checkComplianceAuth('update')
  if (!auth.success) throw new Error(auth.error)

  const vehicleDocuments = await prisma.vehicleDocument.findMany()
  const driverDocuments = await prisma.driverDocument.findMany()

  const updates = [
    ...vehicleDocuments.map((doc) => {
      const daysToExpiry = calculateDaysToExpiry(doc.expiryDate)
      const alertStatus = calculateAlertStatus(daysToExpiry)
      return prisma.vehicleDocument.update({
        where: { id: doc.id },
        data: { daysToExpiry, alertStatus },
      })
    }),
    ...driverDocuments.map((doc) => {
      const daysToExpiry = calculateDaysToExpiry(doc.expiryDate)
      const alertStatus = calculateAlertStatus(daysToExpiry)
      return prisma.driverDocument.update({
        where: { id: doc.id },
        data: { daysToExpiry, alertStatus },
      })
    }),
  ]

  await prisma.$transaction(updates)

  revalidatePath('/compliance')
  revalidatePath('/dashboard')

  return { updated: updates.length }
}
