import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import { authOptions } from '@/lib/auth';
import prisma from '@/lib/db';
import { rateLimit, type RateLimitResult } from '@/lib/rate-limit';
import { checkPermission, type PermissionCode } from '@/lib/rbac';
import { checkPlanLimit, type PlanLimitResource } from '@/lib/plan-enforcement';

export interface ApiUser {
  id: string;
  email?: string | null;
  name?: string | null;
  role: string;
  companyId?: string | null;
  companyName?: string | null;
  companyPlan?: string;
}

export interface ApiContext {
  req: Request;
  user: ApiUser;
  companyId: string | null;
  isSuperadmin: boolean;
  ip: string | null;
  userAgent: string | null;
}

export interface PortalContext {
  req: Request;
  portalUser: {
    id: string;
    companyId: string;
    email: string;
    type: string;
    customerId: string | null;
    supplierId: string | null;
  };
}

export interface ApiMiddlewareOptions {
  permission?: PermissionCode;
  requireCompany?: boolean;
  rateLimit?: { limit?: number; windowMs?: number; keyPrefix?: string };
  planResource?: PlanLimitResource;
}

type RouteParams = Record<string, string>;
type RouteContext<TParams extends RouteParams = RouteParams> = {
  params: Promise<TParams>;
};

export type ApiHandler<TParams extends RouteParams = RouteParams> = (
  req: Request,
  ctx: ApiContext,
  params: TParams,
) => Promise<Response>;

export type PortalHandler<TParams extends RouteParams = RouteParams> = (
  req: Request,
  ctx: PortalContext,
  params: TParams,
) => Promise<Response>;

function getClientIp(req: Request): string | null {
  return (
    req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    req.headers.get('x-real-ip') ||
    null
  );
}

function rateLimitHeaders(result: RateLimitResult): Record<string, string> {
  return {
    'X-RateLimit-Limit': String(result.limit),
    'X-RateLimit-Remaining': String(result.remaining),
    'X-RateLimit-Reset': String(Math.ceil(result.resetAt / 1000)),
  };
}

export async function buildApiContext(req: Request): Promise<ApiContext | NextResponse> {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
  }

  const user = session.user as ApiUser;
  if (!user.id) {
    return NextResponse.json({ error: 'Sesión inválida' }, { status: 401 });
  }

  return {
    req,
    user,
    companyId: user.companyId ?? null,
    isSuperadmin: user.role === 'superadmin',
    ip: getClientIp(req),
    userAgent: req.headers.get('user-agent'),
  };
}

export async function buildPortalContext(req: Request): Promise<PortalContext | NextResponse> {
  const authHeader = req.headers.get('authorization');
  const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : null;

  if (!token) {
    return NextResponse.json({ error: 'Token de portal requerido' }, { status: 401 });
  }

  const secret = process.env.NEXTAUTH_SECRET;
  if (!secret) {
    return NextResponse.json({ error: 'Configuración de auth incompleta' }, { status: 500 });
  }

  try {
    const payload = jwt.verify(token, secret) as {
      portalUserId: string;
      companyId: string;
      type: string;
    };

    const portalUser = await prisma.portalUser.findUnique({
      where: { id: payload.portalUserId },
    });

    if (!portalUser || portalUser.status !== 'active') {
      return NextResponse.json({ error: 'Usuario de portal inválido' }, { status: 401 });
    }

    if (portalUser.companyId !== payload.companyId) {
      return NextResponse.json({ error: 'Token inválido' }, { status: 401 });
    }

    return {
      req,
      portalUser: {
        id: portalUser.id,
        companyId: portalUser.companyId,
        email: portalUser.email,
        type: portalUser.type,
        customerId: portalUser.customerId,
        supplierId: portalUser.supplierId,
      },
    };
  } catch {
    return NextResponse.json({ error: 'Token de portal inválido' }, { status: 401 });
  }
}

export function tenantWhere(ctx: ApiContext, companyIdParam?: string | null) {
  if (ctx.isSuperadmin && companyIdParam) {
    return { companyId: companyIdParam };
  }
  if (ctx.companyId) {
    return { companyId: ctx.companyId };
  }
  return null;
}

export async function assertTenantAccess(
  ctx: ApiContext,
  entityCompanyId: string | null | undefined,
): Promise<NextResponse | null> {
  if (ctx.isSuperadmin) return null;
  if (!ctx.companyId) {
    return NextResponse.json({ error: 'Usuario sin empresa asignada' }, { status: 403 });
  }
  if (entityCompanyId !== ctx.companyId) {
    return NextResponse.json({ error: 'No autorizado' }, { status: 403 });
  }
  return null;
}

export async function applyRateLimit(
  req: Request,
  ctx: ApiContext,
  options?: ApiMiddlewareOptions['rateLimit'],
): Promise<NextResponse | RateLimitResult> {
  const limit = options?.limit ?? 120;
  const windowMs = options?.windowMs ?? 60_000;
  const prefix = options?.keyPrefix ?? 'api';
  const key = `${prefix}:${ctx.user.id}:${new URL(req.url).pathname}`;
  const result = await rateLimit(key, limit, windowMs);

  if (!result.success) {
    return NextResponse.json(
      { error: 'Demasiadas solicitudes. Intentá de nuevo más tarde.' },
      { status: 429, headers: rateLimitHeaders(result) },
    );
  }

  return result;
}

async function runAuthPipeline<TParams extends RouteParams>(
  req: Request,
  routeCtx: RouteContext<TParams> | undefined,
  handler: ApiHandler<TParams>,
  options: ApiMiddlewareOptions,
): Promise<Response> {
  const ctxOrError = await buildApiContext(req);
  if (ctxOrError instanceof NextResponse) return ctxOrError;

  if (options.requireCompany !== false && !ctxOrError.isSuperadmin && !ctxOrError.companyId) {
    return NextResponse.json({ error: 'Usuario sin empresa asignada' }, { status: 403 });
  }

  if (options.permission) {
    const perm = await checkPermission(
      ctxOrError.user.role,
      options.permission,
      ctxOrError.companyId,
    );
    if (!perm.allowed) {
      return NextResponse.json({ error: perm.reason || 'Sin permisos' }, { status: 403 });
    }
  }

  if (options.planResource && ctxOrError.companyId) {
    const plan = ctxOrError.user.companyPlan || 'free';
    const check = await checkPlanLimit(plan, options.planResource);
    if (!check.allowed) {
      return NextResponse.json({ error: check.message || 'Límite de plan alcanzado' }, { status: 403 });
    }
  }

  const rl = await applyRateLimit(req, ctxOrError, options.rateLimit);
  if (rl instanceof NextResponse) return rl;

  const params = routeCtx ? await routeCtx.params : ({} as TParams);
  const response = await handler(req, ctxOrError, params);

  if (rl && response.headers) {
    Object.entries(rateLimitHeaders(rl)).forEach(([k, v]) => response.headers.set(k, v));
  }

  return response;
}

export function withAuth<TParams extends RouteParams = RouteParams>(
  handler: ApiHandler<TParams>,
  options: ApiMiddlewareOptions = {},
) {
  return async (req: Request, routeCtx: RouteContext<TParams>) =>
    runAuthPipeline(req, routeCtx, handler, options);
}

export function withRateLimit<TParams extends RouteParams = RouteParams>(
  handler: ApiHandler<TParams>,
  options: ApiMiddlewareOptions = {},
) {
  return withAuth(handler, options);
}

export function withTenant<TParams extends RouteParams = RouteParams>(
  handler: ApiHandler<TParams>,
  options: ApiMiddlewareOptions = {},
) {
  return withAuth(handler, { requireCompany: true, ...options });
}

export function withPortalAuth<TParams extends RouteParams = RouteParams>(
  handler: PortalHandler<TParams>,
) {
  return async (req: Request, routeCtx: RouteContext<TParams>) => {
    const ctxOrError = await buildPortalContext(req);
    if (ctxOrError instanceof NextResponse) return ctxOrError;

    const params = await routeCtx.params;

    return handler(req, ctxOrError, params);
  };
}

export async function authenticatePortalUser(
  companyId: string,
  email: string,
  password: string,
): Promise<{ token: string; portalUser: PortalContext['portalUser'] } | null> {
  const portalUser = await prisma.portalUser.findUnique({
    where: { companyId_email: { companyId, email: email.toLowerCase().trim() } },
  });

  if (!portalUser || portalUser.status !== 'active') return null;

  const valid = await bcrypt.compare(password, portalUser.password);
  if (!valid) return null;

  const secret = process.env.NEXTAUTH_SECRET;
  if (!secret) return null;

  const token = jwt.sign(
    { portalUserId: portalUser.id, companyId: portalUser.companyId, type: portalUser.type },
    secret,
    { expiresIn: '7d' },
  );

  await prisma.portalUser.update({
    where: { id: portalUser.id },
    data: { lastLoginAt: new Date() },
  });

  return {
    token,
    portalUser: {
      id: portalUser.id,
      companyId: portalUser.companyId,
      email: portalUser.email,
      type: portalUser.type,
      customerId: portalUser.customerId,
      supplierId: portalUser.supplierId,
    },
  };
}
