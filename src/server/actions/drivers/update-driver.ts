'use server'

import { getServerSession } from 'next-auth'
import { authOptions } from '@/server/auth/options'
import { DriverService } from '@/server/services/driver.service'
import { UpdateDriverSchema, type UpdateDriverInput } from '@/types/driver'
import { requirePermission } from '@/lib/permissions'

export async function updateDriverAction(input: UpdateDriverInput) {
  const session = await getServerSession(authOptions)
  if (!session) {
    return { success: false, error: 'Authentication required' }
  }
  
  if (!requirePermission(session.user.permissions || [], 'drivers', 'update', session.user.role)) {
    return { success: false, error: 'Insufficient permissions to update drivers' }
  }

  try {
    const validated = UpdateDriverSchema.parse(input)
    const { id, ...data } = validated
    const driver = await DriverService.update(id, data)
    return { success: true, data: driver }
  } catch (error) {
    if (error instanceof Error) {
      return { success: false, error: error.message }
    }
    return { success: false, error: 'An unknown error occurred' }
  }
}