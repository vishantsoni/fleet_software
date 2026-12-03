import { NextRequest, NextResponse } from 'next/server'
import { listWarehouses, createWarehouse } from '@/server/actions/stock'

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams
    const page = parseInt(searchParams.get('page') || '1')
    const limit = parseInt(searchParams.get('limit') || '20')
    const search = searchParams.get('search') || undefined
    const isActive = searchParams.get('isActive')

    const result = await listWarehouses({
      page,
      limit,
      search,
      isActive: isActive === null ? undefined : isActive === 'true',
    })
    return NextResponse.json(result)
  } catch (error) {
    console.error('Failed to fetch warehouses:', error)
    return NextResponse.json({ error: 'Failed to fetch warehouses' }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const warehouse = await createWarehouse(body)
    return NextResponse.json(warehouse)
  } catch (error) {
    console.error('Failed to create warehouse:', error)
    if (error instanceof Error) {
      return NextResponse.json({ error: error.message }, { status: 400 })
    }
    return NextResponse.json({ error: 'Failed to create warehouse' }, { status: 500 })
  }
}
