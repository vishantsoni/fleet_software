'use server'

import { getServerSession } from 'next-auth'
import { authOptions } from '@/server/auth/options'
import { FuelService } from '@/server/services/fuel.service'
import { requirePermission } from '@/lib/permissions'

export async function deleteFuelEntryAction(id: string) {
  const session = await getServerSession(authOptions)
  if (!session) {
    return { success: false, error: 'Authentication required' }
  }
  
  if (!requirePermission(session.user.permissions || [], 'fuel', 'delete', session.user.role)) {
    return { success: false, error: 'Insufficient permissions to delete fuel entries' }
  }

  try {
    if (!id) {
      return { success: false, error: 'Fuel entry ID is required' }
    }

    await FuelService.delete(id)
    return { success: true }
  } catch (error) {
    if (error instanceof Error) {
      return { success: false, error: error.message }
    }
    return { success: false, error: 'An unknown error occurred' }
  }
}