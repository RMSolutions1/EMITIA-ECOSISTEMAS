import { NextResponse } from 'next/server';
import { authenticator } from 'otplib';
import prisma from '@/lib/db';
import { decrypt } from '@/lib/encryption';
import { createAuditLog } from '@/lib/audit-log';
import { withRateLimit } from '@/lib/middleware-api';

export const dynamic = 'force-dynamic';

export const POST = withRateLimit(
  async (req, ctx, _params) => {
    try {
      const { token } = await req.json();
      if (!token || String(token).length < 6) {
        return NextResponse.json({ error: 'Código TOTP requerido' }, { status: 400 });
      }

      const user = await prisma.user.findUnique({ where: { id: ctx.user.id } });
      if (!user?.mfaSecret) {
        return NextResponse.json({ error: 'Primero configurá MFA con /api/auth/mfa/setup' }, { status: 400 });
      }

      const secret = decrypt(user.mfaSecret);
      const valid = authenticator.verify({ token: String(token).replace(/\s/g, ''), secret });

      if (!valid) {
        return NextResponse.json({ error: 'Código inválido' }, { status: 400 });
      }

      await prisma.user.update({
        where: { id: user.id },
        data: { mfaEnabled: true },
      });

      await createAuditLog({
        companyId: user.companyId,
        userId: user.id,
        action: 'enable',
        entity: 'mfa',
        entityId: user.id,
        ipAddress: ctx.ip,
        userAgent: ctx.userAgent,
      });

      return NextResponse.json({ success: true, message: 'MFA habilitado correctamente' });
    } catch (error) {
      console.error('Error MFA verify:', error);
      return NextResponse.json({ error: 'Error al verificar MFA' }, { status: 500 });
    }
  },
  { rateLimit: { limit: 20, windowMs: 60_000, keyPrefix: 'mfa-verify' } },
);
