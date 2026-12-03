import { NextRequest, NextResponse } from 'next/server'
import { getPart, updatePart, deletePart } from '@/server/actions/stock'

interface RouteParams {
  params: Promise<{ id: string }>
}

export async function GET(request: NextRequest, { params }: RouteParams) {
  try {
    const { id } = await params
    const part = await getPart(id)
    return NextResponse.json(part)
  } catch (error) {
    console.error('Failed to fetch part:', error)
    if (error instanceof Error && error.message === 'Part not found') {
      return NextResponse.json({ error: 'Part not found' }, { status: 404 })
    }
    return NextResponse.json({ error: 'Failed to fetch part' }, { status: 500 })
  }
}

export async function PUT(request: NextRequest, { params }: RouteParams) {
  try {
    const { id } = await params
    const body = await request.json()
    const updated = await updatePart(id, body)
    return NextResponse.json(updated)
  } catch (error) {
    console.error('Failed to update part:', error)
    if (error instanceof Error) {
      return NextResponse.json({ error: error.message }, { status: 400 })
    }
    return NextResponse.json({ error: 'Failed to update part' }, { status: 500 })
  }
}

export async function DELETE(request: NextRequest, { params }: RouteParams) {
  try {
    const { id } = await params
    await deletePart(id)
    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Failed to delete part:', error)
    if (error instanceof Error) {
      return NextResponse.json({ error: error.message }, { status: 400 })
    }
    return NextResponse.json({ error: 'Failed to delete part' }, { status: 500 })
  }
}
