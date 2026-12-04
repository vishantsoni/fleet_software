'use client'

import { useState, useEffect, useRef } from 'react'
import { format, formatDistanceToNow } from 'date-fns'
import { Search, Filter, ChevronDown, ChevronUp, Download, RefreshCw, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'
import { DatePicker } from '@/components/ui/date-picker'

const ACTION_COLORS: Record<string, string> = {
  CREATE: 'bg-green-100 text-green-800',
  UPDATE: 'bg-blue-100 text-blue-800',
  DELETE: 'bg-red-100 text-red-800',
}

const ENTITY_ICONS: Record<string, string> = {
  User: '👤',
  Driver: '🚛',
  Vehicle: '🚚',
  Trip: '📋',
  Expense: '💰',
  FuelEntry: '⛽',
  MaintenanceJob: '🔧',
  Tyre: '🛞',
  Battery: '🔋',
  StockItem: '📦',
  StockMovement: '📦',
  StaffAdvance: '💵',
  StaffSalaryPayment: '💵',
  StaffAttendance: '📅',
  DriverAdvance: '💵',
  DriverSalaryPayment: '💵',
  DriverAttendance: '📅',
  DriverVehicleExpense: '💰',
  DriverMiscDeduction: '💰',
  StaffVehicleExpense: '💰',
  Warehouse: '🏭',
  Part: '🔩',
  Customer: '🏢',
  Workshop: '🏭',
  BankAccount: '🏦',
  Role: '🛡️',
  DriverDocument: '📄',
  VehicleDocument: '📄',
}

interface AuditLog {
  id: string
  entityType: string
  entityId: string
  action: 'CREATE' | 'UPDATE' | 'DELETE'
  userId: string
  changes: Record<string, { old: any; new: any }> | null
  metadata: any
  createdAt: string
  user: {
    id: string
    name: string | null
    email: string
    role: string
  }
}

interface AuditLogsClientProps {
  initialData: any
  initialParams: any
}

export function AuditLogsClient({ initialData, initialParams }: AuditLogsClientProps) {
  const [data, setData] = useState<{
    logs: AuditLog[]
    total: number
    page: number
    limit: number
  }>({ logs: [], total: 0, page: 1, limit: 50 })
  const [params, setParams] = useState(initialParams)
  const [userEmailInput, setUserEmailInput] = useState(initialParams.userEmail || '')
  const paramsRef = useRef(params)
  const emailSearchTimeout = useRef<ReturnType<typeof setTimeout> | null>(null)
  paramsRef.current = params
  const [loading, setLoading] = useState(false)
  const [showFilters, setShowFilters] = useState(false)
  const [selectedLog, setSelectedLog] = useState<AuditLog | null>(null)

  // Initialize data from props
  useEffect(() => {
    if (initialData) {
      setData({
        logs: initialData.logs || [],
        total: initialData.total || 0,
        page: initialData.page || 1,
        limit: initialData.limit || 50,
      })
    }
  }, [initialData])

  useEffect(() => () => {
    if (emailSearchTimeout.current) clearTimeout(emailSearchTimeout.current)
  }, [])

  const fetchLogs = async (newParams: typeof params) => {
    setLoading(true)
    const searchParamsObj = new URLSearchParams()
    Object.entries(newParams).forEach(([key, value]) => {
      if (value) searchParamsObj.set(key, value as string)
    })
    searchParamsObj.set('page', '1')
    searchParamsObj.set('limit', '50')

    try {
      const response = await fetch(`/api/audit-logs?${searchParamsObj.toString()}`)
      const result = await response.json()
      setData(result)
      setParams({ ...newParams, page: 1 })
    } catch (error) {
      console.error('Failed to fetch audit logs:', error)
    } finally {
      setLoading(false)
    }
  }

  const handleFilterChange = (key: string, value: string) => {
    fetchLogs({ ...params, [key]: value === 'all' ? undefined : value || undefined })
  }

  const handlePageChange = (newPage: number) => {
    const searchParamsObj = new URLSearchParams()
    Object.entries(params).forEach(([key, value]) => {
      if (value) searchParamsObj.set(key, value as string)
    })
    searchParamsObj.set('page', newPage.toString())
    searchParamsObj.set('limit', '50')

    fetch(`/api/audit-logs?${searchParamsObj.toString()}`)
      .then(res => res.json())
      .then(result => {
        setData(result)
        setParams({ ...params, page: newPage })
      })
  }

  const formatChanges = (changes: Record<string, { old: any; new: any }> | null) => {
    if (!changes) return '—'
    return Object.entries(changes).map(([field, { old, new: newVal }]) => (
      <div key={field} className="text-xs font-mono">
        <span className="text-muted-foreground">{field}:</span>{' '}
        <span className="text-red-600 line-through">{old === null ? '—' : JSON.stringify(old)}</span>
        {' → '}
        <span className="text-green-600">{newVal === null ? '—' : JSON.stringify(newVal)}</span>
      </div>
    ))
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">Audit Logs</h1>
          <p className="text-muted-foreground">
            Track all create, update, and delete activities across the system
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="icon" onClick={() => fetchLogs(params)} disabled={loading}>
            <RefreshCw className={cn('h-4 w-4', loading && 'animate-spin')} />
          </Button>
        </div>
      </div>

      {/* Filters */}
      <div className={cn('space-y-4 p-4 border rounded-lg bg-card', showFilters ? 'block' : 'hidden')}>
        <div className="flex flex-wrap gap-4 items-end">
          <div className="flex-1 min-w-[200px]">
            <label className="text-sm font-medium mb-1 block">Search</label>
            <Input
              placeholder="Search entity ID..."
              value={params.entityId || ''}
              onChange={(e) => handleFilterChange('entityId', e.target.value)}
            />
          </div>
          <div className="min-w-[180px]">
            <label className="text-sm font-medium mb-1 block">Entity Type</label>
            <Select value={params.entityType || 'all'} onValueChange={(v) => handleFilterChange('entityType', v)}>
              <SelectTrigger><SelectValue placeholder="All types" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All</SelectItem>
                {['User', 'Driver', 'Vehicle', 'Trip', 'Expense', 'FuelEntry', 'MaintenanceJob', 'Tyre', 'Battery', 'StockItem', 'StockMovement', 'StaffAdvance', 'StaffSalaryPayment', 'StaffAttendance', 'StaffVehicleExpense', 'DriverAdvance', 'DriverSalaryPayment', 'DriverAttendance', 'DriverVehicleExpense', 'DriverMiscDeduction', 'Warehouse', 'Part', 'Customer', 'Workshop', 'BankAccount', 'Role', 'DriverDocument', 'VehicleDocument'].map(type => (
                  <SelectItem key={type} value={type}>{type}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="min-w-[180px]">
            <label className="text-sm font-medium mb-1 block">Action</label>
            <Select value={params.action || 'all'} onValueChange={(v) => handleFilterChange('action', v)}>
              <SelectTrigger><SelectValue placeholder="All actions" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All</SelectItem>
                <SelectItem value="CREATE">Create</SelectItem>
                <SelectItem value="UPDATE">Update</SelectItem>
                <SelectItem value="DELETE">Delete</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="min-w-[180px]">
            <label className="text-sm font-medium mb-1 block">Staff email</label>
            <Input
              type="email"
              placeholder="Enter staff email"
              value={userEmailInput}
              onChange={(e) => {
                const value = e.target.value
                setUserEmailInput(value)
                if (emailSearchTimeout.current) clearTimeout(emailSearchTimeout.current)
                emailSearchTimeout.current = setTimeout(() => {
                  fetchLogs({ ...paramsRef.current, userEmail: value.trim() || undefined })
                }, 400)
              }}
            />
          </div>
          <div className="min-w-[180px]">
            <label htmlFor="auditStartDate" className="text-sm font-medium mb-1 block">From Date</label>
            <DatePicker
              id="auditStartDate"
              value={params.startDate || ''}
              onChange={(value) => handleFilterChange('startDate', value)}
              className="w-full"
            />
          </div>
          <div className="min-w-[180px]">
            <label htmlFor="auditEndDate" className="text-sm font-medium mb-1 block">To Date</label>
            <DatePicker
              id="auditEndDate"
              value={params.endDate || ''}
              onChange={(value) => handleFilterChange('endDate', value)}
              className="w-full"
            />
          </div>
          <Button
            variant="outline"
            onClick={() => {
              if (emailSearchTimeout.current) clearTimeout(emailSearchTimeout.current)
              setUserEmailInput('')
              fetchLogs({})
            }}
          >
            Clear Filters
          </Button>
        </div>
      </div>

      <Button variant="outline" size="sm" onClick={() => setShowFilters(!showFilters)} className="w-full sm:w-auto">
        {showFilters ? <ChevronUp className="h-4 w-4 mr-2" /> : <ChevronDown className="h-4 w-4 mr-2" />}
        Filters
      </Button>

      {/* Table */}
      <div className="border rounded-lg overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/50">
              <TableHead className="w-[140px]">Time</TableHead>
              <TableHead className="w-[120px]">Action</TableHead>
              <TableHead className="w-[140px]">Entity</TableHead>
              <TableHead className="w-[160px]">Entity ID</TableHead>
              <TableHead>User</TableHead>
              <TableHead className="w-[200px]">Changes</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {data.logs?.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="text-center py-12 text-muted-foreground">
                  No audit logs found
                </TableCell>
              </TableRow>
            ) : (
              data.logs.map((log: AuditLog) => (
                <TableRow key={log.id} className="hover:bg-muted/30 cursor-pointer" onClick={() => setSelectedLog(log)}>
                  <TableCell className="text-sm text-muted-foreground">
                    {formatDistanceToNow(new Date(log.createdAt), { addSuffix: true })}
                    <br />
                    <span className="text-xs">{format(new Date(log.createdAt), 'MMM d, yyyy HH:mm:ss')}</span>
                  </TableCell>
                  <TableCell>
                    <Badge className={ACTION_COLORS[log.action]}>
                      {log.action}
                    </Badge>
                  </TableCell>
                  <TableCell className="font-medium">
                    {ENTITY_ICONS[log.entityType] || '📄'} {log.entityType}
                  </TableCell>
                  <TableCell className="font-mono text-xs text-muted-foreground">
                    {log.entityId.slice(0, 12)}...
                  </TableCell>
                  <TableCell>
                    <div>
                      <span className="font-medium">{log.user.name || log.user.email}</span>
                      <br />
                      <span className="text-xs text-muted-foreground">{log.user.role}</span>
                    </div>
                  </TableCell>
                  <TableCell className="max-w-[200px]">
                    {formatChanges(log.changes)}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>

        {/* Pagination */}
        {data.total > data.limit && (
          <div className="flex items-center justify-between p-4 border-t">
            <div className="text-sm text-muted-foreground">
              Showing {((data.page - 1) * data.limit) + 1} to {Math.min(data.page * data.limit, data.total)} of {data.total} results
            </div>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={data.page === 1}
                onClick={() => handlePageChange(data.page - 1)}
              >
                Previous
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={data.page * data.limit >= data.total}
                onClick={() => handlePageChange(data.page + 1)}
              >
                Next
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Detail Modal */}
      {selectedLog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={() => setSelectedLog(null)}>
          <div className="bg-white rounded-lg shadow-xl max-w-3xl w-full max-h-[80vh] overflow-auto" onClick={e => e.stopPropagation()}>
            <div className="p-4 border-b flex items-center justify-between">
              <h2 className="text-xl font-bold">Audit Log Details</h2>
              <Button variant="ghost" size="icon" onClick={() => setSelectedLog(null)}>
                <X className="h-4 w-4" />
              </Button>
            </div>
            <div className="p-4 space-y-4">
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div><span className="text-muted-foreground">ID:</span> <code className="ml-2">{selectedLog.id}</code></div>
                <div><span className="text-muted-foreground">Entity:</span> <span className="ml-2 font-medium">{ENTITY_ICONS[selectedLog.entityType] || ''} {selectedLog.entityType}</span></div>
                <div><span className="text-muted-foreground">Entity ID:</span> <code className="ml-2">{selectedLog.entityId}</code></div>
                <div><span className="text-muted-foreground">Action:</span> <Badge className={cn('ml-2', ACTION_COLORS[selectedLog.action])}>{selectedLog.action}</Badge></div>
                <div><span className="text-muted-foreground">User:</span> <span className="ml-2">{selectedLog.user.name || selectedLog.user.email} ({selectedLog.user.role})</span></div>
                <div><span className="text-muted-foreground">User ID:</span> <code className="ml-2">{selectedLog.userId}</code></div>
                <div className="col-span-2"><span className="text-muted-foreground">Time:</span> <span className="ml-2">{format(new Date(selectedLog.createdAt), 'MMMM d, yyyy HH:mm:ss')}</span></div>
              </div>

              {selectedLog.changes && Object.keys(selectedLog.changes).length > 0 && (
                <div>
                  <h3 className="font-medium mb-2">Field Changes</h3>
                  <div className="bg-muted/30 p-4 rounded-lg text-sm font-mono space-y-2 max-h-64 overflow-auto">
                    {Object.entries(selectedLog.changes).map(([field, { old, new: newVal }]) => (
                      <div key={field} className="border-b pb-2 last:border-0">
                        <div className="font-medium text-muted-foreground">{field}</div>
                        <div className="flex gap-4 text-xs">
                          <span className="text-red-600">Old: {old === null ? 'null' : JSON.stringify(old)}</span>
                          <span className="text-green-600">New: {newVal === null ? 'null' : JSON.stringify(newVal)}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {selectedLog.metadata && (
                <div>
                  <h3 className="font-medium mb-2">Metadata</h3>
                  <pre className="bg-muted/30 p-4 rounded-lg text-xs overflow-auto max-h-48">
                    {JSON.stringify(selectedLog.metadata, null, 2)}
                  </pre>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}