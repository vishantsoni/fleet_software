'use server'

import { getServerSession } from 'next-auth'
import { authOptions } from '@/server/auth/options'
import { WorkshopService } from '@/server/services/workshop.service'
import { WorkshopSchema } from '@/types/workshop'
import { requirePermission } from '@/lib/permissions'

export async function createWorkshopAction(input: unknown) {
  const session = await getServerSession(authOptions)
  if (!session) {
    return { success: false, error: 'Authentication required' }
  }
  
  if (!requirePermission(session.user.permissions || [], 'workshops', 'create', session.user.role)) {
    return { success: false, error: 'Insufficient permissions to create workshops' }
  }

  try {
    const validated = WorkshopSchema.parse(input)
    const workshop = await WorkshopService.create(validated)
    return { success: true, data: workshop }
  } catch (error) {
    if (error instanceof Error) {
      return { success: false, error: error.message }
    }
    return { success: false, error: 'An unknown error occurred' }
  }
}