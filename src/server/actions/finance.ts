'use server'

import { getServerSession } from 'next-auth'
import { authOptions } from '@/server/auth/options'
import { revalidatePath } from 'next/cache'
import prisma from '@/lib/prisma'
import { BankAccountSchema, ExpenseSchema } from '@/server/utils/validators'
import { requirePermission } from '@/lib/permissions'
import { writeAuditLog } from '@/lib/audit-log'

async function checkExpenseAuth(action: 'read' | 'create' | 'update' | 'delete') {
  const session = await getServerSession(authOptions)
  if (!session) {
    return { success: false, error: 'Authentication required', session: null }
  }
  if (!requirePermission(session.user.permissions || [], 'expenses', action, session.user.role)) {
    return { success: false, error: `Insufficient permissions to ${action} expenses`, session: null }
  }
  return { success: true, session }
}

async function checkBankAccountAuth(action: 'read' | 'create' | 'update' | 'delete') {
  const session = await getServerSession(authOptions)
  if (!session) {
    return { success: false, error: 'Authentication required', session: null }
  }
  if (!requirePermission(session.user.permissions || [], 'bank_accounts', action, session.user.role)) {
    return { success: false, error: `Insufficient permissions to ${action} bank accounts`, session: null }
  }
  return { success: true, session }
}

export async function listBankAccountsAction(includeInactive = false) {
  const auth = await checkBankAccountAuth('read')
  if (!auth.success) throw new Error(auth.error)

  const accounts = await prisma.bankAccount.findMany({
    where: includeInactive ? { deletedAt: null } : { isActive: true, deletedAt: null },
    orderBy: [{ bankName: 'asc' }, { accountNumber: 'asc' }],
  })

  return accounts
}

export async function createBankAccountAction(input: unknown) {
  const auth = await checkBankAccountAuth('create')
  if (!auth.success) return { success: false, error: auth.error }

  const validation = BankAccountSchema.safeParse(input)
  if (!validation.success) {
    return { success: false, error: validation.error.issues[0]?.message || 'Invalid bank account details.' }
  }

  try {
    const account = await prisma.bankAccount.create({ data: validation.data })
    await writeAuditLog({ entityType: 'BankAccount', entityId: account.id, action: 'CREATE', after: account })
    revalidatePath('/bank-accounts')
    revalidatePath('/trips')
    revalidatePath('/expenses')
    return { success: true, data: account }
  } catch (error) {
    if (error && typeof error === 'object' && 'code' in error && error.code === 'P2002') {
      return { success: false, error: 'This bank account has already been added.' }
    }
    console.error('Failed to create bank account', error)
    return { success: false, error: 'Could not save the bank account.' }
  }
}

export async function setBankAccountActiveAction(id: string, isActive: boolean) {
  const auth = await checkBankAccountAuth('update')
  if (!auth.success) return { success: false, error: auth.error }

  try {
    const before = await prisma.bankAccount.findUnique({ where: { id } })
    const account = await prisma.bankAccount.update({ where: { id }, data: { isActive } })
    await writeAuditLog({ entityType: 'BankAccount', entityId: id, action: 'UPDATE', before, after: account })
    revalidatePath('/bank-accounts')
    revalidatePath('/trips')
    revalidatePath('/expenses')
    return { success: true }
  } catch (error) {
    console.error('Failed to update bank account status', error)
    return { success: false, error: 'Could not update the bank account.' }
  }
}

export async function deleteBankAccountAction(id: string) {
  const auth = await checkBankAccountAuth('delete')
  if (!auth.success) return { success: false, error: auth.error }

  try {
    const before = await prisma.bankAccount.findFirst({ where: { id, deletedAt: null } })
    const result = await prisma.bankAccount.updateMany({
      where: { id, deletedAt: null },
      data: { deletedAt: new Date(), isActive: false },
    })
    if (result.count === 0) return { success: false, error: 'Bank account not found.' }

    await writeAuditLog({ entityType: 'BankAccount', entityId: id, action: 'DELETE', before })
    revalidatePath('/bank-accounts')
    revalidatePath('/trips')
    revalidatePath('/expenses')
    return { success: true }
  } catch (error) {
    console.error('Failed to delete bank account', error)
    return { success: false, error: 'Could not delete the bank account.' }
  }
}

export async function listExpensesAction() {
  const auth = await checkExpenseAuth('read')
  if (!auth.success) throw new Error(auth.error)
  const session = auth.session
  if (!session) throw new Error('Authentication required')
  const canReadBankAccounts = requirePermission(
    session.user.permissions || [],
    'bank_accounts',
    'read',
    session.user.role
  )

  const expenses = await prisma.expense.findMany({
    orderBy: [{ expenseDate: 'desc' }, { createdAt: 'desc' }],
    take: 500,
    include: {
      vehicle: { select: { vehicleNo: true } },
      driver: { select: { fullName: true } },
      ...(canReadBankAccounts
        ? { bankAccount: { select: { bankName: true, accountNumber: true } } }
        : {}),
    },
  })

  return expenses.map((expense) => ({
    ...expense,
    bankAccount: canReadBankAccounts && 'bankAccount' in expense ? expense.bankAccount : null,
    amount: Number(expense.amount),
    cngRate: expense.cngRate === null ? null : Number(expense.cngRate),
    quantityKg: expense.quantityKg === null ? null : Number(expense.quantityKg),
  }))
}

export async function createExpenseAction(input: unknown) {
  const auth = await checkExpenseAuth('create')
  if (!auth.success) return { success: false, error: auth.error }

  const validation = ExpenseSchema.safeParse(input)
  if (!validation.success) {
    return { success: false, error: validation.error.issues[0]?.message || 'Invalid expense details.' }
  }

  try {
    const expense = await prisma.expense.create({ data: validation.data })
    await writeAuditLog({ entityType: 'Expense', entityId: expense.id, action: 'CREATE', after: expense })
    revalidatePath('/expenses')
    revalidatePath('/dashboard')
    return { success: true }
  } catch (error) {
    console.error('Failed to create expense', error)
    return { success: false, error: 'Could not save the expense.' }
  }
}

export async function getExpenseAction(id: string) {
  const auth = await checkExpenseAuth('read')
  if (!auth.success) return { success: false, error: auth.error }

  try {
    const expense = await prisma.expense.findUnique({ where: { id } })
    if (!expense) return { success: false, error: 'Expense not found.' }
    return { success: true, data: { ...expense, amount: Number(expense.amount), cngRate: expense.cngRate === null ? null : Number(expense.cngRate), quantityKg: expense.quantityKg === null ? null : Number(expense.quantityKg) } }
  } catch (error) {
    console.error('Failed to fetch expense', error)
    return { success: false, error: 'Could not load expense.' }
  }
}

export async function updateExpenseAction(id: string, input: unknown) {
  const auth = await checkExpenseAuth('update')
  if (!auth.success) return { success: false, error: auth.error }

  const validation = ExpenseSchema.safeParse(input)
  if (!validation.success) {
    return { success: false, error: validation.error.issues[0]?.message || 'Invalid expense details.' }
  }

  try {
    const before = await prisma.expense.findUnique({ where: { id } })
    const expense = await prisma.expense.update({ where: { id }, data: validation.data })
    await writeAuditLog({ entityType: 'Expense', entityId: id, action: 'UPDATE', before, after: expense })
    revalidatePath('/expenses')
    revalidatePath('/dashboard')
    return { success: true }
  } catch (error) {
    console.error('Failed to update expense', error)
    return { success: false, error: 'Could not update the expense.' }
  }
}

export async function deleteExpenseAction(id: string) {
  const auth = await checkExpenseAuth('delete')
  if (!auth.success) return { success: false, error: auth.error }

  try {
    const before = await prisma.expense.findUnique({ where: { id } })
    await prisma.expense.delete({ where: { id } })
    await writeAuditLog({ entityType: 'Expense', entityId: id, action: 'DELETE', before })
    revalidatePath('/expenses')
    revalidatePath('/dashboard')
    return { success: true }
  } catch (error) {
    console.error('Failed to delete expense', error)
    return { success: false, error: 'Could not delete the expense.' }
  }
}
