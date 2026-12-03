import { NextRequest, NextResponse } from 'next/server'
import { listParts, createPart } from '@/server/actions/stock'

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams
    const page = parseInt(searchParams.get('page') || '1')
    const limit = parseInt(searchParams.get('limit') || '20')
    const search = searchParams.get('search') || undefined
    const category = searchParams.get('category') || undefined
    const isActive = searchParams.get('isActive')

    const result = await listParts({
      page,
      limit,
      search,
      category,
      isActive: isActive === null ? undefined : isActive === 'true',
    })
    return NextResponse.json(result)
  } catch (error) {
    console.error('Failed to fetch parts:', error)
    return NextResponse.json({ error: 'Failed to fetch parts' }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const part = await createPart(body)
    return NextResponse.json(part)
  } catch (error) {
    console.error('Failed to create part:', error)
    if (error instanceof Error) {
      return NextResponse.json({ error: error.message }, { status: 400 })
    }
    return NextResponse.json({ error: 'Failed to create part' }, { status: 500 })
  }
}
