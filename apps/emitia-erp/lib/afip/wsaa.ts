import forge from 'node-forge';
import * as soap from 'soap';
import { parseStringPromise } from 'xml2js';
import fs from 'fs';
import path from 'path';
import { AFIP_SOAP_OPTIONS } from './soap-options';

const WSAA_URLS = {
  testing: 'https://wsaahomo.afip.gov.ar/ws/services/LoginCms?WSDL',
  production: 'https://wsaa.afip.gov.ar/ws/services/LoginCms?WSDL',
} as const;

const ticketMemoryCache = new Map<string, TicketAcceso>();
const CACHE_DIR = path.join(process.cwd(), '.afip-cache');

export interface TicketAcceso {
  token: string;
  sign: string;
  expirationTime: string;
  generationTime: string;
}

export interface AFIPCredentials {
  certPem: string;
  keyPem: string;
  cuit: string;
  environment: 'testing' | 'production';
}

export function getAFIPCredentials(): AFIPCredentials {
  const certB64 = process.env.AFIP_CERT;
  const keyB64 = process.env.AFIP_KEY;
  const cuit = process.env.AFIP_CUIT;
  const envRaw = process.env.AFIP_ENVIRONMENT || 'production';
  const environment = (
    envRaw === 'production' ? 'production' :
    envRaw === 'homologation' || envRaw === 'testing' ? 'testing' :
    'production'
  ) as 'testing' | 'production';

  if (!certB64 || !keyB64 || !cuit) {
    throw new Error('Credenciales AFIP no configuradas. Configure AFIP_CERT, AFIP_KEY y AFIP_CUIT en .env');
  }

  return {
    certPem: Buffer.from(certB64, 'base64').toString('utf-8'),
    keyPem: Buffer.from(keyB64, 'base64').toString('utf-8'),
    cuit,
    environment,
  };
}

function formatAfipDate(date: Date): string {
  const adjusted = new Date(date.getTime() - 3 * 60 * 60 * 1000);
  return adjusted.toISOString().replace('Z', '').replace(/\.\d{3}$/, '') + '-03:00';
}

function buildTRA(service: string): string {
  const now = new Date();
  const generationTime = new Date(now.getTime() - 10 * 60 * 1000);
  const expirationTime = new Date(now.getTime() + 12 * 60 * 60 * 1000);
  const uniqueId = Math.floor(Date.now() / 1000);

  return `<?xml version="1.0" encoding="UTF-8"?>
<loginTicketRequest version="1.0">
  <header>
    <uniqueId>${uniqueId}</uniqueId>
    <generationTime>${formatAfipDate(generationTime)}</generationTime>
    <expirationTime>${formatAfipDate(expirationTime)}</expirationTime>
  </header>
  <service>${service}</service>
</loginTicketRequest>`;
}

function signTRA(tra: string, certPem: string, keyPem: string): string {
  const cert = forge.pki.certificateFromPem(certPem);
  const key = forge.pki.privateKeyFromPem(keyPem);
  const p7 = forge.pkcs7.createSignedData();
  p7.content = forge.util.createBuffer(tra, 'utf8');
  p7.addCertificate(cert);
  p7.addSigner({
    key,
    certificate: cert,
    digestAlgorithm: forge.pki.oids.sha256,
    authenticatedAttributes: [
      { type: forge.pki.oids.contentType, value: forge.pki.oids.data },
      { type: forge.pki.oids.messageDigest },
      { type: forge.pki.oids.signingTime, value: new Date() as unknown as string },
    ],
  });
  p7.sign();
  const asn1 = p7.toAsn1();
  const der = forge.asn1.toDer(asn1);
  return forge.util.encode64(der.getBytes());
}

function loadTicketFromFile(cacheKey: string): TicketAcceso | null {
  try {
    if (!fs.existsSync(CACHE_DIR)) return null;
    const file = path.join(CACHE_DIR, `${cacheKey}.json`);
    if (!fs.existsSync(file)) return null;
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return null;
  }
}

function saveTicketToFile(cacheKey: string, ticket: TicketAcceso) {
  try {
    if (!fs.existsSync(CACHE_DIR)) fs.mkdirSync(CACHE_DIR, { recursive: true });
    fs.writeFileSync(path.join(CACHE_DIR, `${cacheKey}.json`), JSON.stringify(ticket), 'utf8');
  } catch (err) {
    console.warn('[WSAA] Error saving ticket to file cache:', err);
  }
}

function isTicketValid(ticket: TicketAcceso): boolean {
  const exp = new Date(ticket.expirationTime);
  return exp.getTime() - Date.now() > 5 * 60 * 1000;
}

async function callLoginCms(cms: string, environment: 'testing' | 'production'): Promise<TicketAcceso> {
  const client = await soap.createClientAsync(WSAA_URLS[environment], {
    wsdl_options: AFIP_SOAP_OPTIONS,
  });
  const [result] = await client.loginCmsAsync({ in0: cms });
  const parsed = await parseStringPromise(result.loginCmsReturn, { explicitArray: false });
  const creds = parsed.loginTicketResponse.credentials;
  const header = parsed.loginTicketResponse.header;
  return {
    token: creds.token,
    sign: creds.sign,
    expirationTime: header.expirationTime,
    generationTime: header.generationTime,
  };
}

export async function getTicketAcceso(
  service: string,
  certPem: string,
  keyPem: string,
  environment: 'testing' | 'production' = 'testing'
): Promise<TicketAcceso> {
  const cacheKey = `${service}_${environment}`;

  const mem = ticketMemoryCache.get(cacheKey);
  if (mem && isTicketValid(mem)) return mem;

  const fileTicket = loadTicketFromFile(cacheKey);
  if (fileTicket && isTicketValid(fileTicket)) {
    ticketMemoryCache.set(cacheKey, fileTicket);
    return fileTicket;
  }

  const tra = buildTRA(service);
  const cms = signTRA(tra, certPem, keyPem);

  try {
    const ticket = await callLoginCms(cms, environment);
    ticketMemoryCache.set(cacheKey, ticket);
    saveTicketToFile(cacheKey, ticket);
    return ticket;
  } catch (err: any) {
    const msg = err?.message || String(err);
    if (msg.includes('alreadyAuthenticated') || msg.includes('ya posee un TA')) {
      if (fileTicket) {
        ticketMemoryCache.set(cacheKey, fileTicket);
        return fileTicket;
      }
      throw new Error(
        'AFIP indica que ya existe un Ticket de Acceso válido pero no se encontró en cache. Esperá unos minutos e intentá nuevamente.'
      );
    }
    throw err;
  }
}
