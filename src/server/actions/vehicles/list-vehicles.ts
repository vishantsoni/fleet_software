'use server'

import { getServerSession } from 'next-auth'
import { authOptions } from '@/server/auth/options'
import { VehicleService } from '@/server/services/vehicle.service'
import { requirePermission } from '@/lib/permissions'

export async function listVehiclesAction(page = 1, limit = 10, search?: string, ownerType?: string, status?: string) {
  const session = await getServerSession(authOptions)
  if (!session) {
    return { success: false, error: 'Authentication required' }
  }
  
  if (!requirePermission(session.user.permissions || [], 'vehicles', 'read', session.user.role)) {
    return { success: false, error: 'Insufficient permissions to view vehicles' }
  }

  try {
    const result = await VehicleService.search(page, limit, search, ownerType, status)
    return { success: true, ...result }
  } catch (error) {
    if (error instanceof Error) {
      return { success: false, error: error.message }
    }
    return { success: false, error: 'An unknown error occurred' }
  }
}