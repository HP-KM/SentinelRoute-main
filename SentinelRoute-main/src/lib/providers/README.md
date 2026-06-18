Alert Delivery Providers
=======================

This folder contains pluggable alert delivery providers. Providers are registered automatically by `src/lib/providers/index.ts`.

Available providers
- `noop` — default no-op provider
- `local` — local audit-only provider (writes `alert_delivery_logs`)
- `webhook` — POSTs alert payloads to a webhook URL
- `sendgrid` — sends email via SendGrid (requires `SENDGRID_API_KEY`)
- `twilio` — sends SMS via Twilio (requires `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_FROM`)

Environment variables
- `AUTO_DELIVER_ALERTS=1` — enqueue deliveries when alerts are created
- `ALERT_PROVIDER` — set default provider id (e.g., `local`, `webhook`, `sendgrid`, `twilio`)
- `SENDGRID_API_KEY`, `SENDGRID_FROM` — SendGrid credentials
- `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_FROM` — Twilio credentials

Testing locally
1. Ensure tests use an in-memory MongoDB (existing test setup does this).
2. Set `ALERT_PROVIDER=local` to route deliveries to the local provider which writes `alert_delivery_logs`.
3. Create an alert (via API or `createAlert()`), then process deliveries with the admin endpoint `/api/admin/alert-deliveries` or by calling `processPendingDeliveries()` from a script.

Notes
- Providers should be idempotent and not mutate delivery documents; the worker handles delivery document state transitions.
- Provider implementations are defensive: if required env vars are missing they throw an error and the worker will mark the delivery as `failed`.
