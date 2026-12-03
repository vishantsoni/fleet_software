import { NextRequest, NextResponse } from 'next/server'
import {
  addstaffAdvance,
  addstaffVehicleExpense,
  deleteStaffAdvance,
  deleteStaffVehicleExpense,
  getStaffSalarySummary,
  savestaffAttendance,
  settleStaffSalary,
  deleteStaffSalaryPayment,
} from '@/server/actions/staff/salary'
import { Prisma } from '@prisma/client'
import { ZodError } from 'zod'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/server/auth/options'

interface RouteParams {
  params: Promise<{ id: string }>
}

function getErrorResponse(error: unknown) {
  if (error instanceof ZodError) {
    return NextResponse.json({ error: error.issues[0]?.message || 'Invalid salary details.' }, { status: 400 })
  }
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === 'P2002') {
      return NextResponse.json({ error: 'This salary month has already been settled.' }, { status: 409 })
    }
    if (error.code === 'P2025') {
      return NextResponse.json({ error: 'Staff not found.' }, { status: 404 })
    }
    console.error('Staff salary database request failed:', error)
    return NextResponse.json({ error: 'Could not process staff salary request.' }, { status: 500 })
  }
  if (error instanceof Error) {
    const status = error.message === 'Staff not found.' ? 404 : 400
    return NextResponse.json({ error: error.message }, { status })
  }
  console.error('Staff salary request failed:', error)
  return NextResponse.json({ error: 'Could not process staff salary request.' }, { status: 500 })
}

export async function GET(request: NextRequest, { params }: RouteParams) {
  const session = await getServerSession(authOptions)
  if (!session) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 })
  }

  try {
    const { id } = await params
    const month = request.nextUrl.searchParams.get('month') || new Date().toISOString().slice(0, 7)
    return NextResponse.json(await getStaffSalarySummary(id, month))
  } catch (error) {
    return getErrorResponse(error)
  }
}

export async function POST(request: NextRequest, { params }: RouteParams) {
  const session = await getServerSession(authOptions)
  if (!session) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 })
  }

  try {
    const { id } = await params
    const body = await request.json()
    if (typeof body.month !== 'string') {
      return NextResponse.json({ error: 'Choose a salary month.' }, { status: 400 })
    }

    if (body.action === 'add-advance') {
      await addstaffAdvance(id, body, body.month)
      return NextResponse.json({ success: true })
    }
    if (body.action === 'delete-advance') {
      if (typeof body.advanceId !== 'string') {
        return NextResponse.json({ error: 'Advance ID is required.' }, { status: 400 })
      }
      await deleteStaffAdvance(id, body.advanceId, body.month)
      return NextResponse.json({ success: true })
    }
    if (body.action === 'save-attendance') {
      await savestaffAttendance(id, body, body.month)
      return NextResponse.json({ success: true })
    }
    if (body.action === 'add-vehicle-expense') {
      await addstaffVehicleExpense(id, body, body.month)
      return NextResponse.json({ success: true })
    }
    if (body.action === 'delete-vehicle-expense') {
      if (typeof body.expenseId !== 'string') {
        return NextResponse.json({ error: 'Expense ID is required.' }, { status: 400 })
      }
      await deleteStaffVehicleExpense(id, body.expenseId, body.month)
      return NextResponse.json({ success: true })
    }
    if (body.action === 'settle-salary') {
      await settleStaffSalary(id, body.month)
      return NextResponse.json({ success: true })
    }
    if (body.action === 'delete-salary-payment') {
      await deleteStaffSalaryPayment(id, body.month)
      return NextResponse.json({ success: true })
    }
    return NextResponse.json({ error: 'Choose a valid salary action.' }, { status: 400 })
  } catch (error) {
    return getErrorResponse(error)
  }
}
