'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { ArrowLeft, Banknote, CalendarDays, Wallet } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { listBankAccountsAction } from '@/server/actions/finance'
import { useToast } from '@/components/ui/toast'

interface SalaryPayment {
  id: string
  salaryYear: number
  salaryMonth: number
  baseSalary: number
  advanceDeducted: number
  absenceDeducted: number
  expenseReimbursed: number
  miscDeducted: number
  netSalary: number
  paidAt: string
}

interface AttendanceEntry {
  id: string
  attendanceDate: string
  status: 'PRESENT' | 'ABSENT'
}

interface VehicleExpense {
  id: string
  amount: number
  expenseDate: string
  notes: string | null
}

interface Advance {
  id: string
  amount: number
  advanceDate: string
  bankAccountId?: string | null
  bankAccount?: { id: string; bankName: string; accountNumber: string } | null
  notes: string | null
}

interface MiscDeduction {
  id: string
  amount: number
  deductionDate: string
  notes: string | null
}

interface SalarySummary {
  month: string
  monthAdvanceTotal: number
  outstandingAdvances: number
  advanceDeduction: number
  attendance: AttendanceEntry[]
  absentDays: number
  absenceDeduction: number
  expenses: VehicleExpense[]
  expenseReimbursement: number
  miscDeductions: MiscDeduction[]
  miscDeduction: number
  netSalary: number
  salaryPayment: SalaryPayment | null
  advances: Advance[]
  recentPayments: SalaryPayment[]
}

interface DriverSalaryManagerProps {
  driverId: string
  driverName: string
  baseSalary: number
}

const money = (amount: number) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format(amount)

const formatDate = (date: string) =>
  new Date(date).toLocaleDateString('en-IN', { year: 'numeric', month: 'short', day: 'numeric' })

const monthLabel = (month: string) => {
  const [year, value] = month.split('-').map(Number)
  return new Date(year, value - 1, 1).toLocaleDateString('en-IN', { year: 'numeric', month: 'long' })
}

export function DriverSalaryManager({ driverId, driverName, baseSalary }: DriverSalaryManagerProps) {
  const { toast } = useToast()
  const [month, setMonth] = useState(() => new Date().toISOString().slice(0, 7))
  const [advanceDate, setAdvanceDate] = useState(() => new Date().toISOString().slice(0, 10))
  const [attendanceDate, setAttendanceDate] = useState(() => new Date().toISOString().slice(0, 10))
  const [attendanceStatus, setAttendanceStatus] = useState<'PRESENT' | 'ABSENT'>('PRESENT')
  const [expenseDate, setExpenseDate] = useState(() => new Date().toISOString().slice(0, 10))
  const [paidDate, setPaidDate] = useState(() => new Date().toISOString().slice(0, 10))
  const [amount, setAmount] = useState('')
  const [notes, setNotes] = useState('')
  const [expenseAmount, setExpenseAmount] = useState('')
  const [expenseNotes, setExpenseNotes] = useState('')
  const [deductionDate, setDeductionDate] = useState(() => new Date().toISOString().slice(0, 10))
  const [deductionAmount, setDeductionAmount] = useState('')
  const [deductionNotes, setDeductionNotes] = useState('')
  const [editingDeduction, setEditingDeduction] = useState<MiscDeduction | null>(null)
  const [summary, setSummary] = useState<SalarySummary | null>(null)
  const [editingAdvance, setEditingAdvance] = useState<Advance | null>(null)
  const [bankAccounts, setBankAccounts] = useState<{ id: string; bankName: string; accountNumber: string; isActive: boolean }[]>([])
  const [advanceBankAccountId, setAdvanceBankAccountId] = useState('')
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  const loadSummary = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const response = await fetch(`/api/drivers/${driverId}/salary?month=${encodeURIComponent(month)}`)
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || 'Could not load salary details.')
      setSummary(result)
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Could not load salary details.')
      setSummary(null)
    } finally {
      setLoading(false)
    }
  }, [driverId, month])

  useEffect(() => {
    loadSummary()
  }, [loadSummary])

  useEffect(() => {
    listBankAccountsAction(true)
      .then((accounts) => setBankAccounts(accounts))
      .catch(() => {
        // Silently fail - bank list will be empty
      })
  }, [])

  const submitAction = async (payload: Record<string, unknown>, successTitle: string) => {
    setSubmitting(true)
    try {
      const response = await fetch(`/api/drivers/${driverId}/salary`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...payload, month }),
      })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || 'Could not save salary details.')
      toast({ title: successTitle })
      await loadSummary()
      return true
    } catch (submitError) {
      toast({
        title: 'Error',
        description: submitError instanceof Error ? submitError.message : 'Could not save salary details.',
        variant: 'destructive',
      })
      return false
    } finally {
      setSubmitting(false)
    }
  }

  const addAdvance = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const saved = await submitAction(
      editingAdvance
        ? {
            action: 'update-advance',
            advanceId: editingAdvance.id,
            amount: Number(amount),
            advanceDate,
            bankAccountId: advanceBankAccountId || null,
            notes: notes.trim() || null,
          }
        : {
            action: 'add-advance',
            amount: Number(amount),
            advanceDate,
            bankAccountId: advanceBankAccountId || null,
            notes: notes.trim() || null,
          },
      editingAdvance ? 'Advance updated' : 'Advance recorded'
    )
    if (saved) {
      setAmount('')
      setNotes('')
      setAdvanceBankAccountId('')
      setEditingAdvance(null)
    }
  }

  const startEditAdvance = (advance: Advance) => {
    setEditingAdvance(advance)
    setAmount(String(advance.amount))
    setAdvanceDate(advance.advanceDate.slice(0, 10))
    setAdvanceBankAccountId(advance.bankAccountId || '')
    setNotes(advance.notes || '')
  }

  const cancelEditAdvance = () => {
    setEditingAdvance(null)
    setAmount('')
    setNotes('')
    setAdvanceBankAccountId('')
  }

  const deleteAdvance = async (advance: Advance) => {
    if (!confirm('Are you sure you want to delete this advance?')) return
    await submitAction(
      { action: 'delete-advance', advanceId: advance.id },
      'Advance deleted'
    )
    if (editingAdvance?.id === advance.id) cancelEditAdvance()
  }

  const deleteSalaryPayment = async (payment: { salaryYear: number; salaryMonth: number }) => {
    if (!confirm('Are you sure you want to delete this salary payment?')) return
    const paymentMonth = `${payment.salaryYear}-${String(payment.salaryMonth).padStart(2, '0')}`
    setSubmitting(true)
    try {
      const response = await fetch(`/api/drivers/${driverId}/salary`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'delete-salary-payment', month: paymentMonth }),
      })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || 'Could not delete salary payment.')
      toast({ title: 'Salary payment deleted' })
      await loadSummary()
    } catch (submitError) {
      toast({ title: 'Error', description: submitError instanceof Error ? submitError.message : 'Could not delete salary payment.', variant: 'destructive' })
    } finally {
      setSubmitting(false)
    }
  }

  const settleSalary = async () => {
    await submitAction({ action: 'settle-salary', paidDate }, 'Salary marked as paid')
  }

  const saveAttendance = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    await submitAction(
      { action: 'save-attendance', attendanceDate, status: attendanceStatus },
      'Attendance saved'
    )
  }

  const addVehicleExpense = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const saved = await submitAction(
      {
        action: 'add-vehicle-expense',
        expenseDate,
        amount: Number(expenseAmount),
        notes: expenseNotes.trim() || null,
      },
      'Vehicle expense recorded'
    )
    if (saved) {
      setExpenseAmount('')
      setExpenseNotes('')
    }
  }

  const deleteVehicleExpense = async (expense: VehicleExpense) => {
    if (!confirm('Are you sure you want to delete this vehicle expense?')) return
    await submitAction(
      { action: 'delete-vehicle-expense', expenseId: expense.id },
      'Vehicle expense deleted'
    )
  }

  const addMiscDeduction = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const saved = await submitAction(
      editingDeduction
        ? {
            action: 'update-misc-deduction',
            deductionId: editingDeduction.id,
            amount: Number(deductionAmount),
            deductionDate,
            notes: deductionNotes.trim() || null,
          }
        : {
            action: 'add-misc-deduction',
            amount: Number(deductionAmount),
            deductionDate,
            notes: deductionNotes.trim() || null,
          },
      editingDeduction ? 'Deduction updated' : 'Deduction recorded'
    )
    if (saved) {
      setDeductionAmount('')
      setDeductionNotes('')
      setEditingDeduction(null)
    }
  }

  const startEditDeduction = (deduction: MiscDeduction) => {
    setEditingDeduction(deduction)
    setDeductionAmount(String(deduction.amount))
    setDeductionDate(deduction.deductionDate.slice(0, 10))
    setDeductionNotes(deduction.notes || '')
  }

  const cancelEditDeduction = () => {
    setEditingDeduction(null)
    setDeductionAmount('')
    setDeductionNotes('')
  }

  const deleteDeduction = async (deduction: MiscDeduction) => {
    if (!confirm('Are you sure you want to delete this deduction?')) return
    await submitAction(
      { action: 'delete-misc-deduction', deductionId: deduction.id },
      'Deduction deleted'
    )
    if (editingDeduction?.id === deduction.id) cancelEditDeduction()
  }

  const currentMonth = new Date().toISOString().slice(0, 7)

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-4">
        <Button variant="ghost" size="icon" asChild>
          <Link href={`/drivers/${driverId}`} aria-label="Back to driver">
            <ArrowLeft className="h-4 w-4" />
          </Link>
        </Button>
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Salary & Advances</h1>
          <p className="text-muted-foreground">{driverName}</p>
        </div>
      </div>

      <div className="max-w-xs space-y-2">
        <Label htmlFor="salaryMonth">Salary month</Label>
        <Input
          id="salaryMonth"
          type="month"
          value={month}
          max={currentMonth}
          onChange={(event) => {
            const selectedMonth = event.target.value
            if (!selectedMonth) return
            setMonth(selectedMonth)
            const isDateInMonth = (date: string) => date.startsWith(`${selectedMonth}-`)
            if (!isDateInMonth(advanceDate)) setAdvanceDate(`${selectedMonth}-01`)
            if (!isDateInMonth(attendanceDate)) setAttendanceDate(`${selectedMonth}-01`)
            if (!isDateInMonth(expenseDate)) setExpenseDate(`${selectedMonth}-01`)
            if (!isDateInMonth(deductionDate)) setDeductionDate(`${selectedMonth}-01`)
          }}
        />
      </div>

      {error && <p role="alert" className="rounded-md border border-destructive p-3 text-sm text-destructive">{error}</p>}

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Monthly salary</CardTitle>
            <Wallet className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent><p className="text-2xl font-bold">{money(baseSalary)}</p></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Advances this month</CardTitle>
            <Banknote className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent><p className="text-2xl font-bold">{money(summary?.monthAdvanceTotal || 0)}</p></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Advance deduction</CardTitle>
            <CalendarDays className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{money(summary?.advanceDeduction || 0)}</p>
            <p className="text-xs text-muted-foreground">Outstanding advances: {money(summary?.outstandingAdvances || 0)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Absent days</CardTitle>
            <CalendarDays className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{summary?.absentDays || 0}</p>
            <p className="text-xs text-muted-foreground">Only marked absent dates are counted</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Absence deduction</CardTitle>
            <CalendarDays className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent><p className="text-2xl font-bold">{money(summary?.absenceDeduction || 0)}</p></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Driver-paid expenses</CardTitle>
            <Banknote className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{money(summary?.expenseReimbursement || 0)}</p>
            <p className="text-xs text-muted-foreground">Added as reimbursement</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Misc deductions</CardTitle>
            <CalendarDays className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent><p className="text-2xl font-bold">{money(summary?.miscDeduction || 0)}</p></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Net payable</CardTitle>
            <Wallet className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{money(summary?.netSalary || 0)}</p>
            {summary?.salaryPayment && <Badge variant="success">Paid {formatDate(summary.salaryPayment.paidAt)}</Badge>}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(320px,0.8fr)]">
        <Card>
          <CardHeader>
            <CardTitle>Advance payments - {monthLabel(month)}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {loading ? (
              <p className="text-sm text-muted-foreground">Loading salary details...</p>
            ) : summary?.advances.length ? (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b text-left">
                      <th className="p-2 font-medium">Date</th>
                      <th className="p-2 font-medium">Reason / Note</th>
                      <th className="p-2 font-medium">Bank</th>
                      <th className="p-2 text-right font-medium">Amount</th>
                      <th className="p-2 text-right font-medium">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {summary.advances.map((advance) => (
                      <tr key={advance.id} className="border-b last:border-0">
                        <td className="p-2">{formatDate(advance.advanceDate)}</td>
                        <td className="p-2">{advance.notes || '—'}</td>
                        <td className="p-2">
                          {advance.bankAccount
                            ? `${advance.bankAccount.bankName} - ${advance.bankAccount.accountNumber}`
                            : '—'}
                        </td>
                        <td className="p-2 text-right">{money(advance.amount)}</td>
                        <td className="p-2">
                          <div className="flex items-center justify-end gap-2">
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => startEditAdvance(advance)}
                              disabled={submitting || !!summary?.salaryPayment}
                            >
                              Edit
                            </Button>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              className="text-red-600 hover:text-red-600"
                              onClick={() => void deleteAdvance(advance)}
                              disabled={submitting || !!summary?.salaryPayment}
                            >
                              Delete
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">No advances recorded for this month.</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>{editingAdvance ? 'Edit advance' : 'Record an advance'}</CardTitle></CardHeader>
          <CardContent>
            <form className="space-y-4" onSubmit={addAdvance}>
              <div className="space-y-2">
                <Label htmlFor="advanceAmount">Amount (₹)</Label>
                <Input
                  id="advanceAmount"
                  type="number"
                  min="0.01"
                  step="0.01"
                  required
                  value={amount}
                  onChange={(event) => setAmount(event.target.value)}
                  disabled={submitting || !!summary?.salaryPayment}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="advanceDate">Date</Label>
                <Input
                  id="advanceDate"
                  type="date"
                  required
                  value={advanceDate}
                  max={new Date().toISOString().slice(0, 10)}
                  onChange={(event) => setAdvanceDate(event.target.value)}
                  disabled={submitting || !!summary?.salaryPayment}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="advanceBankAccountId">Bank Account</Label>
                <Select
                  value={advanceBankAccountId || 'none'}
                  onValueChange={(value) => setAdvanceBankAccountId(value === 'none' ? '' : value)}
                  disabled={submitting || !!summary?.salaryPayment}
                >
                  <SelectTrigger id="advanceBankAccountId">
                    <SelectValue placeholder="Select bank account" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Not selected</SelectItem>
                    {bankAccounts.map((account) => (
                      <SelectItem key={account.id} value={account.id}>
                        {account.bankName} - {account.accountNumber}{account.isActive ? '' : ' (Inactive)'}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="advanceNotes">Note (optional)</Label>
                <Input
                  id="advanceNotes"
                  maxLength={500}
                  value={notes}
                  onChange={(event) => setNotes(event.target.value)}
                  placeholder="Reason for advance"
                  disabled={submitting || !!summary?.salaryPayment}
                />
              </div>
              <div className="flex gap-2">
                <Button type="submit" className="w-full" disabled={submitting || !!summary?.salaryPayment || loading}>
                  {submitting ? 'Saving...' : editingAdvance ? 'Update advance' : 'Add advance'}
                </Button>
                {editingAdvance && (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={cancelEditAdvance}
                    disabled={submitting}
                  >
                    Cancel
                  </Button>
                )}
              </div>
            </form>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Daily attendance - {monthLabel(month)}</CardTitle>
            <p className="text-sm text-muted-foreground">
              Only dates marked Absent reduce salary. Unmarked dates have no deduction.
            </p>
          </CardHeader>
          <CardContent className="space-y-4">
            <form className="grid gap-3 sm:grid-cols-[1fr_1fr_auto]" onSubmit={saveAttendance}>
              <div className="space-y-2">
                <Label htmlFor="attendanceDate">Date</Label>
                <Input
                  id="attendanceDate"
                  type="date"
                  required
                  value={attendanceDate}
                  max={new Date().toISOString().slice(0, 10)}
                  onChange={(event) => setAttendanceDate(event.target.value)}
                  disabled={submitting || !!summary?.salaryPayment}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="attendanceStatus">Status</Label>
                <select
                  id="attendanceStatus"
                  value={attendanceStatus}
                  onChange={(event) => setAttendanceStatus(event.target.value as 'PRESENT' | 'ABSENT')}
                  disabled={submitting || !!summary?.salaryPayment}
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                >
                  <option value="PRESENT">Present</option>
                  <option value="ABSENT">Absent</option>
                </select>
              </div>
              <div className="flex items-end">
                <Button type="submit" disabled={submitting || !!summary?.salaryPayment || loading}>
                  Save attendance
                </Button>
              </div>
            </form>

            {summary?.attendance.length ? (
              <div className="max-h-64 overflow-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b text-left">
                      <th className="p-2 font-medium">Date</th>
                      <th className="p-2 font-medium">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {summary.attendance.map((entry) => (
                      <tr key={entry.id} className="border-b last:border-0">
                        <td className="p-2">{formatDate(entry.attendanceDate)}</td>
                        <td className="p-2">
                          <Badge variant={entry.status === 'ABSENT' ? 'destructive' : 'success'}>
                            {entry.status}
                          </Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">No attendance entries recorded for this month.</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Vehicle expenses paid by driver - {monthLabel(month)}</CardTitle>
            <p className="text-sm text-muted-foreground">
              Recorded expenses are added to the driver&apos;s net salary as reimbursement.
            </p>
          </CardHeader>
          <CardContent className="space-y-4">
            <form className="space-y-3" onSubmit={addVehicleExpense}>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="expenseDate">Date</Label>
                  <Input
                    id="expenseDate"
                    type="date"
                    required
                    value={expenseDate}
                    max={new Date().toISOString().slice(0, 10)}
                    onChange={(event) => setExpenseDate(event.target.value)}
                    disabled={submitting || !!summary?.salaryPayment}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="expenseAmount">Amount (₹)</Label>
                  <Input
                    id="expenseAmount"
                    type="number"
                    min="0.01"
                    step="0.01"
                    required
                    value={expenseAmount}
                    onChange={(event) => setExpenseAmount(event.target.value)}
                    disabled={submitting || !!summary?.salaryPayment}
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="expenseNotes">Expense details</Label>
                <Input
                  id="expenseNotes"
                  maxLength={500}
                  value={expenseNotes}
                  onChange={(event) => setExpenseNotes(event.target.value)}
                  placeholder="Fuel, toll, repair..."
                  disabled={submitting || !!summary?.salaryPayment}
                />
              </div>
              <Button type="submit" disabled={submitting || !!summary?.salaryPayment || loading}>
                {submitting ? 'Saving...' : 'Add vehicle expense'}
              </Button>
            </form>

            {summary?.expenses.length ? (
              <div className="max-h-64 overflow-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b text-left">
                      <th className="p-2 font-medium">Date</th>
                      <th className="p-2 font-medium">Details</th>
                      <th className="p-2 text-right font-medium">Amount</th>
                      <th className="p-2 text-right font-medium">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {summary.expenses.map((expense) => (
                      <tr key={expense.id} className="border-b last:border-0">
                        <td className="p-2">{formatDate(expense.expenseDate)}</td>
                        <td className="p-2">{expense.notes || '—'}</td>
                        <td className="p-2 text-right">{money(expense.amount)}</td>
                        <td className="p-2 text-right">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="text-red-600 hover:text-red-600"
                            onClick={() => void deleteVehicleExpense(expense)}
                            disabled={submitting || !!summary?.salaryPayment}
                          >
                            Delete
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">No driver-paid expenses recorded for this month.</p>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(320px,0.8fr)]">
        <Card>
          <CardHeader>
            <CardTitle>Misc deductions - {monthLabel(month)}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {loading ? (
              <p className="text-sm text-muted-foreground">Loading salary details...</p>
            ) : summary?.miscDeductions.length ? (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b text-left">
                      <th className="p-2 font-medium">Date</th>
                      <th className="p-2 font-medium">Reason / Note</th>
                      <th className="p-2 text-right font-medium">Amount</th>
                      <th className="p-2 text-right font-medium">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {summary.miscDeductions.map((deduction) => (
                      <tr key={deduction.id} className="border-b last:border-0">
                        <td className="p-2">{formatDate(deduction.deductionDate)}</td>
                        <td className="p-2">{deduction.notes || '—'}</td>
                        <td className="p-2 text-right">{money(deduction.amount)}</td>
                        <td className="p-2">
                          <div className="flex items-center justify-end gap-2">
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => startEditDeduction(deduction)}
                              disabled={submitting || !!summary?.salaryPayment}
                            >
                              Edit
                            </Button>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              className="text-red-600 hover:text-red-600"
                              onClick={() => void deleteDeduction(deduction)}
                              disabled={submitting || !!summary?.salaryPayment}
                            >
                              Delete
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">No misc deductions recorded for this month.</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>{editingDeduction ? 'Edit deduction' : 'Record a misc deduction'}</CardTitle></CardHeader>
          <CardContent>
            <form className="space-y-4" onSubmit={addMiscDeduction}>
              <div className="space-y-2">
                <Label htmlFor="deductionAmount">Amount (₹)</Label>
                <Input
                  id="deductionAmount"
                  type="number"
                  min="0.01"
                  step="0.01"
                  required
                  value={deductionAmount}
                  onChange={(event) => setDeductionAmount(event.target.value)}
                  disabled={submitting || !!summary?.salaryPayment}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="deductionDate">Date</Label>
                <Input
                  id="deductionDate"
                  type="date"
                  required
                  value={deductionDate}
                  max={new Date().toISOString().slice(0, 10)}
                  onChange={(event) => setDeductionDate(event.target.value)}
                  disabled={submitting || !!summary?.salaryPayment}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="deductionNotes">Note (optional)</Label>
                <Input
                  id="deductionNotes"
                  maxLength={500}
                  value={deductionNotes}
                  onChange={(event) => setDeductionNotes(event.target.value)}
                  placeholder="Reason for deduction"
                  disabled={submitting || !!summary?.salaryPayment}
                />
              </div>
              <div className="flex gap-2">
                <Button type="submit" className="w-full" disabled={submitting || !!summary?.salaryPayment || loading}>
                  {submitting ? 'Saving...' : editingDeduction ? 'Update deduction' : 'Add deduction'}
                </Button>
                {editingDeduction && (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={cancelEditDeduction}
                    disabled={submitting}
                  >
                    Cancel
                  </Button>
                )}
              </div>
            </form>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle>Salary settlement</CardTitle>
            <p className="mt-1 text-sm text-muted-foreground">
              Net payable = salary − absent deduction − advance deduction − misc deductions + driver-paid expense reimbursement.
              Absent days are prorated across the month&apos;s calendar days.
            </p>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
            {!summary?.salaryPayment && (
              <div className="space-y-2">
                <Label htmlFor="paidDate">Salary paid on</Label>
                <Input
                  id="paidDate"
                  type="date"
                  required
                  value={paidDate}
                  max={new Date().toISOString().slice(0, 10)}
                  onChange={(event) => setPaidDate(event.target.value)}
                  disabled={loading || submitting || !summary}
                />
              </div>
            )}
            <Button
              onClick={settleSalary}
              disabled={loading || submitting || !!summary?.salaryPayment || !summary || !paidDate}
            >
              {summary?.salaryPayment ? 'Salary paid' : submitting ? 'Saving...' : `Mark ${money(summary?.netSalary || 0)} as paid`}
            </Button>
          </div>
        </CardHeader>
      </Card>

      <Card>
        <CardHeader><CardTitle>Recent salary payments</CardTitle></CardHeader>
        <CardContent>
          {summary?.recentPayments.length ? (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left">
                    <th className="p-2 font-medium">Month</th>
                    <th className="p-2 text-right font-medium">Salary</th>
                    <th className="p-2 text-right font-medium">Absent deduction</th>
                    <th className="p-2 text-right font-medium">Advance deducted</th>
                    <th className="p-2 text-right font-medium">Expense reimbursed</th>
                    <th className="p-2 text-right font-medium">Misc deducted</th>
                    <th className="p-2 text-right font-medium">Paid</th>
                    <th className="p-2 text-right font-medium">Paid on</th>
<th className="p-2 text-right font-medium">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {summary.recentPayments.map((payment) => (
                    <tr key={payment.id} className="border-b last:border-0">
                      <td className="p-2">{monthLabel(`${payment.salaryYear}-${String(payment.salaryMonth).padStart(2, '0')}`)}</td>
                      <td className="p-2 text-right">{money(payment.baseSalary)}</td>
                      <td className="p-2 text-right">{money(payment.absenceDeducted)}</td>
                      <td className="p-2 text-right">{money(payment.advanceDeducted)}</td>
                       <td className="p-2 text-right">{money(payment.expenseReimbursed)}</td>
                       <td className="p-2 text-right">{money(payment.miscDeducted)}</td>
                       <td className="p-2 text-right">{money(payment.netSalary)}</td>
<td className="p-2 text-right">{formatDate(payment.paidAt)}</td>
<td className="p-2 text-right"><a href={`/api/drivers/${driverId}/salary/pdf?month=${payment.salaryYear}-${String(payment.salaryMonth).padStart(2,'0')}`} target="_blank" rel="noreferrer">Print</a></td>
<td className="p-2 text-right"><Button variant="ghost" size="sm" onClick={() => void deleteSalaryPayment(payment)}>Delete</Button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">No salary payments recorded yet.</p>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
