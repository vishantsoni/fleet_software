'use server'

import { getServerSession } from 'next-auth'
import { authOptions } from '@/server/auth/options'
import { DriverService } from '@/server/services/driver.service'
import { CreateDriverSchema } from '@/types/driver'
import { requirePermission } from '@/lib/permissions'

export async function createDriverAction(input: unknown) {
  const session = await getServerSession(authOptions)
  if (!session) {
    return { success: false, error: 'Authentication required' }
  }
  
  if (!requirePermission(session.user.permissions || [], 'drivers', 'create', session.user.role)) {
    return { success: false, error: 'Insufficient permissions to create drivers' }
  }

  try {
    const validated = CreateDriverSchema.parse(input)
    const driver = await DriverService.create(validated)
    return { success: true, data: driver }
  } catch (error) {
    if (error instanceof Error) {
      return { success: false, error: error.message }
    }
    return { success: false, error: 'An unknown error occurred' }
  }
}