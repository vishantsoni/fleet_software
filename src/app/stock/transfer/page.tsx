'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { TransferForm } from '@/app/stock/_components/transfer-form'
import { PageShell } from '@/components/layout/page-shell'

export default function TransferPage() {
  const [open, setOpen] = useState(true)
  const router = useRouter()

  return (
    <PageShell>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold">Transfer Stock Between Warehouses</h1>
          <p className="text-muted-foreground">Move parts from one warehouse to another</p>
        </div>
        <TransferForm
          open={open}
          onClose={() => { setOpen(false); router.push('/stock') }}
          onSuccess={() => { setOpen(false); router.push('/stock') }}
        />
      </div>
    </PageShell>
  )
}
