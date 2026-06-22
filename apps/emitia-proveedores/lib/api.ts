export function getErpApiUrl(): string {
  return process.env.NEXT_PUBLIC_ERP_API_URL || 'http://localhost:3000';
}
