from unittest.mock import patch

from lxml import etree

from odoo import Command, fields
from odoo.addons.l10n_sa_edi.tests.common import TestSaEdiCommon
from odoo.exceptions import AccessError, UserError
from odoo.tests import tagged
from odoo.tools.safe_eval import safe_eval


@tagged("post_install", "-at_install")
class TestOpenFatoora(TestSaEdiCommon):
    def _wizard(self, journal=None):
        return self.env["open.fatoora.setup"].with_company(self.company).create({
            "journal_id": (journal or self.customer_invoice_journal).id,
        })

    def _invoice(self, partner=None, move_type="out_invoice", original=None):
        # Exercise Odoo's normal posting and EDI record creation without contacting ZATCA.
        tax = self.env["account.tax"].search([
            ("company_id", "=", self.company.id),
            ("type_tax_use", "=", "sale"),
            ("amount", "=", 15),
        ], limit=1)
        invoice = self._create_test_invoice(
            name=False,
            move_type=move_type,
            partner_id=partner or self.partner_sa,
            invoice_date=fields.Date.today(),
            invoice_date_due=fields.Date.today(),
            invoice_line_ids=[{
                "product_id": self.product_a.id,
                "price_unit": 100,
                "tax_ids": [Command.set(tax.ids)],
            }],
            journal_id=self.customer_invoice_journal.id,
            reversed_entry_id=original.id if original else False,
            l10n_sa_reason="BR-KSA-17-reason-5" if original else False,
        )
        with patch.object(self.env.registry["account.edi.document"], "_process_documents_web_services"):
            invoice.action_post()
        return invoice

    def _mark_sent(self, invoice):
        attachment = self.env["ir.attachment"].create({
            "name": "test-invoice.xml",
            "raw": (
                b"<Invoice><AdditionalDocumentReference><ID>QR</ID>"
                b"<Attachment><EmbeddedDocumentBinaryObject>dGVzdA==</EmbeddedDocumentBinaryObject>"
                b"</Attachment></AdditionalDocumentReference></Invoice>"
            ),
            "mimetype": "application/xml",
            "res_model": "account.move",
            "res_id": invoice.id,
            "company_id": invoice.company_id.id,
        })
        invoice._open_fatoora_document().write({"state": "sent", "attachment_id": attachment.id})
        return attachment

    def test_setup_delegates_to_native_wizard_and_preview_creates_no_invoice(self):
        journal = self.customer_invoice_journal.copy({
            "name": "New sales journal",
            "code": "OFTEST",
            "l10n_sa_production_csid_certificate_id": False,
        })
        wizard = self._wizard(journal)
        self.assertFalse(wizard.missing_details)
        self.assertTrue(wizard.edi_enabled)
        self.assertFalse(wizard.connected)
        wizard.preview = True
        count = self.env["account.move"].search_count([])
        action = wizard.action_onboard()
        self.assertEqual(action["res_model"], "l10n_sa_edi.otp.wizard")
        self.assertEqual(action["context"]["default_journal_id"], journal.id)
        self.assertEqual(self.env["account.move"].search_count([]), count)
        with self.assertRaises(UserError):
            wizard.action_test_invoice()

    def test_connected_journal_creates_a_prefilled_sample_without_sending(self):
        setup = self.env["open.fatoora.setup"].with_company(self.company)
        self.assertEqual(setup.create({}).journal_id, self.customer_invoice_journal)
        wizard = self._wizard()
        self.assertTrue(wizard.connected)
        self.assertTrue(wizard.certificate_expiry)
        with self.assertRaises(UserError):
            wizard.action_onboard()
        with patch.object(self.env.registry["account.journal"], "_l10n_sa_api_clearance") as submit:
            action = wizard.action_test_invoice()
            self.assertEqual(action["res_id"], wizard.action_test_invoice()["res_id"])
            submit.assert_not_called()
        invoice = self.env["account.move"].browse(action["res_id"])
        self.assertEqual(invoice.state, "draft")
        self.assertFalse(invoice.edi_document_ids)
        self.assertTrue(invoice.open_fatoora_sample)
        self.assertTrue(invoice._l10n_sa_is_simplified())
        self.assertEqual(invoice.amount_total, 115)
        with patch.object(self.env.registry["account.edi.document"], "_process_documents_web_services"):
            invoice.action_post()
        self._mark_sent(invoice)
        wizard.invalidate_recordset(["checked_invoice_id"])
        self.assertEqual(wizard.action_view_test_invoice()["res_id"], invoice.id)
        self.assertEqual(invoice.open_fatoora_status, "reported")

    def test_sample_cannot_be_confirmed_or_sent_outside_sandbox(self):
        wizard = self._wizard()
        moves = self.env["account.move"]
        queued = moves.browse(wizard.action_test_invoice()["res_id"])
        with self.assertRaises(UserError):
            queued.open_fatoora_sample = False
        with patch.object(self.env.registry["account.edi.document"], "_process_documents_web_services"):
            queued.action_post()
        draft = moves.browse(wizard.action_test_invoice()["res_id"])
        self.company.l10n_sa_api_mode = "prod"
        with self.assertRaises(UserError):
            draft.action_post()
        with self.assertRaises(UserError):
            wizard.action_test_invoice()
        with patch.object(self.env.registry["account.journal"], "_l10n_sa_api_clearance") as submit:
            format_edi = queued._open_fatoora_document().edi_format_id
            result = format_edi._l10n_sa_post_zatca_edi(queued)[queued]
            self.assertEqual(result["blocking_level"], "error")
            submit.assert_not_called()
        self.assertFalse(queued.l10n_sa_chain_index)

    def test_statuses_and_downloads_do_not_submit(self):
        standard = self._invoice()
        self.assertEqual(standard.open_fatoora_status, "waiting")
        with self.assertRaises(UserError):
            standard.action_open_fatoora_pdf()
        with self.assertRaises(UserError):
            standard.action_open_fatoora_xml()
        attachment = self._mark_sent(standard)
        simplified = self._invoice(self.partner_sa_simplified)
        self._mark_sent(simplified)
        credit_note = self._invoice(move_type="out_refund", original=standard)
        self._mark_sent(credit_note)
        with patch.object(self.env.registry["account.journal"], "_l10n_sa_api_clearance") as submit:
            self.assertEqual(standard.open_fatoora_status, "cleared")
            self.assertEqual(simplified.open_fatoora_status, "reported")
            self.assertEqual(credit_note.open_fatoora_status, "cleared")
            self.assertEqual(standard.open_fatoora_submission_mode, "sandbox")
            self.assertIn(f"/web/content/{attachment.id}?", standard.action_open_fatoora_xml()["url"])
            pdf = standard.action_open_fatoora_pdf()
            self.assertEqual(pdf["type"], "ir.actions.report")
            html, _ = self.env["ir.actions.report"]._render_qweb_html(pdf["report_name"], standard.ids)
            self.assertIn(standard.name.encode(), html)
            submit.assert_not_called()
        self.company.l10n_sa_api_mode = "preprod"
        self.assertEqual(standard.open_fatoora_mode, "preprod")
        self.assertEqual(standard.open_fatoora_submission_mode, "sandbox")
        wizard = self._wizard()
        self.assertFalse(wizard.connected)
        self.assertFalse(wizard.certificate_expiry)
        self.assertEqual(wizard.action_onboard()["res_model"], "l10n_sa_edi.otp.wizard")

    def test_rejection_timeout_and_blocked_invoice(self):
        rejected, timeout, blocked = self._invoice(), self._invoice(), self._invoice()
        rejected._open_fatoora_document().write({"error": "Native rejection", "blocking_level": "error"})
        timeout._open_fatoora_document().write({"error": "Native timeout", "blocking_level": "warning"})
        timeout.l10n_sa_chain_index = 1
        blocked.l10n_sa_edi_chain_head_id = timeout
        for invoice in (rejected, timeout, blocked):
            self.assertEqual(invoice.open_fatoora_status, "attention")
        self.assertIn("not confirmed", timeout.with_context(lang="en_US").open_fatoora_next_step)
        self.assertIn("blocking invoice", blocked.with_context(lang="en_US").open_fatoora_next_step)
        self.assertEqual(rejected._open_fatoora_document().blocking_level, "error")
        details = timeout.action_open_fatoora_details()
        self.assertEqual(details["res_model"], "account.edi.document")
        self.assertEqual(details["domain"], [("id", "in", timeout._open_fatoora_document().ids)])
        self.partner_sa.street2 = False
        self.assertTrue(rejected.open_fatoora_check_customer)
        self.assertFalse(timeout.open_fatoora_check_customer)
        self.assertEqual(rejected.action_open_fatoora_customer()["res_id"], self.partner_sa.id)
        waiting = self._invoice()
        accepted = self._invoice()
        self._mark_sent(accepted)
        view = self.env.ref("open_fatoora_odoo.view_invoice_filter_open_fatoora")
        domain = safe_eval(etree.fromstring(view.arch).xpath("//filter[@name='open_fatoora_attention']")[0].get("domain"))
        moves = rejected | timeout | blocked | waiting | accepted
        self.assertEqual(moves.filtered_domain(domain), rejected | timeout | blocked)
        queue = self.env.ref("open_fatoora_odoo.action_fatoora_work_queue")
        self.assertTrue(safe_eval(queue.context)["search_default_open_fatoora_attention"])
        self.assertIn("open_fatoora_submission_mode", queue.view_id.arch)

    def test_download_permissions_and_legacy_mode(self):
        invoice = self._invoice()
        attachment = self._mark_sent(invoice)
        self.env["account.edi.document"].flush_model()
        self.env.cr.execute(
            "UPDATE account_edi_document SET open_fatoora_submission_mode = NULL WHERE id = %s",
            [invoice._open_fatoora_document().id],
        )
        invoice._open_fatoora_document().invalidate_recordset(["open_fatoora_submission_mode"])
        self.assertEqual(invoice.open_fatoora_submission_mode, "unknown")

        clerk = self.env["res.users"].with_context(no_reset_password=True).create({
            "name": "Invoicing clerk",
            "login": "fatoora-invoice-clerk",
            "company_id": self.company.id,
            "company_ids": [Command.set(self.company.ids)],
            "group_ids": [Command.set(self.env.ref("account.group_account_invoice").ids)],
        })
        allowed = invoice.with_user(clerk).with_context(allowed_company_ids=self.company.ids)
        self.assertIn(str(attachment.id), allowed.action_open_fatoora_xml()["url"])
        self.assertEqual(allowed.action_open_fatoora_pdf()["type"], "ir.actions.report")

        other = self.env["res.company"].create({"name": "Unrelated company"})
        clerk.write({"company_id": other.id, "company_ids": [Command.set(other.ids)]})
        forbidden = invoice.with_user(clerk).with_context(allowed_company_ids=other.ids)
        for action in (
            forbidden.action_open_fatoora_xml, forbidden.action_open_fatoora_pdf,
            forbidden.action_open_fatoora_customer, forbidden.action_open_fatoora_details,
        ):
            with self.assertRaises(AccessError):
                action()
