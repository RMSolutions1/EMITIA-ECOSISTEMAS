import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';
import { DEFAULT_CHART_ACCOUNTS } from '../lib/chart-accounts-default';

const prisma = new PrismaClient();

async function main() {
  console.log('[seed] Iniciando seed seguro de EMITIA ERP...');

  const demoCompany = await prisma.company.upsert({
    where: { cuit: '20123456789' },
    update: { afipEnvironment: 'production' },
    create: {
      name: 'Demo EMITIA',
      legalName: 'Demo EMITIA SRL',
      cuit: '20123456789',
      condicionIva: 'responsable_inscripto',
      address: 'Av. Demo 123',
      city: 'Buenos Aires',
      province: 'CABA',
      email: 'demo@emitia.com.ar',
      plan: 'gestion',
      defaultPOS: 1,
      nextInvoiceNum: 1,
      afipEnvironment: 'production',
    },
  });

  const passwordHash = await bcrypt.hash('demo1234', 12);
  await prisma.user.upsert({
    where: { email: 'demo@emitia.com.ar' },
    update: {},
    create: {
      email: 'demo@emitia.com.ar',
      name: 'Usuario Demo',
      password: passwordHash,
      role: 'company_admin',
      companyId: demoCompany.id,
      status: 'active',
    },
  });

  const existingAccounts = await prisma.chartAccount.count({ where: { companyId: demoCompany.id } });
  if (existingAccounts === 0) {
    await prisma.chartAccount.createMany({
      data: DEFAULT_CHART_ACCOUNTS.map((account) => ({
        companyId: demoCompany.id,
        code: account.code,
        name: account.name,
        type: account.type,
        parentCode: account.parentCode,
      })),
    });
  }

  const categoryCount = await prisma.category.count({ where: { companyId: demoCompany.id } });
  if (categoryCount === 0) {
    const category = await prisma.category.create({
      data: {
        companyId: demoCompany.id,
        name: 'General',
        description: 'Categoría demo',
      },
    });

    await prisma.product.create({
      data: {
        companyId: demoCompany.id,
        categoryId: category.id,
        name: 'Producto Demo',
        sku: 'DEMO-001',
        price: 1000,
        cost: 600,
        stock: 50,
        minStock: 5,
      },
    });
  }

  console.log('[seed] Empresa demo:', demoCompany.id);
  console.log('[seed] Usuario demo: demo@emitia.com.ar / demo1234');
}

main()
  .catch((err) => {
    console.error('[seed] Error:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
