'use client'

import { useState } from 'react'
import { useRouter, usePathname, useSearchParams } from 'next/navigation'
import { Tyre } from '@/types/tyre'
import { Button } from '@/components/ui/button'
import { formatCurrency, formatDate } from '@/server/utils/formatters'
import { Badge } from '@/components/ui/badge'
import { ChevronLeft, ChevronRight, Trash2, Edit } from 'lucide-react'
import { TyreForm } from './tyre-form'

interface TyreTableProps {
  tyres: Tyre[]
  page?: number
  total?: number
  pageSize?: number
}

export function TyreTable({ tyres, page = 1, total = 0, pageSize = 10 }: TyreTableProps) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const [editingTyre, setEditingTyre] = useState<Tyre | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const totalPages = Math.max(1, Math.ceil(total / pageSize))

  const goToPage = (nextPage: number) => {
    const params = new URLSearchParams(searchParams.toString())
    if (nextPage <= 1) {
      params.delete('page')
    } else {
      params.set('page', String(nextPage))
    }
    const query = params.toString()
    router.push(query ? `${pathname}?${query}` : pathname)
  }

  const handleDelete = async (id: string) => {
    if (!confirm('Are you sure you want to delete this tyre? This cannot be undone.')) return
    setDeletingId(id)
    try {
      const res = await fetch(`/api/tyres/${id}`, { method: 'DELETE' })
      if (!res.ok) {
        const err = await res.json().catch(() => null)
        throw new Error(err?.error || 'Failed to delete tyre')
      }
      router.refresh()
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Failed to delete tyre')
    } finally {
      setDeletingId(null)
    }
  }

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'FITTED':
        return <Badge variant="success">Fitted</Badge>
      case 'REMOVED':
        return <Badge variant="warning">Removed</Badge>
      case 'SCRAPPED':
        return <Badge variant="destructive">Scrapped</Badge>
      default:
        return <Badge>{status}</Badge>
    }
  }

  return (
    <div className="space-y-4">
      {/* Desktop Table View */}
      <div className="hidden md:block rounded-md border overflow-x-auto">
        <table className="w-full text-sm">
           <thead>
            <tr className="border-b bg-muted/50">
              <th className="p-3 text-left font-medium">Vehicle</th>
              <th className="p-3 text-left font-medium">Driver</th>
              <th className="p-3 text-left font-medium">Axle</th>
              <th className="p-3 text-left font-medium">Brand</th>
              <th className="p-3 text-left font-medium">Size</th>
              <th className="p-3 text-left font-medium">Tyre No</th>
              <th className="p-3 text-left font-medium">Vendor</th>
              <th className="p-3 text-left font-medium">Bank</th>
              <th className="p-3 text-left font-medium">Purchase Date</th>
              <th className="p-3 text-left font-medium">Bill</th>
              <th className="p-3 text-right font-medium">Cost</th>
              <th className="p-3 text-center font-medium">Fitted KM</th>
              <th className="p-3 text-center font-medium">Removal KM</th>
              <th className="p-3 text-center font-medium">Status</th>
              <th className="p-3 text-center font-medium">Actions</th>
            </tr>
          </thead>
          <tbody>
            {tyres.length === 0 ? (
              <tr>
                <td colSpan={15} className="p-6 text-center text-muted-foreground">
                  No tyres found
                </td>
              </tr>
            ) : (
              tyres.map((tyre) => (
                <tr key={tyre.id} className="border-b hover:bg-muted/30">
                   <td className="p-3">{tyre.vehicle?.vehicleNo || tyre.vehicleId} - {tyre.vehicle?.makeModel || ''}</td>
                   <td className="p-3">{tyre.driver?.fullName || '—'}</td>
                   <td className="p-3">{tyre.axlePosition}</td>
                   <td className="p-3">{tyre.brand}</td>
                   <td className="p-3">{tyre.size}</td>
                   <td className="p-3">{tyre.tyreNumber || '—'}</td>
                   <td className="p-3">{tyre.vendorName || '—'}</td>
                  <td className="p-3">
                    {tyre.bankAccount
                      ? `${tyre.bankAccount.bankName} - ${tyre.bankAccount.accountNumber}`
                      : '—'}
                  </td>
                  <td className="p-3">{formatDate(tyre.purchaseDate)}</td>
                  <td className="p-3">
                    {tyre.billUrl ? <a href={tyre.billUrl} target="_blank" rel="noreferrer" className="underline">View bill</a> : '—'}
                  </td>
                  <td className="p-3 text-right">{formatCurrency(tyre.purchaseCost)}</td>
                  <td className="p-3 text-center">{tyre.fittedOdometer.toLocaleString()}</td>
                  <td className="p-3 text-center">{tyre.removalOdometer?.toLocaleString() || '—'}</td>
                  <td className="p-3 text-center">{getStatusBadge(tyre.status)}</td>
                   <td className="p-3">
                     <div className="flex items-center justify-center gap-2">
                       {tyre.status === 'FITTED' && (
                         <Button
                           variant="ghost"
                           size="sm"
                           onClick={() => setEditingTyre(tyre)}
                           className="p-2"
                         >
                           <Edit className="h-4 w-4" />
                         </Button>
                       )}
                       <Button
                         variant="ghost"
                         size="sm"
                         className="text-red-600 hover:text-red-600 p-2"
                         onClick={() => void handleDelete(tyre.id)}
                         disabled={deletingId === tyre.id}
                       >
                         <Trash2 className="h-4 w-4" />
                       </Button>
                     </div>
                   </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Mobile Card View */}
      <div className="md:hidden space-y-3">
        {tyres.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground border rounded-md">
            No tyres found
          </div>
        ) : (
          tyres.map((tyre) => (
            <div key={tyre.id} className="border rounded-lg p-4 space-y-3 bg-card">
              <div className="flex items-start justify-between">
                <div>
                  <p className="font-semibold">{tyre.vehicle?.vehicleNo || tyre.vehicleId}</p>
                  <p className="text-sm text-muted-foreground">{tyre.vehicle?.makeModel}</p>
                </div>
                {getStatusBadge(tyre.status)}
              </div>
              <div className="grid grid-cols-2 gap-2 text-sm">
                <div>
                  <span className="text-muted-foreground">Brand:</span> {tyre.brand}
                </div>
                <div>
                  <span className="text-muted-foreground">Size:</span> {tyre.size}
                </div>
                <div>
                  <span className="text-muted-foreground">Tyre No:</span> {tyre.tyreNumber || '—'}
                </div>
                <div>
                  <span className="text-muted-foreground">Axle:</span> {tyre.axlePosition}
                </div>
                <div>
                  <span className="text-muted-foreground">Vendor:</span> {tyre.vendorName || '—'}
                </div>
                <div>
                  <span className="text-muted-foreground">Bank:</span>{' '}
                  {tyre.bankAccount
                    ? `${tyre.bankAccount.bankName} - ${tyre.bankAccount.accountNumber}`
                    : '—'}
                </div>
                <div>
                  <span className="text-muted-foreground">Cost:</span> {formatCurrency(tyre.purchaseCost)}
                </div>
                <div>
                  <span className="text-muted-foreground">Purchased:</span> {formatDate(tyre.purchaseDate)}
                </div>
                <div>
                  <span className="text-muted-foreground">Bill:</span>{' '}
                  {tyre.billUrl ? <a href={tyre.billUrl} target="_blank" rel="noreferrer" className="underline">View bill</a> : '—'}
                </div>
                <div>
                  <span className="text-muted-foreground">Fitted KM:</span> {tyre.fittedOdometer.toLocaleString()}
                </div>
                {tyre.removalOdometer && (
                  <div>
                    <span className="text-muted-foreground">Removal KM:</span> {tyre.removalOdometer.toLocaleString()}
                  </div>
                )}
              </div>
              {tyre.status === 'FITTED' && (
                <div className="flex items-center gap-2 pt-2 border-t">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setEditingTyre(tyre)}
                    className="flex-1 p-2"
                  >
                    <Edit className="h-4 w-4 mx-auto" />
                  </Button>
                </div>
              )}
              <div className="flex items-center gap-2 pt-2 border-t">
                <Button
                  variant="outline"
                  size="sm"
                  className="flex-1 text-red-600 hover:text-red-600 p-2"
                  onClick={() => void handleDelete(tyre.id)}
                  disabled={deletingId === tyre.id}
                >
                  <Trash2 className="h-4 w-4 mx-auto" />
                </Button>
              </div>
            </div>
          ))
        )}
      </div>

      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">
          {total === 0
            ? 'No tyres'
            : `Showing ${(page - 1) * pageSize + 1}-${Math.min(page * pageSize, total)} of ${total} tyres`}
        </p>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => goToPage(page - 1)}
            disabled={page <= 1}
          >
            <ChevronLeft className="mr-1 h-4 w-4" />
            Previous
          </Button>
          <span className="text-sm text-muted-foreground">
            Page {page} of {totalPages}
          </span>
          <Button
            variant="outline"
            size="sm"
            onClick={() => goToPage(page + 1)}
            disabled={page >= totalPages}
          >
            Next
            <ChevronRight className="ml-1 h-4 w-4" />
          </Button>
        </div>
      </div>

      {editingTyre && (
        <TyreForm
          tyre={editingTyre}
          onClose={() => setEditingTyre(null)}
          onSuccess={() => {
            setEditingTyre(null)
            router.refresh()
          }}
        />
      )}
    </div>
  )
}
