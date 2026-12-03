'use server'

import { getServerSession } from 'next-auth'
import { authOptions } from '@/server/auth/options'
import { VehicleService } from '@/server/services/vehicle.service'
import { requirePermission } from '@/lib/permissions'

export async function deleteVehicleAction(id: string) {
  const session = await getServerSession(authOptions)
  if (!session) {
    return { success: false, error: 'Authentication required' }
  }
  
  if (!requirePermission(session.user.permissions || [], 'vehicles', 'delete', session.user.role)) {
    return { success: false, error: 'Insufficient permissions to delete vehicles' }
  }

  try {
    await VehicleService.delete(id)
    return { success: true }
  } catch (error) {
    if (error instanceof Error) {
      return { success: false, error: error.message }
    }
    return { success: false, error: 'An unknown error occurred' }
  }
}