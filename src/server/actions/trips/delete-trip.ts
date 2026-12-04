'use server'

import { getServerSession } from 'next-auth'
import { authOptions } from '@/server/auth/options'
import prisma from '@/lib/prisma'
import { revalidatePath } from 'next/cache'
import { requirePermission } from '@/lib/permissions'
import { writeAuditLog } from '@/lib/audit-log'

export async function deleteTrip(id: string) {
  const session = await getServerSession(authOptions)
  if (!session) {
    return { success: false, error: 'Authentication required' }
  }
  
  if (!requirePermission(session.user.permissions || [], 'trips', 'delete', session.user.role)) {
    return { success: false, error: 'Insufficient permissions to delete trips' }
  }

  try {
    const trip = await prisma.trip.findUnique({ where: { id } })

    if (!trip) {
      return { success: false, error: 'Trip not found' }
    }

    await prisma.trip.delete({ where: { id } })
    await writeAuditLog({ entityType: 'Trip', entityId: id, action: 'DELETE', before: trip })

    revalidatePath('/trips')
    revalidatePath('/dashboard')

    return { success: true }
  } catch (error) {
    if (error instanceof Error) {
      return { success: false, error: error.message }
    }
    return { success: false, error: 'An unknown error occurred' }
  }
}