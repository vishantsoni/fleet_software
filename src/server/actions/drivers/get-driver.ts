'use server'

import { getServerSession } from 'next-auth'
import { authOptions } from '@/server/auth/options'
import { DriverService } from '@/server/services/driver.service'
import { requirePermission } from '@/lib/permissions'

export async function getDriverAction(id: string) {
  const session = await getServerSession(authOptions)
  if (!session) {
    return { success: false, error: 'Authentication required' }
  }
  
  if (!requirePermission(session.user.permissions || [], 'drivers', 'read', session.user.role)) {
    return { success: false, error: 'Insufficient permissions to view drivers' }
  }

  try {
    const driver = await DriverService.findById(id)
    if (!driver) {
      return { success: false, error: 'Driver not found' }
    }
    return { success: true, data: driver }
  } catch (error) {
    if (error instanceof Error) {
      return { success: false, error: error.message }
    }
    return { success: false, error: 'An unknown error occurred' }
  }
}