{
    "name": "Open Fatoora",
    "summary": "Fatoora setup and invoice status inside Odoo",
    "version": "19.0.1.0.0",
    "author": "Sheraz",
    "website": "https://github.com/sherazh14/open-fatoora",
    # Odoo has no MIT selection; the repository LICENSE is MIT.
    "license": "Other OSI approved licence",
    "category": "Accounting/Localizations",
    "depends": ["l10n_sa_edi"],
    "data": [
        "security/ir.model.access.csv",
        "views/setup_views.xml",
        "views/account_move_views.xml",
    ],
    "installable": True,
}
