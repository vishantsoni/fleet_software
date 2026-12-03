import { NextRequest, NextResponse } from 'next/server'
import { issueStock } from '@/server/actions/stock'

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const result = await issueStock(body)
    return NextResponse.json(result)
  } catch (error) {
    console.error('Failed to issue stock:', error)
    if (error instanceof Error) {
      return NextResponse.json({ error: error.message }, { status: 400 })
    }
    return NextResponse.json({ error: 'Failed to issue stock' }, { status: 500 })
  }
}
