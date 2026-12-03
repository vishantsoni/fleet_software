import { NextRequest, NextResponse } from 'next/server'
import { updatePurchaseStock, updateIssueStock, updateTransferStock } from '@/server/actions/stock'

interface RouteParams {
  params: Promise<{ id: string }>
}

export async function PUT(request: NextRequest, { params }: RouteParams) {
  try {
    const { id } = await params
    const body = await request.json()
    const { type, ...input } = body

    let result
    switch (type) {
      case 'PURCHASE':
        result = await updatePurchaseStock(id, input)
        break
      case 'ISSUE':
        result = await updateIssueStock(id, input)
        break
      case 'TRANSFER_OUT':
        result = await updateTransferStock(id, input)
        break
      default:
        return NextResponse.json({ error: 'Movement type not editable' }, { status: 400 })
    }

    return NextResponse.json(result)
  } catch (error) {
    console.error('Failed to update stock movement:', error)
    if (error instanceof Error) {
      return NextResponse.json({ error: error.message }, { status: 400 })
    }
    return NextResponse.json({ error: 'Failed to update stock movement' }, { status: 500 })
  }
}
