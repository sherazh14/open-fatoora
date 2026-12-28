from odoo import models


class AccountEdiFormat(models.Model):
    _inherit = "account.edi.format"

    def _l10n_sa_post_zatca_edi(self, invoice):
        # A queued sample can outlive a change to the company's settings.
        if invoice._open_fatoora_sample_blocked():
            return {invoice: {
                "error": self.env._("Fatoora sample invoices can only be confirmed and sent in the Saudi Sandbox."),
                "blocking_level": "error",
            }}
        return super()._l10n_sa_post_zatca_edi(invoice)
