import { NextRequest, NextResponse } from 'next/server'
import { transferStock } from '@/server/actions/stock'

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const result = await transferStock(body)
    return NextResponse.json(result)
  } catch (error) {
    console.error('Failed to transfer stock:', error)
    if (error instanceof Error) {
      return NextResponse.json({ error: error.message }, { status: 400 })
    }
    return NextResponse.json({ error: 'Failed to transfer stock' }, { status: 500 })
  }
}
