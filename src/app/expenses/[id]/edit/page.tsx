import { Suspense } from 'react'
import { getServerSession } from 'next-auth'
import { notFound } from 'next/navigation'
import { NoPermissionScreen } from '@/components/no-permission-screen'
import { getExpenseAction, listBankAccountsAction } from '@/server/actions/finance'
import { authOptions } from '@/server/auth/options'
import { listVehiclesAction } from '@/server/actions/vehicles'
import { listDriversAction } from '@/server/actions/drivers'
import { requirePermission } from '@/lib/permissions'
import { ExpenseEditForm } from '../../_components/expense-edit-form'
import type { ExpenseOption } from '../../_components/expense-form'

interface EditExpensePageProps {
  params: Promise<{ id: string }>
}

async function EditExpenseContent({ id }: { id: string }) {
  const session = await getServerSession(authOptions)
  const canReadExpenses = !!session && requirePermission(
    session.user.permissions || [],
    'expenses',
    'read',
    session.user.role
  )
  if (!canReadExpenses) {
    return <NoPermissionScreen module="Expenses" />
  }

  const canReadBankAccounts = !!session && requirePermission(
    session.user.permissions || [],
    'bank_accounts',
    'read',
    session.user.role
  )
  const [expenseResult, bankAccounts, vehiclesResult, driversResult] = await Promise.all([
    getExpenseAction(id),
    canReadBankAccounts ? listBankAccountsAction() : Promise.resolve([]),
    listVehiclesAction(1, 1000, undefined, undefined, 'ACTIVE'),
    listDriversAction(1, 1000, undefined, 'ACTIVE'),
  ])

  if (!expenseResult.success || !expenseResult.data) {
    notFound()
  }

  const vehicles: ExpenseOption[] = vehiclesResult.success && 'vehicles' in vehiclesResult
    ? vehiclesResult.vehicles.map(({ id, vehicleNo }: any) => ({ id, label: vehicleNo }))
    : []
  const drivers: ExpenseOption[] = driversResult.success && 'drivers' in driversResult
    ? driversResult.drivers.map(({ id, fullName }: any) => ({ id, label: fullName }))
    : []

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Edit Expense</h1>
        <p className="text-muted-foreground">Update expense details</p>
      </div>

      <div className="max-w-2xl rounded-lg border bg-card p-6">
        <ExpenseEditForm
          expense={expenseResult.data}
          bankAccounts={bankAccounts}
          canReadBankAccounts={canReadBankAccounts}
          vehicles={vehicles}
          drivers={drivers}
        />
      </div>
    </div>
  )
}

export default async function EditExpensePage({ params }: EditExpensePageProps) {
  const { id } = await params

  return (
    <Suspense fallback={<div>Loading...</div>}>
      <EditExpenseContent id={id} />
    </Suspense>
  )
}
