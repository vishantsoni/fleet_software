import { Suspense } from 'react'
import { redirect } from 'next/navigation'
import { Prisma } from '@prisma/client'
import prisma from '@/lib/prisma'
import { getCurrentUser } from '@/lib/auth'
import { AuditLogsClient } from './audit-logs-client'

interface AuditLogsPageProps {
  searchParams: Promise<{
    page?: string
    limit?: string
    entityType?: string
    entityId?: string
    userId?: string
    userEmail?: string
    action?: string
    startDate?: string
    endDate?: string
  }>
}

export default async function AuditLogsPage({ searchParams }: AuditLogsPageProps) {
  const user = await getCurrentUser()
  if (!user || user.role !== 'ADMIN') redirect('/dashboard')

  const params = await searchParams
  const requestedPage = Number.parseInt(params.page || '1', 10)
  const requestedLimit = Number.parseInt(params.limit || '50', 10)
  const page = Number.isFinite(requestedPage) ? Math.max(1, requestedPage) : 1
  const limit = Number.isFinite(requestedLimit) ? Math.min(100, Math.max(1, requestedLimit)) : 50
  const where: Prisma.AuditLogWhereInput = {}

  if (params.entityType) where.entityType = params.entityType
  if (params.entityId) where.entityId = params.entityId
  if (params.userId) where.userId = params.userId
  if (params.userEmail) {
    where.user = {
      is: {
        email: { contains: params.userEmail, mode: 'insensitive' },
      },
    }
  }
  if (params.action === 'CREATE' || params.action === 'UPDATE' || params.action === 'DELETE') {
    where.action = params.action
  }

  if (params.startDate || params.endDate) {
    const createdAt: NonNullable<Prisma.AuditLogWhereInput['createdAt']> = {}
    if (params.startDate) {
      const startDate = new Date(params.startDate)
      if (!Number.isNaN(startDate.getTime())) createdAt.gte = startDate
    }
    if (params.endDate) {
      const endDate = new Date(params.endDate)
      if (!Number.isNaN(endDate.getTime())) createdAt.lte = endDate
    }
    if (Object.keys(createdAt).length > 0) where.createdAt = createdAt
  }

  const [logs, total] = await Promise.all([
    prisma.auditLog.findMany({
      where,
      skip: (page - 1) * limit,
      take: limit,
      orderBy: { createdAt: 'desc' },
      include: { user: { select: { id: true, name: true, email: true, role: true } } },
    }),
    prisma.auditLog.count({ where }),
  ])

  const initialData = {
    logs: logs.map((log) => ({ ...log, createdAt: log.createdAt.toISOString() })),
    total,
    page,
    limit,
  }

  return (
    <Suspense fallback={<div className="p-8 text-center">Loading audit logs...</div>}>
      <AuditLogsClient initialData={initialData} initialParams={params} />
    </Suspense>
  )
}
