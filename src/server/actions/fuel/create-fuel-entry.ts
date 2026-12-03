'use server'

import { getServerSession } from 'next-auth'
import { authOptions } from '@/server/auth/options'
import { FuelService } from '@/server/services/fuel.service'
import { CreateFuelEntrySchema } from '@/server/utils/validators'
import { requirePermission } from '@/lib/permissions'

export async function createFuelEntryAction(input: unknown) {
  const session = await getServerSession(authOptions)
  if (!session) {
    return { success: false, error: 'Authentication required' }
  }
  
  if (!requirePermission(session.user.permissions || [], 'fuel', 'create', session.user.role)) {
    return { success: false, error: 'Insufficient permissions to create fuel entries' }
  }

  try {
    const validated = CreateFuelEntrySchema.parse(input)
    const entry = await FuelService.create({
      ...validated,
      litres: Number(validated.litres),
      ratePerLitre: Number(validated.ratePerLitre),
      totalAmount: validated.totalAmount ? Number(validated.totalAmount) : undefined,
      odometerReading: validated.odometerReading,
    })
    return { success: true, data: entry }
  } catch (error) {
    if (error instanceof Error) {
      return { success: false, error: error.message }
    }
    return { success: false, error: 'An unknown error occurred' }
  }
}