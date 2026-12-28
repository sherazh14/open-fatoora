# أوبن فاتورة

[English](README.md)

نقطة بيع في المتصفح لبوابة فاتورة. تلصق رمز OTP، تبيع، تطبع رمز الاستجابة السريعة.

الرخصة MIT. إعداد [Sheraz](https://github.com/sherazh14). البرنامج غير تابع للهيئة؛ جرّبه على بيئة المطور قبل الإنتاج.

## التشغيل

```bash
git clone https://github.com/sherazh14/open-fatoora.git
cd open-fatoora
cp .env.example .env
docker compose up --build
```

http://localhost:3000 — كلمة المرور `openfatoora`. الواجهة عربية من البداية.

`ZATCA_DRY_RUN=1` في Docker يعني التفعيل محلي. `0` يتصل بصندوق المطور (الرقم `399999999900003`).
