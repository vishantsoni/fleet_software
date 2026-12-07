'use client'

import { useState, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { BatteryForm } from './battery-form'
import { useToast } from '@/components/ui/toast'
import { Trash2 } from 'lucide-react'

const PAGE_SIZE = 10

export function BatteryTable() {
  const [batteries, setBatteries] = useState<any[]>([])
  const [showForm, setShowForm] = useState(false)
  const [editingBattery, setEditingBattery] = useState<any | null>(null)
  const [page, setPage] = useState(1)
  const [total, setTotal] = useState(0)
  const [refreshKey, setRefreshKey] = useState(0)
  const [isLoading, setIsLoading] = useState(true)
  const { toast } = useToast()

  useEffect(() => {
    let active = true
    const fetchBatteries = async () => {
      setIsLoading(true)
      try {
        const res = await fetch(`/api/batteries?page=${page}&limit=${PAGE_SIZE}`)
        const data = await res.json()
        if (!res.ok) throw new Error(data.error || 'Failed to load batteries')
        if (!active) return

        const loadedTotal = Number(data.total) || 0
        const lastPage = Math.max(1, Math.ceil(loadedTotal / PAGE_SIZE))
        setTotal(loadedTotal)
        if (page > lastPage) {
          setPage(lastPage)
          return
        }
        setBatteries(data.batteries || [])
      } catch (error) {
        if (active) console.error('Failed to load batteries:', error)
      } finally {
        if (active) setIsLoading(false)
      }
    }

    fetchBatteries()
    return () => {
      active = false
    }
  }, [page, refreshKey])

  const refreshBatteries = () => setRefreshKey((key) => key + 1)
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))

  const closeForm = () => {
    setShowForm(false)
    setEditingBattery(null)
  }

  return (
    <div className="space-y-4">
      <Button onClick={() => { setEditingBattery(null); setShowForm(true) }}>Fit Battery</Button>
      {showForm && (
        <BatteryForm
          battery={editingBattery || undefined}
          onClose={closeForm}
          onSuccess={() => {
            closeForm()
            setPage(1)
            refreshBatteries()
          }}
        />
      )}
      
      {/* Desktop Table View */}
      <div className="hidden md:block rounded border overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
             <tr className="border-b bg-muted/50">
               <th className="p-2 text-left font-medium">Vehicle</th>
               <th className="p-2 text-left font-medium">Driver</th>
              <th className="p-2 text-left font-medium">Brand</th>
              <th className="p-2 text-left font-medium">Vendor Name</th>
              <th className="p-2 text-left font-medium">Bank Account</th>
              <th className="p-2 text-left font-medium">Battery Type</th>
              <th className="p-2 text-left font-medium">Model</th>
              <th className="p-2 text-left font-medium">Serial</th>
              <th className="p-2 text-left font-medium">Purchase Date</th>
              <th className="p-2 text-left font-medium">Cost</th>
              <th className="p-2 text-left font-medium">Warranty (mo)</th>
              <th className="p-2 text-left font-medium">Fitted Odo</th>
              <th className="p-2 text-left font-medium">Status</th>
              <th className="p-2 text-left font-medium">Bill</th>
              <th className="p-2 text-left font-medium">Actions</th>
            </tr>
          </thead>
          <tbody>
            {batteries.length === 0 ? (
              <tr>
                <td colSpan={15} className="p-6 text-center text-muted-foreground">
                  No batteries found
                </td>
              </tr>
            ) : (
              batteries.map((b) => (
                <tr key={b.id} className="border-b hover:bg-muted/30">
                   <td className="p-2">{b.vehicle?.vehicleNo}</td>
                   <td className="p-2">{b.driver?.fullName || '—'}</td>
                  <td className="p-2">{b.brand}</td>
                  <td className="p-2">{b.vendorName || '—'}</td>
                  <td className="p-2">{b.bankAccount ? `${b.bankAccount.bankName} - ${b.bankAccount.accountNumber}` : '—'}</td>
                  <td className="p-2">{b.batteryType || '—'}</td>
                  <td className="p-2">{b.model}</td>
                  <td className="p-2">{b.serialNumber}</td>
                  <td className="p-2">{b.purchaseDate ? new Date(b.purchaseDate).toLocaleDateString() : ''}</td>
                  <td className="p-2">{b.purchaseCost}</td>
                  <td className="p-2">{b.warrantyMonths}</td>
                  <td className="p-2">{b.fittedOdometer}</td>
                  <td className="p-2">{b.status}</td>
                  <td className="p-2">
                    {b.billUrl ? <a href={b.billUrl} target="_blank" rel="noreferrer" className="underline">View bill</a> : '—'}
                  </td>
                  <td className="p-2">
                    <div className="flex items-center gap-1">
                      <Button variant="ghost" size="sm" onClick={() => { setEditingBattery(b); setShowForm(true) }}>
                        Edit
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-red-600 hover:text-red-600"
                        onClick={async () => {
                          if (confirm('Are you sure you want to delete this battery record?')) {
                            try {
                              const res = await fetch(`/api/batteries/${b.id}`, { method: 'DELETE' })
                              const data = await res.json()
                              if (!res.ok) throw new Error(data.error || 'Failed to delete')
                              toast({ title: 'Deleted', description: 'Battery record deleted' })
                              refreshBatteries()
                            } catch (err) {
                              toast({ title: 'Error', description: err instanceof Error ? err.message : 'Failed to delete battery', variant: 'destructive' })
                            }
                          }
                        }}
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
        {batteries.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground border rounded-md">
            No batteries found
          </div>
        ) : (
          batteries.map((b) => (
            <div key={b.id} className="border rounded-lg p-4 space-y-3 bg-card">
              <div className="flex items-start justify-between">
                <div>
                  <p className="font-semibold">{b.vehicle?.vehicleNo}</p>
                  <p className="text-sm text-muted-foreground">{b.brand} {b.model}</p>
                </div>
                <span className="text-xs bg-muted px-2 py-1 rounded">{b.status}</span>
              </div>
              <div className="grid grid-cols-2 gap-2 text-sm">
                <div>
                  <span className="text-muted-foreground">Serial:</span> {b.serialNumber}
                </div>
                <div>
                  <span className="text-muted-foreground">Vendor:</span> {b.vendorName || '—'}
                </div>
                <div>
                  <span className="text-muted-foreground">Bank Account:</span> {b.bankAccount ? `${b.bankAccount.bankName} - ${b.bankAccount.accountNumber}` : '—'}
                </div>
                <div>
                  <span className="text-muted-foreground">Battery Type:</span> {b.batteryType || '—'}
                </div>
                <div>
                  <span className="text-muted-foreground">Warranty:</span> {b.warrantyMonths} mo
                </div>
                <div>
                  <span className="text-muted-foreground">Purchased:</span> {b.purchaseDate ? new Date(b.purchaseDate).toLocaleDateString() : '-'}
                </div>
                <div>
                  <span className="text-muted-foreground">Cost:</span> {b.purchaseCost}
                </div>
                <div>
                  <span className="text-muted-foreground">Fitted Odo:</span> {b.fittedOdometer}
                </div>
                <div>
                  <span className="text-muted-foreground">Bill:</span>{' '}
                  {b.billUrl ? <a href={b.billUrl} target="_blank" rel="noreferrer" className="underline">View bill</a> : '—'}
                </div>
              </div>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  className="flex-1"
                  onClick={() => { setEditingBattery(b); setShowForm(true) }}
                >
                  Edit
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  className="flex-1 text-red-600 hover:text-red-600"
                  onClick={async () => {
                    if (confirm('Are you sure you want to delete this battery record?')) {
                      try {
                        const res = await fetch(`/api/batteries/${b.id}`, { method: 'DELETE' })
                        const data = await res.json()
                        if (!res.ok) throw new Error(data.error || 'Failed to delete')
                        toast({ title: 'Deleted', description: 'Battery record deleted' })
                        refreshBatteries()
                      } catch (err) {
                        toast({ title: 'Error', description: err instanceof Error ? err.message : 'Failed to delete battery', variant: 'destructive' })
                      }
                    }
                  }}
                >
                  <Trash2 className="h-4 w-4 mr-2" />
                  Delete
                </Button>
              </div>
            </div>
          ))
        )}
      </div>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-muted-foreground">
          Showing {total === 0 ? 0 : (page - 1) * PAGE_SIZE + 1}-{Math.min(page * PAGE_SIZE, total)} of {total} batteries
        </p>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setPage((currentPage) => currentPage - 1)}
            disabled={page <= 1 || isLoading}
          >
            Previous
          </Button>
          <span className="text-sm">Page {page} of {totalPages}</span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setPage((currentPage) => currentPage + 1)}
            disabled={page >= totalPages || isLoading}
          >
            Next
          </Button>
        </div>
      </div>
    </div>
  )
}
