# Open Fatoora

[العربية](README.ar.md)

MIT-licensed **ZATCA Phase 2** web POS for Saudi Arabia. Arabic-first (RTL), English toggle, onboarding wizard, B2C reporting, B2B clearance, credit notes, and a JSON REST API.

**Author:** [Sheraz](https://github.com/sherazh14) · **License:** MIT

> Unofficial community software. Not affiliated with, endorsed by, or certified by ZATCA (Zakat, Tax and Customs Authority). Passing local checks does not mean an invoice is accepted. Test on the developer sandbox before production.

## Why this exists

Saudi SMEs and agencies still bounce between OpenSSL, Java SDKs, and proprietary portals. Open Fatoora is a clone-and-run Next.js app: paste a Fatoora OTP, sell, print a TLV QR, and POST orders from WooCommerce or a custom storefront.

## Stack

Next.js App Router · React 19 · TypeScript · Tailwind · shadcn-style UI · PostgreSQL · Prisma · [fawtara](https://github.com/seifeddineamireche/fawtara) (MIT XML/crypto)

## Quick start (Docker)

```bash
git clone https://github.com/sherazh14/open-fatoora.git
cd open-fatoora
cp .env.example .env
docker compose up --build
```

Open http://localhost:3000 (Arabic RTL). Password after seed: `openfatoora`.

Then **Onboarding → Generate CSR → Request CSIDs**. With `ZATCA_DRY_RUN=1` (default in Compose) this stays local. Set `ZATCA_DRY_RUN=0` to call ZATCA’s developer sandbox (VAT `399999999900003`, OTP can be dummy).

## Local without Docker

```bash
cp .env.example .env
# start Postgres, then:
npx prisma migrate deploy
npx tsx prisma/seed.ts
npm run dev
```

[![Deploy on Railway](https://railway.app/button.svg)](https://railway.app/template)
[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https://github.com/sherazh14/open-fatoora&env=DATABASE_URL,AUTH_SECRET,ZATCA_KEY_SECRET,ADMIN_PASSWORD)

Vercel needs a hosted Postgres `DATABASE_URL` (Neon, Supabase, or Railway).

## Features (v1.0)

1. Visual Fatoora onboarding (CSR, compliance CSID, six sample checks, production CSID)
2. Bilingual POS — B2C simplified (report) and B2B standard (clear) with 15% VAT
3. Ledger with CLEARED / REPORTED / FAILED / WARNING and Type 381 credit notes
4. REST API + HMAC webhooks
5. PDF with embedded UBL XML and thermal print CSS

## REST API

```http
POST /api/v1/invoices
Authorization: Bearer ofk_...
Content-Type: application/json

{
  "kind": "simplified",
  "lines": [{ "name": "Arabic coffee", "quantity": 2, "unitPrice": "18.00" }]
}
```

Returns `status`, `qr` (TLV base64), `xml`, `hash`, and `pdfUrl`.

```http
GET  /api/v1/invoices/:id
POST /api/v1/invoices/:id/credit-note
```

Webhook body: `{ "event": "invoice.cleared"|"invoice.reported"|"invoice.failed", "payload": { ... } }` signed with `x-open-fatoora-signature` (HMAC-SHA256 of the raw JSON).

## Samples

- [Decoded TLV QR](docs/samples/qr-tlv.example.json)
- [Sample UBL outline](docs/samples/sample-invoice.xml)

## Security

Private keys and CSID secrets are wrapped with AES-256-GCM (`ZATCA_KEY_SECRET`). Do not commit `.env` or `*.pem`. Change `ADMIN_PASSWORD` after first login.

## Topics

`zatca` `fatoora` `saudi-arabia` `e-invoicing` `pos` `nextjs` `rtl` `ubl` `ksa` `vat`
