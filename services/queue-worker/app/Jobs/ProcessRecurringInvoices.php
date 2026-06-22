<?php

namespace App\Jobs;

use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

/**
 * Procesa facturas recurrentes vencidas delegando al ERP Next.js.
 *
 * El ERP expone GET /api/cron/recurring-invoices?secret=CRON_SECRET
 * y POST /api/recurring-invoices/process para una recurrente puntual.
 */
class ProcessRecurringInvoices implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable, SerializesModels;

    public int $tries = 3;

    public int $backoff = 60;

    public function __construct(
        public readonly ?string $companyId = null,
        public readonly ?string $recurringInvoiceId = null,
    ) {}

    public function handle(): void
    {
        $baseUrl = rtrim(config('emitia.erp_url', env('EMITIA_ERP_URL', 'https://app.emitia.com.ar')), '/');
        $secret = config('emitia.cron_secret', env('CRON_SECRET'));

        if (empty($secret)) {
            Log::error('ProcessRecurringInvoices: CRON_SECRET no configurado');
            $this->fail(new \RuntimeException('CRON_SECRET no configurado'));
            return;
        }

        if ($this->recurringInvoiceId !== null) {
            $this->processSingle($baseUrl, $secret);
            return;
        }

        $this->processDueBatch($baseUrl, $secret);
    }

    private function processDueBatch(string $baseUrl, string $secret): void
    {
        $url = "{$baseUrl}/api/cron/recurring-invoices";
        $query = ['secret' => $secret];

        if ($this->companyId !== null) {
            $query['companyId'] = $this->companyId;
        }

        $response = Http::timeout(120)
            ->acceptJson()
            ->get($url, $query);

        if (!$response->successful()) {
            Log::error('ProcessRecurringInvoices: cron falló', [
                'status' => $response->status(),
                'body' => $response->body(),
            ]);
            $response->throw();
        }

        $payload = $response->json();
        Log::info('ProcessRecurringInvoices: lote procesado', [
            'processed' => $payload['processed'] ?? null,
            'success' => $payload['success'] ?? null,
            'failed' => $payload['failed'] ?? null,
        ]);
    }

    private function processSingle(string $baseUrl, string $secret): void
    {
        $url = "{$baseUrl}/api/recurring-invoices/process";

        $response = Http::timeout(120)
            ->acceptJson()
            ->withHeaders(['X-Cron-Secret' => $secret])
            ->post($url, [
                'recurringInvoiceId' => $this->recurringInvoiceId,
                'companyId' => $this->companyId,
            ]);

        if (!$response->successful()) {
            Log::error('ProcessRecurringInvoices: proceso individual falló', [
                'recurringInvoiceId' => $this->recurringInvoiceId,
                'status' => $response->status(),
                'body' => $response->body(),
            ]);
            $response->throw();
        }

        Log::info('ProcessRecurringInvoices: recurrente procesada', [
            'recurringInvoiceId' => $this->recurringInvoiceId,
            'result' => $response->json(),
        ]);
    }
}
