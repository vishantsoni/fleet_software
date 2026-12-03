'use client'

import { useMemo, useState } from 'react'
import { ExpiryAlert } from '@/types/compliance'
import { formatDate, getAlertLabel } from '@/server/utils/formatters'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'

interface UpcomingExpiriesProps {
  upcoming: ExpiryAlert[]
  expired: ExpiryAlert[]
}

function monthKey(date: Date): string {
  return `${date.getFullYear()}-${date.getMonth()}`
}

function monthLabel(date: Date): string {
  return new Intl.DateTimeFormat('en-IN', {
    year: 'numeric',
    month: 'long',
  }).format(date)
}

function groupByMonth(alerts: ExpiryAlert[]) {
  const map = new Map<string, { date: Date; label: string; items: ExpiryAlert[] }>()
  for (const alert of alerts) {
    const date = new Date(alert.expiryDate)
    const key = monthKey(date)
    if (!map.has(key)) {
      map.set(key, { date, label: monthLabel(date), items: [] })
    }
    map.get(key)!.items.push(alert)
  }
  return Array.from(map.values())
    .sort((a, b) => a.date.getTime() - b.date.getTime())
    .map((group) => ({
      ...group,
      items: group.items.sort(
        (a, b) => new Date(a.expiryDate).getTime() - new Date(b.expiryDate).getTime()
      ),
    }))
}

function daysLeftLabel(days: number): string {
  if (days < 0) return 'Expired'
  if (days === 0) return 'Today'
  return `${days} days`
}

function ExpiryTable({ alerts }: { alerts: ExpiryAlert[] }) {
  return (
    <div className="rounded-md border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Document Type</TableHead>
            <TableHead>Entity</TableHead>
            <TableHead>Entity Type</TableHead>
            <TableHead>Expiry Date</TableHead>
            <TableHead>Days Left</TableHead>
            <TableHead>Status</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {alerts.map((alert) => (
            <TableRow key={alert.documentId}>
              <TableCell className="font-medium">{alert.documentType}</TableCell>
              <TableCell>{alert.entityName}</TableCell>
              <TableCell>
                <Badge variant="outline">{alert.entityType}</Badge>
              </TableCell>
              <TableCell>{formatDate(alert.expiryDate)}</TableCell>
              <TableCell>{daysLeftLabel(alert.daysToExpiry)}</TableCell>
              <TableCell>
                <Badge
                  variant={
                    alert.alertStatus === 'RED'
                      ? 'danger'
                      : alert.alertStatus === 'AMBER'
                      ? 'warning'
                      : 'success'
                  }
                >
                  {getAlertLabel(alert.alertStatus)}
                </Badge>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}

export function UpcomingExpiries({ upcoming, expired }: UpcomingExpiriesProps) {
  const [tab, setTab] = useState('upcoming')
  const upcomingGroups = useMemo(() => groupByMonth(upcoming), [upcoming])

  return (
    <Tabs value={tab} onValueChange={setTab} className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-semibold">Expiry Tracker</h2>
        <TabsList>
          <TabsTrigger value="upcoming">Upcoming ({upcoming.length})</TabsTrigger>
          <TabsTrigger value="expired">Expired ({expired.length})</TabsTrigger>
        </TabsList>
      </div>

      <TabsContent value="upcoming" className="mt-0 space-y-4">
        {upcomingGroups.length === 0 ? (
          <div className="rounded-md border p-6 text-center text-muted-foreground">
            No upcoming expiries
          </div>
        ) : (
          upcomingGroups.map((group) => (
            <div key={group.label} className="space-y-2">
              <h3 className="text-sm font-medium text-muted-foreground">{group.label}</h3>
              <ExpiryTable alerts={group.items} />
            </div>
          ))
        )}
      </TabsContent>

      <TabsContent value="expired" className="mt-0">
        {expired.length === 0 ? (
          <div className="rounded-md border p-6 text-center text-muted-foreground">
            No expired documents
          </div>
        ) : (
          <ExpiryTable alerts={expired} />
        )}
      </TabsContent>
    </Tabs>
  )
}