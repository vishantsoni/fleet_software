import { NextRequest, NextResponse } from 'next/server'
import { purchaseStock } from '@/server/actions/stock'

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const result = await purchaseStock(body)
    return NextResponse.json(result)
  } catch (error) {
    console.error('Failed to purchase stock:', error)
    if (error instanceof Error) {
      return NextResponse.json({ error: error.message }, { status: 400 })
    }
    return NextResponse.json({ error: 'Failed to purchase stock' }, { status: 500 })
  }
}
