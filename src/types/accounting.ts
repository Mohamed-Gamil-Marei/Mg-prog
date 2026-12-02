export type AccountType = 'ASSET' | 'LIABILITY' | 'EQUITY' | 'REVENUE' | 'COGS' | 'EXPENSE';
export type AccountNature = 'DEBIT' | 'CREDIT';
export type DocumentStatus = 'DRAFT' | 'POSTED' | 'REVERSED';
export type SourceType =
  | 'OPENING'
  | 'MANUAL'
  | 'PURCHASE_INVOICE'
  | 'IMPORT_SHIPMENT'
  | 'LANDED_COST'
  | 'SALES_INVOICE'
  | 'RECEIPT_VOUCHER'
  | 'PAYMENT_VOUCHER'
  | 'CHEQUE_ACTION'
  | 'FX_REVALUATION'
  | 'INVENTORY_COUNT'
  | 'REVERSAL';

export interface CompanyMeta {
  id: string;
  slug: string;
  nameAr: string;
  nameEn: string;
  legalForm: 'SOLE' | 'PARTNERSHIP' | 'LLC' | 'JSC';
  activity: string;
  taxNumber: string;
  commercialReg: string;
  taxCardNumber: string;
  taxOffice: string;
  address: string;
  governorate: string;
  phone: string;
  email: string;
  website: string;
  logoBase64?: string;
  bankDetailsFooter: string;
  ownerName: string;
  fiscalYearStart: string; // YYYY-MM-DD
  openingBalancesDate: string; // YYYY-MM-DD
  localCurrency: string; // EGP
  decimalPlaces: number;
  vatRegistered: boolean;
  defaultVatRate: number; // 14
  defaultTableTaxRate: number; // 0
  defaultWhtRate: number; // 1
  enableCostCenters: boolean;
  preventNegativeStock: boolean;
  setupCompleted: boolean;
  createdAt: string;
}

export interface Account {
  id: string;
  code: string;
  nameAr: string;
  nameEn: string;
  type: AccountType;
  nature: AccountNature;
  parentId: string | null;
  level: number;
  isParent: boolean; // T: تجميعي (لا يقبل الترحيل), F: فرعي (يقبل الترحيل)
  currency: string; // EGP, USD, CNY, EUR...
  isActive: boolean;
  systemKey?: string; // مفتاح نظامي لربط القيود التلقائية
}

export interface Currency {
  code: string;
  nameAr: string;
  nameEn: string;
  symbol: string;
  decimals: number;
  isLocal: boolean;
  isActive: boolean;
}

export interface ExchangeRate {
  id: string;
  currencyCode: string;
  date: string; // YYYY-MM-DD
  rateToLocal: string; // Decimal string
  notes?: string;
}

export interface CostCenter {
  id: string;
  code: string;
  nameAr: string;
  nameEn: string;
  isActive: boolean;
}

export interface JournalLine {
  id: string;
  accountId: string;
  accountCode: string;
  accountNameAr: string;
  description: string;
  currency: string;
  exchangeRate: string; // Decimal string
  foreignDebit: string; // Decimal string
  foreignCredit: string; // Decimal string
  debit: string; // Local EGP Decimal string
  credit: string; // Local EGP Decimal string
  costCenterId?: string;
  partyId?: string;
}

export interface JournalEntry {
  id: string;
  entryNumber: string; // JE-2026-0001
  date: string; // YYYY-MM-DD
  sourceType: SourceType;
  sourceRef: string; // رقم المستند المصدر
  sourceId?: string;
  description: string;
  status: DocumentStatus;
  totalDebit: string;
  totalCredit: string;
  reversedByEntryId?: string;
  reversesEntryId?: string;
  createdBy: string;
  createdAt: string;
  postedAt?: string;
  lines: JournalLine[];
}

export type ItemCategory = 'EQUIPMENT' | 'SPARE_PART' | 'TIRE';

export interface Item {
  id: string;
  code: string;
  nameAr: string;
  nameEn: string;
  category: ItemCategory;
  subCategory: string;
  unit: string;
  altUnit?: string;
  conversionFactor?: number;
  brand: string;
  originCountry: string;
  hsCode: string; // البند الجمركي
  gs1Code?: string; // كود الفاتورة الإلكترونية المصرية
  defaultSalePrice: string;
  minStockLevel: number;
  weightedAvgCost: string; // للقطع والكاوتش
  totalQtyOnHand: number;
  // حقول المعدات
  model?: string;
  yearOfManufacture?: number;
  // حقول قطع الغيار
  partNumberOem?: string;
  altPartNumbers?: string;
  compatibleModels?: string;
  warehouseLocation?: string; // رف/صف
  // حقول الكاوتش
  tireSize?: string; // 315/80R22.5
  tireType?: 'TRUCK' | 'LOADER' | 'AGRICULTURAL' | 'PASSENGER';
  plyRating?: string; // 18PR / 20PR
  dotWeekYear?: string; // 3525
  isActive: boolean;
}

export interface EquipmentUnit {
  id: string;
  itemId: string;
  itemCode: string;
  itemNameAr: string;
  serialNumber: string; // الرقم التسلسلي
  chassisNumber: string; // رقم الشاسيه
  engineNumber: string; // رقم المحرك
  year: number;
  model: string;
  operatingHours: number;
  color: string;
  warehouseId: string;
  status: 'IN_TRANSIT' | 'IN_STOCK' | 'RESERVED' | 'SOLD';
  purchaseForeignCost: string;
  purchaseCurrency: string;
  actualLandedCostEgp: string; // التكلفة الفعلية النهائية بعد الجمارك والشحن
  shipmentId?: string;
  salesInvoiceId?: string;
}

export interface Warehouse {
  id: string;
  code: string;
  nameAr: string;
  location: string;
  keeperName: string;
  isActive: boolean;
}

export interface StockTransaction {
  id: string;
  date: string;
  warehouseId: string;
  itemId: string;
  equipmentUnitId?: string;
  type: 'IN_PURCHASE' | 'IN_IMPORT' | 'OUT_SALE' | 'TRANSFER' | 'COUNT_ADJ' | 'OPENING';
  referenceNumber: string;
  qtyIn: number;
  qtyOut: number;
  unitCostEgp: string;
  totalCostEgp: string;
  notes?: string;
}

export interface Party {
  id: string;
  code: string;
  type: 'CUSTOMER' | 'SUPPLIER';
  origin: 'LOCAL' | 'FOREIGN';
  nameAr: string;
  nameEn: string;
  country: string;
  currency: string;
  taxNumber: string;
  commercialReg: string;
  phone: string;
  address: string;
  paymentTermsDays: number;
  creditLimitEgp: string;
  whtRate: number; // نسبة الخصم والإضافة
  accountId: string; // الحساب الفرعي في الشجرة
  isActive: boolean;
}

export interface LandedCostExpense {
  id: string;
  type:
    | 'CUSTOMS_DUTY'
    | 'IMPORT_VAT'
    | 'TABLE_TAX'
    | 'PORT_FEES'
    | 'CLEARANCE_FEES'
    | 'INLAND_TRANSPORT'
    | 'INSURANCE'
    | 'INSPECTION'
    | 'DEMURRAGE'
    | 'BANK_LC_COMMISSION';
  labelAr: string;
  amountForeign: string;
  currency: string;
  exchangeRate: string;
  amountEgp: string;
  capitalizeToCost: boolean; // هل يحمل على تكلفة البضاعة أم مدخلات ضريبة/مصروف
  paidFromAccountId: string;
}

export interface ShipmentLine {
  id: string;
  itemId: string;
  itemCode: string;
  itemNameAr: string;
  category: ItemCategory;
  qty: number;
  weightKg: number;
  volumeCbm: number;
  unitPriceForeign: string;
  totalForeign: string;
  fobEgp: string;
  allocatedExpensesEgp: string;
  totalLandedCostEgp: string;
  unitLandedCostEgp: string;
  equipmentUnits?: {
    serialNumber: string;
    chassisNumber: string;
    engineNumber: string;
    year: number;
    model: string;
    operatingHours: number;
    color: string;
  }[];
}

export interface ImportShipment {
  id: string;
  shipmentNumber: string; // SHP-2026-0001
  supplierId: string;
  supplierNameAr: string;
  blNumber: string; // رقم البوليصة
  shippingLine: string;
  portOfLoading: string;
  portOfDischarge: string;
  shipDate: string;
  etaDate: string;
  actualArrivalDate?: string;
  containerNumbers: string;
  lcNumber?: string; // رقم الاعتماد المستندي
  currency: string;
  exchangeRate: string;
  allocationMethod: 'VALUE' | 'WEIGHT' | 'QTY' | 'VOLUME';
  status: 'SHIPPED_IN_TRANSIT' | 'ARRIVED_PORT' | 'CLEARED_RECEIVED';
  warehouseId: string;
  totalFobForeign: string;
  totalFobEgp: string;
  totalCapitalizedExpensesEgp: string;
  totalImportVatEgp: string;
  totalFinalLandedEgp: string;
  transitJournalEntryId?: string;
  landedJournalEntryId?: string;
  lines: ShipmentLine[];
  expenses: LandedCostExpense[];
}

export interface InvoiceLine {
  id: string;
  itemId: string;
  itemCode: string;
  itemNameAr: string;
  category: ItemCategory;
  equipmentUnitId?: string;
  serialNumber?: string;
  qty: number;
  unitPrice: string;
  discountAmount: string;
  netAmount: string;
  unitCostEgp: string;
  totalCostEgp: string;
}

export interface Invoice {
  id: string;
  invoiceNumber: string;
  type: 'LOCAL_PURCHASE' | 'SALES';
  date: string;
  dueDate: string;
  partyId: string;
  partyNameAr: string;
  warehouseId: string;
  currency: string;
  exchangeRate: string;
  subtotal: string;
  discountTotal: string;
  vatRate: number;
  vatAmount: string;
  tableTaxRate: number;
  tableTaxAmount: string;
  whtRate: number;
  whtAmount: string; // ضريبة الخصم والإضافة
  grandTotalForeign: string;
  grandTotalEgp: string;
  totalCogsEgp: string; // تكلفة البضاعة المباعة
  paidAmountEgp: string;
  paymentMethod: 'CREDIT' | 'CASH' | 'INSTALLMENTS';
  salesRep?: string;
  status: DocumentStatus;
  journalEntryId?: string;
  lines: InvoiceLine[];
}

export interface TreasuryVoucher {
  id: string;
  voucherNumber: string;
  type: 'RECEIPT' | 'PAYMENT' | 'CURRENCY_EXCHANGE';
  date: string;
  method: 'CASH' | 'BANK' | 'CHEQUE';
  treasuryAccountId: string;
  counterAccountId: string;
  partyId?: string;
  linkedInvoiceId?: string;
  currency: string;
  exchangeRate: string;
  invoiceOriginalRate?: string;
  amountForeign: string;
  amountEgp: string;
  fxDiffEgp: string; // فرق عملة محقق (+ ربح / - خسارة)
  description: string;
  journalEntryId: string;
}

export interface Cheque {
  id: string;
  chequeNumber: string;
  direction: 'INCOMING' | 'OUTGOING';
  bankName: string;
  issueDate: string;
  dueDate: string;
  partyId: string;
  partyNameAr: string;
  currency: string;
  exchangeRate: string;
  amountForeign: string;
  amountEgp: string;
  status: 'UNDER_COLLECTION' | 'COLLECTED' | 'BOUNCED' | 'ISSUED' | 'CLEARED' | 'RETURNED';
  settlementAccountId: string;
  lastJournalEntryId: string;
}

export interface PeriodLock {
  id: string;
  yearMonth: string; // YYYY-MM
  isLocked: boolean;
  lockedBy: string;
  lockedAt: string;
  notes?: string;
}

export interface DocumentSequence {
  prefix: string;
  year: number;
  lastNumber: number;
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  userName: string;
  userRole: string;
  action: 'CREATE' | 'UPDATE' | 'POST' | 'REVERSE' | 'LOCK_PERIOD' | 'BACKUP' | 'SETUP' | 'IMPORT' | 'ROLLBACK' | 'DELETE_ATTACHMENT';
  entityType: string;
  entityRef: string;
  detailsAr: string;
}

export interface AppUser {
  id: string;
  username: string;
  fullNameAr: string;
  role: 'ADMIN' | 'ACCOUNTANT' | 'STOREKEEPER' | 'SALES' | 'VIEWER';
  isActive: boolean;
}

export type AttachmentCategory =
  | 'SUPPLIER_INVOICE'
  | 'BILL_OF_LADING'
  | 'CERTIFICATE_OF_ORIGIN'
  | 'TRANSFER_RECEIPT'
  | 'CHEQUE_IMAGE'
  | 'INVOICE_PDF_SNAPSHOT'
  | 'OTHER';

export interface DocumentAttachment {
  id: string;
  entityType: 'INVOICE' | 'SHIPMENT' | 'VOUCHER' | 'JOURNAL' | 'PARTY' | 'ITEM';
  entityId: string;
  entityRef: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  sha256Hash: string;
  category: AttachmentCategory;
  notes: string;
  dataUrl: string; // Blob base64 in IndexedDB preview, or relative path data/companies/<slug>/attachments/YYYY/MM/ in Desktop
  uploadedBy: string;
  uploadedAt: string;
}

export type ImportEntityType =
  | 'ITEMS'
  | 'CUSTOMERS'
  | 'SUPPLIERS'
  | 'ACCOUNTS'
  | 'OPENING_BALANCES'
  | 'EXCHANGE_RATES';

export interface ImportBatchRecord {
  id: string;
  batchNumber: string;
  entityType: ImportEntityType;
  fileName: string;
  importedBy: string;
  importedAt: string;
  totalRows: number;
  validRowsCount: number;
  errorRowsCount: number;
  duplicatePolicy: 'SKIP' | 'UPDATE' | 'ERROR';
  status: 'COMPLETED' | 'ROLLED_BACK';
  createdEntityIds: string[];
}
