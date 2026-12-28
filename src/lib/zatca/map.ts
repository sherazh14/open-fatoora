import type { Seller as FawtaraSeller } from "fawtara";
import type { Seller } from "@prisma/client";

export function toFawtaraSeller(seller: Seller): FawtaraSeller {
  return {
    name: seller.nameEn || seller.nameAr,
    vatNumber: seller.vatNumber,
    id: { scheme: "CRN", value: seller.crNumber },
    address: {
      street: seller.street,
      buildingNumber: seller.buildingNumber,
      additionalNumber: seller.additionalNumber,
      district: seller.district,
      city: seller.city,
      postalCode: seller.postalCode,
      countryCode: seller.countryCode,
    },
  };
}

export function mapEnvironment(env: string): "sandbox" | "simulation" | "production" {
  if (env === "simulation") return "simulation";
  if (env === "production") return "production";
  return "sandbox";
}
