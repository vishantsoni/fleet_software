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

const MiscDeductionSchema = z.object({
  deductionDate: z.coerce.date(),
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
  driverId: string,
  period: { year: number; month: number }
) {
  const settledPayment = await transaction.driverSalaryPayment.findFirst({
    where: {
      driverId,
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

export async function getDriverSalarySummary(driverId: string, monthValue: string) {
  const period = parseSalaryMonth(monthValue)
  const driver = await prisma.driver.findUnique({
    where: { id: driverId },
    select: { id: true, fullName: true, baseSalary: true },
  })
  if (!driver) throw new Error('Driver not found.')

  const [monthAdvances, attendance, expenses, miscDeductions, advancesToDate, previousPayments, salaryPayment, recentPayments] = await Promise.all([
    prisma.driverAdvance.findMany({
      where: { driverId, advanceDate: { gte: period.start, lt: period.end } },
      orderBy: { advanceDate: 'desc' },
      include: {
        bankAccount: { select: { id: true, bankName: true, accountNumber: true } },
      },
    }),
    prisma.driverAttendance.findMany({
      where: { driverId, attendanceDate: { gte: period.start, lt: period.end } },
      orderBy: { attendanceDate: 'desc' },
    }),
    prisma.driverVehicleExpense.findMany({
      where: { driverId, expenseDate: { gte: period.start, lt: period.end } },
      orderBy: { expenseDate: 'desc' },
    }),
    prisma.driverMiscDeduction.findMany({
      where: { driverId, deductionDate: { gte: period.start, lt: period.end } },
      orderBy: { deductionDate: 'desc' },
    }),
    prisma.driverAdvance.aggregate({
      where: { driverId, advanceDate: { lt: period.end } },
      _sum: { amount: true },
    }),
    prisma.driverSalaryPayment.aggregate({
      where: {
        driverId,
        OR: [
          { salaryYear: { lt: period.year } },
          { salaryYear: period.year, salaryMonth: { lt: period.month } },
        ],
      },
      _sum: { advanceDeducted: true },
    }),
    prisma.driverSalaryPayment.findUnique({
      where: { driverId_salaryYear_salaryMonth: { driverId, salaryYear: period.year, salaryMonth: period.month } },
    }),
    prisma.driverSalaryPayment.findMany({
      where: { driverId },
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
  const expenseReimbursement = salaryPayment
    ? new Prisma.Decimal(salaryPayment.expenseReimbursed)
    : expenses.reduce((total, expense) => total.plus(expense.amount), new Prisma.Decimal(0))
  const miscDeduction = salaryPayment
    ? new Prisma.Decimal(salaryPayment.miscDeducted)
    : miscDeductions.reduce((total, deduction) => total.plus(deduction.amount), new Prisma.Decimal(0))
  const earnedSalary = Prisma.Decimal.max(baseSalary.minus(absenceDeduction), 0)
  const advanceDeduction = salaryPayment
    ? new Prisma.Decimal(salaryPayment.advanceDeducted)
    : Prisma.Decimal.min(earnedSalary, outstandingAdvances)

  return {
    driver: { ...driver, baseSalary: Number(driver.baseSalary) },
    month: monthValue,
    advances: monthAdvances.map((advance) => ({ ...advance, amount: Number(advance.amount) })),
    attendance,
    absentDays,
    absenceDeduction: Number(absenceDeduction),
    expenses: expenses.map((expense) => ({ ...expense, amount: Number(expense.amount) })),
    expenseReimbursement: Number(expenseReimbursement),
    miscDeductions: miscDeductions.map((deduction) => ({ ...deduction, amount: Number(deduction.amount) })),
    miscDeduction: Number(miscDeduction),
    monthAdvanceTotal: Number(
      monthAdvances.reduce((total, advance) => total.plus(advance.amount), new Prisma.Decimal(0))
    ),
    outstandingAdvances: Number(outstandingAdvances),
    advanceDeduction: Number(advanceDeduction),
    netSalary: salaryPayment
      ? Number(salaryPayment.netSalary)
      : Number(
          Prisma.Decimal.max(earnedSalary.minus(advanceDeduction).minus(miscDeduction), 0).plus(
            expenseReimbursement
          )
        ),
    salaryPayment: salaryPayment
      ? {
          ...salaryPayment,
          baseSalary: Number(salaryPayment.baseSalary),
          advanceDeducted: Number(salaryPayment.advanceDeducted),
          absenceDeducted: Number(salaryPayment.absenceDeducted),
          expenseReimbursed: Number(salaryPayment.expenseReimbursed),
          miscDeducted: Number(salaryPayment.miscDeducted),
          netSalary: Number(salaryPayment.netSalary),
        }
      : null,
    recentPayments: recentPayments.map((payment) => ({
      ...payment,
      baseSalary: Number(payment.baseSalary),
      advanceDeducted: Number(payment.advanceDeducted),
      absenceDeducted: Number(payment.absenceDeducted),
      expenseReimbursed: Number(payment.expenseReimbursed),
      miscDeducted: Number(payment.miscDeducted),
      netSalary: Number(payment.netSalary),
    })),
  }
}

export async function addDriverAdvance(driverId: string, input: unknown, monthValue: string) {
  const period = parseSalaryMonth(monthValue)
  const data = AdvanceSchema.parse(input)
  if (data.advanceDate < period.start || data.advanceDate >= period.end) {
    throw new Error('Advance date must be in the selected salary month.')
  }
  if (data.advanceDate > new Date()) {
    throw new Error('Advance date cannot be in the future.')
  }

  const advance = await prisma.$transaction(async (transaction) => {
    await ensureSalaryMonthEditable(transaction, driverId, period)

    return transaction.driverAdvance.create({
      data: { driverId, ...data },
    })
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable })
  await writeAuditLog({ entityType: 'DriverAdvance', entityId: advance.id, action: 'CREATE', after: advance })
  revalidatePath(`/drivers/${driverId}`)
  revalidatePath(`/drivers/${driverId}/salary`)
}

export async function updateDriverAdvance(
  driverId: string,
  advanceId: string,
  input: unknown,
  monthValue: string
) {
  const period = parseSalaryMonth(monthValue)
  const data = AdvanceSchema.parse(input)
  if (data.advanceDate < period.start || data.advanceDate >= period.end) {
    throw new Error('Advance date must be in the selected salary month.')
  }
  if (data.advanceDate > new Date()) {
    throw new Error('Advance date cannot be in the future.')
  }

  const advance = await prisma.$transaction(async (transaction) => {
    await ensureSalaryMonthEditable(transaction, driverId, period)

    const existing = await transaction.driverAdvance.findFirst({
      where: { id: advanceId, driverId },
    })
    if (!existing) throw new Error('Advance not found.')

    const after = await transaction.driverAdvance.update({
      where: { id: advanceId },
      data,
    })
    return { before: existing, after }
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable })

  await writeAuditLog({ entityType: 'DriverAdvance', entityId: advance.after.id, action: 'UPDATE', before: advance.before, after: advance.after })
  revalidatePath(`/drivers/${driverId}`)
  revalidatePath(`/drivers/${driverId}/salary`)
}

export async function deleteDriverAdvance(driverId: string, advanceId: string, monthValue: string) {
  const period = parseSalaryMonth(monthValue)

  const advance = await prisma.$transaction(async (transaction) => {
    await ensureSalaryMonthEditable(transaction, driverId, period)

    const existing = await transaction.driverAdvance.findFirst({
      where: { id: advanceId, driverId },
    })
    if (!existing) throw new Error('Advance not found.')

    await transaction.driverAdvance.delete({ where: { id: advanceId } })
    return existing
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable })

  await writeAuditLog({ entityType: 'DriverAdvance', entityId: advance.id, action: 'DELETE', before: advance })
  revalidatePath(`/drivers/${driverId}`)
  revalidatePath(`/drivers/${driverId}/salary`)
}

export async function saveDriverAttendance(driverId: string, input: unknown, monthValue: string) {
  const period = parseSalaryMonth(monthValue)
  const data = AttendanceSchema.parse(input)
  if (data.attendanceDate < period.start || data.attendanceDate >= period.end) {
    throw new Error('Attendance date must be in the selected salary month.')
  }
  if (data.attendanceDate > new Date()) {
    throw new Error('Attendance date cannot be in the future.')
  }

  const attendance = await prisma.$transaction(async (transaction) => {
    await ensureSalaryMonthEditable(transaction, driverId, period)
    const before = await transaction.driverAttendance.findUnique({
      where: { driverId_attendanceDate: { driverId, attendanceDate: data.attendanceDate } },
    })
    const after = await transaction.driverAttendance.upsert({
      where: {
        driverId_attendanceDate: { driverId, attendanceDate: data.attendanceDate },
      },
      create: { driverId, ...data },
      update: { status: data.status },
    })
    return { before, after }
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable })

  await writeAuditLog({
    entityType: 'DriverAttendance',
    entityId: attendance.after.id,
    action: attendance.before ? 'UPDATE' : 'CREATE',
    before: attendance.before,
    after: attendance.after,
  })
  revalidatePath(`/drivers/${driverId}/salary`)
}

export async function addDriverVehicleExpense(driverId: string, input: unknown, monthValue: string) {
  const period = parseSalaryMonth(monthValue)
  const data = VehicleExpenseSchema.parse(input)
  if (data.expenseDate < period.start || data.expenseDate >= period.end) {
    throw new Error('Expense date must be in the selected salary month.')
  }
  if (data.expenseDate > new Date()) {
    throw new Error('Expense date cannot be in the future.')
  }

  const expense = await prisma.$transaction(async (transaction) => {
    await ensureSalaryMonthEditable(transaction, driverId, period)
    return transaction.driverVehicleExpense.create({
      data: { driverId, ...data },
    })
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable })

  await writeAuditLog({ entityType: 'DriverVehicleExpense', entityId: expense.id, action: 'CREATE', after: expense })
  revalidatePath(`/drivers/${driverId}/salary`)
}

export async function addDriverMiscDeduction(driverId: string, input: unknown, monthValue: string) {
  const period = parseSalaryMonth(monthValue)
  const data = MiscDeductionSchema.parse(input)
  if (data.deductionDate < period.start || data.deductionDate >= period.end) {
    throw new Error('Deduction date must be in the selected salary month.')
  }
  if (data.deductionDate > new Date()) {
    throw new Error('Deduction date cannot be in the future.')
  }

  const deduction = await prisma.$transaction(async (transaction) => {
    await ensureSalaryMonthEditable(transaction, driverId, period)
    return transaction.driverMiscDeduction.create({
      data: { driverId, ...data },
    })
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable })

  await writeAuditLog({ entityType: 'DriverMiscDeduction', entityId: deduction.id, action: 'CREATE', after: deduction })
  revalidatePath(`/drivers/${driverId}/salary`)
}

export async function updateDriverMiscDeduction(
  driverId: string,
  deductionId: string,
  input: unknown,
  monthValue: string
) {
  const period = parseSalaryMonth(monthValue)
  const data = MiscDeductionSchema.parse(input)
  if (data.deductionDate < period.start || data.deductionDate >= period.end) {
    throw new Error('Deduction date must be in the selected salary month.')
  }
  if (data.deductionDate > new Date()) {
    throw new Error('Deduction date cannot be in the future.')
  }

  const deduction = await prisma.$transaction(async (transaction) => {
    await ensureSalaryMonthEditable(transaction, driverId, period)

    const existing = await transaction.driverMiscDeduction.findFirst({
      where: { id: deductionId, driverId },
    })
    if (!existing) throw new Error('Deduction not found.')

    const after = await transaction.driverMiscDeduction.update({
      where: { id: deductionId },
      data,
    })
    return { before: existing, after }
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable })

  await writeAuditLog({ entityType: 'DriverMiscDeduction', entityId: deduction.after.id, action: 'UPDATE', before: deduction.before, after: deduction.after })
  revalidatePath(`/drivers/${driverId}/salary`)
}

export async function deleteDriverMiscDeduction(driverId: string, deductionId: string, monthValue: string) {
  const period = parseSalaryMonth(monthValue)

  const deduction = await prisma.$transaction(async (transaction) => {
    await ensureSalaryMonthEditable(transaction, driverId, period)

    const existing = await transaction.driverMiscDeduction.findFirst({
      where: { id: deductionId, driverId },
    })
    if (!existing) throw new Error('Deduction not found.')

    await transaction.driverMiscDeduction.delete({ where: { id: deductionId } })
    return existing
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable })

  await writeAuditLog({ entityType: 'DriverMiscDeduction', entityId: deduction.id, action: 'DELETE', before: deduction })
  revalidatePath(`/drivers/${driverId}/salary`)
}

export async function settleDriverSalary(driverId: string, monthValue: string, paidDateValue?: string) {
  const period = parseSalaryMonth(monthValue)
  const paidAt = paidDateValue ? new Date(paidDateValue) : new Date()
  if (Number.isNaN(paidAt.getTime())) throw new Error('Enter a valid salary paid date.')

  const payment = await prisma.$transaction(async (transaction) => {
    const driver = await transaction.driver.findUnique({
      where: { id: driverId },
      select: { baseSalary: true },
    })
    if (!driver) throw new Error('Driver not found.')

    const alreadySettled = await transaction.driverSalaryPayment.findUnique({
      where: { driverId_salaryYear_salaryMonth: { driverId, salaryYear: period.year, salaryMonth: period.month } },
    })
    if (alreadySettled) throw new Error('This month’s salary has already been settled.')

    const laterPayment = await transaction.driverSalaryPayment.findFirst({
      where: {
        driverId,
        OR: [
          { salaryYear: { gt: period.year } },
          { salaryYear: period.year, salaryMonth: { gt: period.month } },
        ],
      },
    })
    if (laterPayment) throw new Error('Settle salary months in chronological order.')

    const [advances, priorDeductions, attendance, expenses, miscDeductions] = await Promise.all([
      transaction.driverAdvance.aggregate({
        where: { driverId, advanceDate: { lt: period.end } },
        _sum: { amount: true },
      }),
      transaction.driverSalaryPayment.aggregate({
        where: {
          driverId,
          OR: [
            { salaryYear: { lt: period.year } },
            { salaryYear: period.year, salaryMonth: { lt: period.month } },
          ],
        },
        _sum: { advanceDeducted: true },
      }),
      transaction.driverAttendance.count({
        where: {
          driverId,
          attendanceDate: { gte: period.start, lt: period.end },
          status: 'ABSENT',
        },
      }),
      transaction.driverVehicleExpense.aggregate({
        where: { driverId, expenseDate: { gte: period.start, lt: period.end } },
        _sum: { amount: true },
      }),
      transaction.driverMiscDeduction.aggregate({
        where: { driverId, deductionDate: { gte: period.start, lt: period.end } },
        _sum: { amount: true },
      }),
    ])

    const outstanding = Prisma.Decimal.max(
      decimalSum(advances._sum.amount).minus(decimalSum(priorDeductions._sum.advanceDeducted)),
      0
    )
    const baseSalary = new Prisma.Decimal(driver.baseSalary)
    const absenceDeducted = calculateAbsenceDeduction(
      baseSalary,
      attendance,
      getDaysInMonth(period.year, period.month)
    )
    const earnedSalary = Prisma.Decimal.max(baseSalary.minus(absenceDeducted), 0)
    const advanceDeducted = Prisma.Decimal.min(earnedSalary, outstanding)
    const expenseReimbursed = decimalSum(expenses._sum.amount)
    const miscDeducted = decimalSum(miscDeductions._sum.amount)
    const netSalary = Prisma.Decimal.max(earnedSalary.minus(advanceDeducted).minus(miscDeducted), 0).plus(
      expenseReimbursed
    )

    return transaction.driverSalaryPayment.create({
      data: {
        driverId,
        salaryYear: period.year,
        salaryMonth: period.month,
        baseSalary,
        advanceDeducted,
        absenceDeducted,
        expenseReimbursed,
        miscDeducted,
        netSalary,
        paidAt,
      },
    })
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable })

  await writeAuditLog({ entityType: 'DriverSalaryPayment', entityId: payment.id, action: 'CREATE', after: payment })
  revalidatePath(`/drivers/${driverId}`)
  revalidatePath(`/drivers/${driverId}/salary`)
}

export async function deleteDriverSalaryPayment(driverId: string, monthValue: string) {
  const period = parseSalaryMonth(monthValue)

  const payment = await prisma.$transaction(async (transaction) => {
    const payment = await transaction.driverSalaryPayment.findUnique({
      where: { driverId_salaryYear_salaryMonth: { driverId, salaryYear: period.year, salaryMonth: period.month } },
    })
    if (!payment) throw new Error('Paid salary not found.')

    await transaction.driverSalaryPayment.delete({ where: { id: payment.id } })
    return payment
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable })

  await writeAuditLog({ entityType: 'DriverSalaryPayment', entityId: payment.id, action: 'DELETE', before: payment })
  revalidatePath(/drivers/)
  revalidatePath(/drivers//salary)
}

export async function deleteDriverVehicleExpense(driverId: string, expenseId: string, monthValue: string) {
  const period = parseSalaryMonth(monthValue)
  const expense = await prisma.$transaction(async (transaction) => {
    await ensureSalaryMonthEditable(transaction, driverId, period)
    const existing = await transaction.driverVehicleExpense.findFirst({ where: { id: expenseId, driverId } })
    if (!existing) throw new Error('Expense not found.')
    await transaction.driverVehicleExpense.delete({ where: { id: expenseId } })
    return existing
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable })
  await writeAuditLog({ entityType: 'DriverVehicleExpense', entityId: expense.id, action: 'DELETE', before: expense })
  revalidatePath(/drivers//salary)
}
