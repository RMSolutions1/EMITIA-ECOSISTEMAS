const UNITS = [
  '', 'uno', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve',
  'diez', 'once', 'doce', 'trece', 'catorce', 'quince', 'dieciséis', 'diecisiete', 'dieciocho', 'diecinueve',
  'veinte', 'veintiuno', 'veintidós', 'veintitrés', 'veinticuatro', 'veinticinco', 'veintiséis', 'veintisiete', 'veintiocho', 'veintinueve',
];

const TENS = ['', '', 'veinte', 'treinta', 'cuarenta', 'cincuenta', 'sesenta', 'setenta', 'ochenta', 'noventa'];
const HUNDREDS = ['', 'ciento', 'doscientos', 'trescientos', 'cuatrocientos', 'quinientos', 'seiscientos', 'setecientos', 'ochocientos', 'novecientos'];

function convertHundreds(n: number): string {
  if (n === 0) return '';
  if (n === 100) return 'cien';

  const hundred = Math.floor(n / 100);
  const rest = n % 100;

  let text = HUNDREDS[hundred] || '';
  if (rest > 0) {
    if (rest < 30) {
      text = [text, UNITS[rest]].filter(Boolean).join(' ');
    } else {
      const ten = Math.floor(rest / 10);
      const unit = rest % 10;
      const tenText = unit > 0 ? `${TENS[ten]} y ${UNITS[unit]}` : TENS[ten];
      text = [text, tenText].filter(Boolean).join(' ');
    }
  }

  return text.trim();
}

function convertInteger(n: number): string {
  if (n === 0) return 'cero';
  if (n < 0) return `menos ${convertInteger(Math.abs(n))}`;

  const parts: string[] = [];

  const billions = Math.floor(n / 1_000_000_000);
  const millions = Math.floor((n % 1_000_000_000) / 1_000_000);
  const thousands = Math.floor((n % 1_000_000) / 1000);
  const rest = n % 1000;

  if (billions > 0) {
    parts.push(billions === 1 ? 'mil millones' : `${convertHundreds(billions)} mil millones`);
  }
  if (millions > 0) {
    parts.push(millions === 1 ? 'un millón' : `${convertHundreds(millions)} millones`);
  }
  if (thousands > 0) {
    parts.push(thousands === 1 ? 'mil' : `${convertHundreds(thousands)} mil`);
  }
  if (rest > 0) {
    parts.push(convertHundreds(rest));
  }

  return parts.join(' ').replace(/\s+/g, ' ').trim();
}

export function numberToWords(amount: number, currency = 'ARS'): string {
  const value = Math.abs(Number(amount) || 0);
  const integerPart = Math.floor(value);
  const cents = Math.round((value - integerPart) * 100);

  const integerWords = convertInteger(integerPart);
  const centsWords = cents > 0 ? `${String(cents).padStart(2, '0')}/100` : '00/100';

  if (currency === 'USD') {
    return `${integerWords} dólares con ${centsWords}`.replace(/^\w/, (c) => c.toUpperCase());
  }

  return `${integerWords} pesos con ${centsWords}`.replace(/^\w/, (c) => c.toUpperCase());
}
