'use server'

import { getServerSession } from 'next-auth'
import { authOptions } from '@/server/auth/options'
import { z } from 'zod'
import prisma from '@/lib/prisma'
import { revalidatePath } from 'next/cache'
import { CreateTyreSchema, UpdateTyreSchema } from '@/server/utils/validators'
import { requirePermission } from '@/lib/permissions'

async function checkAuth(action: 'read' | 'create' | 'update' | 'delete') {
  const session = await getServerSession(authOptions)
  if (!session) {
    return { success: false, error: 'Authentication required', session: null }
  }
  if (!requirePermission(session.user.permissions || [], 'tyres', action, session.user.role)) {
    return { success: false, error: `Insufficient permissions to ${action} tyres`, session: null }
  }
  return { success: true, session }
}

export async function fitTyre(input: z.infer<typeof CreateTyreSchema>) {
  const auth = await checkAuth('create')
  if (!auth.success) throw new Error(auth.error)

  const validated = CreateTyreSchema.parse(input)

  const tyre = await prisma.tyre.create({
    data: validated,
    include: {
      vehicle: true,
      driver: true,
    },
  })

  revalidatePath('/tyres')
  revalidatePath('/dashboard')

  return tyre
}

export async function updateTyre(id: string, input: z.infer<typeof UpdateTyreSchema>) {
  const auth = await checkAuth('update')
  if (!auth.success) throw new Error(auth.error)

  const validated = UpdateTyreSchema.parse(input)

  const tyre = await prisma.tyre.update({
    where: { id },
    data: validated,
    include: {
      vehicle: true,
      driver: true,
    },
  })

  revalidatePath('/tyres')
  revalidatePath('/dashboard')

  return tyre
}

export async function removeTyre(id: string, removalOdometer: number) {
  const auth = await checkAuth('update')
  if (!auth.success) throw new Error(auth.error)

  const tyre = await prisma.tyre.findUnique({
    where: { id },
    include: { vehicle: true, driver: true },
  })

  if (!tyre) {
    throw new Error('Tyre not found')
  }

  if (removalOdometer <= tyre.fittedOdometer) {
    throw new Error('Removal odometer must be greater than fitted odometer')
  }

  const costPerKm = Number(tyre.purchaseCost) / (removalOdometer - tyre.fittedOdometer)

  const updated = await prisma.tyre.update({
    where: { id },
    data: {
      status: 'REMOVED',
      removalOdometer,
      costPerKm,
    },
    include: {
      vehicle: true,
      driver: true,
    },
  })

  revalidatePath('/tyres')

  return updated
}

export async function scrapTyre(id: string) {
  const auth = await checkAuth('update')
  if (!auth.success) throw new Error(auth.error)

  const tyre = await prisma.tyre.update({
    where: { id },
    data: {
      status: 'SCRAPPED',
    },
    include: {
      vehicle: true,
      driver: true,
    },
  })

  revalidatePath('/tyres')

  return tyre
}

export async function deleteTyre(id: string) {
  const auth = await checkAuth('delete')
  if (!auth.success) throw new Error(auth.error)

  const existing = await prisma.tyre.findUnique({ where: { id } })
  if (!existing) {
    throw new Error('Tyre not found')
  }

  await prisma.tyre.delete({ where: { id } })

  revalidatePath('/tyres')
  revalidatePath('/dashboard')

  return { success: true }
}

export async function listTyres(filters: {
  page?: number
  limit?: number
  vehicleId?: string
  status?: string
  brand?: string
}) {
  const auth = await checkAuth('read')
  if (!auth.success) throw new Error(auth.error)

  const { page = 1, limit = 20, vehicleId, status, brand } = filters

  const where: any = {}

  if (vehicleId) where.vehicleId = vehicleId
  if (status) where.status = status
  if (brand) where.brand = { contains: brand, mode: 'insensitive' }

  const [tyres, total] = await Promise.all([
    prisma.tyre.findMany({
      where,
      skip: (page - 1) * limit,
      take: limit,
      orderBy: { purchaseDate: 'desc' },
      include: {
        vehicle: true,
        driver: true,
        bankAccount: { select: { id: true, bankName: true, accountNumber: true } },
      },
    }),
    prisma.tyre.count({ where }),
  ])

  return {
    tyres,
    total,
    page,
    limit,
    totalPages: Math.ceil(total / limit),
  }
}

export async function getTyre(id: string) {
  const auth = await checkAuth('read')
  if (!auth.success) throw new Error(auth.error)

  const tyre = await prisma.tyre.findUnique({
    where: { id },
    include: {
      vehicle: true,
      driver: true,
    },
  })

  if (!tyre) {
    throw new Error('Tyre not found')
  }

  return tyre
}
