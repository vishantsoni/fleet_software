import { NextRequest, NextResponse } from 'next/server'
import { prisma, createPrismaWithUser } from '@/lib/prisma'
import { getCurrentUserId } from '@/lib/auth'
import { writeAuditLog } from '@/lib/audit-log'

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams
    const page = parseInt(searchParams.get('page') || '1')
    const limit = parseInt(searchParams.get('limit') || '20')
    const search = searchParams.get('search') || ''
    const status = searchParams.get('status') || ''

    const where: any = { deletedAt: null }

    if (search) {
      where.OR = [
        { fullName: { contains: search, mode: 'insensitive' } },
        { licenseNumber: { contains: search, mode: 'insensitive' } },
      ]
    }

    if (status) {
      where.status = status
    }

    const [drivers, total] = await Promise.all([
      prisma.driver.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { createdAt: 'desc' },
      }),
      prisma.driver.count({ where }),
    ])

    return NextResponse.json({
      drivers: drivers.map((d) => ({
        ...d,
        baseSalary: Number(d.baseSalary),
      })),
      total,
      page,
      limit,
    })
  } catch (error) {
    return NextResponse.json({ error: 'Failed to fetch drivers' }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const userId = await getCurrentUserId()
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await request.json()
    const tx = createPrismaWithUser(userId)
    
    const driver = await tx.driver.create({
      data: {
        fullName: body.fullName,
        licenseNumber: body.licenseNumber,
        licenseExpiry: new Date(body.licenseExpiry),
        phone: body.phone || null,
        address: body.address || null,
        baseSalary: body.baseSalary || 0,
        aadharNumber: body.aadharNumber || null,
      },
    })
    await writeAuditLog({ entityType: 'Driver', entityId: driver.id, action: 'CREATE', after: driver })

    return NextResponse.json({
      ...driver,
      baseSalary: Number(driver.baseSalary),
    })
  } catch (error) {
    return NextResponse.json({ error: 'Failed to create driver' }, { status: 500 })
  }
}

export async function PUT(request: NextRequest) {
  try {
    const userId = await getCurrentUserId()
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await request.json()
    const { id, ...data } = body
    
    if (!id) {
      return NextResponse.json({ error: 'Driver ID required' }, { status: 400 })
    }

    const tx = createPrismaWithUser(userId)
    const before = await prisma.driver.findUnique({ where: { id } })
    
    const driver = await tx.driver.update({
      where: { id, deletedAt: null },
      data: {
        ...data,
        licenseExpiry: data.licenseExpiry ? new Date(data.licenseExpiry) : undefined,
      },
    })
    await writeAuditLog({ entityType: 'Driver', entityId: id, action: 'UPDATE', before, after: driver })

    return NextResponse.json({
      ...driver,
      baseSalary: Number(driver.baseSalary),
    })
  } catch (error) {
    return NextResponse.json({ error: 'Failed to update driver' }, { status: 500 })
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const userId = await getCurrentUserId()
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const searchParams = request.nextUrl.searchParams
    const id = searchParams.get('id')
    
    if (!id) {
      return NextResponse.json({ error: 'Driver ID required' }, { status: 400 })
    }

    const tx = createPrismaWithUser(userId)
    const before = await prisma.driver.findUnique({ where: { id } })
    
    await tx.driver.update({
      where: { id, deletedAt: null },
      data: { deletedAt: new Date(), deletedById: userId },
    })
    await writeAuditLog({ entityType: 'Driver', entityId: id, action: 'DELETE', before })

    return NextResponse.json({ success: true })
  } catch (error) {
    return NextResponse.json({ error: 'Failed to delete driver' }, { status: 500 })
  }
}
