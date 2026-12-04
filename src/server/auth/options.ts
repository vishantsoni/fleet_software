import { NextAuthOptions } from 'next-auth'
import CredentialsProvider from 'next-auth/providers/credentials'
import bcryptjs from 'bcryptjs'
import prisma from '@/lib/prisma'

export const authOptions: NextAuthOptions = {
  providers: [
    CredentialsProvider({
      name: 'Credentials',
      credentials: {
        email: { label: 'Email', type: 'email' },
        password: { label: 'Password', type: 'password' }
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) {
          return null
        }

        const user = await prisma.user.findUnique({
          where: { email: credentials.email },
          include: { assignedRole: true },
        })

        if (!user || !user.isActive) {
          return null
        }

        const isPasswordValid = await bcryptjs.compare(
          credentials.password,
          user.passwordHash
        )

        if (!isPasswordValid) {
          return null
        }

        return {
          id: user.id,
          email: user.email,
          name: user.name,
          role: user.role,
          permissions: user.role === 'ADMIN'
            ? ['*']
            : Array.isArray(user.assignedRole?.permissions)
              ? (user.assignedRole.permissions as string[])
              : [],
        }
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.role = user.role
        token.id = user.id
        token.permissions = user.permissions
        return token
      }

      const currentUser = await prisma.user.findUnique({
        where: { id: token.id },
        include: { assignedRole: true },
      })

      if (!currentUser || !currentUser.isActive) {
        token.permissions = []
        return token
      }

      token.role = currentUser.role
      token.permissions = currentUser.role === 'ADMIN'
        ? ['*']
        : Array.isArray(currentUser.assignedRole?.permissions)
          ? (currentUser.assignedRole.permissions as string[])
          : []

      return token
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.role = token.role
        session.user.id = token.id
        session.user.permissions = token.permissions
      }
      return session
    },
  },
  pages: {
    signIn: '/login',
  },
  session: {
    strategy: 'jwt',
  },
  secret: process.env.NEXTAUTH_SECRET,
}
