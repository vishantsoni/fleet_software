'use server'

import { getServerSession } from 'next-auth'
import { revalidatePath } from 'next/cache'
import { authOptions } from '@/server/auth/options'
import { requirePermission } from '@/lib/permissions'
import { DriverStatusSchema } from '@/types/driver'
import { DriverService } from '@/server/services/driver.service'

export async function setDriverStatusAction(id: string, status: unknown) {
  const session = await getServerSession(authOptions)
  if (!session) {
    return { success: false, error: 'Authentication required' }
  }

  if (!requirePermission(session.user.permissions || [], 'drivers', 'update', session.user.role)) {
    return { success: false, error: 'Insufficient permissions to update drivers' }
  }

  const validation = DriverStatusSchema.safeParse(status)
  if (!validation.success) {
    return { success: false, error: 'Choose a valid driver status' }
  }

  try {
    await DriverService.setStatus(id, validation.data)
    revalidatePath('/drivers')
    revalidatePath(`/drivers/${id}`)
    revalidatePath('/dashboard')
    return { success: true }
  } catch (error) {
    if (error instanceof Error) {
      return { success: false, error: error.message }
    }
    console.error('Failed to update driver status', error)
    return { success: false, error: 'Could not update driver status' }
  }
}
