'use server'

import { getServerSession } from 'next-auth'
import { authOptions } from '@/server/auth/options'
import { z } from 'zod'
import prisma from '@/lib/prisma'
import { revalidatePath } from 'next/cache'
import {
  PurchaseStockSchema,
  IssueStockSchema,
  TransferStockSchema,
  CreateWarehouseSchema,
  UpdateWarehouseSchema,
  CreatePartSchema,
  UpdatePartSchema,
} from '@/server/utils/validators'
import { requirePermission } from '@/lib/permissions'
import { writeAuditLog } from '@/lib/audit-log'

async function checkAuth(action: 'read' | 'create' | 'update' | 'delete') {
  const session = await getServerSession(authOptions)
  if (!session) {
    return { success: false, error: 'Authentication required', session: null }
  }
  if (!requirePermission(session.user.permissions || [], 'stock', action, session.user.role)) {
    return { success: false, error: `Insufficient permissions to ${action} stock`, session: null }
  }
  return { success: true, session }
}

/* -------------------- Warehouses -------------------- */

export async function listWarehouses(filters: {
  page?: number
  limit?: number
  search?: string
  isActive?: boolean
}) {
  const auth = await checkAuth('read')
  if (!auth.success) throw new Error(auth.error)

  const { page = 1, limit = 20, search, isActive } = filters
  const where: any = {}
  if (search) {
    where.OR = [
      { name: { contains: search, mode: 'insensitive' } },
      { code: { contains: search, mode: 'insensitive' } },
    ]
  }
  if (isActive !== undefined) where.isActive = isActive

  const [warehouses, total] = await Promise.all([
    prisma.warehouse.findMany({
      where,
      skip: (page - 1) * limit,
      take: limit,
      orderBy: { name: 'asc' },
      include: { _count: { select: { stockItems: true } } },
    }),
    prisma.warehouse.count({ where }),
  ])

  return { warehouses, total, page, limit, totalPages: Math.ceil(total / limit) }
}

export async function createWarehouse(input: z.infer<typeof CreateWarehouseSchema>) {
  const auth = await checkAuth('create')
  if (!auth.success) throw new Error(auth.error)

  const validated = CreateWarehouseSchema.parse(input)
  const warehouse = await prisma.warehouse.create({ data: validated })
  await writeAuditLog({ entityType: 'Warehouse', entityId: warehouse.id, action: 'CREATE', after: warehouse })
  revalidatePath('/stock/warehouses')
  return warehouse
}

export async function updateWarehouse(id: string, input: z.infer<typeof UpdateWarehouseSchema>) {
  const auth = await checkAuth('update')
  if (!auth.success) throw new Error(auth.error)

  const validated = UpdateWarehouseSchema.parse(input)
  const before = await prisma.warehouse.findUnique({ where: { id } })
  const warehouse = await prisma.warehouse.update({ where: { id }, data: validated })
  await writeAuditLog({ entityType: 'Warehouse', entityId: id, action: 'UPDATE', before, after: warehouse })
  revalidatePath('/stock/warehouses')
  return warehouse
}

export async function deleteWarehouse(id: string) {
  const auth = await checkAuth('delete')
  if (!auth.success) throw new Error(auth.error)

  const stockItems = await prisma.stockItem.count({ where: { warehouseId: id } })
  if (stockItems > 0) {
    throw new Error('Cannot delete warehouse with existing stock items')
  }

  const before = await prisma.warehouse.findUnique({ where: { id } })
  await prisma.warehouse.delete({ where: { id } })
  await writeAuditLog({ entityType: 'Warehouse', entityId: id, action: 'DELETE', before })
  revalidatePath('/stock/warehouses')
  return { success: true }
}

export async function getWarehouse(id: string) {
  const auth = await checkAuth('read')
  if (!auth.success) throw new Error(auth.error)

  const warehouse = await prisma.warehouse.findUnique({ where: { id } })
  if (!warehouse) throw new Error('Warehouse not found')
  return warehouse
}

/* -------------------- Parts -------------------- */

export async function listParts(filters: {
  page?: number
  limit?: number
  search?: string
  category?: string
  isActive?: boolean
}) {
  const auth = await checkAuth('read')
  if (!auth.success) throw new Error(auth.error)

  const { page = 1, limit = 20, search, category, isActive } = filters
  const where: any = {}
  if (search) {
    where.OR = [
      { partNo: { contains: search, mode: 'insensitive' } },
      { name: { contains: search, mode: 'insensitive' } },
    ]
  }
  if (category) where.category = category
  if (isActive !== undefined) where.isActive = isActive

  const [parts, total] = await Promise.all([
    prisma.part.findMany({
      where,
      skip: (page - 1) * limit,
      take: limit,
      orderBy: { partNo: 'asc' },
      include: { _count: { select: { stockItems: true } } },
    }),
    prisma.part.count({ where }),
  ])

  return { parts, total, page, limit, totalPages: Math.ceil(total / limit) }
}

export async function createPart(input: z.infer<typeof CreatePartSchema>) {
  const auth = await checkAuth('create')
  if (!auth.success) throw new Error(auth.error)

  const validated = CreatePartSchema.parse(input)
  const part = await prisma.part.create({ data: validated })
  await writeAuditLog({ entityType: 'Part', entityId: part.id, action: 'CREATE', after: part })
  revalidatePath('/stock/parts')
  return part
}

export async function updatePart(id: string, input: z.infer<typeof UpdatePartSchema>) {
  const auth = await checkAuth('update')
  if (!auth.success) throw new Error(auth.error)

  const validated = UpdatePartSchema.parse(input)
  const before = await prisma.part.findUnique({ where: { id } })
  const part = await prisma.part.update({ where: { id }, data: validated })
  await writeAuditLog({ entityType: 'Part', entityId: id, action: 'UPDATE', before, after: part })
  revalidatePath('/stock/parts')
  return part
}

export async function deletePart(id: string) {
  const auth = await checkAuth('delete')
  if (!auth.success) throw new Error(auth.error)

  const stockItems = await prisma.stockItem.count({ where: { partId: id } })
  if (stockItems > 0) {
    throw new Error('Cannot delete part with existing stock items')
  }

  const before = await prisma.part.findUnique({ where: { id } })
  await prisma.part.delete({ where: { id } })
  await writeAuditLog({ entityType: 'Part', entityId: id, action: 'DELETE', before })
  revalidatePath('/stock/parts')
  return { success: true }
}

export async function getPart(id: string) {
  const auth = await checkAuth('read')
  if (!auth.success) throw new Error(auth.error)

  const part = await prisma.part.findUnique({ where: { id } })
  if (!part) throw new Error('Part not found')
  return part
}

/* -------------------- Stock on hand -------------------- */

export async function listStockItems(filters: {
  page?: number
  limit?: number
  warehouseId?: string
  partId?: string
  lowStock?: boolean
}) {
  const auth = await checkAuth('read')
  if (!auth.success) throw new Error(auth.error)

  const { page = 1, limit = 20, warehouseId, partId, lowStock } = filters
  const where: any = {}
  if (warehouseId) where.warehouseId = warehouseId
  if (partId) where.partId = partId

  const [items, total] = await Promise.all([
    prisma.stockItem.findMany({
      where,
      skip: (page - 1) * limit,
      take: limit,
      orderBy: { updatedAt: 'desc' },
      include: {
        part: true,
        warehouse: true,
      },
    }),
    prisma.stockItem.count({ where }),
  ])

  let lowStockParts: string[] = []
  if (lowStock) {
    const parts = await prisma.part.findMany({
      where: { isActive: true },
      select: { id: true, minStockLevel: true },
    })
    lowStockParts = parts
      .filter((p) => Number(p.minStockLevel) > 0)
      .map((p) => p.id)
  }

  return {
    items,
    total,
    page,
    limit,
    totalPages: Math.ceil(total / limit),
    lowStockParts,
  }
}

/* -------------------- Movements -------------------- */

export async function listStockMovements(filters: {
  page?: number
  limit?: number
  partId?: string
  warehouseId?: string
  type?: string
  referenceType?: string
  dateFrom?: string
  dateTo?: string
}) {
  const auth = await checkAuth('read')
  if (!auth.success) throw new Error(auth.error)

  const { page = 1, limit = 20, partId, warehouseId, type, referenceType, dateFrom, dateTo } = filters
  const where: any = {}
  if (partId) where.partId = partId
  if (warehouseId) where.warehouseId = warehouseId
  if (type) where.type = type
  if (referenceType) where.referenceType = referenceType
  if (dateFrom || dateTo) {
    where.createdAt = {}
    if (dateFrom) where.createdAt.gte = new Date(dateFrom)
    if (dateTo) where.createdAt.lte = new Date(dateTo)
  }

  const [movements, total] = await Promise.all([
    prisma.stockMovement.findMany({
      where,
      skip: (page - 1) * limit,
      take: limit,
      orderBy: { createdAt: 'desc' },
      include: {
        part: { select: { id: true, partNo: true, name: true } },
        warehouse: { select: { id: true, name: true } },
        vehicle: { select: { id: true, vehicleNo: true } },
        driver: { select: { id: true, fullName: true } },
        createdBy: { select: { id: true, name: true, email: true } },
      },
    }),
    prisma.stockMovement.count({ where }),
  ])

  return { movements, total, page, limit, totalPages: Math.ceil(total / limit) }
}

/* -------------------- Transactions -------------------- */

export async function purchaseStock(input: z.infer<typeof PurchaseStockSchema>) {
  const auth = await checkAuth('create')
  if (!auth.success) throw new Error(auth.error)

  const userId = auth.session!.user.id
  const validated = PurchaseStockSchema.parse(input)

  const movementDate = validated.movementDate ? new Date(validated.movementDate) : new Date()

  const result = await prisma.$transaction(async (tx) => {
    let stockItem = await tx.stockItem.findUnique({
      where: { partId_warehouseId: { partId: validated.partId, warehouseId: validated.warehouseId } },
    })
    const stockItemBefore = stockItem

    if (!stockItem) {
      stockItem = await tx.stockItem.create({
        data: {
          partId: validated.partId,
          warehouseId: validated.warehouseId,
          quantityOnHand: 0,
          reservedQuantity: 0,
        },
      })
    }

    const unitCost = validated.unitCost ?? null
    const movement = await tx.stockMovement.create({
      data: {
        stockItemId: stockItem.id,
        partId: validated.partId,
        warehouseId: validated.warehouseId,
        type: 'PURCHASE',
        quantity: validated.quantity,
        unitCost,
        totalCost: unitCost ? unitCost * validated.quantity : null,
        referenceType: 'PURCHASE',
        notes: validated.notes ?? null,
        createdById: userId,
        createdAt: movementDate,
      },
    })

    const updated = await tx.stockItem.update({
      where: { id: stockItem.id },
      data: {
        quantityOnHand: { increment: validated.quantity },
        lastMovementDate: movementDate,
      },
      include: { part: true, warehouse: true },
    })

    return { stockItem: updated, movement, stockItemBefore }
  })

  await writeAuditLog({ entityType: 'StockMovement', entityId: result.movement.id, action: 'CREATE', after: result.movement })
  await writeAuditLog({
    entityType: 'StockItem',
    entityId: result.stockItem.id,
    action: result.stockItemBefore ? 'UPDATE' : 'CREATE',
    before: result.stockItemBefore,
    after: result.stockItem,
  })
  revalidatePath('/stock')
  revalidatePath('/stock/movements')
  return result
}

export async function updatePurchaseStock(movementId: string, input: { partId: string; warehouseId: string; quantity: number; unitCost?: number | null; notes?: string | null }) {
  const auth = await checkAuth('update')
  if (!auth.success) throw new Error(auth.error)

  const userId = auth.session!.user.id
  const { partId, warehouseId, quantity, unitCost, notes } = input
  const movementBefore = await prisma.stockMovement.findUnique({ where: { id: movementId } })

  const result = await prisma.$transaction(async (tx) => {
    const movement = await tx.stockMovement.findUnique({
      where: { id: movementId },
      include: { stockItem: true },
    })

    if (!movement) {
      throw new Error('Purchase movement not found')
    }
    if (movement.type !== 'PURCHASE') {
      throw new Error('Only purchase movements can be edited')
    }

    const oldQty = Number(movement.quantity)
    const diff = quantity - oldQty

    const stockItem = movement.stockItem ?? await tx.stockItem.findUnique({
      where: { partId_warehouseId: { partId, warehouseId } },
    })
    if (!stockItem) {
      throw new Error('Stock item not found for this part and warehouse')
    }

    if (stockItem.partId !== partId || stockItem.warehouseId !== warehouseId) {
      throw new Error('Cannot change part or warehouse of an existing purchase')
    }

    const newOnHand = Number(stockItem.quantityOnHand) + diff
    if (newOnHand < 0) {
      throw new Error(`Cannot reduce below zero. Current on hand: ${stockItem.quantityOnHand}`)
    }

    const totalCost = unitCost != null ? unitCost * quantity : null

    const updatedMovement = await tx.stockMovement.update({
      where: { id: movementId },
      data: {
        quantity,
        unitCost,
        totalCost,
        notes: notes ?? null,
      },
    })

    const updatedItem = await tx.stockItem.update({
      where: { id: stockItem.id },
      data: {
        quantityOnHand: newOnHand,
        lastMovementDate: new Date(),
      },
      include: { part: true, warehouse: true },
    })

    return { stockItem: updatedItem, movement: updatedMovement, stockItemBefore: stockItem }
  })

  await writeAuditLog({ entityType: 'StockMovement', entityId: movementId, action: 'UPDATE', before: movementBefore, after: result.movement })
  await writeAuditLog({ entityType: 'StockItem', entityId: result.stockItem.id, action: 'UPDATE', before: result.stockItemBefore, after: result.stockItem })
  revalidatePath('/stock')
  revalidatePath('/stock/movements')
  return result
}

export async function updateIssueStock(movementId: string, input: { partId: string; warehouseId: string; quantity: number; vehicleId?: string | null; driverId?: string | null; notes?: string | null }) {
  const auth = await checkAuth('update')
  if (!auth.success) throw new Error(auth.error)

  const userId = auth.session!.user.id
  const { partId, warehouseId, quantity, vehicleId, driverId, notes } = input
  const movementBefore = await prisma.stockMovement.findUnique({ where: { id: movementId } })

  const result = await prisma.$transaction(async (tx) => {
    const movement = await tx.stockMovement.findUnique({
      where: { id: movementId },
      include: { stockItem: true },
    })

    if (!movement) {
      throw new Error('Issue movement not found')
    }
    if (movement.type !== 'ISSUE') {
      throw new Error('Only issue movements can be edited')
    }

    const oldQty = Math.abs(Number(movement.quantity))
    const newQty = quantity
    const diff = newQty - oldQty

    const stockItem = movement.stockItem ?? await tx.stockItem.findUnique({
      where: { partId_warehouseId: { partId, warehouseId } },
    })
    if (!stockItem) {
      throw new Error('Stock item not found for this part and warehouse')
    }

    const newOnHand = Number(stockItem.quantityOnHand) - diff
    if (newOnHand < 0) {
      throw new Error(`Cannot reduce below zero. Current on hand: ${stockItem.quantityOnHand}`)
    }

    const updatedMovement = await tx.stockMovement.update({
      where: { id: movementId },
      data: {
        quantity: -newQty,
        vehicleId: vehicleId ?? null,
        driverId: driverId ?? null,
        notes: notes ?? null,
      },
    })

    const updatedItem = await tx.stockItem.update({
      where: { id: stockItem.id },
      data: {
        quantityOnHand: newOnHand,
        lastMovementDate: new Date(),
      },
      include: { part: true, warehouse: true },
    })

    return { stockItem: updatedItem, movement: updatedMovement, stockItemBefore: stockItem }
  })

  await writeAuditLog({ entityType: 'StockMovement', entityId: movementId, action: 'UPDATE', before: movementBefore, after: result.movement })
  await writeAuditLog({ entityType: 'StockItem', entityId: result.stockItem.id, action: 'UPDATE', before: result.stockItemBefore, after: result.stockItem })
  revalidatePath('/stock')
  revalidatePath('/stock/movements')
  return result
}

export async function updateTransferStock(movementId: string, input: { partId: string; fromWarehouseId: string; toWarehouseId: string; quantity: number; notes?: string | null }) {
  const auth = await checkAuth('update')
  if (!auth.success) throw new Error(auth.error)

  const userId = auth.session!.user.id
  const { partId, fromWarehouseId, toWarehouseId, quantity, notes } = input

  if (fromWarehouseId === toWarehouseId) {
    throw new Error('Source and destination warehouses must be different')
  }

  const result = await prisma.$transaction(async (tx) => {
    const movement = await tx.stockMovement.findUnique({
      where: { id: movementId },
      include: { stockItem: true },
    })

    if (!movement) {
      throw new Error('Transfer movement not found')
    }
    if (movement.type !== 'TRANSFER_OUT') {
      throw new Error('Only transfer movements can be edited')
    }

    const referenceId = movement.referenceId
    if (!referenceId) {
      throw new Error('Transfer movement missing reference')
    }

    const [, inMovement] = await Promise.all([
      tx.stockMovement.findUnique({ where: { id: movementId } }),
      tx.stockMovement.findFirst({
        where: { referenceId, type: 'TRANSFER_IN', partId },
        include: { stockItem: true },
      }),
    ])

    if (!inMovement) {
      throw new Error('Transfer in movement not found')
    }

    const oldQty = Math.abs(Number(movement.quantity))
    const newQty = quantity
    const diff = newQty - oldQty

    const sourceItem = await tx.stockItem.findUnique({
      where: { id: movement.stockItemId },
    })
    const destItem = inMovement.stockItem ?? await tx.stockItem.findUnique({
      where: { partId_warehouseId: { partId, warehouseId: toWarehouseId } },
    })

    if (!sourceItem || !destItem) {
      throw new Error('Stock items not found for transfer')
    }

    const newSourceOnHand = Number(sourceItem.quantityOnHand) - diff
    const newDestOnHand = Number(destItem.quantityOnHand) + diff
    if (newSourceOnHand < 0) {
      throw new Error(`Cannot reduce source below zero. Current on hand: ${sourceItem.quantityOnHand}`)
    }

    const [updatedOutMovement, updatedInMovement, updatedSourceItem, updatedDestItem] = await Promise.all([
      tx.stockMovement.update({
        where: { id: movementId },
        data: { quantity: -newQty, notes: notes ?? null },
      }),
      tx.stockMovement.update({
        where: { id: inMovement.id },
        data: { quantity: newQty, notes: notes ?? null },
      }),
      tx.stockItem.update({
        where: { id: sourceItem.id },
        data: { quantityOnHand: newSourceOnHand, lastMovementDate: new Date() },
      }),
      tx.stockItem.update({
        where: { id: destItem.id },
        data: { quantityOnHand: newDestOnHand, lastMovementDate: new Date() },
      }),
    ])

    return {
      movementBefore: movement,
      inMovementBefore: inMovement,
      movement: updatedOutMovement,
      inMovement: updatedInMovement,
      sourceItemBefore: sourceItem,
      destItemBefore: destItem,
      sourceItem: updatedSourceItem,
      destItem: updatedDestItem,
    }
  })

  await writeAuditLog({
    entityType: 'StockMovement',
    entityId: result.movement.id,
    action: 'UPDATE',
    before: result.movementBefore,
    after: result.movement,
  })
  await writeAuditLog({
    entityType: 'StockMovement',
    entityId: result.inMovement.id,
    action: 'UPDATE',
    before: result.inMovementBefore,
    after: result.inMovement,
  })
  await writeAuditLog({
    entityType: 'StockItem',
    entityId: result.sourceItem.id,
    action: 'UPDATE',
    before: result.sourceItemBefore,
    after: result.sourceItem,
  })
  await writeAuditLog({
    entityType: 'StockItem',
    entityId: result.destItem.id,
    action: 'UPDATE',
    before: result.destItemBefore,
    after: result.destItem,
  })
  revalidatePath('/stock')
  revalidatePath('/stock/movements')
  return result
}

export async function issueStock(input: z.infer<typeof IssueStockSchema>) {
  const auth = await checkAuth('create')
  if (!auth.success) throw new Error(auth.error)

  const userId = auth.session!.user.id
  const validated = IssueStockSchema.parse(input)

  const stockItem = await prisma.stockItem.findUnique({
    where: { partId_warehouseId: { partId: validated.partId, warehouseId: validated.warehouseId } },
  })

  if (!stockItem) {
    throw new Error('No stock item found for this part and warehouse')
  }
  if (Number(stockItem.quantityOnHand) < validated.quantity) {
    throw new Error(`Insufficient stock. Available: ${stockItem.quantityOnHand}`)
  }

  const reference = `ISS-${userId}-${Date.now()}`
  const movementDate = validated.movementDate ? new Date(validated.movementDate) : new Date()
  const result = await prisma.$transaction(async (tx) => {
    const movement = await tx.stockMovement.create({
      data: {
        stockItemId: stockItem.id,
        partId: validated.partId,
        warehouseId: validated.warehouseId,
        type: 'ISSUE',
        quantity: -validated.quantity,
        referenceType: 'VEHICLE_ISSUE',
        referenceId: reference,
        vehicleId: validated.vehicleId ?? null,
        driverId: validated.driverId ?? null,
        notes: validated.notes ?? null,
        createdById: userId,
        createdAt: movementDate,
      },
    })

    const updated = await tx.stockItem.update({
      where: { id: stockItem.id },
      data: {
        quantityOnHand: { decrement: validated.quantity },
        lastMovementDate: movementDate,
      },
      include: { part: true, warehouse: true },
    })

    return { stockItem: updated, movement, reference, stockItemBefore: stockItem }
  })

  await writeAuditLog({ entityType: 'StockMovement', entityId: result.movement.id, action: 'CREATE', after: result.movement })
  await writeAuditLog({ entityType: 'StockItem', entityId: result.stockItem.id, action: 'UPDATE', before: stockItem, after: result.stockItem })
  revalidatePath('/stock')
  revalidatePath('/stock/movements')
  return result
}

export async function transferStock(input: z.infer<typeof TransferStockSchema>) {
  const auth = await checkAuth('create')
  if (!auth.success) throw new Error(auth.error)

  const userId = auth.session!.user.id
  const validated = TransferStockSchema.parse(input)

  if (validated.fromWarehouseId === validated.toWarehouseId) {
    throw new Error('Source and destination warehouses must be different')
  }

  const reference = `TRF-${userId}-${Date.now()}`
  const movementDate = validated.movementDate ? new Date(validated.movementDate) : new Date()

  const result = await prisma.$transaction(async (tx) => {
    const sourceItem = await tx.stockItem.findUnique({
      where: {
        partId_warehouseId: { partId: validated.partId, warehouseId: validated.fromWarehouseId },
      },
    })

    if (!sourceItem) {
      throw new Error('No stock found in source warehouse for this part')
    }
    if (Number(sourceItem.quantityOnHand) < validated.quantity) {
      throw new Error(`Insufficient stock in source warehouse. Available: ${sourceItem.quantityOnHand}`)
    }

    let destItem = await tx.stockItem.findUnique({
      where: {
        partId_warehouseId: { partId: validated.partId, warehouseId: validated.toWarehouseId },
      },
    })
    const destItemBefore = destItem
    if (!destItem) {
      destItem = await tx.stockItem.create({
        data: {
          partId: validated.partId,
          warehouseId: validated.toWarehouseId,
          quantityOnHand: 0,
          reservedQuantity: 0,
        },
      })
    }

    const [sourceMovement, destMovement] = await Promise.all([
      tx.stockMovement.create({
        data: {
          stockItemId: sourceItem.id,
          partId: validated.partId,
          warehouseId: validated.fromWarehouseId,
          type: 'TRANSFER_OUT',
          quantity: -validated.quantity,
          referenceType: 'TRANSFER',
          referenceId: reference,
          fromWarehouseId: validated.fromWarehouseId,
          toWarehouseId: validated.toWarehouseId,
          notes: validated.notes ?? null,
          createdById: userId,
          createdAt: movementDate,
        },
      }),
      tx.stockMovement.create({
        data: {
          stockItemId: destItem.id,
          partId: validated.partId,
          warehouseId: validated.toWarehouseId,
          type: 'TRANSFER_IN',
          quantity: validated.quantity,
          referenceType: 'TRANSFER',
          referenceId: reference,
          fromWarehouseId: validated.fromWarehouseId,
          toWarehouseId: validated.toWarehouseId,
          notes: validated.notes ?? null,
          createdById: userId,
          createdAt: movementDate,
        },
      }),
    ])

    const [updatedSource, updatedDest] = await Promise.all([
      tx.stockItem.update({
        where: { id: sourceItem.id },
        data: {
          quantityOnHand: { decrement: validated.quantity },
          lastMovementDate: movementDate,
        },
      }),
      tx.stockItem.update({
        where: { id: destItem.id },
        data: {
          quantityOnHand: { increment: validated.quantity },
          lastMovementDate: movementDate,
        },
      }),
    ])

    return {
      sourceMovement,
      destMovement,
      updatedSource,
      updatedDest,
      sourceItemBefore: sourceItem,
      destItemBefore,
      reference,
    }
  })

  await writeAuditLog({ entityType: 'StockMovement', entityId: result.sourceMovement.id, action: 'CREATE', after: result.sourceMovement })
  await writeAuditLog({ entityType: 'StockMovement', entityId: result.destMovement.id, action: 'CREATE', after: result.destMovement })
  await writeAuditLog({ entityType: 'StockItem', entityId: result.updatedSource.id, action: 'UPDATE', before: result.sourceItemBefore, after: result.updatedSource })
  await writeAuditLog({
    entityType: 'StockItem',
    entityId: result.updatedDest.id,
    action: result.destItemBefore ? 'UPDATE' : 'CREATE',
    before: result.destItemBefore,
    after: result.updatedDest,
  })
  revalidatePath('/stock')
  revalidatePath('/stock/movements')
  return result
}

export async function deleteStockMovement(movementId: string) {
  const auth = await checkAuth('delete')
  if (!auth.success) throw new Error(auth.error)

  const result = await prisma.$transaction(async (tx) => {
    const movement = await tx.stockMovement.findUnique({
      where: { id: movementId },
      include: { stockItem: true },
    })

    if (!movement) {
      throw new Error('Stock movement not found')
    }

    const qty = Number(movement.quantity)

    if (movement.type === 'TRANSFER_OUT' || movement.type === 'TRANSFER_IN') {
      if (!movement.referenceId) {
        throw new Error('Transfer movement missing reference')
      }
      const pair = await tx.stockMovement.findFirst({
        where: {
          referenceId: movement.referenceId,
          type: movement.type === 'TRANSFER_OUT' ? 'TRANSFER_IN' : 'TRANSFER_OUT',
          partId: movement.partId,
        },
      })
      if (!pair) {
        throw new Error('Paired transfer movement not found')
      }

      const outMovement = movement.type === 'TRANSFER_OUT' ? movement : pair
      const inMovement = movement.type === 'TRANSFER_IN' ? movement : pair
      const outQty = Math.abs(Number(outMovement.quantity))

      const sourceItem = await tx.stockItem.findUnique({ where: { id: outMovement.stockItemId } })
      const destItem = await tx.stockItem.findUnique({ where: { id: inMovement.stockItemId } })
      if (!sourceItem || !destItem) {
        throw new Error('Stock items not found for transfer')
      }

      const newSourceOnHand = Number(sourceItem.quantityOnHand) + outQty
      const newDestOnHand = Number(destItem.quantityOnHand) - outQty
      if (newDestOnHand < 0) {
        throw new Error(`Cannot reverse transfer. Destination on hand: ${destItem.quantityOnHand}`)
      }

      await Promise.all([
        tx.stockMovement.delete({ where: { id: outMovement.id } }),
        tx.stockMovement.delete({ where: { id: inMovement.id } }),
        tx.stockItem.update({
          where: { id: sourceItem.id },
          data: { quantityOnHand: newSourceOnHand, lastMovementDate: new Date() },
        }),
        tx.stockItem.update({
          where: { id: destItem.id },
          data: { quantityOnHand: newDestOnHand, lastMovementDate: new Date() },
        }),
      ])

      return { success: true, deletedMovements: [outMovement, inMovement] }
    }

    const stockItem = movement.stockItem ?? await tx.stockItem.findUnique({
      where: { id: movement.stockItemId },
    })
    if (!stockItem) {
      throw new Error('Stock item not found for movement')
    }

    let newOnHand: number
    if (movement.type === 'PURCHASE') {
      newOnHand = Number(stockItem.quantityOnHand) - qty
    } else if (movement.type === 'ISSUE') {
      newOnHand = Number(stockItem.quantityOnHand) + Math.abs(qty)
    } else {
      throw new Error('Only purchase, issue, and transfer movements can be deleted')
    }

    if (newOnHand < 0) {
      throw new Error(`Cannot delete movement. Current on hand: ${stockItem.quantityOnHand}`)
    }

    await Promise.all([
      tx.stockMovement.delete({ where: { id: movement.id } }),
      tx.stockItem.update({
        where: { id: stockItem.id },
        data: { quantityOnHand: newOnHand, lastMovementDate: new Date() },
      }),
    ])

    return { success: true, deletedMovements: [movement] }
  })

  for (const movement of result.deletedMovements) {
    await writeAuditLog({ entityType: 'StockMovement', entityId: movement.id, action: 'DELETE', before: movement })
  }
  revalidatePath('/stock')
  revalidatePath('/stock/movements')
  return { success: result.success }
}
