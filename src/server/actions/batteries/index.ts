'use server'

import prisma from '@/lib/prisma'
import { revalidatePath } from 'next/cache'
import { BatterySchema } from '@/server/utils/validators'

export async function fitBattery(input: unknown) {
  const data = BatterySchema.parse(input)
  const battery = await prisma.battery.create({
    data,
    include: { vehicle: true, driver: true },
  })
  revalidatePath('/batteries')
  revalidatePath('/dashboard')
  return battery
}

export async function updateBattery(id: string, input: unknown) {
  const data = BatterySchema.parse(input)
  const battery = await prisma.battery.update({
    where: { id },
    data,
    include: { vehicle: true, driver: true },
  })
  revalidatePath('/batteries')
  revalidatePath('/dashboard')
  return battery
}

export async function removeBattery(id: string, removalOdometer: number) {
  const battery = await prisma.battery.findUnique({ where: { id }, include: { vehicle: true, driver: true } })
  if (!battery) throw new Error('Battery not found')
  const updated = await prisma.battery.update({
    where: { id },
    data: { status: 'REMOVED', removalOdometer },
    include: { vehicle: true, driver: true },
  })
  revalidatePath('/batteries')
  return updated
}

export async function scrapBattery(id: string) {
  const battery = await prisma.battery.update({
    where: { id },
    data: { status: 'SCRAPPED' },
    include: { vehicle: true, driver: true },
  })
  revalidatePath('/batteries')
  return battery
}

export async function deleteBattery(id: string) {
  try {
    const battery = await prisma.battery.delete({
      where: { id },
    })
    revalidatePath('/batteries')
    revalidatePath('/dashboard')
    return battery
  } catch (error) {
    if (error instanceof Error) {
      if ('code' in error && error.code === 'P2025') {
        throw new Error('Battery not found')
      }
      if (error.message.includes('connection') || error.message.includes('closed')) {
        throw new Error('Database connection error. Please try again.')
      }
      throw new Error(`Failed to delete battery: ${error.message}`)
    }
    throw new Error('An unknown error occurred while deleting battery')
  }
}

export async function listBatteries(filters: { page?: number; limit?: number; vehicleId?: string; status?: string; brand?: string }) {
  const { page = 1, limit = 20, vehicleId, status, brand } = filters
  const where: any = {}
  if (vehicleId) where.vehicleId = vehicleId
  if (status) where.status = status
  if (brand) where.brand = { contains: brand, mode: 'insensitive' }
  const [batteries, total] = await Promise.all([
    prisma.battery.findMany({ where, skip: (page - 1) * limit, take: limit, orderBy: { purchaseDate: 'desc' }, include: { vehicle: true, driver: true } }),
    prisma.battery.count({ where }),
  ])
  return { batteries, total, page, limit, totalPages: Math.ceil(total / limit) }
}

export async function getBattery(id: string) {
  const battery = await prisma.battery.findUnique({ where: { id }, include: { vehicle: true, driver: true } })
  if (!battery) throw new Error('Battery not found')
  return battery
}
