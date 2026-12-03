import { NextRequest, NextResponse } from 'next/server'
import { recalculateAlerts } from '@/server/actions/compliance'

export async function POST(request: NextRequest) {
  try {
    await recalculateAlerts()
    return NextResponse.redirect(new URL('/compliance', request.url), 303)
  } catch (error) {
    console.error('Recalculate error:', error)
    return NextResponse.redirect(new URL('/compliance', request.url), 303)
  }
}

export async function GET(request: NextRequest) {
  return NextResponse.redirect(new URL('/compliance', request.url), 303)
}