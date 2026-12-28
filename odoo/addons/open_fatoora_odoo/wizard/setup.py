from odoo import api, fields, models
from odoo.exceptions import AccessError, UserError


class OpenFatooraSetup(models.TransientModel):
    _name = "open.fatoora.setup"
    _description = "Set up Fatoora"

    company_id = fields.Many2one("res.company", default=lambda self: self.env.company, readonly=True)
    journal_id = fields.Many2one("account.journal", string="Sales journal")
    mode = fields.Selection(related="company_id.l10n_sa_api_mode", string="Current company mode")
    missing_details = fields.Text(compute="_compute_company_details")
    edi_enabled = fields.Boolean(compute="_compute_journal_state")
    connected = fields.Boolean(compute="_compute_journal_state")
    certificate_expiry = fields.Datetime(
        compute="_compute_journal_state", string="Certificate expiry",
    )
    checked_invoice_id = fields.Many2one(
        "account.move", compute="_compute_checked_invoice", string="Last accepted sandbox invoice",
    )
    preview = fields.Boolean(string="Show example (no submission)")

    @api.depends("company_id")
    @api.depends_context("lang")
    def _compute_company_details(self):
        for wizard in self:
            company = wizard.company_id
            missing = []
            if not company.name:
                missing.append(self.env._("Legal name"))
            if company.country_id.code != "SA":
                missing.append(self.env._("Country: Saudi Arabia"))
            if company.currency_id.name != "SAR":
                missing.append(self.env._("Currency: SAR"))
            if not company._l10n_sa_check_organization_unit():
                missing.append(self.env._("VAT number (15 digits, starting and ending with 3)"))
            scheme = company.l10n_sa_edi_additional_identification_scheme
            if not scheme or (scheme != "TIN" and not company.l10n_sa_edi_additional_identification_number):
                missing.append(self.env._("Seller identification type and number"))
            if not all((
                company.street, company.street2, company.city, company.state_id,
                company.zip, company.l10n_sa_edi_building_number, company.l10n_sa_edi_plot_identification,
            )):
                missing.append(self.env._("National address: street, district, city, state, postal code, building and plot"))
            wizard.missing_details = "\n".join(missing)

    @api.depends(
        "mode", "journal_id.edi_format_ids", "journal_id.l10n_sa_compliance_checks_passed",
        "journal_id.l10n_sa_production_csid_json", "journal_id.l10n_sa_production_csid_certificate_id.is_valid",
        "journal_id.l10n_sa_production_csid_validity",
    )
    def _compute_journal_state(self):
        zatca = self.env.ref("l10n_sa_edi.edi_sa_zatca")
        for wizard in self:
            journal = wizard.journal_id
            certificate = journal.l10n_sa_production_csid_certificate_id
            onboarded = journal.l10n_sa_compliance_checks_passed and journal.l10n_sa_production_csid_json
            wizard.edi_enabled = zatca in journal.edi_format_ids
            wizard.certificate_expiry = journal.l10n_sa_production_csid_validity if onboarded else False
            wizard.connected = bool(
                wizard.edi_enabled and onboarded and certificate
                and (wizard.mode == "sandbox" or certificate.is_valid)
            )

    @api.depends("company_id", "journal_id", "mode")
    def _compute_checked_invoice(self):
        for wizard in self:
            wizard.checked_invoice_id = False
            if wizard.mode == "sandbox" and wizard.journal_id:
                wizard.checked_invoice_id = self.env["account.move"].search([
                    ("company_id", "=", wizard.company_id.id),
                    ("journal_id", "=", wizard.journal_id.id),
                    ("move_type", "=", "out_invoice"),
                    ("state", "=", "posted"),
                    ("edi_document_ids", "any", [
                        ("edi_format_id.code", "=", "sa_zatca"),
                        ("state", "=", "sent"),
                        ("open_fatoora_submission_mode", "=", "sandbox"),
                    ]),
                ], order="id desc", limit=1)

    def _check_setup_access(self):
        self.ensure_one()
        self.check_access("read")
        if not self.env.user.has_group("base.group_system") or self.company_id != self.env.company:
            raise AccessError(self.env._("Use Fatoora setup in your active company as an administrator."))

    def _check_sales_journal(self):
        self._check_setup_access()
        journal = self.journal_id
        if not journal or journal.company_id != self.company_id or journal.type != "sale" or journal.country_code != "SA":
            raise UserError(self.env._("Choose a Saudi sales journal from the active company."))
        journal.check_access("read")
        return journal

    def action_company(self):
        self._check_setup_access()
        return {
            "type": "ir.actions.act_window",
            "name": self.env._("Company details"),
            "res_model": "res.company",
            "res_id": self.company_id.id,
            "view_mode": "form",
            "views": [(False, "form")],
            "target": "current",
        }

    def action_journal(self):
        journal = self._check_sales_journal()
        return {
            "type": "ir.actions.act_window",
            "name": self.env._("Sales journal"),
            "res_model": "account.journal",
            "res_id": journal.id,
            "view_mode": "form",
            "views": [(False, "form")],
            "target": "current",
        }

    def action_onboard(self):
        journal = self._check_sales_journal()
        if self.missing_details or not self.edi_enabled or self.connected or self.certificate_expiry:
            raise UserError(self.env._("Check the company details and the journal’s Fatoora settings first."))
        action = self.env["ir.actions.actions"]._for_xml_id("l10n_sa_edi.l10n_sa_edi_otp_wizard_act_window")
        action["context"] = dict(
            self.env.context, active_model="account.journal", active_id=journal.id,
            active_ids=journal.ids, default_journal_id=journal.id,
        )
        return action

    def action_test_invoice(self):
        journal = self._check_sales_journal()
        if self.mode != "sandbox" or not self.connected:
            raise UserError(self.env._("Connect the journal in Sandbox before checking a test invoice."))
        if self.checked_invoice_id:
            return self.checked_invoice_id.get_formview_action()
        # Return a blank draft form. Confirmation and any submission remain Odoo's normal actions.
        return {
            "type": "ir.actions.act_window",
            "name": self.env._("Sandbox invoice"),
            "res_model": "account.move",
            "view_mode": "form",
            "views": [(self.env.ref("account.view_move_form").id, "form")],
            "target": "current",
            "context": dict(
                self.env.context, default_company_id=self.company_id.id,
                default_journal_id=journal.id, default_move_type="out_invoice",
            ),
        }
