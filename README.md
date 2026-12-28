# Open Fatoora

[العربية](README.ar.md)

A till in the browser for Fatoora (ZATCA Phase 2). Paste the portal OTP, sell, print the QR.

MIT. Written by [Sheraz](https://github.com/sherazh14). Not a ZATCA product; sandbox it before you go live.

## Run

```bash
git clone https://github.com/sherazh14/open-fatoora.git
cd open-fatoora
cp .env.example .env
docker compose up --build
```

http://localhost:3000 — login `openfatoora`. UI starts in Arabic.

Compose sets `ZATCA_DRY_RUN=1` so onboarding does not call ZATCA. Flip it to `0` for the developer sandbox (VAT `399999999900003`; any OTP).

Without Docker: Postgres up, then `npx prisma migrate deploy`, `npx tsx prisma/seed.ts`, `npm run dev`.

Vercel/Railway need a `DATABASE_URL`. Copy `.env.example`.

## What it does

- Builds the CSR and fetches compliance / production CSIDs
- Simplified invoices (report) and standard invoices (clear), 15% VAT
- Credit notes (type 381)
- `POST /api/v1/invoices` if you already have an order JSON

Signing goes through [fawtara](https://github.com/seifeddineamireche/fawtara). Keys sit in Postgres, AES-256-GCM (`ZATCA_KEY_SECRET`).

## API

```http
POST /api/v1/invoices
Authorization: Bearer ofk_...
Content-Type: application/json

{
  "kind": "simplified",
  "lines": [{ "name": "Arabic coffee", "quantity": 2, "unitPrice": "18.00" }]
}
```

You get back `status`, `qr`, `xml`, `hash`, `pdfUrl`. Also `GET /api/v1/invoices/:id` and `POST /api/v1/invoices/:id/credit-note`.

If you set a webhook URL in settings, status changes POST with `x-open-fatoora-signature` (HMAC-SHA256 of the body).

TLV example: [docs/samples/qr-tlv.example.json](docs/samples/qr-tlv.example.json).
