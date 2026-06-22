import { NextResponse } from 'next/server';
import { authenticator } from 'otplib';
import QRCode from 'qrcode';
import prisma from '@/lib/db';
import { encrypt } from '@/lib/encryption';
import { withRateLimit } from '@/lib/middleware-api';

export const dynamic = 'force-dynamic';

export const POST = withRateLimit(
  async (_req, ctx) => {
    try {
      const user = await prisma.user.findUnique({ where: { id: ctx.user.id } });
      if (!user) {
        return NextResponse.json({ error: 'Usuario no encontrado' }, { status: 404 });
      }

      if (user.mfaEnabled) {
        return NextResponse.json({ error: 'MFA ya está habilitado' }, { status: 400 });
      }

      const secret = authenticator.generateSecret();
      const otpauth = authenticator.keyuri(user.email, 'EMITIA ERP', secret);
      const qrDataUrl = await QRCode.toDataURL(otpauth);

      await prisma.user.update({
        where: { id: user.id },
        data: { mfaSecret: encrypt(secret), mfaEnabled: false },
      });

      return NextResponse.json({
        secret,
        otpauth,
        qrDataUrl,
        message: 'Escaneá el QR con tu app de autenticación y verificá con /api/auth/mfa/verify',
      });
    } catch (error) {
      console.error('Error MFA setup:', error);
      return NextResponse.json({ error: 'Error al configurar MFA' }, { status: 500 });
    }
  },
  { rateLimit: { limit: 10, windowMs: 60_000, keyPrefix: 'mfa-setup' } },
);
