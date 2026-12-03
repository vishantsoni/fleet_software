import { NextRequest, NextResponse } from 'next/server'
import { listStockMovements } from '@/server/actions/stock'

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams
    const page = parseInt(searchParams.get('page') || '1')
    const limit = parseInt(searchParams.get('limit') || '20')
    const partId = searchParams.get('partId') || undefined
    const warehouseId = searchParams.get('warehouseId') || undefined
    const type = searchParams.get('type') || undefined
    const referenceType = searchParams.get('referenceType') || undefined
    const dateFrom = searchParams.get('dateFrom') || undefined
    const dateTo = searchParams.get('dateTo') || undefined

    const result = await listStockMovements({
      page,
      limit,
      partId,
      warehouseId,
      type,
      referenceType,
      dateFrom,
      dateTo,
    })
    return NextResponse.json(result)
  } catch (error) {
    console.error('Failed to fetch stock movements:', error)
    return NextResponse.json({ error: 'Failed to fetch stock movements' }, { status: 500 })
  }
}
