'use server'

import { getServerSession } from 'next-auth'
import { authOptions } from '@/server/auth/options'
import { VehicleService } from '@/server/services/vehicle.service'
import { createVehicleSchema } from '@/types/vehicle'
import { requirePermission } from '@/lib/permissions'

export async function createVehicleAction(input: unknown) {
  const session = await getServerSession(authOptions)
  if (!session) {
    return { success: false, error: 'Authentication required' }
  }
  
  if (!requirePermission(session.user.permissions || [], 'vehicles', 'create', session.user.role)) {
    return { success: false, error: 'Insufficient permissions to create vehicles' }
  }

  try {
    const validated = createVehicleSchema.parse(input)
    const vehicle = await VehicleService.create(validated)
    return { success: true, data: vehicle }
  } catch (error) {
    if (error instanceof Error) {
      return { success: false, error: error.message }
    }
    return { success: false, error: 'An unknown error occurred' }
  }
}