'use client'

import { useState } from 'react'
import { useRouter, usePathname, useSearchParams } from 'next/navigation'
import { deleteFuelEntryAction } from '@/server/actions/fuel'
import { formatCurrency, formatNumber, formatDate } from '@/server/utils/formatters'
import { Button } from '@/components/ui/button'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TableContainer,
} from '@/components/ui/table'
import {
  ColumnDef,
  flexRender,
  getCoreRowModel,
  useReactTable,
  getSortedRowModel,
  SortingState,
} from '@tanstack/react-table'
import { ArrowUpDown, Trash2, Edit3, ChevronLeft, ChevronRight } from 'lucide-react'

type FuelEntry = {
  id: string
  entryDate: string | Date
  vehicle: { id: string; vehicleNo: string; makeModel: string } | null
  driver?: { id: string; fullName: string } | null
  bankAccount?: { id: string; bankName: string; accountNumber: string } | null
  fuelType: string
  litres: number
  ratePerLitre: number
  totalAmount: number
  odometerReading: number
  kmSinceLastFill: number
  fuelEconomy?: number
}

interface FuelTableProps {
  data: FuelEntry[]
  page: number
  total: number
}

export function FuelTable({ data, page, total }: FuelTableProps) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const [sorting, setSorting] = useState<SortingState>([])
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const totalPages = Math.max(1, Math.ceil(total / 10))

  const goToPage = (nextPage: number) => {
    const params = new URLSearchParams(searchParams.toString())
    if (nextPage === 1) {
      params.delete('page')
    } else {
      params.set('page', String(nextPage))
    }
    const query = params.toString()
    router.push(query ? `${pathname}?${query}` : pathname)
  }

  const columns: ColumnDef<FuelEntry>[] = [
    {
      accessorKey: 'entryDate',
      header: ({ column }) => (
        <Button variant="ghost" onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}>
          Date
          <ArrowUpDown className="ml-2 h-4 w-4" />
        </Button>
      ),
      cell: ({ row }) => formatDate(row.getValue('entryDate')),
    },
    {
      accessorKey: 'vehicle',
      header: ({ column }) => (
        <Button variant="ghost" onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}>
          Vehicle
          <ArrowUpDown className="ml-2 h-4 w-4" />
        </Button>
      ),
      cell: ({ row }) => {
        const vehicle = row.getValue('vehicle') as FuelEntry['vehicle']
        return vehicle ? `${vehicle.vehicleNo} - ${vehicle.makeModel}` : '-'
      },
    },
    {
      accessorKey: 'driver',
      header: ({ column }) => (
        <Button variant="ghost" onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}>
          Driver
          <ArrowUpDown className="ml-2 h-4 w-4" />
        </Button>
      ),
      cell: ({ row }) => {
        const driver = row.getValue('driver') as FuelEntry['driver']
        return driver ? driver.fullName : '-'
      },
    },
    {
      accessorKey: 'bankAccount',
      header: ({ column }) => (
        <Button variant="ghost" onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}>
          Bank
          <ArrowUpDown className="ml-2 h-4 w-4" />
        </Button>
      ),
      cell: ({ row }) => {
        const bank = row.getValue('bankAccount') as FuelEntry['bankAccount']
        return bank ? `${bank.bankName} - ${bank.accountNumber}` : '-'
      },
    },
    {
      accessorKey: 'fuelType',
      header: ({ column }) => (
        <Button variant="ghost" onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}>
          Fuel Type
          <ArrowUpDown className="ml-2 h-4 w-4" />
        </Button>
      ),
      cell: ({ row }) => {
        const type = row.getValue('fuelType') as string
        const colors: Record<string, string> = {
          DIESEL: 'bg-blue-100 text-blue-800',
          PETROL: 'bg-green-100 text-green-800',
          CNG: 'bg-yellow-100 text-yellow-800',
          ELECTRIC: 'bg-purple-100 text-purple-800',
        }
        return (
          <span className={`inline-flex items-center rounded-full px-2 py-1 text-xs font-medium ${colors[type] || 'bg-gray-100 text-gray-800'}`}>
            {type}
          </span>
        )
      },
    },
    {
      accessorKey: 'litres',
      header: ({ column }) => (
        <Button variant="ghost" onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}>
          Litres
          <ArrowUpDown className="ml-2 h-4 w-4" />
        </Button>
      ),
      cell: ({ row }) => formatNumber(row.getValue('litres'), 3),
    },
    {
      accessorKey: 'ratePerLitre',
      header: ({ column }) => (
        <Button variant="ghost" onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}>
          Rate/L
          <ArrowUpDown className="ml-2 h-4 w-4" />
        </Button>
      ),
      cell: ({ row }) => formatCurrency(row.getValue('ratePerLitre'), 3),
    },
    {
      accessorKey: 'totalAmount',
      header: ({ column }) => (
        <Button variant="ghost" onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}>
          Total Amount
          <ArrowUpDown className="ml-2 h-4 w-4" />
        </Button>
      ),
      cell: ({ row }) => formatCurrency(row.getValue('totalAmount'), 3),
    },
    {
      accessorKey: 'odometerReading',
      header: ({ column }) => (
        <Button variant="ghost" onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}>
          Odometer
          <ArrowUpDown className="ml-2 h-4 w-4" />
        </Button>
      ),
      cell: ({ row }) => `${formatNumber(row.getValue('odometerReading'), 0)} km`,
    },
    {
      accessorKey: 'kmSinceLastFill',
      header: ({ column }) => (
        <Button variant="ghost" onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}>
          KM Since Fill
          <ArrowUpDown className="ml-2 h-4 w-4" />
        </Button>
      ),
      cell: ({ row }) =>
        row.original.fuelEconomy === undefined
          ? '-'
          : formatNumber(row.getValue('kmSinceLastFill'), 3),
    },
    {
      accessorKey: 'fuelEconomy',
      header: ({ column }) => (
        <Button variant="ghost" onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}>
          Economy (km/L)
          <ArrowUpDown className="ml-2 h-4 w-4" />
        </Button>
      ),
      cell: ({ row }) => {
        const economy = row.getValue('fuelEconomy') as number | undefined
        return economy !== undefined ? formatNumber(economy, 3) : '-'
      },
    },
    {
      id: 'actions',
      header: 'Actions',
      cell: ({ row }) => {
        const entry = row.original
        return (
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => router.push(`/fuel/${entry.id}/edit`)}
            >
              <Edit3 className="h-4 w-4 mr-2" />
              Edit
            </Button>
            <Button
              variant="outline"
              size="sm"
              className="text-red-600 hover:text-red-600"
              onClick={async () => {
                if (confirm('Are you sure you want to delete this fuel entry?')) {
                  setDeletingId(entry.id)
                  await deleteFuelEntryAction(entry.id)
                  setDeletingId(null)
                  router.refresh()
                }
              }}
              disabled={deletingId === entry.id}
            >
              <Trash2 className="h-4 w-4 mr-2" />
              Delete
            </Button>
          </div>
        )
      },
    },
  ]

  const table = useReactTable({
    data,
    columns,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    onSortingChange: setSorting,
    state: { sorting },
  })

  return (
    <div className="space-y-4">
      {/* Desktop Table View */}
      <div className="hidden md:block rounded-md border">
        <TableContainer>
          <Table>
            <TableHeader>
              {table.getHeaderGroups().map((headerGroup) => (
                <TableRow key={headerGroup.id}>
                  {headerGroup.headers.map((header) => (
                    <TableHead key={header.id}>
                      {header.isPlaceholder
                        ? null
                        : flexRender(header.column.columnDef.header, header.getContext())}
                    </TableHead>
                  ))}
                </TableRow>
              ))}
            </TableHeader>
            <TableBody>
              {table.getRowModel().rows?.length ? (
                table.getRowModel().rows.map((row) => (
                  <TableRow key={row.id}>
                    {row.getVisibleCells().map((cell) => (
                      <TableCell key={cell.id}>
                        {flexRender(cell.column.columnDef.cell, cell.getContext())}
                      </TableCell>
                    ))}
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell colSpan={columns.length} className="h-24 text-center">
                    No fuel entries found.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </TableContainer>
      </div>

      {/* Mobile Card View */}
      <div className="md:hidden space-y-3">
        {data.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground border rounded-md">
            No fuel entries found.
          </div>
        ) : (
          data.map((entry) => (
            <div key={entry.id} className="border rounded-lg p-4 space-y-3 bg-card">
              <div className="flex items-start justify-between">
                <div>
                  <p className="font-semibold">{entry.vehicle ? `${entry.vehicle.vehicleNo}` : '-'}</p>
                  <p className="text-sm text-muted-foreground">{entry.vehicle?.makeModel}</p>
                  <p className="text-xs text-muted-foreground mt-1">{formatDate(entry.entryDate)}</p>
                </div>
                <span className={`inline-flex items-center rounded-full px-2 py-1 text-xs font-medium ${
                  entry.fuelType === 'DIESEL' ? 'bg-blue-100 text-blue-800' :
                  entry.fuelType === 'PETROL' ? 'bg-green-100 text-green-800' :
                  entry.fuelType === 'CNG' ? 'bg-yellow-100 text-yellow-800' :
                  entry.fuelType === 'ELECTRIC' ? 'bg-purple-100 text-purple-800' :
                  'bg-gray-100 text-gray-800'
                }`}>
                  {entry.fuelType}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2 text-sm">
                <div>
                  <span className="text-muted-foreground">Driver:</span> {entry.driver?.fullName || '-'}
                </div>
                <div>
                  <span className="text-muted-foreground">Bank:</span>{' '}
                  {entry.bankAccount ? `${entry.bankAccount.bankName} - ${entry.bankAccount.accountNumber}` : '-'}
                </div>
                <div>
                  <span className="text-muted-foreground">Litres:</span> {formatNumber(entry.litres, 3)}
                </div>
                <div>
                  <span className="text-muted-foreground">Rate/L:</span> {formatCurrency(entry.ratePerLitre, 3)}
                </div>
                <div className="font-semibold">
                  <span className="text-muted-foreground font-normal">Total:</span> {formatCurrency(entry.totalAmount, 3)}
                </div>
                <div>
                  <span className="text-muted-foreground">Odometer:</span> {formatNumber(entry.odometerReading, 0)} km
                </div>
                <div>
                  <span className="text-muted-foreground">Economy:</span> {entry.fuelEconomy !== undefined ? `${formatNumber(entry.fuelEconomy, 3)} km/L` : '-'}
                </div>
              </div>
              <div className="flex items-center gap-2 pt-2 border-t">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => router.push(`/fuel/${entry.id}/edit`)}
                  className="flex-1"
                >
                  <Edit3 className="h-4 w-4 mr-2" />
                  Edit
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={async () => {
                    if (confirm('Are you sure you want to delete this fuel entry?')) {
                      setDeletingId(entry.id)
                      await deleteFuelEntryAction(entry.id)
                      setDeletingId(null)
                      router.refresh()
                    }
                  }}
                  disabled={deletingId === entry.id}
                  className="flex-1 text-red-600 hover:text-red-600"
                >
                  <Trash2 className="h-4 w-4 mr-2" />
                  Delete
                </Button>
              </div>
            </div>
          ))
        )}
      </div>

      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">
          {total === 0 ? 'No fuel entries' : `Showing ${(page - 1) * 10 + 1}-${Math.min(page * 10, total)} of ${total} fuel entries`}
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
    </div>
  )
}
