import https from 'https';
import crypto from 'crypto';

const afipHttpsAgent = new https.Agent({
  secureOptions: crypto.constants.SSL_OP_LEGACY_SERVER_CONNECT,
  ciphers: 'DEFAULT@SECLEVEL=0',
  minVersion: 'TLSv1.2' as const,
});

/** Opciones SOAP/HTTPS compatibles con endpoints ARCA en Node 20+ (Windows: DH key too small). */
export const AFIP_SOAP_OPTIONS = {
  timeout: 30000,
  agent: afipHttpsAgent,
  httpsAgent: afipHttpsAgent,
};
