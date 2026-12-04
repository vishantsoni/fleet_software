import { AnalyticsContent } from './_components/analytics-content'
import { AnalyticsPermissionGate } from '@/components/analytics-permission'

export default function AnalyticsPage() {
  return (
    <AnalyticsPermissionGate>
      <div className="space-y-6">
        <AnalyticsContent />
      </div>
    </AnalyticsPermissionGate>
  )
}
