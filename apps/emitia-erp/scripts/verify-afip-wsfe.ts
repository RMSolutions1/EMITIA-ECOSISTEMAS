import 'dotenv/config';
import path from 'path';

// OpenSSL 3 + ARCA: permitir DH legacy (Linux prod / dev con OPENSSL_CONF)
if (!process.env.OPENSSL_CONF) {
  process.env.OPENSSL_CONF = path.join(__dirname, 'openssl-afip.cnf');
}

import { checkServerStatus, getAFIPCredentials, getLastAuthorizedVoucher } from '../lib/afip';

async function main() {
  console.log('== Verificación AFIP WSFE ==');

  try {
    const creds = getAFIPCredentials();
    console.log('Entorno:', creds.environment);
    console.log('CUIT delegación:', creds.cuit);

    const status = await checkServerStatus();
    console.log('FEDummy:', status);

    const pos = Number(process.env.AFIP_TEST_POS || 1);
    const cbteTipo = Number(process.env.AFIP_TEST_CBTE || 6);
    const last = await getLastAuthorizedVoucher(pos, cbteTipo);
    console.log(`Último comprobante autorizado PtoVta ${pos} / tipo ${cbteTipo}:`, last);

    console.log('OK: WSFE responde correctamente.');
  } catch (err) {
    console.error('ERROR AFIP:', (err as Error).message);
    process.exit(1);
  }
}

main();
