import * as soap from 'soap';
import { getAFIPCredentials, getTicketAcceso } from './wsaa';
import { AFIP_SOAP_OPTIONS } from './soap-options';

const PADRON_URLS = {
  testing: 'https://awshomo.afip.gov.ar/sr-padron/webservices/personaServiceA13?WSDL',
  production: 'https://aws.afip.gov.ar/sr-padron/webservices/personaServiceA13?WSDL',
} as const;

export const PROVINCIAS_MAP: Record<number, string> = {
  0: 'Ciudad Autónoma de Buenos Aires', 1: 'Buenos Aires', 2: 'Catamarca', 3: 'Córdoba',
  4: 'Corrientes', 5: 'Entre Ríos', 6: 'Jujuy', 7: 'Mendoza', 8: 'La Rioja', 9: 'Salta',
  10: 'San Juan', 11: 'San Luis', 12: 'Santa Fe', 13: 'Santiago del Estero', 14: 'Tucumán',
  16: 'Chaco', 17: 'Chubut', 18: 'Formosa', 19: 'Misiones', 20: 'Neuquén', 21: 'La Pampa',
  22: 'Río Negro', 23: 'Santa Cruz', 24: 'Tierra del Fuego',
};

export interface PersonaPadron {
  idPersona: number;
  tipoPersona: string;
  tipoClave: string;
  estadoClave: string;
  nombre?: string;
  apellido?: string;
  razonSocial?: string;
  domicilioFiscal?: {
    direccion?: string;
    localidad?: string;
    codPostal?: string;
    idProvincia?: number;
    descripcionProvincia?: string;
    tipoDomicilio?: string;
  };
  impuestos: number[];
  actividades: { idActividad: number; descripcionActividad: string; periodo: number }[];
}

export async function getPersona(cuit: string, representanteCuit?: string): Promise<PersonaPadron | null> {
  try {
    const { certPem, keyPem, cuit: defaultCuit, environment } = getAFIPCredentials();
    const ticket = await getTicketAcceso('ws_sr_padron_a13', certPem, keyPem, environment);
    const client = await soap.createClientAsync(PADRON_URLS[environment], { wsdl_options: AFIP_SOAP_OPTIONS });
    const cuitRepresentada = representanteCuit || defaultCuit;

    const [result] = await client.getPersonaAsync({
      token: ticket.token,
      sign: ticket.sign,
      cuitRepresentada: parseInt(cuitRepresentada),
      idPersona: parseInt(cuit.replace(/\D/g, '')),
    });

    if (!result?.personaReturn) return null;

    const persona = result.personaReturn.persona || result.personaReturn;
    const dg = persona.datosGenerales;
    if (!dg) return null;

    let domicilioFiscal: PersonaPadron['domicilioFiscal'];
    const dom = dg.domicilio || dg.domicilioFiscal;
    if (dom) {
      const doms = Array.isArray(dom) ? dom : [dom];
      const fiscal = doms.find((d: any) => d.tipoDomicilio === 'FISCAL') || doms[0];
      if (fiscal) {
        const idProv = parseInt(fiscal.idProvincia || '0');
        domicilioFiscal = {
          direccion: fiscal.direccion || fiscal.calle || '',
          localidad: fiscal.localidad || '',
          codPostal: fiscal.codPostal || '',
          idProvincia: idProv,
          descripcionProvincia: fiscal.descripcionProvincia || PROVINCIAS_MAP[idProv] || '',
        };
      }
    }

    let impuestos: number[] = [];
    const regimen = persona.datosRegimenGeneral;
    const mono = persona.datosMonotributo;
    if (regimen?.impuesto) {
      impuestos = (Array.isArray(regimen.impuesto) ? regimen.impuesto : [regimen.impuesto])
        .map((i: any) => parseInt(i.idImpuesto || i)).filter((n: number) => !isNaN(n));
    }
    if (mono) impuestos.push(20);

    const out: PersonaPadron = {
      idPersona: parseInt(cuit.replace(/\D/g, '')),
      tipoPersona: dg.tipoPersona || 'FISICA',
      tipoClave: dg.tipoClave || 'CUIT',
      estadoClave: dg.estadoClave || 'ACTIVO',
      domicilioFiscal,
      impuestos,
      actividades: [],
      razonSocial: dg.razonSocial || '',
    };

    if (dg.tipoPersona !== 'JURIDICA') {
      out.nombre = dg.nombre || '';
      out.apellido = dg.apellido || '';
    }

    return out;
  } catch (err: any) {
    const msg = err?.message || String(err);
    if (msg.includes('No existe persona') || msg.includes('not found')) return null;
    throw err;
  }
}

export function determineTaxCondition(impuestos: number[] | undefined, tipoPersona?: string, cuit?: string): string {
  if (impuestos?.length) {
    if (impuestos.includes(30)) return 'responsable_inscripto';
    if (impuestos.includes(32)) return 'exento';
    if (impuestos.includes(20)) return 'monotributista';
  }
  if (tipoPersona === 'JURIDICA' || ['30', '33', '34'].includes((cuit || '').replace(/\D/g, '').substring(0, 2))) {
    return 'responsable_inscripto';
  }
  return 'consumidor_final';
}

export function buildPersonaName(persona: Partial<PersonaPadron>): string {
  const id = persona.idPersona ?? 0;
  if (persona.tipoPersona === 'JURIDICA') {
    return persona.razonSocial || `CUIT ${id}`;
  }
  return [persona.apellido, persona.nombre].filter(Boolean).join(' ') || persona.razonSocial || `CUIT ${id}`;
}

export async function getPersonaFallback(cuit: string): Promise<Partial<PersonaPadron> | null> {
  try {
    const res = await fetch(`https://www.cuitonline.com/search.php?q=${cuit}`, {
      headers: { Accept: 'text/html', 'User-Agent': 'Mozilla/5.0 (compatible; EMITIA-ERP/1.0)' },
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) return null;

    const html = (await res.text()).replace(/&nbsp;/g, ' ');
    const nameMatch = html.match(/<h2[^>]*class="denominacion"[^>]*>([^<]+)<\/h2>/i);
    if (!nameMatch) return null;

    const denominacion = nameMatch[1].trim();
    const isJuridica = /Persona\s+Jur[ií]dica/i.test(html);
    const impuestos: number[] = [];
    if (/IVA:\s*Iva\s+Inscripto/i.test(html)) impuestos.push(30);
    if (/Monotributo/i.test(html) && !impuestos.includes(30)) impuestos.push(20);

    return {
      idPersona: parseInt(cuit.replace(/\D/g, '')),
      tipoPersona: isJuridica ? 'JURIDICA' : 'FISICA',
      tipoClave: 'CUIT',
      estadoClave: 'ACTIVO',
      impuestos,
      razonSocial: isJuridica ? denominacion : undefined,
      apellido: !isJuridica ? denominacion.split(' ')[0] : undefined,
      nombre: !isJuridica ? denominacion.split(' ').slice(1).join(' ') : undefined,
    };
  } catch {
    return null;
  }
}
