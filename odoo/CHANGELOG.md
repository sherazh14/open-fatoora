# Open Fatoora for Odoo — changelog

## 19.0.1.1.0 — Sandbox drafts and invoice follow-up

- **Try a first invoice:** Setup preselects the sales journal when there’s only one. **Create sample draft** fills in a test customer, a SAR 100 service, and SAR 15 VAT. Draft creation sends nothing; Odoo can confirm and send the sample only in Sandbox.
- **See what needs attention:** Open **Invoicing → Customers → Fatoora work queue** to find Saudi invoices and credit notes that need action. The invoice panel links to the customer, the blocking invoice, or Odoo’s saved EDI error. A timeout is still shown as an unconfirmed outcome.
- **Install or upgrade:** This update is for self-hosted **Odoo 19 Community**. Follow the [quickstart](README.md) for a new installation. For an existing installation, replace the add-on files, upgrade `open_fatoora_odoo`, and restart Odoo. No new OTP is needed just to upgrade. The browser POS is unchanged.

Verified with six Odoo integration tests and an Arabic RTL browser walkthrough. ZATCA’s developer Sandbox accepted the prefilled sample as **Reported**; Production was not tested.

### ملخص التحديث

أصبح بإمكانك إنشاء مسودة اختبارية جاهزة ومراجعة الفواتير والإشعارات الدائنة من **الفوترة ← العملاء ← متابعة فاتورة**. تعرض لوحة الفاتورة الإجراء التالي، وتبقى تفاصيل الخطأ في أودو. المسودة الاختبارية لا تُرسل بمجرد إنشائها ولا يمكن إرسالها خارج بيئة المطوّر. [دليل التثبيت والتحديث بالعربية](README.ar.md)
