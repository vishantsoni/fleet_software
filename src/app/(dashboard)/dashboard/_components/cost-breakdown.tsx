'use client'

import { CostBreakdown } from '@/types/analytics'
import { formatCurrency } from '@/server/utils/formatters'
import { Card } from '@/components/ui/card'
import {
  BarChart3,
  Battery,
  Banknote,
  Coins,
  Fuel,
  Receipt,
  Truck,
  Users,
  WalletCards,
  ArrowUpRight,
} from 'lucide-react'

interface CostBreakdownCardProps {
  breakdown?: CostBreakdown
  totalCost?: number
}

export function CostBreakdownCard({ breakdown, totalCost }: CostBreakdownCardProps) {
  const items = [
    { label: 'Fuel', value: breakdown?.fuel ?? 0, icon: Fuel, color: 'text-orange-600 dark:text-orange-400' },
    { label: 'Maintenance', value: breakdown?.maintenance ?? 0, icon: Truck, color: 'text-blue-600 dark:text-blue-400' },
    { label: 'Tyres', value: breakdown?.tyres ?? 0, icon: BarChart3, color: 'text-violet-600 dark:text-violet-400' },
    { label: 'Expenses', value: breakdown?.expenses ?? 0, icon: Receipt, color: 'text-cyan-600 dark:text-cyan-400' },
    { label: 'Batteries', value: breakdown?.batteries ?? 0, icon: Battery, color: 'text-emerald-600 dark:text-emerald-400' },
    { label: 'Driver Salary', value: breakdown?.driverSalary ?? 0, icon: Banknote, color: 'text-rose-600 dark:text-rose-400' },
    { label: 'Staff Salary', value: breakdown?.staffSalary ?? 0, icon: WalletCards, color: 'text-amber-600 dark:text-amber-400' },
    { label: 'Driver Advance', value: breakdown?.driverAdvance ?? 0, icon: ArrowUpRight, color: 'text-purple-600 dark:text-purple-400' },
    { label: 'Staff Advance', value: breakdown?.staffAdvance ?? 0, icon: ArrowUpRight, color: 'text-indigo-600 dark:text-indigo-400' },
  ]

  const total = totalCost ?? items.reduce((sum, i) => sum + i.value, 0)

  return (
    <Card className="p-6">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-lg font-semibold">Cost Breakdown</h3>
        <span className="text-sm text-muted-foreground">
          Total: <span className="font-semibold text-foreground">{formatCurrency(total)}</span>
        </span>
      </div>
      <div className="space-y-3">
        {items.map(({ label, value, icon: Icon, color }) => {
          const pct = total > 0 ? (value / total) * 100 : 0
          return (
            <div key={label} className="space-y-1">
              <div className="flex items-center justify-between text-sm">
                <span className="flex items-center gap-2">
                  <Icon className={`h-4 w-4 ${color}`} />
                  <span className="text-muted-foreground">{label}</span>
                </span>
                <span className="font-medium">
                  {formatCurrency(value)}
                  <span className="ml-2 text-xs text-muted-foreground">({pct.toFixed(1)}%)</span>
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full rounded-full bg-primary"
                  style={{ width: `${Math.min(pct, 100)}%` }}
                />
              </div>
            </div>
          )
        })}
      </div>
      <div className="mt-4 flex items-center justify-between border-t pt-3">
        <span className="flex items-center gap-2 text-sm font-semibold">
          <Coins className="h-4 w-4" />
          Total Cost
        </span>
        <span className="text-base font-bold">{formatCurrency(total)}</span>
      </div>
    </Card>
  )
}