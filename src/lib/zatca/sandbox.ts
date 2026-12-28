import type { Address, Buyer, Seller } from "fawtara";

/** ZATCA developer-portal test VAT. OTP is not validated in this environment. */
export const SANDBOX_VAT = "399999999900003";

export const SANDBOX_ADDRESS: Address = {
  street: "King Fahd Road",
  buildingNumber: "2322",
  additionalNumber: "8228",
  district: "Al Olaya",
  city: "Riyadh",
  postalCode: "12211",
  countryCode: "SA",
};

export const SANDBOX_SELLER: Seller = {
  name: "Open Fatoora Test Company",
  vatNumber: SANDBOX_VAT,
  id: { scheme: "CRN", value: "1010010000" },
  address: SANDBOX_ADDRESS,
};

export const SANDBOX_BUYER: Buyer = {
  name: "Buyer Trading LLC",
  vatNumber: "300000000000003",
  address: {
    street: "Tahlia Street",
    buildingNumber: "1111",
    additionalNumber: "2222",
    district: "Al Rawdah",
    city: "Jeddah",
    postalCode: "23435",
    countryCode: "SA",
  },
};

export const SANDBOX_PRODUCTS = [
  { sku: "COF-01", nameAr: "قهوة عربية", nameEn: "Arabic coffee", unitPrice: "18.00" },
  { sku: "DAT-01", nameAr: "تمر سكري", nameEn: "Sukkari dates", unitPrice: "45.00" },
  { sku: "WAT-01", nameAr: "ماء", nameEn: "Water", unitPrice: "2.50" },
  { sku: "SND-01", nameAr: "ساندويتش", nameEn: "Sandwich", unitPrice: "22.00" },
  { sku: "JUS-01", nameAr: "عصير برتقال", nameEn: "Orange juice", unitPrice: "8.00" },
  { sku: "CAK-01", nameAr: "كيك", nameEn: "Cake slice", unitPrice: "16.00" },
] as const;
