import { Suspense } from 'react'
import { KPICards } from './_components/kpi-cards'
import { RecentTrips } from './_components/recent-trips'
import { ComplianceAlerts } from './_components/compliance-alerts'
import { DashboardFilters } from './_components/dashboard-filters'
import { CostBreakdownCard } from './_components/cost-breakdown'
import { getKPIs } from '@/server/actions/analytics'
import { listTrips } from '@/server/actions/trips'
import { getExpiryAlerts } from '@/server/actions/compliance'

export const dynamic = 'force-dynamic'

interface DashboardPageProps {
  searchParams: { startDate?: string; endDate?: string }
}

export default async function DashboardPage({ searchParams }: DashboardPageProps) {
  const params = await searchParams
  const startDate = params.startDate ? new Date(`${params.startDate}T00:00:00.000`) : undefined
  const endDate = params.endDate ? new Date(`${params.endDate}T23:59:59.999`) : undefined

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">Dashboard</h1>
          <p className="text-muted-foreground">
            Fleet overview and key metrics
          </p>
        </div>
        <DashboardFilters initialStartDate={params.startDate} initialEndDate={params.endDate} />
      </div>

      <Suspense fallback={<div>Loading KPIs...</div>}>
        <DashboardKPIs startDate={startDate} endDate={endDate} />
      </Suspense>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Suspense fallback={<div>Loading cost breakdown...</div>}>
          <CostBreakdownWrapper startDate={startDate} endDate={endDate} />
        </Suspense>

        <Suspense fallback={<div>Loading recent trips...</div>}>
          <RecentTripsWrapper />
        </Suspense>
      </div>

      <div className="grid grid-cols-1 gap-6">
        <Suspense fallback={<div>Loading compliance alerts...</div>}>
          <ComplianceAlertsWrapper />
        </Suspense>
      </div>
    </div>
  )
}

async function DashboardKPIs({
  startDate,
  endDate,
}: {
  startDate?: Date
  endDate?: Date
}) {
  const kpis = await getKPIs({ startDate, endDate })
  return <KPICards data={kpis} />
}

async function CostBreakdownWrapper({
  startDate,
  endDate,
}: {
  startDate?: Date
  endDate?: Date
}) {
  const kpis = await getKPIs({ startDate, endDate })
  return <CostBreakdownCard breakdown={kpis.breakdown} totalCost={kpis.totalCost} />
}

async function RecentTripsWrapper() {
  const result = await listTrips({ limit: 5 })
  const trips = (result.trips || []).map((trip: any) => ({
    ...trip,
    customerId: trip.customerId ?? undefined,
  }))
  return <RecentTrips trips={trips} />
}

async function ComplianceAlertsWrapper() {
  const alerts = await getExpiryAlerts()
  return <ComplianceAlerts alerts={alerts} />
}