import { getServerSession } from 'next-auth'
import { NoPermissionScreen } from '@/components/no-permission-screen'
import { PageShell } from '@/components/layout/page-shell'
import { listBankAccountsAction, listExpensesAction } from '@/server/actions/finance'
import { authOptions } from '@/server/auth/options'
import { listDriversAction } from '@/server/actions/drivers'
import { listVehiclesAction } from '@/server/actions/vehicles'
import { requirePermission } from '@/lib/permissions'
import { ExpenseForm, type ExpenseOption } from './_components/expense-form'
import { ExpenseTable } from './_components/expense-table'
import { ExpensesClient } from './_components/expenses-client'

export const dynamic = 'force-dynamic'

export default async function ExpensesPage() {
  const session = await getServerSession(authOptions)
  const canReadExpenses = !!session && requirePermission(
    session.user.permissions || [],
    'expenses',
    'read',
    session.user.role
  )
  if (!canReadExpenses) {
    return (
      <PageShell>
        <NoPermissionScreen module="Expenses" />
      </PageShell>
    )
  }

  const canReadBankAccounts = !!session && requirePermission(
    session.user.permissions || [],
    'bank_accounts',
    'read',
    session.user.role
  )
  const [expenses, bankAccounts, vehiclesResult, driversResult] = await Promise.all([
    listExpensesAction(),
    canReadBankAccounts ? listBankAccountsAction() : Promise.resolve([]),
    listVehiclesAction(1, 1000, undefined, undefined, 'ACTIVE'),
    listDriversAction(1, 1000, undefined, 'ACTIVE'),
  ])
  const vehicles: ExpenseOption[] = vehiclesResult.success && 'vehicles' in vehiclesResult
    ? vehiclesResult.vehicles.map(({ id, vehicleNo }: any) => ({ id, label: vehicleNo }))
    : []
  const drivers: ExpenseOption[] = driversResult.success && 'drivers' in driversResult
    ? driversResult.drivers.map(({ id, fullName }: any) => ({ id, label: fullName }))
    : []

  return (
    <PageShell>
      <div className="space-y-6">
        
        <ExpensesClient
          bankAccounts={bankAccounts}
          canReadBankAccounts={canReadBankAccounts}
          vehicles={vehicles}
          drivers={drivers}
          expenses={expenses}
        />
      </div>
    </PageShell>
  )
}
