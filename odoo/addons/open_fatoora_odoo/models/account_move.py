from odoo import api, fields, models
from odoo.exceptions import UserError


class AccountMove(models.Model):
    _inherit = "account.move"

    open_fatoora_status = fields.Selection(
        [
            ("setup", "Not connected"),
            ("waiting", "Waiting for ZATCA"),
            ("cleared", "Cleared"),
            ("reported", "Reported"),
            ("attention", "Needs attention"),
        ],
        compute="_compute_open_fatoora", string="Fatoora status",
    )
    open_fatoora_next_step = fields.Char(compute="_compute_open_fatoora")
    open_fatoora_mode = fields.Selection(
        related="company_id.l10n_sa_api_mode", string="Current company mode",
    )
    open_fatoora_submission_mode = fields.Selection(
        selection=[
            ("sandbox", "Sandbox — test only"),
            ("preprod", "Simulation — test only"),
            ("prod", "Production"),
            ("unknown", "Not recorded for this invoice"),
        ],
        compute="_compute_open_fatoora",
        string="Submission environment",
    )
    open_fatoora_has_xml = fields.Boolean(compute="_compute_open_fatoora")

    def _open_fatoora_document(self):
        self.ensure_one()
        return self._get_edi_document(self.env.ref("l10n_sa_edi.edi_sa_zatca"))

    def _open_fatoora_xml(self, document):
        self.ensure_one()
        # EDI restricts the attachment pointer to admins; the file itself keeps normal invoice ACLs.
        attachment = document.sudo().attachment_id
        if (
            attachment.res_model == self._name
            and attachment.res_id == self.id
            and attachment.mimetype in ("application/xml", "text/xml")
        ):
            return attachment.with_env(self.env)
        return self.env["ir.attachment"]

    @api.depends(
        "country_code", "move_type", "state",
        "partner_id.company_type", "partner_id.commercial_partner_id.company_type",
        "edi_document_ids.edi_format_id", "edi_document_ids.state",
        "edi_document_ids.blocking_level", "edi_document_ids.error",
        "edi_document_ids.open_fatoora_submission_mode", "edi_document_ids.attachment_id",
        "l10n_sa_edi_chain_head_id", "l10n_sa_chain_index",
    )
    @api.depends_context("lang")
    def _compute_open_fatoora(self):
        for move in self:
            status, next_step, mode, has_xml = False, False, False, False
            if move.country_code == "SA" and move.move_type in ("out_invoice", "out_refund"):
                document = move._open_fatoora_document()
                if move.state == "draft":
                    next_step = self.env._("Complete the invoice, then confirm it in Odoo.")
                elif move.state == "posted":
                    if move.l10n_sa_edi_chain_head_id and document.state != "sent":
                        status = "attention"
                        next_step = self.env._("Open the blocking invoice in Odoo to resolve the queue.")
                    elif not document:
                        status = "setup"
                        next_step = self.env._("Ask an administrator to check Fatoora setup for this sales journal.")
                    elif document.state == "sent":
                        status = "reported" if move._l10n_sa_is_simplified() else "cleared"
                        mode = document.open_fatoora_submission_mode or "unknown"
                        has_xml = bool(move._open_fatoora_xml(document))
                        next_step = self.env._("See the chatter for any messages from ZATCA.")
                    elif document.state == "to_send":
                        if move.l10n_sa_chain_index:
                            status = "attention"
                            next_step = self.env._(
                                "The outcome is not confirmed. Check Odoo’s EDI details before retrying."
                            )
                        elif document.error or document.blocking_level:
                            status = "attention"
                            next_step = self.env._("See Odoo’s EDI details for the problem and how to continue.")
                        else:
                            status = "waiting"
                            next_step = self.env._("Odoo has not confirmed submission yet.")
                    else:
                        status = "attention"
                        next_step = self.env._("Check the electronic document in Odoo.")
            move.open_fatoora_status = status
            move.open_fatoora_next_step = next_step
            move.open_fatoora_submission_mode = mode
            move.open_fatoora_has_xml = has_xml

    def _open_fatoora_download_document(self):
        self.ensure_one()
        self.check_access("read")
        document = self._open_fatoora_document()
        if (
            self.country_code != "SA"
            or self.move_type not in ("out_invoice", "out_refund")
            or self.state != "posted"
            or document.state != "sent"
        ):
            raise UserError(self.env._("The Fatoora document is not ready to download."))
        return document

    def action_open_fatoora_xml(self):
        attachment = self._open_fatoora_xml(self._open_fatoora_download_document())
        if not attachment:
            raise UserError(self.env._("Odoo has not stored the submitted XML for this invoice."))
        attachment.check_access("read")
        return {
            "type": "ir.actions.act_url",
            "url": f"/web/content/{attachment.id}?download=true",
            "target": "download",
        }

    def action_open_fatoora_pdf(self):
        document = self._open_fatoora_download_document()
        if not self._l10n_sa_is_simplified() and not self._open_fatoora_xml(document):
            raise UserError(self.env._("Odoo has not stored the submitted XML for this invoice."))
        return self.env.ref("account.account_invoices").report_action(self, config=False)
