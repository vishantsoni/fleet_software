'use server'

import { Prisma } from '@prisma/client'
import prisma from '@/lib/prisma'
import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { writeAuditLog } from '@/lib/audit-log'

const AdvanceSchema = z.object({
  amount: z.coerce.number().positive().multipleOf(0.01),
  advanceDate: z.coerce.date(),
  bankAccountId: z.string().optional().nullable(),
  notes: z.string().trim().max(500).optional().nullable(),
})

const AttendanceSchema = z.object({
  attendanceDate: z.coerce.date(),
  status: z.enum(['PRESENT', 'ABSENT']),
})

const VehicleExpenseSchema = z.object({
  expenseDate: z.coerce.date(),
  amount: z.coerce.number().positive().multipleOf(0.01),
  notes: z.string().trim().max(500).optional().nullable(),
})

function parseSalaryMonth(value: string) {
  const match = /^(\d{4})-(\d{2})$/.exec(value)
  if (!match) throw new Error('Choose a valid salary month.')

  const year = Number(match[1])
  const month = Number(match[2])
  if (month < 1 || month > 12 || year < 2000 || year > 9999) {
    throw new Error('Choose a valid salary month.')
  }

  const start = new Date(Date.UTC(year, month - 1, 1))
  const end = new Date(Date.UTC(year, month, 1))
  const currentMonth = new Date()
  currentMonth.setDate(1)
  currentMonth.setHours(0, 0, 0, 0)
  if (start > new Date(Date.UTC(currentMonth.getFullYear(), currentMonth.getMonth(), 1))) {
    throw new Error('Future salary months are not available.')
  }

  return { year, month, start, end }
}

function decimalSum(value: Prisma.Decimal | null | undefined) {
  return value ?? new Prisma.Decimal(0)
}

function getDaysInMonth(year: number, month: number) {
  return new Date(Date.UTC(year, month, 0)).getUTCDate()
}

function calculateAbsenceDeduction(baseSalary: Prisma.Decimal, absentDays: number, daysInMonth: number) {
  return baseSalary
    .div(daysInMonth)
    .mul(absentDays)
    .toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP)
}

async function ensureSalaryMonthEditable(
  transaction: Prisma.TransactionClient,
  staffId: string,
  period: { year: number; month: number }
) {
  const settledPayment = await transaction.staffSalaryPayment.findFirst({
    where: {
      staffId,
      OR: [
        { salaryYear: { gt: period.year } },
        { salaryYear: period.year, salaryMonth: { gte: period.month } },
      ],
    },
  })
  if (settledPayment) {
    throw new Error('Salary is already settled for this or a later month; entries cannot be changed.')
  }
}

export async function getStaffSalarySummary(staffId: string, monthValue: string) {
  const period = parseSalaryMonth(monthValue)
  const driver = await prisma.user.findUnique({
    where: { id: staffId },
    select: { id: true, name: true, baseSalary: true },
  })
  if (!driver) throw new Error('Staff not found.')

  const [monthAdvances, attendance, advancesToDate, previousPayments, salaryPayment, recentPayments] = await Promise.all([
    prisma.staffAdvance.findMany({
      where: { staffId, advanceDate: { gte: period.start, lt: period.end } },
      orderBy: { advanceDate: 'desc' },
      include: { bankAccount: { select: { id: true, bankName: true, accountNumber: true } } },
    }),
    prisma.staffAttendance.findMany({
      where: { staffId, attendanceDate: { gte: period.start, lt: period.end } },
      orderBy: { attendanceDate: 'desc' },
    }),
    prisma.staffAdvance.aggregate({
      where: { staffId, advanceDate: { lt: period.end } },
      _sum: { amount: true },
    }),
    prisma.staffSalaryPayment.aggregate({
      where: {
        staffId,
        OR: [
          { salaryYear: { lt: period.year } },
          { salaryYear: period.year, salaryMonth: { lt: period.month } },
        ],
      },
      _sum: { advanceDeducted: true },
    }),
    prisma.staffSalaryPayment.findUnique({
      where: { staffId_salaryYear_salaryMonth: { staffId, salaryYear: period.year, salaryMonth: period.month } },
    }),
    prisma.staffSalaryPayment.findMany({
      where: { staffId },
      orderBy: [{ salaryYear: 'desc' }, { salaryMonth: 'desc' }],
      take: 12,
    }),
  ])

  const totalAdvances = decimalSum(advancesToDate._sum.amount)
  const totalPreviouslyDeducted = decimalSum(previousPayments._sum.advanceDeducted)
  const outstandingAdvances = Prisma.Decimal.max(totalAdvances.minus(totalPreviouslyDeducted), 0)
  const baseSalary = new Prisma.Decimal(driver.baseSalary)
  const absentDays = attendance.filter((entry) => entry.status === 'ABSENT').length
  const absenceDeduction = salaryPayment
    ? new Prisma.Decimal(salaryPayment.absenceDeducted)
    : calculateAbsenceDeduction(baseSalary, absentDays, getDaysInMonth(period.year, period.month))
  const expenseReimbursement = new Prisma.Decimal(0)
  const earnedSalary = Prisma.Decimal.max(baseSalary.minus(absenceDeduction), 0)
  const advanceDeduction = salaryPayment
    ? new Prisma.Decimal(salaryPayment.advanceDeducted)
    : Prisma.Decimal.min(earnedSalary, outstandingAdvances)

  return {
    staff: { ...driver, baseSalary: Number(driver.baseSalary) },
    month: monthValue,
    advances: monthAdvances.map((advance) => ({
      ...advance,
      amount: Number(advance.amount),
      bankAccountId: advance.bankAccountId ?? null,
      bankAccount: advance.bankAccount
        ? { id: advance.bankAccount.id, bankName: advance.bankAccount.bankName, accountNumber: advance.bankAccount.accountNumber }
        : null,
    })),
    attendance,
    absentDays,
    absenceDeduction: Number(absenceDeduction),
    monthAdvanceTotal: Number(
      monthAdvances.reduce((total, advance) => total.plus(advance.amount), new Prisma.Decimal(0))
    ),
    outstandingAdvances: Number(outstandingAdvances),
    advanceDeduction: Number(advanceDeduction),
    netSalary: salaryPayment
      ? Number(salaryPayment.netSalary)
      : Number(Prisma.Decimal.max(earnedSalary.minus(advanceDeduction), 0).plus(expenseReimbursement)),
    salaryPayment: salaryPayment
      ? {
          ...salaryPayment,
          baseSalary: Number(salaryPayment.baseSalary),
          advanceDeducted: Number(salaryPayment.advanceDeducted),
          absenceDeducted: Number(salaryPayment.absenceDeducted),
          expenseReimbursed: Number(salaryPayment.expenseReimbursed),
          netSalary: Number(salaryPayment.netSalary),
        }
      : null,
    recentPayments: recentPayments.map((payment) => ({
      ...payment,
      baseSalary: Number(payment.baseSalary),
      advanceDeducted: Number(payment.advanceDeducted),
      absenceDeducted: Number(payment.absenceDeducted),
      expenseReimbursed: Number(payment.expenseReimbursed),
      netSalary: Number(payment.netSalary),
    })),
  }
}

export async function addstaffAdvance(staffId: string, input: unknown, monthValue: string) {
  const period = parseSalaryMonth(monthValue)
  const data = AdvanceSchema.parse(input)
  if (data.advanceDate < period.start || data.advanceDate >= period.end) {
    throw new Error('Advance date must be in the selected salary month.')
  }
  if (data.advanceDate > new Date()) {
    throw new Error('Advance date cannot be in the future.')
  }

  const advance = await prisma.$transaction(async (transaction) => {
    await ensureSalaryMonthEditable(transaction, staffId, period)

    return transaction.staffAdvance.create({
      data: { staffId, amount: data.amount, advanceDate: data.advanceDate, bankAccountId: data.bankAccountId ?? null, notes: data.notes },
    })
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable })
  await writeAuditLog({ entityType: 'StaffAdvance', entityId: advance.id, action: 'CREATE', after: advance })
  revalidatePath(`/staff/${staffId}`)
  revalidatePath(`/staff/${staffId}/salary`)
}

export async function savestaffAttendance(staffId: string, input: unknown, monthValue: string) {
  const period = parseSalaryMonth(monthValue)
  const data = AttendanceSchema.parse(input)
  if (data.attendanceDate < period.start || data.attendanceDate >= period.end) {
    throw new Error('Attendance date must be in the selected salary month.')
  }
  if (data.attendanceDate > new Date()) {
    throw new Error('Attendance date cannot be in the future.')
  }

  const attendance = await prisma.$transaction(async (transaction) => {
    await ensureSalaryMonthEditable(transaction, staffId, period)
    const before = await transaction.staffAttendance.findUnique({
      where: { staffId_attendanceDate: { staffId, attendanceDate: data.attendanceDate } },
    })
    const after = await transaction.staffAttendance.upsert({
      where: {
        staffId_attendanceDate: { staffId, attendanceDate: data.attendanceDate },
      },
      create: { staffId, ...data },
      update: { status: data.status },
    })
    return { before, after }
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable })

  await writeAuditLog({
    entityType: 'StaffAttendance',
    entityId: attendance.after.id,
    action: attendance.before ? 'UPDATE' : 'CREATE',
    before: attendance.before,
    after: attendance.after,
  })
  revalidatePath(`/drivers/${staffId}/salary`)
}

export async function addstaffVehicleExpense(staffId: string, input: unknown, monthValue: string) {
  const period = parseSalaryMonth(monthValue)
  const data = VehicleExpenseSchema.parse(input)
  if (data.expenseDate < period.start || data.expenseDate >= period.end) {
    throw new Error('Expense date must be in the selected salary month.')
  }
  if (data.expenseDate > new Date()) {
    throw new Error('Expense date cannot be in the future.')
  }

  const expense = await prisma.$transaction(async (transaction) => {
    await ensureSalaryMonthEditable(transaction, staffId, period)
    return transaction.staffVehicleExpense.create({
      data: { staffId, ...data },
    })
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable })

  await writeAuditLog({ entityType: 'StaffVehicleExpense', entityId: expense.id, action: 'CREATE', after: expense })
  revalidatePath(`/drivers/${staffId}/salary`)
}

export async function settleStaffSalary(staffId: string, monthValue: string) {
  const period = parseSalaryMonth(monthValue)

  const payment = await prisma.$transaction(async (transaction) => {
    const staff = await transaction.user.findUnique({
      where: { id: staffId },
      select: { baseSalary: true },
    })
    if (!staff) throw new Error('Staff not found.')

    const alreadySettled = await transaction.staffSalaryPayment.findUnique({
      where: { staffId_salaryYear_salaryMonth: { staffId, salaryYear: period.year, salaryMonth: period.month } },
    })
    if (alreadySettled) throw new Error('This month’s salary has already been settled.')

    const laterPayment = await transaction.staffSalaryPayment.findFirst({
      where: {
        staffId,
        OR: [
          { salaryYear: { gt: period.year } },
          { salaryYear: period.year, salaryMonth: { gt: period.month } },
        ],
      },
    })
    if (laterPayment) throw new Error('Settle salary months in chronological order.')

    const [advances, priorDeductions, attendance] = await Promise.all([
      transaction.staffAdvance.aggregate({
        where: { staffId, advanceDate: { lt: period.end } },
        _sum: { amount: true },
      }),
      transaction.staffSalaryPayment.aggregate({
        where: {
          staffId,
          OR: [
            { salaryYear: { lt: period.year } },
            { salaryYear: period.year, salaryMonth: { lt: period.month } },
          ],
        },
        _sum: { advanceDeducted: true },
      }),
      transaction.staffAttendance.count({
        where: {
          staffId,
          attendanceDate: { gte: period.start, lt: period.end },
          status: 'ABSENT',
        },
      }),
    ])

    const outstanding = Prisma.Decimal.max(
      decimalSum(advances._sum.amount).minus(decimalSum(priorDeductions._sum.advanceDeducted)),
      0
    )
  const baseSalary = new Prisma.Decimal(staff.baseSalary)
    const absenceDeducted = calculateAbsenceDeduction(
      baseSalary,
      attendance,
      getDaysInMonth(period.year, period.month)
    )
    const earnedSalary = Prisma.Decimal.max(baseSalary.minus(absenceDeducted), 0)
    const advanceDeducted = Prisma.Decimal.min(earnedSalary, outstanding)
    const expenseReimbursed = new Prisma.Decimal(0)
    const netSalary = Prisma.Decimal.max(earnedSalary.minus(advanceDeducted), 0).plus(expenseReimbursed)

    return transaction.staffSalaryPayment.create({
      data: {
        staffId,
        salaryYear: period.year,
        salaryMonth: period.month,
        baseSalary,
        advanceDeducted,
        absenceDeducted,
        expenseReimbursed,
        netSalary,
      },
    })
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable })

  await writeAuditLog({ entityType: 'StaffSalaryPayment', entityId: payment.id, action: 'CREATE', after: payment })
  revalidatePath(`/staff/${staffId}`)
  revalidatePath(`/staff/${staffId}/salary`)
}


export async function deleteStaffSalaryPayment(staffId: string, monthValue: string) {
  const period = parseSalaryMonth(monthValue)

  const payment = await prisma.$transaction(async (transaction) => {
    const payment = await transaction.staffSalaryPayment.findUnique({
      where: { staffId_salaryYear_salaryMonth: { staffId, salaryYear: period.year, salaryMonth: period.month } },
    })
    if (!payment) throw new Error('Paid salary not found.')

    await transaction.staffSalaryPayment.delete({ where: { id: payment.id } })
    return payment
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable })

  await writeAuditLog({ entityType: 'StaffSalaryPayment', entityId: payment.id, action: 'DELETE', before: payment })
  revalidatePath(/staff/)
  revalidatePath(/staff//salary)
}

export async function deleteStaffVehicleExpense(staffId: string, expenseId: string, monthValue: string) {
  const period = parseSalaryMonth(monthValue)
  const expense = await prisma.$transaction(async (transaction) => {
    await ensureSalaryMonthEditable(transaction, staffId, period)
    const existing = await transaction.staffVehicleExpense.findFirst({ where: { id: expenseId, staffId } })
    if (!existing) throw new Error('Expense not found.')
    await transaction.staffVehicleExpense.delete({ where: { id: expenseId } })
    return existing
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable })
  await writeAuditLog({ entityType: 'StaffVehicleExpense', entityId: expense.id, action: 'DELETE', before: expense })
  revalidatePath(/staff//salary)
}

export async function deleteStaffAdvance(staffId: string, advanceId: string, monthValue: string) {
  const period = parseSalaryMonth(monthValue)

  const advance = await prisma.$transaction(async (transaction) => {
    await ensureSalaryMonthEditable(transaction, staffId, period)

    const existing = await transaction.staffAdvance.findFirst({ where: { id: advanceId, staffId } })
    if (!existing) throw new Error('Advance not found.')

    await transaction.staffAdvance.delete({ where: { id: advanceId } })
    return existing
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable })

  await writeAuditLog({ entityType: 'StaffAdvance', entityId: advance.id, action: 'DELETE', before: advance })
  revalidatePath(`/staff/${staffId}`)
  revalidatePath(`/staff/${staffId}/salary`)
}
