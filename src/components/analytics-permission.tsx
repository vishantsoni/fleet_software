import type { ReactNode } from 'react'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/server/auth/options'
import { requirePermission } from '@/lib/permissions'
import { NoPermissionScreen } from '@/components/no-permission-screen'

export async function AnalyticsPermissionGate({ children }: { children: ReactNode }) {
  const session = await getServerSession(authOptions)
  const hasPermission = !!session && requirePermission(
    session.user.permissions || [],
    'analytics',
    'read',
    session.user.role
  )

  if (!hasPermission) return <NoPermissionScreen />
  return <>{children}</>
}
