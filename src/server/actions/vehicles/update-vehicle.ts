'use server'

import { getServerSession } from 'next-auth'
import { authOptions } from '@/server/auth/options'
import { VehicleService } from '@/server/services/vehicle.service'
import { updateVehicleSchema } from '@/types/vehicle'
import { requirePermission } from '@/lib/permissions'

export async function updateVehicleAction(input: unknown & { id: string }) {
  const session = await getServerSession(authOptions)
  if (!session) {
    return { success: false, error: 'Authentication required' }
  }
  
  if (!requirePermission(session.user.permissions || [], 'vehicles', 'update', session.user.role)) {
    return { success: false, error: 'Insufficient permissions to update vehicles' }
  }

  try {
    const validated = updateVehicleSchema.parse(input)
    const { id, ...data } = validated
    const vehicle = await VehicleService.update(id, data as { vehicleNo: string })
    return { success: true, data: vehicle }
  } catch (error) {
    if (error instanceof Error) {
      return { success: false, error: error.message }
    }
    return { success: false, error: 'An unknown error occurred' }
  }
}