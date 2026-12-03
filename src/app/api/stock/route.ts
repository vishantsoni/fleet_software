import { NextRequest, NextResponse } from 'next/server'
import { listStockItems } from '@/server/actions/stock'

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams
    const page = parseInt(searchParams.get('page') || '1')
    const limit = parseInt(searchParams.get('limit') || '20')
    const warehouseId = searchParams.get('warehouseId') || undefined
    const partId = searchParams.get('partId') || undefined
    const lowStock = searchParams.get('lowStock') === 'true'

    const result = await listStockItems({ page, limit, warehouseId, partId, lowStock })
    return NextResponse.json(result)
  } catch (error) {
    console.error('Failed to fetch stock items:', error)
    return NextResponse.json({ error: 'Failed to fetch stock items' }, { status: 500 })
  }
}
