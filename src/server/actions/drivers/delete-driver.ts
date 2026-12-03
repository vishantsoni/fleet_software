'use server'

import { getServerSession } from 'next-auth'
import { authOptions } from '@/server/auth/options'
import { DriverService } from '@/server/services/driver.service'
import { requirePermission } from '@/lib/permissions'

export async function deleteDriverAction(id: string) {
  const session = await getServerSession(authOptions)
  if (!session) {
    return { success: false, error: 'Authentication required' }
  }
  
  if (!requirePermission(session.user.permissions || [], 'drivers', 'delete', session.user.role)) {
    return { success: false, error: 'Insufficient permissions to delete drivers' }
  }

  try {
    await DriverService.delete(id)
    return { success: true }
  } catch (error) {
    if (error instanceof Error) {
      return { success: false, error: error.message }
    }
    return { success: false, error: 'An unknown error occurred' }
  }
}