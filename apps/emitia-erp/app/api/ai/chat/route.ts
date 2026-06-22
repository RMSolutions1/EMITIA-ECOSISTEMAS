import { NextResponse } from 'next/server';
import prisma from '@/lib/db';
import { aiChatStream } from '@/lib/ai-provider';
import { withTenant } from '@/lib/middleware-api';

export const dynamic = 'force-dynamic';

const SYSTEM_PROMPT = `Sos el asistente de negocios de EMITIA ERP. Respondés en español argentino.
Tenés acceso al contexto operativo de la empresa del usuario (ventas, stock, clientes, contabilidad).
Sé conciso, práctico y orientado a decisiones. Si no tenés un dato exacto, decilo claramente.
No inventes cifras: usá solo la información del contexto provisto.`;

async function buildBusinessContext(companyId: string): Promise<string> {
  const [company, invoiceStats, productStats, customerCount, openProspects] = await Promise.all([
    prisma.company.findUnique({
      where: { id: companyId },
      select: { name: true, plan: true, cuit: true },
    }),
    prisma.invoice.aggregate({
      where: { companyId, status: 'emitida' },
      _count: { id: true },
      _sum: { total: true },
    }),
    prisma.product.aggregate({
      where: { companyId, active: true },
      _count: { id: true },
      _sum: { stock: true },
    }),
    prisma.customer.count({ where: { companyId } }),
    prisma.prospect.count({ where: { companyId, status: 'open' } }),
  ]);

  return JSON.stringify(
    {
      empresa: company,
      facturasEmitidas: invoiceStats._count.id,
      facturacionTotal: invoiceStats._sum.total || 0,
      productosActivos: productStats._count.id,
      unidadesStock: productStats._sum.stock || 0,
      clientes: customerCount,
      prospectosAbiertos: openProspects,
    },
    null,
    2,
  );
}

export const POST = withTenant(
  async (req, ctx, _params) => {
    try {
      if (!ctx.companyId) {
        return NextResponse.json({ error: 'Sin empresa' }, { status: 403 });
      }

      const body = await req.json();
      const { messages, conversationId, title } = body;

      if (!messages || !Array.isArray(messages)) {
        return NextResponse.json({ error: 'messages requerido (array)' }, { status: 400 });
      }

      const businessContext = await buildBusinessContext(ctx.companyId);

      let conversation = conversationId
        ? await prisma.aiConversation.findFirst({
            where: { id: conversationId, companyId: ctx.companyId },
          })
        : null;

      if (!conversation) {
        conversation = await prisma.aiConversation.create({
          data: {
            companyId: ctx.companyId,
            userId: ctx.user.id,
            title: title || 'Consulta de negocio',
            context: { generatedAt: new Date().toISOString() },
          },
        });
      }

      const lastUserMessage = [...messages].reverse().find((m: { role: string }) => m.role === 'user');
      if (lastUserMessage?.content) {
        await prisma.aiMessage.create({
          data: {
            conversationId: conversation.id,
            role: 'user',
            content:
              typeof lastUserMessage.content === 'string'
                ? lastUserMessage.content
                : JSON.stringify(lastUserMessage.content),
          },
        });
      }

      const ragMessages = [
        {
          role: 'system' as const,
          content: `${SYSTEM_PROMPT}\n\nContexto de la empresa:\n${businessContext}`,
        },
        ...messages,
      ];

      let stream: ReadableStream;
      let provider: string;

      try {
        const result = await aiChatStream({
          messages: ragMessages,
          max_tokens: 3000,
          temperature: 0.3,
          stream: true,
        });
        stream = result.stream;
        provider = result.provider;
      } catch (error: unknown) {
        const message = error instanceof Error ? error.message : 'Error de IA';
        return NextResponse.json({ error: message }, { status: 502 });
      }

      const reader = stream.getReader();
      const decoder = new TextDecoder();
      let assistantContent = '';

      const wrappedStream = new ReadableStream({
        async start(controller) {
          controller.enqueue(
            new TextEncoder().encode(
              JSON.stringify({ conversationId: conversation!.id, provider }) + '\n',
            ),
          );

          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            const chunk = typeof value === 'string' ? value : decoder.decode(value, { stream: true });
            assistantContent += chunk;
            controller.enqueue(new TextEncoder().encode(chunk));
          }

          await prisma.aiMessage.create({
            data: {
              conversationId: conversation!.id,
              role: 'assistant',
              content: assistantContent,
            },
          });

          controller.close();
        },
      });

      return new Response(wrappedStream, {
        headers: {
          'Content-Type': 'text/plain; charset=utf-8',
          'Cache-Control': 'no-cache',
          Connection: 'keep-alive',
          'X-Conversation-Id': conversation.id,
          'X-AI-Provider': provider,
        },
      });
    } catch (error) {
      console.error('Error AI chat:', error);
      return NextResponse.json({ error: 'Error interno' }, { status: 500 });
    }
  },
  { planResource: 'ai', rateLimit: { limit: 30, windowMs: 60_000, keyPrefix: 'ai-chat' } },
);

export const GET = withTenant(
  async (req, ctx, _params) => {
    try {
      if (!ctx.companyId) {
        return NextResponse.json({ error: 'Sin empresa' }, { status: 403 });
      }

      const { searchParams } = new URL(req.url);
      const conversationId = searchParams.get('conversationId');

      if (conversationId) {
        const conversation = await prisma.aiConversation.findFirst({
          where: { id: conversationId, companyId: ctx.companyId },
          include: { messages: { orderBy: { createdAt: 'asc' } } },
        });

        if (!conversation) {
          return NextResponse.json({ error: 'Conversación no encontrada' }, { status: 404 });
        }

        return NextResponse.json(conversation);
      }

      const conversations = await prisma.aiConversation.findMany({
        where: { companyId: ctx.companyId, userId: ctx.user.id },
        orderBy: { updatedAt: 'desc' },
        take: 20,
        include: { _count: { select: { messages: true } } },
      });

      return NextResponse.json(conversations);
    } catch (error) {
      console.error('Error AI chat GET:', error);
      return NextResponse.json({ error: 'Error interno' }, { status: 500 });
    }
  },
  { planResource: 'ai' },
);
