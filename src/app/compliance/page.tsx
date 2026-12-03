import { Suspense } from 'react'
import { ComplianceDashboard } from './_components/compliance-dashboard'
import { UpcomingExpiries } from './_components/upcoming-expiries'
import { RecalculateButton } from './_components/recalculate-button'

export default function CompliancePage() {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Compliance & Expiry Tracker</h1>
          <p className="text-muted-foreground">Monitor document expiry across fleet and drivers</p>
        </div>
        <RecalculateButton />
      </div>

      <Suspense fallback={<div>Loading compliance data...</div>}>
        <ComplianceContent />
      </Suspense>
    </div>
  )
}

import { getExpiryAlerts, getUpcomingExpiries, getExpiredExpiries } from '@/server/actions/compliance'

async function ComplianceContent() {
  const [alerts, upcoming, expired] = await Promise.all([
    getExpiryAlerts(),
    getUpcomingExpiries(),
    getExpiredExpiries(),
  ])

  return (
    <div className="space-y-6">
      <ComplianceDashboard alerts={alerts} />
      <UpcomingExpiries upcoming={upcoming} expired={expired} />
    </div>
  )
}
