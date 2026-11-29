'use server'

import prisma from '@/lib/prisma'
import { revalidatePath } from 'next/cache'

export async function deleteTrip(id: string) {
  try {
    const trip = await prisma.trip.findUnique({
      where: { id },
      select: { id: true },
    })

    if (!trip) {
      return { success: false, error: 'Trip not found' }
    }

    await prisma.trip.delete({ where: { id } })

    revalidatePath('/trips')
    revalidatePath('/dashboard')

    return { success: true }
  } catch (error) {
    if (error instanceof Error) {
      return { success: false, error: error.message }
    }
    return { success: false, error: 'An unknown error occurred' }
  }
}