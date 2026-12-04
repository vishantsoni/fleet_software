'use server'

import prisma from '@/lib/prisma'
import { revalidatePath } from 'next/cache'
import { completeTrip } from './complete-trip'
import { writeAuditLog } from '@/lib/audit-log'

export async function updateTripStatus(
  id: string,
  status: 'SCHEDULED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED'
) {
  const validTransitions: Record<string, string[]> = {
    SCHEDULED: ['IN_PROGRESS', 'CANCELLED'],
    IN_PROGRESS: ['COMPLETED', 'CANCELLED'],
    COMPLETED: [],
    CANCELLED: [],
  }

  const before = await prisma.trip.findUnique({
    where: { id },
  })

  if (!before) {
    throw new Error('Trip not found')
  }

  const allowed = validTransitions[before.status]
  if (!allowed.includes(status)) {
    throw new Error(`Invalid status transition from ${before.status} to ${status}`)
  }

  const updated = await prisma.trip.update({
    where: { id },
    data: { status },
    include: {
      vehicle: true,
      driver: true,
      customer: true,
      bankAccount: true,
    },
  })

  await writeAuditLog({ entityType: 'Trip', entityId: id, action: 'UPDATE', before, after: updated })
  revalidatePath('/trips')
  revalidatePath(`/trips/${id}`)

  return updated
}
