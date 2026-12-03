import { Suspense } from 'react'
import { AuditLogsClient } from './audit-logs-client'

interface AuditLogsPageProps {
  searchParams: Promise<{
    page?: string
    limit?: string
    entityType?: string
    entityId?: string
    userId?: string
    action?: string
    startDate?: string
    endDate?: string
  }>
}

export default async function AuditLogsPage({ searchParams }: AuditLogsPageProps) {
  const params = await searchParams
  const page = parseInt(params.page || '1')
  const limit = parseInt(params.limit || '50')
  const entityType = params.entityType || ''
  const entityId = params.entityId || ''
  const userId = params.userId || ''
  const action = params.action || ''
  const startDate = params.startDate || ''
  const endDate = params.endDate || ''

  const searchParamsObj = new URLSearchParams()
  if (entityType) searchParamsObj.set('entityType', entityType)
  if (entityId) searchParamsObj.set('entityId', entityId)
  if (userId) searchParamsObj.set('userId', userId)
  if (action) searchParamsObj.set('action', action)
  if (startDate) searchParamsObj.set('startDate', startDate)
  if (endDate) searchParamsObj.set('endDate', endDate)
  searchParamsObj.set('page', page.toString())
  searchParamsObj.set('limit', limit.toString())

  const response = await fetch(`${process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'}/api/audit-logs?${searchParamsObj.toString()}`, {
    headers: { 'Content-Type': 'application/json' },
    next: { revalidate: 0 }
  })
  const data = await response.json()

  return (
    <Suspense fallback={<div className="p-8 text-center">Loading audit logs...</div>}>
      <AuditLogsClient initialData={data} initialParams={params} />
    </Suspense>
  )
}