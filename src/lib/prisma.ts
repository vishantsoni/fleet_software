import { PrismaClient } from '@prisma/client'

const prismaClientSingleton = () => {
  return new PrismaClient()
}

type PrismaClientSingleton = ReturnType<typeof prismaClientSingleton>

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClientSingleton | undefined
}

export const prisma = globalForPrisma.prisma ?? prismaClientSingleton()

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = prisma

const AUDIT_FIELDS = ['createdById', 'updatedById', 'deletedById', 'deletedAt']

// Create a Prisma extension that adds userId to all write operations
export function createPrismaWithUser(userId: string) {
  return prisma.$extends({
    query: {
      $allModels: {
        async create({ args, query }) {
          if (args.data && typeof args.data === 'object') {
            const data = args.data as Record<string, any>
            if ('createdById' in data) data.createdById = userId
            if ('updatedById' in data) data.updatedById = userId
          }
          return query(args)
        },
        async update({ args, query }) {
          if (args.data && typeof args.data === 'object') {
            const data = args.data as Record<string, any>
            if ('updatedById' in data) data.updatedById = userId
          }
          return query(args)
        },
        async delete({ args, query }: any) {
          // Convert hard delete to soft delete
          return query({
            operation: 'update',
            args: {
              where: { ...args.where, deletedAt: null },
              data: { deletedAt: new Date(), deletedById: userId },
            },
          })
        },
        async updateMany({ args, query }) {
          if (args.data && typeof args.data === 'object') {
            const data = args.data as Record<string, any>
            if ('updatedById' in data) data.updatedById = userId
          }
          return query(args)
        },
        async deleteMany({ args, query }: any) {
          // Convert hard delete many to soft delete many
          return query({
            operation: 'updateMany',
            args: {
              where: { ...args.where, deletedAt: null },
              data: { deletedAt: new Date(), deletedById: userId },
            },
          })
        },
      },
    },
  })
}

export default prisma