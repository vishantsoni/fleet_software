export interface Tyre {
  id: string
  vehicleId: string
  axlePosition: string
  brand: string
  size: string
  tyreNumber?: string | null
  vendorName?: string | null
  bankAccountId?: string | null
  purchaseDate: Date
  purchaseCost: number
  billUrl?: string | null
  fittedOdometer: number
  removalOdometer?: number
  costPerKm?: number
  status: 'FITTED' | 'REMOVED' | 'SCRAPPED'
  createdAt: Date
  updatedAt: Date
  vehicle?: {
    id: string
    vehicleNo: string
    makeModel: string
  }
  bankAccount?: {
    id: string
    bankName: string
    accountNumber: string
  } | null
}

export interface CreateTyreInput {
  vehicleId: string
  axlePosition: string
  brand: string
  size: string
  tyreNumber?: string | null
  vendorName?: string | null
  bankAccountId?: string | null
  purchaseDate: Date
  purchaseCost: number
  billUrl?: string | null
  fittedOdometer: number
  removalOdometer?: number
  status?: 'FITTED' | 'REMOVED' | 'SCRAPPED'
}

export interface UpdateTyreInput extends Partial<CreateTyreInput> {
  id: string
}
