'use server'

import { z } from 'zod'
import prisma from '@/lib/prisma'
import { revalidatePath } from 'next/cache'
import { UpdateTripSchema } from '@/server/utils/validators'
import { writeAuditLog } from '@/lib/audit-log'

export async function updateTrip(id: string, input: z.infer<typeof UpdateTripSchema>) {
  const validated = UpdateTripSchema.parse(input)
  const before = await prisma.trip.findUnique({ where: { id } })

  const trip = await prisma.trip.update({
    where: { id },
    data: validated,
    include: {
      vehicle: true,
      driver: true,
      customer: true,
      bankAccount: true,
    },
  })

  await writeAuditLog({ entityType: 'Trip', entityId: id, action: 'UPDATE', before, after: trip })
  revalidatePath('/trips')
  revalidatePath(`/trips/${id}`)

  return trip
}
