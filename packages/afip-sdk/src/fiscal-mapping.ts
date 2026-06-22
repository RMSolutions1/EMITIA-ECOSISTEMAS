export const AFIP_CODES = {
  FACTURA_A: '001',
  NOTA_DEBITO_A: '002',
  NOTA_CREDITO_A: '003',
  FACTURA_B: '006',
  NOTA_DEBITO_B: '007',
  NOTA_CREDITO_B: '008',
  RECIBO_B: '009',
  FACTURA_C: '011',
  NOTA_DEBITO_C: '012',
  NOTA_CREDITO_C: '013',
  RECIBO_C: '015',
  FACTURA_E: '019',
  NOTA_DEBITO_E: '020',
  NOTA_CREDITO_E: '021',
  FACTURA_T: '022',
  FACTURA_A_RETENCION: '051',
  NOTA_DEBITO_A_RETENCION: '052',
  NOTA_CREDITO_A_RETENCION: '053',
  FCE_FACTURA_A: '201',
  FCE_NOTA_DEBITO_A: '202',
  FCE_NOTA_CREDITO_A: '203',
  FCE_FACTURA_B: '206',
  FCE_NOTA_DEBITO_B: '207',
  FCE_NOTA_CREDITO_B: '208',
  FCE_FACTURA_C: '211',
  FCE_NOTA_DEBITO_C: '212',
  FCE_NOTA_CREDITO_C: '213',
} as const;

export const COMPROBANTE_METADATA: Record<string, {
  name: string; type: string; letter: string; description: string;
  requiresCUIT: boolean; isRetention?: boolean; isFCE?: boolean; isMiPyME?: boolean;
}> = {
  '001': { name: 'Factura Electrónica A', type: 'factura', letter: 'A', description: 'R.I. a R.I. o Monotributista', requiresCUIT: true },
  '006': { name: 'Factura Electrónica B', type: 'factura', letter: 'B', description: 'R.I. a Consumidor Final', requiresCUIT: false },
  '011': { name: 'Factura Electrónica C', type: 'factura', letter: 'C', description: 'Monotributista', requiresCUIT: false },
  '019': { name: 'Factura de Exportación E', type: 'factura', letter: 'E', description: 'Exportación', requiresCUIT: true },
  '051': { name: 'Factura A (Retención)', type: 'factura', letter: 'A', isRetention: true, description: 'Operación sujeta a retención', requiresCUIT: true },
  '201': { name: 'FCE MiPyME Factura A', type: 'factura', letter: 'FCE-A', isFCE: true, isMiPyME: true, description: 'FCE MiPyME A', requiresCUIT: true },
};

export type DocumentTypeKind = 'factura' | 'nota_debito' | 'nota_credito' | 'recibo' | 'nota_venta';

export interface DetermineDocumentOptions {
  isFCE?: boolean;
  isExport?: boolean;
  isTourist?: boolean;
  hasRetention?: boolean;
}

export function determineDocumentType(
  emisorCondition: string,
  receptorCondition: string,
  docType: DocumentTypeKind = 'factura',
  options: DetermineDocumentOptions = {}
): string {
  const { isFCE, isExport, isTourist, hasRetention } = options;

  if (isExport) {
    if (docType === 'nota_debito') return AFIP_CODES.NOTA_DEBITO_E;
    if (docType === 'nota_credito') return AFIP_CODES.NOTA_CREDITO_E;
    return AFIP_CODES.FACTURA_E;
  }
  if (isTourist) return AFIP_CODES.FACTURA_T;

  if (isFCE) {
    if (emisorCondition === 'monotributista' || emisorCondition === 'exento') {
      if (docType === 'nota_debito') return AFIP_CODES.FCE_NOTA_DEBITO_C;
      if (docType === 'nota_credito') return AFIP_CODES.FCE_NOTA_CREDITO_C;
      return AFIP_CODES.FCE_FACTURA_C;
    }
    if (receptorCondition === 'responsable_inscripto' || receptorCondition === 'monotributista') {
      if (docType === 'nota_debito') return AFIP_CODES.FCE_NOTA_DEBITO_A;
      if (docType === 'nota_credito') return AFIP_CODES.FCE_NOTA_CREDITO_A;
      return AFIP_CODES.FCE_FACTURA_A;
    }
    if (docType === 'nota_debito') return AFIP_CODES.FCE_NOTA_DEBITO_B;
    if (docType === 'nota_credito') return AFIP_CODES.FCE_NOTA_CREDITO_B;
    return AFIP_CODES.FCE_FACTURA_B;
  }

  if (emisorCondition === 'monotributista' || emisorCondition === 'exento') {
    if (docType === 'nota_debito') return AFIP_CODES.NOTA_DEBITO_C;
    if (docType === 'nota_credito') return AFIP_CODES.NOTA_CREDITO_C;
    if (docType === 'recibo') return AFIP_CODES.RECIBO_C;
    return AFIP_CODES.FACTURA_C;
  }

  if (emisorCondition === 'responsable_inscripto') {
    if (receptorCondition === 'responsable_inscripto' || receptorCondition === 'monotributista') {
      if (hasRetention) {
        if (docType === 'nota_debito') return AFIP_CODES.NOTA_DEBITO_A_RETENCION;
        if (docType === 'nota_credito') return AFIP_CODES.NOTA_CREDITO_A_RETENCION;
        return AFIP_CODES.FACTURA_A_RETENCION;
      }
      if (docType === 'nota_debito') return AFIP_CODES.NOTA_DEBITO_A;
      if (docType === 'nota_credito') return AFIP_CODES.NOTA_CREDITO_A;
      return AFIP_CODES.FACTURA_A;
    }
    if (docType === 'nota_debito') return AFIP_CODES.NOTA_DEBITO_B;
    if (docType === 'nota_credito') return AFIP_CODES.NOTA_CREDITO_B;
    if (docType === 'recibo') return AFIP_CODES.RECIBO_B;
  }

  return AFIP_CODES.FACTURA_B;
}

export function getDocumentLetter(documentCode: string): string {
  const meta = COMPROBANTE_METADATA[documentCode];
  if (!meta) {
    const n = parseInt(documentCode, 10);
    if ([1, 2, 3, 51, 52, 53, 201, 202, 203].includes(n)) return 'A';
    if ([6, 7, 8, 9, 206, 207, 208].includes(n)) return 'B';
    if ([11, 12, 13, 15, 211, 212, 213].includes(n)) return 'C';
    if ([19, 20, 21].includes(n)) return 'E';
    if (n === 22) return 'T';
    return 'B';
  }
  return meta.letter.startsWith('FCE-') ? `${meta.letter.substring(4)} (FCE)` : meta.letter;
}

function normalizeTaxCondition(condition?: string): string {
  if (!condition) return 'consumidor_final';
  const c = condition.toLowerCase().trim();
  if (c === 'monotributo') return 'monotributista';
  if (c === 'no_responsable') return 'no_categorizado';
  return c;
}

export function getCondicionIVAReceptorId(taxCondition?: string): number {
  switch (normalizeTaxCondition(taxCondition)) {
    case 'responsable_inscripto': return 1;
    case 'exento': return 4;
    case 'monotributista': return 6;
    case 'no_categorizado':
    case 'sujeto_no_categorizado': return 7;
    case 'proveedor_exterior': return 8;
    case 'cliente_exterior': return 9;
    case 'iva_liberado': return 10;
    case 'monotributista_social': return 13;
    case 'iva_no_alcanzado': return 15;
    case 'consumidor_final':
    default: return 5;
  }
}

export function validateCAECompatibility(input: {
  documentCode: string;
  emisorCondition?: string;
  receptorCondition?: string;
  customerDocument?: string;
}): { ok: boolean; error?: string; suggestedDocumentCode?: string; suggestedDocumentName?: string } {
  const code = String(input.documentCode).padStart(3, '0');
  const emisor = normalizeTaxCondition(input.emisorCondition || 'responsable_inscripto');
  const receptor = normalizeTaxCondition(input.receptorCondition || 'consumidor_final');
  const letter = getDocumentLetter(code).charAt(0);
  const suggestedCode = determineDocumentType(emisor, receptor, 'factura');
  const suggestedLetter = getDocumentLetter(suggestedCode).charAt(0);

  if (letter === 'B' && (receptor === 'responsable_inscripto' || receptor === 'monotributista')) {
    return {
      ok: false,
      error: `Factura B no es válida para cliente ${receptor}. Debe emitir Factura ${suggestedLetter}.`,
      suggestedDocumentCode: suggestedCode,
      suggestedDocumentName: `Factura ${suggestedLetter}`,
    };
  }

  if (letter === 'A' && receptor === 'consumidor_final' && !input.customerDocument) {
    return {
      ok: false,
      error: 'Factura A requiere CUIT/CUIL del cliente.',
      suggestedDocumentCode: '006',
      suggestedDocumentName: 'Factura B',
    };
  }

  if (letter === 'C' && emisor === 'responsable_inscripto') {
    return {
      ok: false,
      error: 'Un Responsable Inscripto no puede emitir Factura C.',
      suggestedDocumentCode: suggestedCode,
      suggestedDocumentName: `Factura ${suggestedLetter}`,
    };
  }

  return { ok: true };
}

export function formatAfipErrors(
  errores?: { code: string; msg: string }[],
  observaciones?: { code: string; msg: string }[]
): string {
  const parts: string[] = [];
  for (const e of errores || []) parts.push(`[${e.code}] ${e.msg}`);
  for (const o of observaciones || []) parts.push(`[Obs. ${o.code}] ${o.msg}`);
  return parts.join(' · ') || 'AFIP rechazó la solicitud de CAE';
}

export function isRetentionDocument(documentCode: string): boolean {
  return ['051', '052', '053'].includes(String(documentCode).padStart(3, '0'));
}
