-- CreateTable
CREATE TABLE "AppSettings" (
    "id" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "webhookUrl" TEXT,
    "webhookSecret" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AppSettings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Seller" (
    "id" TEXT NOT NULL,
    "nameAr" TEXT NOT NULL,
    "nameEn" TEXT NOT NULL,
    "vatNumber" TEXT NOT NULL,
    "crNumber" TEXT NOT NULL,
    "street" TEXT NOT NULL,
    "buildingNumber" TEXT NOT NULL,
    "additionalNumber" TEXT NOT NULL,
    "district" TEXT NOT NULL,
    "city" TEXT NOT NULL,
    "postalCode" TEXT NOT NULL,
    "countryCode" TEXT NOT NULL DEFAULT 'SA',
    "industry" TEXT NOT NULL DEFAULT 'Retail',
    "environment" TEXT NOT NULL DEFAULT 'developer',

    CONSTRAINT "Seller_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EgsUnit" (
    "id" TEXT NOT NULL,
    "sellerId" TEXT NOT NULL,
    "commonName" TEXT NOT NULL,
    "serialNumber" TEXT NOT NULL,
    "organizationUnit" TEXT NOT NULL,
    "encryptedPrivateKey" TEXT NOT NULL,
    "csrPem" TEXT,
    "csrBase64" TEXT,
    "complianceCsid" TEXT,
    "complianceSecret" TEXT,
    "complianceRequestId" TEXT,
    "productionCsid" TEXT,
    "productionSecret" TEXT,
    "productionRequestId" TEXT,
    "onboardedAt" TIMESTAMP(3),
    "icv" INTEGER NOT NULL DEFAULT 0,
    "pih" TEXT,

    CONSTRAINT "EgsUnit_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Product" (
    "id" TEXT NOT NULL,
    "sku" TEXT NOT NULL,
    "nameAr" TEXT NOT NULL,
    "nameEn" TEXT NOT NULL,
    "unitPrice" TEXT NOT NULL,
    "vatRate" TEXT NOT NULL DEFAULT '15',
    "active" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "Product_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Customer" (
    "id" TEXT NOT NULL,
    "nameAr" TEXT NOT NULL,
    "nameEn" TEXT NOT NULL,
    "vatNumber" TEXT,
    "street" TEXT,
    "buildingNumber" TEXT,
    "additionalNumber" TEXT,
    "district" TEXT,
    "city" TEXT,
    "postalCode" TEXT,

    CONSTRAINT "Customer_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Invoice" (
    "id" TEXT NOT NULL,
    "number" TEXT NOT NULL,
    "uuid" TEXT NOT NULL,
    "typeCode" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "customerId" TEXT,
    "customerVat" TEXT,
    "customerName" TEXT,
    "billingReference" TEXT,
    "noteReason" TEXT,
    "taxExclusive" TEXT NOT NULL,
    "vatAmount" TEXT NOT NULL,
    "taxInclusive" TEXT NOT NULL,
    "invoiceHash" TEXT,
    "qrTlv" TEXT,
    "signedXml" TEXT,
    "zatcaResponse" TEXT,
    "zatcaStatus" TEXT,
    "pdfBytes" BYTEA,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Invoice_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InvoiceLine" (
    "id" TEXT NOT NULL,
    "invoiceId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "quantity" TEXT NOT NULL,
    "unitPrice" TEXT NOT NULL,
    "lineTotal" TEXT NOT NULL,
    "vatAmount" TEXT NOT NULL,

    CONSTRAINT "InvoiceLine_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ApiKey" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "keyHash" TEXT NOT NULL,
    "prefix" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastUsedAt" TIMESTAMP(3),

    CONSTRAINT "ApiKey_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AuditEvent" (
    "id" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "detail" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AuditEvent_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "EgsUnit_sellerId_key" ON "EgsUnit"("sellerId");
CREATE UNIQUE INDEX "Product_sku_key" ON "Product"("sku");
CREATE UNIQUE INDEX "Invoice_number_key" ON "Invoice"("number");
CREATE UNIQUE INDEX "Invoice_uuid_key" ON "Invoice"("uuid");
CREATE UNIQUE INDEX "ApiKey_keyHash_key" ON "ApiKey"("keyHash");

ALTER TABLE "EgsUnit" ADD CONSTRAINT "EgsUnit_sellerId_fkey" FOREIGN KEY ("sellerId") REFERENCES "Seller"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Invoice" ADD CONSTRAINT "Invoice_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "InvoiceLine" ADD CONSTRAINT "InvoiceLine_invoiceId_fkey" FOREIGN KEY ("invoiceId") REFERENCES "Invoice"("id") ON DELETE CASCADE ON UPDATE CASCADE;
