from odoo import fields, models
from odoo.exceptions import AccessError


class AccountEdiDocument(models.Model):
    _inherit = "account.edi.document"

    open_fatoora_submission_mode = fields.Selection(
        [("sandbox", "Sandbox"), ("preprod", "Simulation"), ("prod", "Production")],
        readonly=True,
        copy=False,
    )

    def write(self, vals):
        if "open_fatoora_submission_mode" in vals:
            raise AccessError(self.env._("The recorded Fatoora environment cannot be edited."))
        if vals.get("state") != "sent":
            return super().write(vals)

        # Record the mode on the native success transition, never infer it for older invoices.
        completed = self.filtered(
            lambda doc: doc.state != "sent" and doc.edi_format_id.code == "sa_zatca"
        )
        result = super().write(vals)
        for doc in completed:
            super(AccountEdiDocument, doc).write({
                "open_fatoora_submission_mode": doc.move_id.company_id.l10n_sa_api_mode,
            })
        return result
