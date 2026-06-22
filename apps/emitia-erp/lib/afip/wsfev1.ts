import * as soap from 'soap';
import { getAFIPCredentials, getTicketAcceso } from './wsaa';
import { AFIP_SOAP_OPTIONS } from './soap-options';

const WSFE_URLS = {
  testing: 'https://wswhomo.afip.gov.ar/wsfev1/service.asmx?WSDL',
  production: 'https://servicios1.afip.gov.ar/wsfev1/service.asmx?WSDL',
} as const;

export const IVA_TIPOS: Record<number, { descripcion: string; alicuota: number }> = {
  3: { descripcion: 'IVA 0%', alicuota: 0 },
  4: { descripcion: 'IVA 10.5%', alicuota: 10.5 },
  5: { descripcion: 'IVA 21%', alicuota: 21 },
  6: { descripcion: 'IVA 27%', alicuota: 27 },
  8: { descripcion: 'IVA 5%', alicuota: 5 },
  9: { descripcion: 'IVA 2.5%', alicuota: 2.5 },
};

export interface InvoiceItem {
  descripcion?: string;
  cantidad: number;
  precioUnitario: number;
  bonificacion?: number;
  ivaId: number;
}

export interface CbteAsociado {
  tipo: number;
  puntoVenta: number;
  numero: number;
  cuit?: string;
  fecha?: string;
}

export interface InvoiceRequest {
  puntoVenta: number;
  tipoComprobante: number;
  concepto: number;
  tipoDocumento: number;
  nroDocumento: string;
  items: InvoiceItem[];
  numeroComprobante?: number;
  condicionIVAReceptorId?: number;
  fechaServicioDesde?: string;
  fechaServicioHasta?: string;
  fechaVencimientoPago?: string;
  moneda?: string;
  cotizacion?: number;
  cbtesAsociados?: CbteAsociado[];
}

export interface CAEResponse {
  success: boolean;
  cae?: string;
  caeVencimiento?: string;
  comprobanteNumero?: number;
  comprobanteFecha?: string;
  resultado?: string;
  errores?: { code: string; msg: string }[];
  observaciones?: { code: string; msg: string }[];
}

async function createWsfeClient(environment: 'testing' | 'production') {
  return soap.createClientAsync(WSFE_URLS[environment], { wsdl_options: AFIP_SOAP_OPTIONS });
}

async function buildAuth(companyCuit?: string) {
  const { certPem, keyPem, cuit, environment } = getAFIPCredentials();
  const ticket = await getTicketAcceso('wsfe', certPem, keyPem, environment);
  return {
    Auth: { Token: ticket.token, Sign: ticket.sign, Cuit: companyCuit || cuit },
    environment,
  };
}

export async function checkServerStatus() {
  const { environment } = getAFIPCredentials();
  const client = await createWsfeClient(environment);
  const [result] = await client.FEDummyAsync({});
  return {
    appServer: result.FEDummyResult?.AppServer || 'N/A',
    dbServer: result.FEDummyResult?.DbServer || 'N/A',
    authServer: result.FEDummyResult?.AuthServer || 'N/A',
  };
}

export async function getLastAuthorizedVoucher(
  puntoVenta: number,
  cbteTipo: number,
  companyCuit?: string
): Promise<number> {
  const { Auth, environment } = await buildAuth(companyCuit);
  const client = await createWsfeClient(environment);
  const [result] = await client.FECompUltimoAutorizadoAsync({
    Auth,
    PtoVta: puntoVenta,
    CbteTipo: cbteTipo,
  });
  const res = result.FECompUltimoAutorizadoResult;
  if (res.Errors) {
    const errs = Array.isArray(res.Errors.Err) ? res.Errors.Err : [res.Errors.Err];
    throw new Error(`AFIP Error: ${errs.map((e: any) => `${e.Code}: ${e.Msg}`).join(', ')}`);
  }
  return res.CbteNro || 0;
}

export async function requestCAE(invoice: InvoiceRequest, companyCuit?: string): Promise<CAEResponse> {
  const { Auth, environment } = await buildAuth(companyCuit);
  const client = await createWsfeClient(environment);

  const lastNum = await getLastAuthorizedVoucher(invoice.puntoVenta, invoice.tipoComprobante, companyCuit);
  const cbteNum = invoice.numeroComprobante ?? lastNum + 1;

  let impNeto = 0;
  let impIVA = 0;
  const ivaMap = new Map<number, { baseImp: number; importe: number }>();

  for (const item of invoice.items) {
    const subtotal = item.cantidad * item.precioUnitario - (item.bonificacion || 0);
    const ivaInfo = IVA_TIPOS[item.ivaId];
    const ivaAmount = (subtotal * (ivaInfo?.alicuota || 0)) / 100;
    impNeto += subtotal;
    impIVA += ivaAmount;
    const existing = ivaMap.get(item.ivaId);
    if (existing) {
      existing.baseImp += subtotal;
      existing.importe += ivaAmount;
    } else {
      ivaMap.set(item.ivaId, { baseImp: subtotal, importe: ivaAmount });
    }
  }

  const alicIva = [...ivaMap.entries()].map(([id, v]) => ({
    AlicIva: {
      Id: id,
      BaseImp: Math.round(v.baseImp * 100) / 100,
      Importe: Math.round(v.importe * 100) / 100,
    },
  }));

  const impTotal = Math.round((impNeto + impIVA) * 100) / 100;
  impNeto = Math.round(impNeto * 100) / 100;
  impIVA = Math.round(impIVA * 100) / 100;

  const today = new Date();
  const cbteFch = `${today.getFullYear()}${String(today.getMonth() + 1).padStart(2, '0')}${String(today.getDate()).padStart(2, '0')}`;
  const isFacturaC = [11, 12, 13, 211, 212, 213].includes(invoice.tipoComprobante);

  const feCAEReq: any = {
    FeCabReq: { CantReg: 1, PtoVta: invoice.puntoVenta, CbteTipo: invoice.tipoComprobante },
    FeDetReq: {
      FECAEDetRequest: {
        Concepto: invoice.concepto,
        DocTipo: invoice.tipoDocumento,
        DocNro: invoice.nroDocumento.replace(/[-\s]/g, ''),
        CbteDesde: cbteNum,
        CbteHasta: cbteNum,
        CbteFch: cbteFch,
        ImpTotal: impTotal,
        ImpTotConc: 0,
        ImpNeto: impNeto,
        ImpOpEx: 0,
        ImpTrib: 0,
        ImpIVA: impIVA,
        MonId: invoice.moneda || 'PES',
        MonCotiz: invoice.cotizacion || 1,
        ...(invoice.condicionIVAReceptorId ? { CondicionIVAReceptorId: invoice.condicionIVAReceptorId } : {}),
      },
    },
  };

  if (!isFacturaC && alicIva.length > 0) {
    feCAEReq.FeDetReq.FECAEDetRequest.Iva = { AlicIva: alicIva.map((a) => a.AlicIva) };
  }
  if (isFacturaC) {
    feCAEReq.FeDetReq.FECAEDetRequest.ImpIVA = 0;
    feCAEReq.FeDetReq.FECAEDetRequest.ImpNeto = impTotal;
  }

  const notaTypes = [2, 3, 7, 8, 12, 13, 52, 53, 202, 203, 207, 208, 212, 213];
  if (notaTypes.includes(invoice.tipoComprobante) && invoice.cbtesAsociados?.length) {
    feCAEReq.FeDetReq.FECAEDetRequest.CbtesAsoc = {
      CbteAsoc: invoice.cbtesAsociados.map((c) => ({
        Tipo: c.tipo,
        PtoVta: c.puntoVenta,
        Nro: c.numero,
        ...(c.cuit ? { Cuit: c.cuit.replace(/[-\s]/g, '') } : {}),
        ...(c.fecha ? { CbteFch: c.fecha } : {}),
      })),
    };
  }

  if (invoice.concepto >= 2) {
    feCAEReq.FeDetReq.FECAEDetRequest.FchServDesde = invoice.fechaServicioDesde || cbteFch;
    feCAEReq.FeDetReq.FECAEDetRequest.FchServHasta = invoice.fechaServicioHasta || cbteFch;
    feCAEReq.FeDetReq.FECAEDetRequest.FchVtoPago = invoice.fechaVencimientoPago || cbteFch;
  }

  const [response] = await client.FECAESolicitarAsync({ Auth, FeCAEReq: feCAEReq });
  const result = response.FECAESolicitarResult;
  const cab = result.FeCabResp;
  const detRaw = result.FeDetResp?.FECAEDetResponse;
  const det = Array.isArray(detRaw) ? detRaw[0] : detRaw;

  const out: CAEResponse = {
    success: cab?.Resultado === 'A',
    cae: det?.CAE,
    caeVencimiento: det?.CAEFchVto,
    comprobanteNumero: cbteNum,
    comprobanteFecha: cbteFch,
    resultado: cab?.Resultado,
  };

  if (result.Errors) {
    const errs = result.Errors.Err;
    out.errores = (Array.isArray(errs) ? errs : [errs]).map((e: any) => ({
      code: String(e.Code),
      msg: e.Msg,
    }));
  }
  if (det?.Observaciones) {
    const obs = det.Observaciones.Obs;
    out.observaciones = (Array.isArray(obs) ? obs : [obs]).map((e: any) => ({
      code: String(e.Code),
      msg: e.Msg,
    }));
  }

  return out;
}

export async function consultVoucher(
  puntoVenta: number,
  cbteTipo: number,
  cbteNro: number,
  companyCuit?: string
) {
  const { Auth, environment } = await buildAuth(companyCuit);
  const client = await createWsfeClient(environment);
  const [result] = await client.FECompConsultarAsync({
    Auth,
    FeCompConsReq: { CbteTipo: cbteTipo, CbteNro: cbteNro, PtoVta: puntoVenta },
  });
  return result.FECompConsultarResult?.ResultGet || null;
}

export async function getEnabledVoucherTypes(companyCuit?: string) {
  const { Auth, environment } = await buildAuth(companyCuit);
  const client = await createWsfeClient(environment);
  const [result] = await client.FEParamGetTiposCbteAsync({ Auth });
  const types = result.FEParamGetTiposCbteResult?.ResultGet?.CbteTipo;
  return Array.isArray(types) ? types : types ? [types] : [];
}

export async function getPointsOfSale(companyCuit?: string) {
  const { Auth, environment } = await buildAuth(companyCuit);
  const client = await createWsfeClient(environment);
  const [result] = await client.FEParamGetPtosVentaAsync({ Auth });
  const ptos = result.FEParamGetPtosVentaResult?.ResultGet?.PtoVenta;
  return Array.isArray(ptos) ? ptos : ptos ? [ptos] : [];
}

export function generateAFIPQR(qrData: Record<string, unknown>): string {
  const json = JSON.stringify(qrData);
  const base64 = Buffer.from(json).toString('base64');
  return `https://www.afip.gob.ar/fe/qr/?p=${base64}`;
}
