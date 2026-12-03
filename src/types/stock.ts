export type MovementType = 'PURCHASE' | 'ISSUE' | 'RETURN' | 'TRANSFER_IN' | 'TRANSFER_OUT' | 'ADJUSTMENT'

export interface Warehouse {
  id: string
  name: string
  code?: string | null
  address?: string | null
  phone?: string | null
  contactPerson?: string | null
  email?: string | null
  isActive: boolean
  createdAt: Date
  updatedAt: Date
}

export interface CreateWarehouseInput {
  name: string
  code?: string | null
  address?: string | null
  phone?: string | null
  contactPerson?: string | null
  email?: string | null
  isActive?: boolean
}

export interface UpdateWarehouseInput extends Partial<CreateWarehouseInput> {
  id: string
}

export interface Part {
  id: string
  partNo: string
  name: string
  description?: string | null
  category?: string | null
  unit: 'NOS' | 'KG' | 'LTR' | 'PCS' | 'SET'
  minStockLevel: number
  reorderLevel: number
  defaultCost: number
  vendorName?: string | null
  isActive: boolean
  createdAt: Date
  updatedAt: Date
}

export interface CreatePartInput {
  partNo: string
  name: string
  description?: string | null
  category?: string | null
  unit?: 'NOS' | 'KG' | 'LTR' | 'PCS' | 'SET'
  minStockLevel?: number
  reorderLevel?: number
  defaultCost?: number
  vendorName?: string | null
  isActive?: boolean
}

export interface UpdatePartInput extends Partial<CreatePartInput> {
  id: string
}

export interface StockItem {
  id: string
  partId: string
  warehouseId: string
  quantityOnHand: number
  reservedQuantity: number
  lastMovementDate?: Date | null
  createdAt: Date
  updatedAt: Date
  part?: Part
  warehouse?: Warehouse
}

export interface StockMovement {
  id: string
  stockItemId: string
  partId: string
  warehouseId: string
  type: MovementType
  quantity: number
  unitCost?: number | null
  totalCost?: number | null
  referenceType?: string | null
  referenceId?: string | null
  vehicleId?: string | null
  driverId?: string | null
  fromWarehouseId?: string | null
  toWarehouseId?: string | null
  notes?: string | null
  createdById: string
  createdAt: Date
  part?: {
    id: string
    partNo: string
    name: string
  }
  warehouse?: {
    id: string
    name: string
  }
  vehicle?: {
    id: string
    vehicleNo: string
  } | null
  driver?: {
    id: string
    fullName: string
  } | null
}

export interface PurchaseStockInput {
  partId: string
  warehouseId: string
  quantity: number
  unitCost?: number | null
  notes?: string | null
}

export interface IssueStockInput {
  partId: string
  warehouseId: string
  quantity: number
  vehicleId?: string | null
  driverId?: string | null
  notes?: string | null
}

export interface TransferStockInput {
  partId: string
  fromWarehouseId: string
  toWarehouseId: string
  quantity: number
  notes?: string | null
}
