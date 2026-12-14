import { Suspense } from 'react'
import { VehicleMonthlyPnLContent } from './_components/vehicle-monthly-pnl-content'
import { AnalyticsPermissionGate } from '@/components/analytics-permission'

export default function VehicleMonthlyPnLPage() {
  return (
    <AnalyticsPermissionGate>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold">Vehicle Monthly P&L</h1>
          <p className="text-muted-foreground">Month-wise profit and loss analysis per vehicle</p>
        </div>

        <Suspense fallback={<div>Loading monthly P&L...</div>}>
          <VehicleMonthlyPnLContent />
        </Suspense>
      </div>
    </AnalyticsPermissionGate>
  )
}