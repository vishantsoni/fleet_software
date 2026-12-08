import { Button } from '@/components/ui/button'
import { formatCurrency, formatDate } from '@/server/utils/formatters'
import { deleteExpenseAction } from '@/server/actions/finance'
import { Trash2, Pencil } from 'lucide-react'
import Link from 'next/link'

interface ExpenseRow {
  id: string
  expenseDate: Date
  vehicle: { vehicleNo: string } | null
  driver: { fullName: string } | null
  description: string
  amount: number
  bankAccount: { bankName: string; accountNumber: string } | null
  paymentMode: string | null
  remark: string | null
}

export function ExpenseTable({ expenses }: { expenses: ExpenseRow[] }) {
  return (
    <div className="space-y-3">
      <h2 className="text-lg font-semibold">Expenses</h2>
      <div className="hidden md:block overflow-x-auto rounded-md border">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b bg-muted/50 text-left">
              <th className="p-3 font-medium">Date</th>
              <th className="p-3 font-medium">Vehicle</th>
              <th className="p-3 font-medium">Driver</th>
              <th className="p-3 font-medium">Description</th>
              <th className="p-3 text-right font-medium">Amount</th>
              <th className="p-3 font-medium">Bank name / account</th>
              <th className="p-3 font-medium">Mode</th>
              <th className="p-3 font-medium">Remark</th>
              <th className="p-3 text-right font-medium">Action</th>
            </tr>
          </thead>
          <tbody>
            {expenses.length === 0 ? (
              <tr><td colSpan={9} className="p-6 text-center text-muted-foreground">No expenses recorded.</td></tr>
            ) : expenses.map((expense) => (
              <tr key={expense.id} className="border-b last:border-0">
                <td className="whitespace-nowrap p-3">
                  {formatDate(`${expense.expenseDate.toISOString().slice(0, 10)}T12:00:00Z`)}
                </td>
                <td className="p-3">{expense.vehicle?.vehicleNo || '-'}</td>
                <td className="p-3">{expense.driver?.fullName || '-'}</td>
                <td className="p-3">{expense.description}</td>
                <td className="whitespace-nowrap p-3 text-right">{formatCurrency(expense.amount)}</td>
                <td className="p-3">{expense.bankAccount ? `${expense.bankAccount.bankName} - ${expense.bankAccount.accountNumber}` : '-'}</td>
                <td className="p-3">{expense.paymentMode || '-'}</td>
                <td className="p-3">{expense.remark || '-'}</td>
                <td className="p-3 text-right">
                  <div className="flex justify-end gap-1">
                    <Button variant="ghost" size="icon" asChild>
                      <Link href={`/expenses/${expense.id}/edit`}><Pencil /></Link>
                    </Button>
                    <form action={deleteExpenseAction.bind(null, expense.id)}>
                      <Button variant="ghost" size="icon" type="submit"><Trash2 /></Button>
                    </form>
                  </div>
                </td> 
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="md:hidden space-y-3">
        {expenses.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground border rounded-md">No expenses recorded.</div>
        ) : expenses.map((expense) => (
          <div key={expense.id} className="border rounded-lg p-4 space-y-2 bg-card text-sm">
            <div className="flex items-start justify-between">
              <div>
                <p className="font-semibold">{expense.description}</p>
                <p className="text-xs text-muted-foreground">{formatDate(`${expense.expenseDate.toISOString().slice(0, 10)}T12:00:00Z`)}</p>
              </div>
              <p className="font-semibold">{formatCurrency(expense.amount)}</p>
            </div>
            <div className="grid grid-cols-2 gap-1 text-xs">
              <div><span className="text-muted-foreground">Vehicle:</span> {expense.vehicle?.vehicleNo || '-'}</div>
              <div><span className="text-muted-foreground">Driver:</span> {expense.driver?.fullName || '-'}</div>
              <div><span className="text-muted-foreground">Bank:</span> {expense.bankAccount ? `${expense.bankAccount.bankName}` : '-'}</div>
              <div><span className="text-muted-foreground">Mode:</span> {expense.paymentMode || '-'}</div>
              {expense.remark && <div className="col-span-2"><span className="text-muted-foreground">Remark:</span> {expense.remark}</div>}
            </div>
          </div>
        ))}
      </div>
      {expenses.length === 500 && <p className="text-sm text-muted-foreground">Showing the 500 most recent expenses.</p>}
    </div>
  )
}
