import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { SANDBOX_PRODUCTS, SANDBOX_VAT } from "../src/lib/zatca/sandbox";

const prisma = new PrismaClient();

async function main() {
  const password = process.env.ADMIN_PASSWORD ?? "openfatoora";
  const passwordHash = await bcrypt.hash(password, 10);

  await prisma.appSettings.upsert({
    where: { id: "default" },
    create: { id: "default", passwordHash },
    update: {},
  });

  await prisma.seller.upsert({
    where: { id: "default" },
    create: {
      id: "default",
      nameAr: "شركة أوبن فاتورة التجريبية",
      nameEn: "Open Fatoora Test Company",
      vatNumber: SANDBOX_VAT,
      crNumber: "1010010000",
      street: "King Fahd Road",
      buildingNumber: "2322",
      additionalNumber: "8228",
      district: "Al Olaya",
      city: "Riyadh",
      postalCode: "12211",
      environment: "developer",
    },
    update: {},
  });

  for (const p of SANDBOX_PRODUCTS) {
    await prisma.product.upsert({
      where: { sku: p.sku },
      create: p,
      update: { nameAr: p.nameAr, nameEn: p.nameEn, unitPrice: p.unitPrice },
    });
  }

  await prisma.customer.upsert({
    where: { id: "sandbox-buyer" },
    create: {
      id: "sandbox-buyer",
      nameAr: "شركة المشتري المحدودة",
      nameEn: "Buyer Trading LLC",
      vatNumber: "300000000000003",
      street: "Tahlia Street",
      buildingNumber: "1111",
      additionalNumber: "2222",
      district: "Al Rawdah",
      city: "Jeddah",
      postalCode: "23435",
    },
    update: {},
  });
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (e) => {
    console.error(e);
    await prisma.$disconnect();
    process.exit(1);
  });
