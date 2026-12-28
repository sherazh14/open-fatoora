# Open Fatoora for Odoo

[العربية](README.ar.md) · [Changelog](CHANGELOG.md)

Set up Fatoora and see what happened to an invoice without leaving Odoo. This free add-on works with self-hosted **Odoo 19 Community** and its built-in Saudi e-invoicing module (`l10n_sa_edi`). Odoo still owns your invoices, certificates, and submissions. You don't need the Open Fatoora web app.

## Try it locally

Clone the repository and run these commands with Docker Compose v2:

```sh
git clone https://github.com/sherazh14/open-fatoora.git
cd open-fatoora/odoo
docker compose run --rm odoo odoo -d fatoora -i open_fatoora_odoo --without-demo=True --load-language=ar_001 --stop-after-init
docker compose up -d
```

Open [localhost:8069](http://localhost:8069) and sign in to `fatoora` (fresh local database: `admin` / `admin`). This Compose file binds Odoo to localhost and uses development credentials; it isn't a production deployment.

1. In Odoo, set the company country and fiscal localization to **Saudi Arabia** before posting invoices. Set the company currency to SAR. To switch the interface to Arabic, choose Arabic in your user preferences.
2. Go to **Invoicing → Configuration → Settings → Saudi Arabia Electronic Invoicing → Set up Fatoora**. The **Show example** switch is a preview; it needs no OTP and sends nothing.
3. Keep the company in **Sandbox**. For this test database, enter the seller VAT number `399999999900003` from [Odoo’s Sandbox instructions](https://www.odoo.com/documentation/19.0/applications/finance/fiscal_localizations/saudi_arabia.html#sandbox). Select a sales journal with Saudi electronic invoicing enabled. **Enter OTP** opens Odoo’s form with the Sandbox code already filled in.
4. Click **Create sample draft**. It comes with a test customer, a SAR 100 service, and SAR 15 VAT. Nothing is sent until you confirm the draft and Odoo processes it. If the invoice is queued, wait for Odoo’s scheduled job or use Odoo’s **Process now**. Look for **Reported** on the invoice. The sample cannot be confirmed or sent outside Sandbox.

## Install on an existing Odoo server

1. If your [GitHub release](https://github.com/sherazh14/open-fatoora/releases) has `open_fatoora_odoo.zip`, extract it. Otherwise, copy `odoo/addons/open_fatoora_odoo` from the repository. Place the `open_fatoora_odoo` folder inside a directory listed in your Odoo 19 server’s `addons_path`.
2. Restart Odoo, update the Apps list in developer mode, then install **Open Fatoora**. Remove the default Apps filter if the module doesn’t appear. Odoo installs the native `l10n_sa_edi` dependency if needed.
3. Open **Invoicing → Configuration → Settings → Set up Fatoora**. Installation alone does not onboard journals or submit invoices.

## Read an invoice

On a Saudi customer invoice or credit note, the **Fatoora** panel shows what Odoo knows and what to do next. **Cleared** is for a standard invoice and **Reported** for a simplified one. Use **Open customer** to review missing details, **Open blocking invoice** to inspect what’s holding up the queue, or **View EDI details** to read Odoo’s saved error. A timeout is not a rejection.

![Arabic invoice panel showing a Sandbox sample marked Reported](images/fatoora-invoice-ar.png)

Open **Invoicing → Customers → Fatoora work queue** to see invoices and credit notes that need attention. Remove the default filter to see other posted Saudi sales documents, including their recorded submission environment.

**PDF** opens Odoo’s invoice report, and **XML** downloads the native submitted document. The panel does not submit anything when opened or when a document is downloaded. Previously accepted invoices may say **Not recorded for this invoice** under Submission environment: the current company mode cannot tell you where an old invoice was sent.

## Develop and test the add-on

The source is in [`addons/open_fatoora_odoo`](addons/open_fatoora_odoo). Compose mounts `odoo/addons` directly into Odoo, so you can edit locally without rebuilding the image. After changing Python, views, or translations, upgrade the module and restart the running Odoo service:

```sh
docker compose run --rm odoo odoo -d fatoora -u open_fatoora_odoo --stop-after-init
docker compose restart odoo
```

Run the integration tests from the same directory against a separate database. They stub the gateway and don’t require ZATCA credentials:

```sh
docker compose run --rm odoo odoo -d fatoora_tests -i open_fatoora_odoo --without-demo=True --load-language=ar_001 --test-tags=/open_fatoora_odoo --stop-after-init
```

On subsequent runs against the same test database, use `-u open_fatoora_odoo` instead of `-i`.

To build the same add-on ZIP locally from a committed revision, run this from the repository root:

```sh
git archive --format=zip --output=open_fatoora_odoo.zip HEAD:odoo/addons open_fatoora_odoo
```

GitHub Actions attaches the ZIP when a release is published.

MIT · [Sheraz](https://github.com/sherazh14)
