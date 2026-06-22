import type { NextAuthOptions } from 'next-auth';
import CredentialsProvider from 'next-auth/providers/credentials';
import { PrismaAdapter } from '@next-auth/prisma-adapter';
import bcrypt from 'bcryptjs';
import prisma from '@/lib/db';

export const authOptions: NextAuthOptions = {
  adapter: PrismaAdapter(prisma),
  providers: [
    CredentialsProvider({
      name: 'Credentials',
      credentials: {
        email: { label: 'Email', type: 'email' },
        password: { label: 'Contraseña', type: 'password' },
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) {
          throw new Error('Credenciales inválidas');
        }

        let user;
        try {
          user = await prisma.user.findUnique({
            where: { email: credentials.email.toLowerCase().trim() },
            include: { company: true },
          });
        } catch (err) {
          const msg = err instanceof Error ? err.message : '';
          if (msg.includes('Timed out') || msg.includes('connection pool') || msg.includes("Can't reach")) {
            throw new Error('DB_CONNECTION_ERROR');
          }
          throw err;
        }

        if (!user?.password) throw new Error('Usuario no encontrado');
        if (user.status === 'blocked') throw new Error('Usuario bloqueado. Contacte al administrador.');
        if (user.status === 'inactive') throw new Error('Usuario inactivo. Contacte al administrador.');

        if (user.mfaEnabled && user.mfaSecret) {
          const mfaToken = credentials.password.includes(':') ? credentials.password.split(':').pop() : null;
          if (!mfaToken) throw new Error('MFA_REQUIRED');
        }

        const passwordToCheck = credentials.password.includes(':')
          ? credentials.password.split(':')[0]
          : credentials.password;

        const valid = await bcrypt.compare(passwordToCheck, user.password);
        if (!valid) throw new Error('Contraseña incorrecta');

        if (user.companyId && user.company) {
          if (user.company.status === 'blocked') throw new Error('Empresa bloqueada. Contacte al administrador.');
          if (user.company.status === 'suspended') throw new Error('Empresa suspendida. Contacte al administrador.');
        }

        await prisma.user.update({
          where: { id: user.id },
          data: { lastLoginAt: new Date() },
        });

        return {
          id: user.id,
          email: user.email,
          name: user.name,
          role: user.role,
          companyId: user.companyId,
          companyName: user.company?.name ?? null,
          companyPlan: user.company?.plan ?? 'free',
        };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.role = (user as any).role;
        token.companyId = (user as any).companyId;
        token.companyName = (user as any).companyName;
        token.companyPlan = (user as any).companyPlan;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        (session.user as any).id = token.id;
        (session.user as any).role = token.role;
        (session.user as any).companyId = token.companyId;
        (session.user as any).companyName = token.companyName;
        (session.user as any).companyPlan = token.companyPlan;
      }
      return session;
    },
  },
  session: { strategy: 'jwt' },
  pages: {
    signIn: '/login',
    signOut: '/cerrar-sesion',
  },
  secret: process.env.NEXTAUTH_SECRET,
};
