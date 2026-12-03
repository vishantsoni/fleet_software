'use server'

import { getServerSession } from 'next-auth'
import { authOptions } from '@/server/auth/options'
import { DriverService } from '@/server/services/driver.service'
import { requirePermission } from '@/lib/permissions'

export async function listDriversAction(
  page = 1,
  limit = 10,
  search?: string,
  status?: string
) {
  const session = await getServerSession(authOptions)
  if (!session) {
    return { success: false, error: 'Authentication required' }
  }
  
  if (!requirePermission(session.user.permissions || [], 'drivers', 'read', session.user.role)) {
    return { success: false, error: 'Insufficient permissions to view drivers' }
  }

  try {
    const result = await DriverService.search(page, limit, search, status)
    return { success: true, ...result }
  } catch (error) {
    if (error instanceof Error) {
      return { success: false, error: error.message }
    }
    return { success: false, error: 'An unknown error occurred' }
  }
}