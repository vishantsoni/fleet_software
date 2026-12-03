'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { PurchaseForm } from '@/app/stock/_components/purchase-form'
import { PageShell } from '@/components/layout/page-shell'

export default function PurchasePage() {
  const [open, setOpen] = useState(true)
  const router = useRouter()

  return (
    <PageShell>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold">Purchase Stock</h1>
          <p className="text-muted-foreground">Receive purchased parts into a warehouse and increase inventory</p>
        </div>
        <PurchaseForm
          open={open}
          onClose={() => { setOpen(false); router.push('/stock') }}
          onSuccess={() => { setOpen(false); router.push('/stock') }}
        />
      </div>
    </PageShell>
  )
}
