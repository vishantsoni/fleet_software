import { NextResponse } from 'next/server'
import { recalculateAlerts } from '@/server/actions/compliance'

export async function POST() {
  try {
    const result = await recalculateAlerts()
    return NextResponse.json(result)
  } catch (error) {
    console.error('Recalculate error:', error)
    return NextResponse.json({ error: 'Failed to recalculate alerts' }, { status: 500 })
  }
}
