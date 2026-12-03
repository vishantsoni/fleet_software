import { NextRequest, NextResponse } from 'next/server'
import { getWarehouse, updateWarehouse, deleteWarehouse } from '@/server/actions/stock'

interface RouteParams {
  params: Promise<{ id: string }>
}

export async function GET(request: NextRequest, { params }: RouteParams) {
  try {
    const { id } = await params
    const warehouse = await getWarehouse(id)
    return NextResponse.json(warehouse)
  } catch (error) {
    console.error('Failed to fetch warehouse:', error)
    if (error instanceof Error && error.message === 'Warehouse not found') {
      return NextResponse.json({ error: 'Warehouse not found' }, { status: 404 })
    }
    return NextResponse.json({ error: 'Failed to fetch warehouse' }, { status: 500 })
  }
}

export async function PUT(request: NextRequest, { params }: RouteParams) {
  try {
    const { id } = await params
    const body = await request.json()
    const updated = await updateWarehouse(id, body)
    return NextResponse.json(updated)
  } catch (error) {
    console.error('Failed to update warehouse:', error)
    if (error instanceof Error) {
      return NextResponse.json({ error: error.message }, { status: 400 })
    }
    return NextResponse.json({ error: 'Failed to update warehouse' }, { status: 500 })
  }
}

export async function DELETE(request: NextRequest, { params }: RouteParams) {
  try {
    const { id } = await params
    await deleteWarehouse(id)
    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Failed to delete warehouse:', error)
    if (error instanceof Error) {
      return NextResponse.json({ error: error.message }, { status: 400 })
    }
    return NextResponse.json({ error: 'Failed to delete warehouse' }, { status: 500 })
  }
}
