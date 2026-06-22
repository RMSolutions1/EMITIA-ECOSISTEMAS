export interface ChartAccountSeed {
  code: string;
  name: string;
  type: 'asset' | 'liability' | 'equity' | 'income' | 'expense';
  parentCode?: string;
}

export const DEFAULT_CHART_ACCOUNTS: ChartAccountSeed[] = [
  { code: '1', name: 'Activo', type: 'asset' },
  { code: '1.1', name: 'Activo Corriente', type: 'asset', parentCode: '1' },
  { code: '1.1.01', name: 'Caja', type: 'asset', parentCode: '1.1' },
  { code: '1.1.02', name: 'Bancos', type: 'asset', parentCode: '1.1' },
  { code: '1.1.03', name: 'Cuentas a Cobrar', type: 'asset', parentCode: '1.1' },
  { code: '1.1.04', name: 'IVA Crédito Fiscal', type: 'asset', parentCode: '1.1' },
  { code: '1.1.05', name: 'Mercaderías', type: 'asset', parentCode: '1.1' },
  { code: '1.2', name: 'Activo No Corriente', type: 'asset', parentCode: '1' },
  { code: '1.2.01', name: 'Bienes de Uso', type: 'asset', parentCode: '1.2' },
  { code: '2', name: 'Pasivo', type: 'liability' },
  { code: '2.1', name: 'Pasivo Corriente', type: 'liability', parentCode: '2' },
  { code: '2.1.01', name: 'Proveedores', type: 'liability', parentCode: '2.1' },
  { code: '2.1.02', name: 'IVA Débito Fiscal', type: 'liability', parentCode: '2.1' },
  { code: '2.1.03', name: 'Sueldos y Jornales a Pagar', type: 'liability', parentCode: '2.1' },
  { code: '2.1.04', name: 'Cargas Sociales a Pagar', type: 'liability', parentCode: '2.1' },
  { code: '3', name: 'Patrimonio Neto', type: 'equity' },
  { code: '3.1', name: 'Capital', type: 'equity', parentCode: '3' },
  { code: '3.2', name: 'Resultados Acumulados', type: 'equity', parentCode: '3' },
  { code: '4', name: 'Ingresos', type: 'income' },
  { code: '4.1', name: 'Ventas', type: 'income', parentCode: '4' },
  { code: '4.1.01', name: 'Ventas de Mercaderías', type: 'income', parentCode: '4.1' },
  { code: '4.1.02', name: 'Ventas de Servicios', type: 'income', parentCode: '4.1' },
  { code: '4.2', name: 'Otros Ingresos', type: 'income', parentCode: '4' },
  { code: '5', name: 'Egresos', type: 'expense' },
  { code: '5.1', name: 'Costo de Ventas', type: 'expense', parentCode: '5' },
  { code: '5.2', name: 'Gastos de Administración', type: 'expense', parentCode: '5' },
  { code: '5.2.01', name: 'Sueldos y Jornales', type: 'expense', parentCode: '5.2' },
  { code: '5.2.02', name: 'Alquileres', type: 'expense', parentCode: '5.2' },
  { code: '5.2.03', name: 'Servicios Públicos', type: 'expense', parentCode: '5.2' },
  { code: '5.3', name: 'Gastos de Comercialización', type: 'expense', parentCode: '5' },
  { code: '5.4', name: 'Impuestos y Tasas', type: 'expense', parentCode: '5' },
];
