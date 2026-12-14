export interface PnLData {
  vehicleId?: string
  vehicleNo?: string
  period: {
    start: Date
    end: Date
  }
  totalRevenue: number
  fuelCost: number
  maintenanceCost: number
  tyreCost: number
  expenseCost: number
  batteryCost: number
  overheads: number
  totalCost: number
  netProfit: number
  profitMargin: number
  totalKm: number
  cpk: number | null
  rpk: number | null
}

export interface FleetPnL extends PnLData {
  vehicles: PnLData[]
}

export interface CostBreakdown {
  fuel: number
  maintenance: number
  tyres: number
  expenses: number
  batteries: number
  driverSalary: number
  staffSalary: number
  driverAdvance: number
  staffAdvance: number
}

export interface KPIs {
  totalRevenue: number
  totalCost: number
  netProfit: number
  totalKm: number
  fleetCpk: number | null
  fleetRpk: number | null
  vehicleCount: number
  activeVehicleCount: number
  activeDriverCount: number
  driverSalaryCost: number
  staffSalaryCost: number
  driverAdvanceCost: number
  staffAdvanceCost: number
  breakdown: CostBreakdown
}

export interface RevenueByPeriod {
  date: string
  revenue: number
  cost: number
  profit: number
}

export interface VehicleMonthlyPnL {
  vehicleId: string
  vehicleNo: string
  month: string
  year: number
  totalRevenue: number
  fuelCost: number
  maintenanceCost: number
  tyreCost: number
  expenseCost: number
  batteryCost: number
  totalCost: number
  netProfit: number
  profitMargin: number
  totalKm: number
  cpk: number | null
  rpk: number | null
}

export type PnLEntryCategory =
  | 'FUEL'
  | 'MAINTENANCE'
  | 'TYRE'
  | 'EXPENSE'
  | 'BATTERY'
  | 'TRIP_REVENUE'

export interface VehiclePnLEntry {
  id: string
  date: string
  vehicleId: string
  vehicleNo: string
  category: PnLEntryCategory
  title: string
  details: string
  partyOrDriver: string | null
  paymentInfo: string | null
  amount: number
  totalKm: number | null
}
