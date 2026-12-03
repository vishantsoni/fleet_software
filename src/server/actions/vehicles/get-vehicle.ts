'use server'

import { getServerSession } from 'next-auth'
import { authOptions } from '@/server/auth/options'
import { VehicleService } from '@/server/services/vehicle.service'
import { requirePermission } from '@/lib/permissions'

export async function getVehicleAction(id: string) {
  const session = await getServerSession(authOptions)
  if (!session) {
    return { success: false, error: 'Authentication required' }
  }
  
  if (!requirePermission(session.user.permissions || [], 'vehicles', 'read', session.user.role)) {
    return { success: false, error: 'Insufficient permissions to view vehicles' }
  }

  try {
    const vehicle = await VehicleService.findById(id)
    if (!vehicle) {
      return { success: false, error: 'Vehicle not found' }
    }
    return { success: true, data: vehicle }
  } catch (error) {
    if (error instanceof Error) {
      return { success: false, error: error.message }
    }
    return { success: false, error: 'An unknown error occurred' }
  }
}