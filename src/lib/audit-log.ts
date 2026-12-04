import { Prisma } from '@prisma/client'
import prisma from '@/lib/prisma'
import { getCurrentUserId } from '@/lib/auth'

type AuditAction = 'CREATE' | 'UPDATE' | 'DELETE'
type AuditRecord = Record<string, unknown> | null | undefined

const OMITTED_FIELDS = new Set([
  'id',
  'createdAt',
  'updatedAt',
  'createdById',
  'updatedById',
  'deletedById',
])

function isPrismaDecimal(value: unknown): value is { toNumber: () => number } {
  return (
    typeof value === 'object' &&
    value !== null &&
    'toNumber' in value &&
    typeof value.toNumber === 'function'
  )
}

function serializeValue(value: unknown): unknown {
  if (value instanceof Date) return value.toISOString()
  if (typeof value === 'bigint') return value.toString()
  if (isPrismaDecimal(value)) return value.toNumber()
  return value
}

function buildChanges(before: AuditRecord, after: AuditRecord) {
  const changes: Record<string, { old: unknown; new: unknown }> = {}
  const fields = Object.keys({ ...(before || {}), ...(after || {}) })

  for (const field of fields) {
    if (OMITTED_FIELDS.has(field) || /password|secret|token/i.test(field)) continue

    const oldValue = before?.[field]
    const newValue = after?.[field]
    if (
      (typeof oldValue === 'object' && oldValue !== null && !Array.isArray(oldValue) && !(oldValue instanceof Date) && !isPrismaDecimal(oldValue)) ||
      (typeof newValue === 'object' && newValue !== null && !Array.isArray(newValue) && !(newValue instanceof Date) && !isPrismaDecimal(newValue))
    ) {
      continue
    }

    const oldSerialized = serializeValue(oldValue)
    const newSerialized = serializeValue(newValue)
    if (JSON.stringify(oldSerialized) === JSON.stringify(newSerialized)) continue

    changes[field] = {
      old: oldSerialized ?? null,
      new: newSerialized ?? null,
    }
  }

  return changes
}

export async function writeAuditLog(input: {
  entityType: string
  entityId: string
  action: AuditAction
  before?: AuditRecord
  after?: AuditRecord
  metadata?: Prisma.InputJsonValue
}) {
  const userId = await getCurrentUserId()
  if (!userId) throw new Error('An authenticated user is required to write an audit log.')

  const changes = buildChanges(input.before, input.after)
  await prisma.auditLog.create({
    data: {
      entityType: input.entityType,
      entityId: input.entityId,
      action: input.action,
      userId,
      changes:
        Object.keys(changes).length > 0
          ? (changes as Prisma.InputJsonObject)
          : Prisma.JsonNull,
      metadata: input.metadata,
    },
  })
}
