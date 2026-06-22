import { NextResponse } from 'next/server';
import { authenticator } from 'otplib';
import bcrypt from 'bcryptjs';
import prisma from '@/lib/db';
import { decrypt } from '@/lib/encryption';
import { createAuditLog } from '@/lib/audit-log';
import { withRateLimit } from '@/lib/middleware-api';

export const dynamic = 'force-dynamic';

export const POST = withRateLimit(
  async (req, ctx, _params) => {
    try {
      const { password, token } = await req.json();

      const user = await prisma.user.findUnique({ where: { id: ctx.user.id } });
      if (!user) {
        return NextResponse.json({ error: 'Usuario no encontrado' }, { status: 404 });
      }

      if (!user.mfaEnabled) {
        return NextResponse.json({ error: 'MFA no está habilitado' }, { status: 400 });
      }

      if (!password || !user.password) {
        return NextResponse.json({ error: 'Contraseña requerida' }, { status: 400 });
      }

      const passwordValid = await bcrypt.compare(password, user.password);
      if (!passwordValid) {
        return NextResponse.json({ error: 'Contraseña incorrecta' }, { status: 400 });
      }

      if (user.mfaSecret && token) {
        const secret = decrypt(user.mfaSecret);
        const valid = authenticator.verify({ token: String(token).replace(/\s/g, ''), secret });
        if (!valid) {
          return NextResponse.json({ error: 'Código TOTP inválido' }, { status: 400 });
        }
      }

      await prisma.user.update({
        where: { id: user.id },
        data: { mfaEnabled: false, mfaSecret: null },
      });

      await createAuditLog({
        companyId: user.companyId,
        userId: user.id,
        action: 'disable',
        entity: 'mfa',
        entityId: user.id,
        ipAddress: ctx.ip,
        userAgent: ctx.userAgent,
      });

      return NextResponse.json({ success: true, message: 'MFA deshabilitado' });
    } catch (error) {
      console.error('Error MFA disable:', error);
      return NextResponse.json({ error: 'Error al deshabilitar MFA' }, { status: 500 });
    }
  },
  { rateLimit: { limit: 10, windowMs: 60_000, keyPrefix: 'mfa-disable' } },
);
