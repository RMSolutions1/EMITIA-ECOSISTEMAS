import {
  getPersona,
  getPersonaFallback,
  determineTaxCondition,
  buildPersonaName,
  PROVINCIAS_MAP,
  type PersonaPadron,
} from './ws-padron';

export interface CustomerEnrichmentInput {
  id?: string | null;
  name?: string;
  document?: string;
  documentType?: string;
  email?: string | null;
  phone?: string | null;
  address?: string | null;
  city?: string | null;
  province?: string | null;
  taxCondition?: string;
}

export function customerNeedsAfipEnrichment(customer: CustomerEnrichmentInput): boolean {
  const missingAddress = !customer.address?.trim();
  const genericTax =
    !customer.taxCondition ||
    customer.taxCondition === 'consumidor_final' ||
    customer.taxCondition === 'no_responsable';
  return missingAddress || genericTax;
}

export function mapPadronToCustomerFields(
  persona: PersonaPadron | Partial<PersonaPadron>,
  documentType: string,
  cleanDoc: string,
): Omit<CustomerEnrichmentInput, 'id' | 'email' | 'phone'> {
  const name = buildPersonaName(persona as PersonaPadron);
  const taxCondition = determineTaxCondition(
    persona.impuestos || [],
    persona.tipoPersona || 'FISICA',
    cleanDoc,
  );
  const address = persona.domicilioFiscal?.direccion || '';
  const city = persona.domicilioFiscal?.localidad || '';
  const province =
    persona.domicilioFiscal?.descripcionProvincia ||
    (persona.domicilioFiscal?.idProvincia !== undefined
      ? PROVINCIAS_MAP[persona.domicilioFiscal.idProvincia] || ''
      : '');

  return {
    name: name || `CUIT ${cleanDoc}`,
    document: cleanDoc,
    documentType,
    address: address || null,
    city: city || null,
    province: province || null,
    taxCondition,
  };
}

export function mergeCustomerWithPersona(
  customer: CustomerEnrichmentInput,
  persona: PersonaPadron | Partial<PersonaPadron>,
  documentType: string,
): CustomerEnrichmentInput {
  const cleanDoc = (customer.document || '').replace(/[-\s.]/g, '');
  const mapped = mapPadronToCustomerFields(persona, documentType, cleanDoc);
  return {
    ...customer,
    name: mapped.name || customer.name,
    address: mapped.address || customer.address,
    city: mapped.city || customer.city,
    province: mapped.province || customer.province,
    taxCondition: mapped.taxCondition || customer.taxCondition,
    documentType: mapped.documentType || customer.documentType,
  };
}

export function enrichCustomerFromPadron(
  customer: CustomerEnrichmentInput,
  persona: PersonaPadron | Partial<PersonaPadron>,
  documentType: string,
): CustomerEnrichmentInput {
  return mergeCustomerWithPersona(customer, persona, documentType);
}

export async function fetchPersonaFromAfip(
  cleanDoc: string,
  companyCuit?: string,
): Promise<PersonaPadron | Partial<PersonaPadron> | null> {
  try {
    const fromSoap = await getPersona(cleanDoc, companyCuit);
    if (fromSoap) return fromSoap;
  } catch (err) {
    console.warn('[Customer Enrichment] AFIP SOAP error:', (err as Error).message?.substring(0, 120));
  }

  try {
    return await getPersonaFallback(cleanDoc);
  } catch (err) {
    console.warn('[Customer Enrichment] Fallback error:', (err as Error).message?.substring(0, 120));
    return null;
  }
}
