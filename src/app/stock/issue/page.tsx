'use client'

import { useState } from 'react'
import { IssueForm } from '@/app/stock/_components/issue-form'
import { PageShell } from '@/components/layout/page-shell'

export default function IssuePage() {
  const [open, setOpen] = useState(true)

  return (
    <PageShell>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold">Issue Stock to Vehicle</h1>
          <p className="text-muted-foreground">Issue parts to a vehicle with driver; inventory is reduced</p>
        </div>
        <IssueForm
          open={open}
          onClose={() => setOpen(false)}
          onSuccess={() => { setOpen(false); window.location.reload() }}
        />
      </div>
    </PageShell>
  )
}
