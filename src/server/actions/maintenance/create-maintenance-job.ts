'use server'

import { getServerSession } from 'next-auth'
import { authOptions } from '@/server/auth/options'
import { z } from 'zod'
import prisma from '@/lib/prisma'
import { revalidatePath } from 'next/cache'
import { CreateMaintenanceJobSchema, UpdateMaintenanceJobSchema } from '@/server/utils/validators'
import { requirePermission } from '@/lib/permissions'
import { writeAuditLog } from '@/lib/audit-log'

async function checkAuth(action: 'read' | 'create' | 'update' | 'delete') {
  const session = await getServerSession(authOptions)
  if (!session) {
    return { success: false, error: 'Authentication required', session: null }
  }
  if (!requirePermission(session.user.permissions || [], 'maintenance', action, session.user.role)) {
    return { success: false, error: `Insufficient permissions to ${action} maintenance jobs`, session: null }
  }
  return { success: true, session }
}

export async function createMaintenanceJobAction(input: z.infer<typeof CreateMaintenanceJobSchema>) {
  const auth = await checkAuth('create')
  if (!auth.success) return { success: false, error: auth.error }

  try {
    const validated = CreateMaintenanceJobSchema.parse(input)

    const totalCost = Number(validated.partsCost) + Number(validated.labourCost)

    const job = await prisma.maintenanceJob.create({
      data: {
        ...validated,
        partsCost: validated.partsCost,
        labourCost: validated.labourCost,
        totalCost,
      },
      include: {
        vehicle: true,
        workshop: true,
        driver: true,
      },
    })

    await writeAuditLog({ entityType: 'MaintenanceJob', entityId: job.id, action: 'CREATE', after: job })
    revalidatePath('/maintenance')
    revalidatePath('/dashboard')

    return { success: true, data: job }
  } catch (error) {
    if (error instanceof Error) {
      return { success: false, error: error.message }
    }
    return { success: false, error: 'An unknown error occurred' }
  }
}

export async function updateMaintenanceJobAction(id: string, input: z.infer<typeof UpdateMaintenanceJobSchema>) {
  const auth = await checkAuth('update')
  if (!auth.success) return { success: false, error: auth.error }

  try {
    const validated = UpdateMaintenanceJobSchema.parse(input)
    const before = await prisma.maintenanceJob.findUnique({ where: { id } })

    const totalCost = Number(validated.partsCost ?? 0) + Number(validated.labourCost ?? 0)

    const job = await prisma.maintenanceJob.update({
      where: { id },
      data: {
        ...validated,
        totalCost,
      },
      include: {
        vehicle: true,
        workshop: true,
        driver: true,
      },
    })

    await writeAuditLog({ entityType: 'MaintenanceJob', entityId: id, action: 'UPDATE', before, after: job })
    revalidatePath('/maintenance')
    revalidatePath(`/maintenance/${id}`)

    return { success: true, data: job }
  } catch (error) {
    if (error instanceof Error) {
      return { success: false, error: error.message }
    }
    return { success: false, error: 'An unknown error occurred' }
  }
}

export async function deleteMaintenanceJobAction(id: string) {
  const auth = await checkAuth('delete')
  if (!auth.success) return { success: false, error: auth.error }

  try {
    const job = await prisma.maintenanceJob.delete({
      where: { id },
    })

    await writeAuditLog({ entityType: 'MaintenanceJob', entityId: id, action: 'DELETE', before: job })
    revalidatePath('/maintenance')

    return { success: true, data: job }
  } catch (error) {
    if (error instanceof Error) {
      return { success: false, error: error.message }
    }
    return { success: false, error: 'An unknown error occurred' }
  }
}

export async function listMaintenanceJobsAction(filters: {
  page?: number
  limit?: number
  vehicleId?: string
  jobType?: string
  startDate?: string
  endDate?: string
}) {
  const auth = await checkAuth('read')
  if (!auth.success) return { success: false, error: auth.error }

  try {
    const { page = 1, limit = 20, vehicleId, jobType, startDate, endDate } = filters

    const where: any = {}

    if (vehicleId) where.vehicleId = vehicleId
    if (jobType) where.jobType = jobType

    if (startDate || endDate) {
      where.jobDate = {}
      if (startDate) where.jobDate.gte = new Date(startDate)
      if (endDate) where.jobDate.lte = new Date(endDate)
    }

    const [jobs, total] = await Promise.all([
      prisma.maintenanceJob.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { jobDate: 'desc' },
      include: {
        vehicle: true,
        workshop: true,
        driver: true,
        bankAccount: true,
      },
      }),
      prisma.maintenanceJob.count({ where }),
    ])

    return {
      success: true,
      jobs,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    }
  } catch (error) {
    if (error instanceof Error) {
      return { success: false, error: error.message }
    }
    return { success: false, error: 'An unknown error occurred' }
  }
}

export async function getMaintenanceJobAction(id: string) {
  const auth = await checkAuth('read')
  if (!auth.success) return { success: false, error: auth.error }

  try {
    const job = await prisma.maintenanceJob.findUnique({
      where: { id },
      include: {
        vehicle: true,
        workshop: true,
        driver: true,
      },
    })

    if (!job) {
      return { success: false, error: 'Maintenance job not found' }
    }

    return { success: true, data: job }
  } catch (error) {
    if (error instanceof Error) {
      return { success: false, error: error.message }
    }
    return { success: false, error: 'An unknown error occurred' }
  }
}
