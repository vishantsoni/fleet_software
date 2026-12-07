'use client'

import { useState } from 'react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { setDriverStatusAction } from '@/server/actions/drivers'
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
import { ArrowUpDown, Banknote, ChevronLeft, ChevronRight, FileText, Loader2, Pencil, Power } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { formatCurrency } from '@/server/utils/formatters'
import { useToast } from '@/components/ui/toast'

type Driver = {
  id: string
  fullName: string
  licenseNumber: string
  licenseExpiry: string | Date
  phone: string | null
  status: string
  monthlySalary: number
  advancePay: number
  totalCost: number
}

interface DriverTableProps {
  data: Driver[]
  page: number
  total: number
}

export function DriverTable({ data, page, total }: DriverTableProps) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const { toast } = useToast()
  const [sorting, setSorting] = useState<SortingState>([])
  const [updatingStatusId, setUpdatingStatusId] = useState<string | null>(null)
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

  const toggleDriverStatus = async (driver: Driver) => {
    const nextStatus = driver.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE'
    setUpdatingStatusId(driver.id)
    try {
      const result = await setDriverStatusAction(driver.id, nextStatus)
      if (!result.success) {
        toast({ title: 'Could not update driver', description: result.error, variant: 'destructive' })
        return
      }
      toast({ title: `${driver.fullName} ${nextStatus === 'ACTIVE' ? 'activated' : 'deactivated'}` })
      router.refresh()
    } catch (error) {
      toast({
        title: 'Could not update driver',
        description: error instanceof Error ? error.message : 'Unexpected error while updating driver status.',
        variant: 'destructive',
      })
    } finally {
      setUpdatingStatusId(null)
    }
  }

  const columns: ColumnDef<Driver>[] = [
    {
      accessorKey: 'fullName',
      header: ({ column }) => (
        <Button variant="ghost" onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}>
          Name
          <ArrowUpDown className="ml-2 h-4 w-4" />
        </Button>
      ),
    },
    {
      accessorKey: 'licenseNumber',
      header: ({ column }) => (
        <Button variant="ghost" onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}>
          License Number
          <ArrowUpDown className="ml-2 h-4 w-4" />
        </Button>
      ),
    },
    {
      accessorKey: 'phone',
      header: 'Phone',
      cell: ({ row }) => row.getValue('phone') || '-',
    },
    {
      accessorKey: 'status',
      header: 'Status',
      cell: ({ row }) => {
        const status = row.getValue('status') as string
        return (
          <Badge
            variant={
              status === 'ACTIVE'
                ? 'success'
                : status === 'INACTIVE'
                ? 'secondary'
                : 'outline'
            }
          >
            {status}
          </Badge>
        )
      },
    },
    {
      accessorKey: 'monthlySalary',
      header: ({ column }) => (
        <Button variant="ghost" onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}>
          Monthly Salary
          <ArrowUpDown className="ml-2 h-4 w-4" />
        </Button>
      ),
      cell: ({ row }) => (
        <span className="text-right block">
          {formatCurrency(row.getValue('monthlySalary'))}
        </span>
      ),
    },
    {
      accessorKey: 'advancePay',
      header: ({ column }) => (
        <Button variant="ghost" onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}>
          Advance Pay
          <ArrowUpDown className="ml-2 h-4 w-4" />
        </Button>
      ),
      cell: ({ row }) => (
        <span className="text-right block">
          {formatCurrency(row.getValue('advancePay'))}
        </span>
      ),
    },
    {
      accessorKey: 'totalCost',
      header: ({ column }) => (
        <Button variant="ghost" onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}>
          Total Cost
          <ArrowUpDown className="ml-2 h-4 w-4" />
        </Button>
      ),
      cell: ({ row }) => (
        <span className="text-right block font-semibold">
          {formatCurrency(row.getValue('totalCost'))}
        </span>
      ),
    },
    {
      id: 'actions',
      cell: ({ row }) => {
        const driver = row.original
        return (
          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => router.push(`/drivers/${driver.id}`)}
              aria-label={`View ${driver.fullName}`}
              title="View driver"
            >
              <FileText className="h-4 w-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => router.push(`/drivers/${driver.id}/salary`)}
              aria-label={`Manage salary and advances for ${driver.fullName}`}
              title="Salary & advances"
            >
              <Banknote className="h-4 w-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => router.push(`/drivers/${driver.id}/edit`)}
              aria-label={`Edit ${driver.fullName}`}
              title="Edit driver"
            >
              <Pencil className="h-4 w-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => void toggleDriverStatus(driver)}
              disabled={updatingStatusId === driver.id}
              aria-label={`${driver.status === 'ACTIVE' ? 'Deactivate' : 'Activate'} ${driver.fullName}`}
              title={driver.status === 'ACTIVE' ? 'Deactivate driver' : 'Activate driver'}
            >
              {updatingStatusId === driver.id ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Power className={`h-4 w-4 ${driver.status === 'ACTIVE' ? 'text-amber-600' : 'text-green-600'}`} />
              )}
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
                    No drivers found.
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
            No drivers found.
          </div>
        ) : (
          data.map((driver) => (
            <div key={driver.id} className="border rounded-lg p-4 space-y-3 bg-card">
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="font-semibold text-lg">{driver.fullName}</h3>
                  <p className="text-sm text-muted-foreground">{driver.licenseNumber}</p>
                </div>
                <Badge
                  variant={
                    driver.status === 'ACTIVE'
                      ? 'success'
                      : driver.status === 'INACTIVE'
                      ? 'secondary'
                      : 'outline'
                  }
                >
                  {driver.status}
                </Badge>
              </div>
              <div className="grid grid-cols-1 gap-2 text-sm">
                <div>
                  <span className="text-muted-foreground">Phone:</span> {driver.phone || '-'}
                </div>
                <div>
                  <span className="text-muted-foreground">License Expiry:</span> {new Date(driver.licenseExpiry).toLocaleDateString()}
                </div>
                <div>
                  <span className="text-muted-foreground">Monthly Salary:</span> {formatCurrency(driver.monthlySalary)}
                </div>
                <div>
                  <span className="text-muted-foreground">Advance Pay:</span> {formatCurrency(driver.advancePay)}
                </div>
                <div>
                  <span className="text-muted-foreground">Total Cost:</span> {formatCurrency(driver.totalCost)}
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2 pt-2 border-t">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => router.push(`/drivers/${driver.id}`)}
                  className="w-full"
                >
                  <FileText className="h-4 w-4 mr-2" />
                  View
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => router.push(`/drivers/${driver.id}/salary`)}
                  className="w-full"
                >
                  <Banknote className="h-4 w-4 mr-2" />
                  Salary / Advance
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => router.push(`/drivers/${driver.id}/edit`)}
                  className="w-full"
                >
                  <Pencil className="h-4 w-4 mr-2" />
                  Edit
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => void toggleDriverStatus(driver)}
                  disabled={updatingStatusId === driver.id}
                  className="w-full"
                >
                  {updatingStatusId === driver.id ? (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  ) : (
                    <Power className="h-4 w-4 mr-2" />
                  )}
                  {driver.status === 'ACTIVE' ? 'Deactivate' : 'Activate'}
                </Button>
              </div>
            </div>
          ))
        )}
      </div>

      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">
          {total === 0 ? 'No drivers' : `Showing ${(page - 1) * 10 + 1}-${Math.min(page * 10, total)} of ${total} drivers`}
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