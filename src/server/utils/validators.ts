import { z } from 'zod'

// Helper for dynamic "not in future" date check
const isNotInFuture = (d: Date) => {
  // Allow any timestamp up to the end of the current day
  const endOfToday = new Date()
  endOfToday.setHours(23, 59, 59, 999)
  return d <= endOfToday
}

export const VehicleSchema = z.object({
  vehicleNo: z.string().min(3).max(50).regex(/^[A-Z0-9-]+$/),
  registrationDate: z.coerce
    .date()
    .refine(isNotInFuture, { message: 'Registration date cannot be in the future' }),
  makeModel: z.string().min(1).max(100),
  year: z
    .number()
    .int()
    .min(1900)
    .refine((y) => y <= new Date().getFullYear() + 1, {
      message: 'Year cannot be more than 1 year in the future',
    }),
  capacityTonnage: z.number().nonnegative().multipleOf(0.01),
  ownerType: z.enum(['OWNED', 'MARKET']),
  engineRef: z.string().max(100).optional().nullable(),
  chassisRef: z.string().max(100).optional().nullable(),
  currentOdometer: z.number().int().nonnegative(),
})

export const CreateVehicleSchema = VehicleSchema.omit({ currentOdometer: true })
export const UpdateVehicleSchema = VehicleSchema.partial()

export const DriverSchema = z.object({
  fullName: z.string().min(1).max(100),
  licenseNumber: z.string().min(1).max(50),
  licenseExpiry: z.coerce.date(),
  phone: z.string().max(20).optional().nullable(),
  address: z.string().max(500).optional().nullable(),
  baseSalary: z.number().nonnegative().default(0),
  aadharNumber: z.string().max(20).optional().nullable(),
})

export const CreateDriverSchema = DriverSchema
export const UpdateDriverSchema = DriverSchema.partial()

export const TripSchema = z.object({
  tripType: z.enum(['POINT_TO_POINT', 'PACKAGE']).default('POINT_TO_POINT'),
  tripDate: z.coerce
    .date()
    .refine(isNotInFuture, { message: 'Trip date cannot be in the future' }),
  vehicleId: z.string(),
  driverId: z.string(),
  bankAccountId: z.string().optional().nullable(),
  customerId: z.string().optional().nullable(),
  partyName: z.string().trim().max(200).optional().nullable(),
  podStatus: z.enum(['PENDING', 'SENT', 'RECEIVED']).default('PENDING'),
  socketNo: z.string().trim().max(100).optional().nullable(),
  origin: z.string().min(1).max(200),
  destination: z.string().min(1).max(200),
  totalKm: z.number().nonnegative().multipleOf(0.01),
  freightAmount: z.number().nonnegative().default(0),
  revenue: z.number().nonnegative().default(0),
  advance: z.number().nonnegative().multipleOf(0.01).default(0),
  commissionDeduct: z.number().nonnegative().multipleOf(0.01).default(0),
  narration: z.string().trim().max(1000).optional().nullable(),
  assignedBy: z.string().trim().max(100).optional().nullable(),
  // Package fields
  rentalDays: z.number().int().nonnegative().optional().nullable(),
  includedKm: z.number().nonnegative().multipleOf(0.01).optional().nullable(),
  baseAmount: z.number().nonnegative().multipleOf(0.01).optional().nullable(),
  perKmRate: z.number().nonnegative().multipleOf(0.01).optional().nullable(),
  startOdometer: z.number().int().nonnegative().optional().nullable(),
  endOdometer: z.number().int().nonnegative().optional().nullable(),
  startDateTime: z.coerce.date().optional().nullable(),
  endDateTime: z.coerce.date().optional().nullable(),
  notes: z.string().max(1000).optional().nullable(),
})

export const CreateTripSchema = TripSchema
export const UpdateTripSchema = TripSchema.partial()

export const BankAccountSchema = z.object({
  bankName: z.string().trim().min(1).max(100),
  accountNumber: z.string().trim().min(1).max(50),
})

const optionalPositiveAmount = z.preprocess(
  (value) => value === '' || value === undefined || value === null ? null : Number(value),
  z.number().positive().nullable()
)

export const ExpenseSchema = z.object({
  expenseDate: z.coerce.date().refine(isNotInFuture, { message: 'Expense date cannot be in the future' }),
  vehicleId: z.string().optional().nullable(),
  driverId: z.string().optional().nullable(),
  description: z.string().trim().min(1).max(200),
  amount: z.number().positive().multipleOf(0.01),
  bankAccountId: z.string().optional().nullable(),
  paidBy: z.string().trim().max(100).optional().nullable(),
  paymentMode: z.string().trim().max(50).optional().nullable(),
  paymentTime: z.string().max(20).optional().nullable(),
  remark: z.string().trim().max(500).optional().nullable(),
  cngRate: optionalPositiveAmount.optional(),
  quantityKg: optionalPositiveAmount.optional(),
})

export const FuelEntrySchema = z.object({
  entryDate: z.coerce
    .date()
    .refine(isNotInFuture, { message: 'Entry date cannot be in the future' }),
  vehicleId: z.string(),
  driverId: z.string().optional().nullable(),
  bankAccountId: z.string().optional().nullable(),
  fuelType: z.enum(['DIESEL', 'PETROL', 'CNG', 'ELECTRIC']),
  litres: z.number().positive().multipleOf(0.001),
  ratePerLitre: z.number().positive().multipleOf(0.001),
  totalAmount: z.number().nonnegative().optional(),
  odometerReading: z.number().int().nonnegative(),
})

export const CreateFuelEntrySchema = FuelEntrySchema
export const UpdateFuelEntrySchema = FuelEntrySchema.partial().extend({
  id: z.string().min(1),
})

export const MaintenanceJobSchema = z.object({
  jobDate: z.coerce
    .date()
    .refine(isNotInFuture, { message: 'Job date cannot be in the future' }),
  vehicleId: z.string(),
  driverId: z.string().optional().nullable(),
  odometerAtService: z.number().int().nonnegative(),
  jobType: z.enum(['PREVENTATIVE', 'BREAKDOWN']),
  workshopId: z.string().optional().nullable(),
  bankAccountId: z.string().optional().nullable(),
  partsCost: z.number().nonnegative().default(0),
  labourCost: z.number().nonnegative().default(0),
  totalCost: z.number().nonnegative().optional(),
  description: z.string().max(1000).optional().nullable(),
  invoiceUrl: z.string().max(2048).optional().nullable(),
})

export const CreateMaintenanceJobSchema = MaintenanceJobSchema
export const UpdateMaintenanceJobSchema = MaintenanceJobSchema.partial()

export const TyreSchema = z.object({
  vehicleId: z.string(),
  driverId: z.string().optional().nullable(),
  axlePosition: z.string().min(1).max(50),
  brand: z.string().min(1).max(100),
  size: z.string().min(1).max(50),
  tyreNumber: z.string().max(50).optional().nullable(),
  vendorName: z.string().trim().max(150).optional().nullable(),
  bankAccountId: z.string().optional().nullable(),
  purchaseDate: z.coerce
    .date()
    .refine(isNotInFuture, { message: 'Purchase date cannot be in the future' }),
  purchaseCost: z.number().positive().multipleOf(0.01),
  billUrl: z.string().max(2048).regex(/^\/api\/parts-bills\/[a-f0-9-]{36}\.(pdf|jpg|png|webp)$/i).optional().nullable(),
  fittedOdometer: z.number().int().nonnegative(),
  removalOdometer: z.number().int().nonnegative().optional().nullable(),
  status: z.enum(['FITTED', 'REMOVED', 'SCRAPPED']).default('FITTED'),
})

export const CreateTyreSchema = TyreSchema
export const UpdateTyreSchema = TyreSchema.partial()

export const BatterySchema = z.object({
  vehicleId: z.string().min(1),
  driverId: z.string().optional().nullable(),
  brand: z.string().trim().min(1).max(100),
  vendorName: z.string().trim().max(150).optional().nullable(),
  bankAccountId: z.string().optional().nullable(),
  batteryType: z.string().trim().max(100).optional().nullable(),
  model: z.string().trim().max(100).optional().nullable(),
  serialNumber: z.string().trim().max(100).optional().nullable(),
  purchaseDate: z.coerce.date().refine(isNotInFuture, { message: 'Purchase date cannot be in the future' }),
  purchaseCost: z.number().positive().multipleOf(0.01),
  billUrl: z.string().max(2048).regex(/^\/api\/parts-bills\/[a-f0-9-]{36}\.(pdf|jpg|png|webp)$/i).optional().nullable(),
  warrantyMonths: z.number().int().nonnegative().default(0),
  fittedOdometer: z.number().int().nonnegative(),
})

export const DocumentSchema = z.object({
  documentType: z.enum([
    'INSURANCE',
    'FITNESS',
    'ROAD_TAX',
    'NATIONAL_PERMIT',
    'GPS_PAPER',
    'CYLINDER',
    'SPEED',
    'FIVE_YEAR_PERMIT',
    'POLLUTION_CERTIFICATE',
    'DRIVER_LICENSE',
    'VEHICLE_REGISTRATION',
    'OTHER',
  ]),
  customType: z.string().trim().max(100).optional().nullable(),
  documentNumber: z.string().max(100).optional().nullable(),
  issueDate: z.coerce.date(),
  expiryDate: z.coerce.date(),
  renewalCost: z.number().nonnegative().default(0),
  fileUrl: z
    .string()
    .max(2048)
    .refine((value) => {
      if (/^\/api\/(vehicle|driver)-documents\/[a-f0-9-]+\.(pdf|jpg|png|webp)$/i.test(value)) {
        return true
      }

      try {
        return ['http:', 'https:'].includes(new URL(value).protocol)
      } catch {
        return false
      }
    }, 'Enter a valid document URL')
    .optional()
    .nullable(),
})

export const CreateDocumentSchema = DocumentSchema.superRefine((document, context) => {
  if (document.documentType === 'OTHER' && !document.customType?.trim()) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['customType'],
      message: 'Please enter the document type',
    })
  }
})
export const UpdateDocumentSchema = DocumentSchema.partial().superRefine((document, context) => {
  if (document.documentType === 'OTHER' && !document.customType?.trim()) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['customType'],
      message: 'Please enter the document type',
    })
  }
})

export const WarehouseSchema = z.object({
  name: z.string().trim().min(1).max(100),
  code: z.string().trim().min(1).max(20).toUpperCase().optional().nullable(),
  address: z.string().max(300).optional().nullable(),
  phone: z.string().max(20).optional().nullable(),
  contactPerson: z.string().max(100).optional().nullable(),
  email: z.string().email().max(100).optional().nullable(),
  isActive: z.boolean().default(true),
})

export const CreateWarehouseSchema = WarehouseSchema
export const UpdateWarehouseSchema = WarehouseSchema.partial()

export const PartSchema = z.object({
  partNo: z.string().trim().min(1).max(50).toUpperCase(),
  name: z.string().trim().min(1).max(150),
  description: z.string().max(500).optional().nullable(),
  category: z.string().trim().max(100).optional().nullable(),
  unit: z.enum(['NOS', 'KG', 'LTR', 'PCS', 'SET']).default('NOS'),
  minStockLevel: z.number().nonnegative().multipleOf(0.01).default(0),
  reorderLevel: z.number().nonnegative().multipleOf(0.01).default(0),
  defaultCost: z.number().nonnegative().multipleOf(0.01).default(0),
  vendorName: z.string().max(150).optional().nullable(),
  isActive: z.boolean().default(true),
})

export const CreatePartSchema = PartSchema
export const UpdatePartSchema = PartSchema.partial()

export const PurchaseStockSchema = z.object({
  partId: z.string().min(1),
  warehouseId: z.string().min(1),
  quantity: z.number().positive().multipleOf(0.01),
  unitCost: z.number().nonnegative().multipleOf(0.01).optional().nullable(),
  movementDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().nullable(),
  notes: z.string().max(500).optional().nullable(),
})

export const IssueStockSchema = z.object({
  partId: z.string().min(1),
  warehouseId: z.string().min(1),
  quantity: z.number().positive().multipleOf(0.01),
  vehicleId: z.string().optional().nullable(),
  driverId: z.string().optional().nullable(),
  movementDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().nullable(),
  notes: z.string().max(500).optional().nullable(),
})

export const TransferStockSchema = z.object({
  partId: z.string().min(1),
  fromWarehouseId: z.string().min(1),
  toWarehouseId: z.string().min(1),
  quantity: z.number().positive().multipleOf(0.01),
  movementDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().nullable(),
  notes: z.string().max(500).optional().nullable(),
})