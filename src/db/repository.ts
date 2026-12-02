import Dexie, { Table } from 'dexie';
import {
  Account,
  AppUser,
  AuditLogEntry,
  Cheque,
  CompanyMeta,
  CostCenter,
  Currency,
  DocumentAttachment,
  DocumentSequence,
  EquipmentUnit,
  ExchangeRate,
  ImportBatchRecord,
  ImportShipment,
  Invoice,
  Item,
  JournalEntry,
  Party,
  PeriodLock,
  StockTransaction,
  TreasuryVoucher,
  Warehouse,
} from '../types/accounting';

export interface CompanyBackupPayload {
  version: number;
  exportedAt: string;
  companyMeta: CompanyMeta;
  accounts: Account[];
  currencies: Currency[];
  exchangeRates: ExchangeRate[];
  costCenters: CostCenter[];
  journalEntries: JournalEntry[];
  items: Item[];
  equipmentUnits: EquipmentUnit[];
  warehouses: Warehouse[];
  stockTransactions: StockTransaction[];
  parties: Party[];
  importShipments: ImportShipment[];
  invoices: Invoice[];
  treasuryVouchers: TreasuryVoucher[];
  cheques: Cheque[];
  periodLocks: PeriodLock[];
  sequences: DocumentSequence[];
  auditLogs: AuditLogEntry[];
  users: AppUser[];
  attachments?: DocumentAttachment[];
  importBatches?: ImportBatchRecord[];
}

export interface IAccountingRepository {
  getCompanyMeta(): Promise<CompanyMeta | undefined>;
  saveCompanyMeta(meta: CompanyMeta): Promise<void>;

  getAccounts(): Promise<Account[]>;
  saveAccount(account: Account): Promise<void>;
  saveAccountsBulk(accounts: Account[]): Promise<void>;

  getCurrencies(): Promise<Currency[]>;
  saveCurrency(currency: Currency): Promise<void>;
  saveCurrenciesBulk(currencies: Currency[]): Promise<void>;

  getExchangeRates(): Promise<ExchangeRate[]>;
  saveExchangeRate(rate: ExchangeRate): Promise<void>;
  saveExchangeRatesBulk(rates: ExchangeRate[]): Promise<void>;

  getCostCenters(): Promise<CostCenter[]>;
  saveCostCenter(cc: CostCenter): Promise<void>;

  getJournalEntries(): Promise<JournalEntry[]>;
  getJournalEntryById(id: string): Promise<JournalEntry | undefined>;
  saveJournalEntry(entry: JournalEntry): Promise<void>;

  getItems(): Promise<Item[]>;
  saveItem(item: Item): Promise<void>;
  saveItemsBulk(items: Item[]): Promise<void>;

  getEquipmentUnits(): Promise<EquipmentUnit[]>;
  saveEquipmentUnit(unit: EquipmentUnit): Promise<void>;
  saveEquipmentUnitsBulk(units: EquipmentUnit[]): Promise<void>;

  getWarehouses(): Promise<Warehouse[]>;
  saveWarehouse(wh: Warehouse): Promise<void>;
  saveWarehousesBulk(whs: Warehouse[]): Promise<void>;

  getStockTransactions(): Promise<StockTransaction[]>;
  saveStockTransaction(tx: StockTransaction): Promise<void>;

  getParties(): Promise<Party[]>;
  saveParty(party: Party): Promise<void>;
  savePartiesBulk(parties: Party[]): Promise<void>;

  getImportShipments(): Promise<ImportShipment[]>;
  saveImportShipment(shipment: ImportShipment): Promise<void>;

  getInvoices(): Promise<Invoice[]>;
  saveInvoice(invoice: Invoice): Promise<void>;

  getTreasuryVouchers(): Promise<TreasuryVoucher[]>;
  saveTreasuryVoucher(voucher: TreasuryVoucher): Promise<void>;

  getCheques(): Promise<Cheque[]>;
  saveCheque(cheque: Cheque): Promise<void>;

  getPeriodLocks(): Promise<PeriodLock[]>;
  savePeriodLock(lock: PeriodLock): Promise<void>;

  getNextSequenceNumber(prefix: string, year: number): Promise<string>;

  getAuditLogs(): Promise<AuditLogEntry[]>;
  addAuditLog(entry: Omit<AuditLogEntry, 'id' | 'timestamp'>): Promise<void>;

  getUsers(): Promise<AppUser[]>;
  saveUser(user: AppUser): Promise<void>;

  getAttachments(): Promise<DocumentAttachment[]>;
  saveAttachment(att: DocumentAttachment): Promise<void>;
  deleteAttachment(id: string): Promise<void>;

  getImportBatches(): Promise<ImportBatchRecord[]>;
  saveImportBatch(batch: ImportBatchRecord): Promise<void>;
  rollbackImportBatch(batchId: string): Promise<void>;

  exportFullBackup(): Promise<CompanyBackupPayload>;
  importFullBackup(payload: CompanyBackupPayload): Promise<void>;
  clearAllTransactions(): Promise<void>;
}

class CompanyDexieDatabase extends Dexie {
  companyMeta!: Table<CompanyMeta, string>;
  accounts!: Table<Account, string>;
  currencies!: Table<Currency, string>;
  exchangeRates!: Table<ExchangeRate, string>;
  costCenters!: Table<CostCenter, string>;
  journalEntries!: Table<JournalEntry, string>;
  items!: Table<Item, string>;
  equipmentUnits!: Table<EquipmentUnit, string>;
  warehouses!: Table<Warehouse, string>;
  stockTransactions!: Table<StockTransaction, string>;
  parties!: Table<Party, string>;
  importShipments!: Table<ImportShipment, string>;
  invoices!: Table<Invoice, string>;
  treasuryVouchers!: Table<TreasuryVoucher, string>;
  cheques!: Table<Cheque, string>;
  periodLocks!: Table<PeriodLock, string>;
  sequences!: Table<DocumentSequence, string>;
  auditLogs!: Table<AuditLogEntry, string>;
  users!: Table<AppUser, string>;
  attachments!: Table<DocumentAttachment, string>;
  importBatches!: Table<ImportBatchRecord, string>;

  constructor(companyId: string) {
    super(`AlMizanERP_${companyId}`);
    this.version(2).stores({
      companyMeta: 'id, slug',
      accounts: 'id, code, parentId, type, systemKey',
      currencies: 'code, isLocal',
      exchangeRates: 'id, currencyCode, date',
      costCenters: 'id, code',
      journalEntries: 'id, entryNumber, date, sourceType, status',
      items: 'id, code, category, partNumberOem, tireSize, hsCode',
      equipmentUnits: 'id, itemId, serialNumber, chassisNumber, status, warehouseId',
      warehouses: 'id, code',
      stockTransactions: 'id, date, warehouseId, itemId, type',
      parties: 'id, code, type, origin, taxNumber, accountId',
      importShipments: 'id, shipmentNumber, supplierId, blNumber, status',
      invoices: 'id, invoiceNumber, type, date, partyId, status',
      treasuryVouchers: 'id, voucherNumber, type, date, partyId',
      cheques: 'id, chequeNumber, direction, dueDate, status, partyId',
      periodLocks: 'id, yearMonth',
      sequences: 'prefix',
      auditLogs: 'id, timestamp, action, entityType',
      users: 'id, username, role',
      attachments: 'id, entityType, entityId, sha256Hash',
      importBatches: 'id, batchNumber, entityType, status',
    });
  }
}

export class DexieAccountingRepository implements IAccountingRepository {
  private db: CompanyDexieDatabase;

  constructor(companyId: string) {
    this.db = new CompanyDexieDatabase(companyId);
  }

  async getCompanyMeta(): Promise<CompanyMeta | undefined> {
    const all = await this.db.companyMeta.toArray();
    return all[0];
  }

  async saveCompanyMeta(meta: CompanyMeta): Promise<void> {
    await this.db.companyMeta.put(meta);
  }

  async getAccounts(): Promise<Account[]> {
    const list = await this.db.accounts.toArray();
    return list.sort((a, b) => a.code.localeCompare(b.code));
  }

  async saveAccount(account: Account): Promise<void> {
    await this.db.accounts.put(account);
  }

  async saveAccountsBulk(accounts: Account[]): Promise<void> {
    await this.db.accounts.bulkPut(accounts);
  }

  async getCurrencies(): Promise<Currency[]> {
    return this.db.currencies.toArray();
  }

  async saveCurrency(currency: Currency): Promise<void> {
    await this.db.currencies.put(currency);
  }

  async saveCurrenciesBulk(currencies: Currency[]): Promise<void> {
    await this.db.currencies.bulkPut(currencies);
  }

  async getExchangeRates(): Promise<ExchangeRate[]> {
    const list = await this.db.exchangeRates.toArray();
    return list.sort((a, b) => b.date.localeCompare(a.date));
  }

  async saveExchangeRate(rate: ExchangeRate): Promise<void> {
    await this.db.exchangeRates.put(rate);
  }

  async saveExchangeRatesBulk(rates: ExchangeRate[]): Promise<void> {
    await this.db.exchangeRates.bulkPut(rates);
  }

  async getCostCenters(): Promise<CostCenter[]> {
    return this.db.costCenters.toArray();
  }

  async saveCostCenter(cc: CostCenter): Promise<void> {
    await this.db.costCenters.put(cc);
  }

  async getJournalEntries(): Promise<JournalEntry[]> {
    const list = await this.db.journalEntries.toArray();
    return list.sort((a, b) => b.date.localeCompare(a.date) || b.entryNumber.localeCompare(a.entryNumber));
  }

  async getJournalEntryById(id: string): Promise<JournalEntry | undefined> {
    return this.db.journalEntries.get(id);
  }

  async saveJournalEntry(entry: JournalEntry): Promise<void> {
    await this.db.journalEntries.put(entry);
  }

  async getItems(): Promise<Item[]> {
    const list = await this.db.items.toArray();
    return list.sort((a, b) => a.code.localeCompare(b.code));
  }

  async saveItem(item: Item): Promise<void> {
    await this.db.items.put(item);
  }

  async saveItemsBulk(items: Item[]): Promise<void> {
    await this.db.items.bulkPut(items);
  }

  async getEquipmentUnits(): Promise<EquipmentUnit[]> {
    return this.db.equipmentUnits.toArray();
  }

  async saveEquipmentUnit(unit: EquipmentUnit): Promise<void> {
    await this.db.equipmentUnits.put(unit);
  }

  async saveEquipmentUnitsBulk(units: EquipmentUnit[]): Promise<void> {
    await this.db.equipmentUnits.bulkPut(units);
  }

  async getWarehouses(): Promise<Warehouse[]> {
    return this.db.warehouses.toArray();
  }

  async saveWarehouse(wh: Warehouse): Promise<void> {
    await this.db.warehouses.put(wh);
  }

  async saveWarehousesBulk(whs: Warehouse[]): Promise<void> {
    await this.db.warehouses.bulkPut(whs);
  }

  async getStockTransactions(): Promise<StockTransaction[]> {
    const list = await this.db.stockTransactions.toArray();
    return list.sort((a, b) => b.date.localeCompare(a.date));
  }

  async saveStockTransaction(tx: StockTransaction): Promise<void> {
    await this.db.stockTransactions.put(tx);
  }

  async getParties(): Promise<Party[]> {
    const list = await this.db.parties.toArray();
    return list.sort((a, b) => a.code.localeCompare(b.code));
  }

  async saveParty(party: Party): Promise<void> {
    await this.db.parties.put(party);
  }

  async savePartiesBulk(parties: Party[]): Promise<void> {
    await this.db.parties.bulkPut(parties);
  }

  async getImportShipments(): Promise<ImportShipment[]> {
    const list = await this.db.importShipments.toArray();
    return list.sort((a, b) => b.shipDate.localeCompare(a.shipDate));
  }

  async saveImportShipment(shipment: ImportShipment): Promise<void> {
    await this.db.importShipments.put(shipment);
  }

  async getInvoices(): Promise<Invoice[]> {
    const list = await this.db.invoices.toArray();
    return list.sort((a, b) => b.date.localeCompare(a.date));
  }

  async saveInvoice(invoice: Invoice): Promise<void> {
    await this.db.invoices.put(invoice);
  }

  async getTreasuryVouchers(): Promise<TreasuryVoucher[]> {
    const list = await this.db.treasuryVouchers.toArray();
    return list.sort((a, b) => b.date.localeCompare(a.date));
  }

  async saveTreasuryVoucher(voucher: TreasuryVoucher): Promise<void> {
    await this.db.treasuryVouchers.put(voucher);
  }

  async getCheques(): Promise<Cheque[]> {
    const list = await this.db.cheques.toArray();
    return list.sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  }

  async saveCheque(cheque: Cheque): Promise<void> {
    await this.db.cheques.put(cheque);
  }

  async getPeriodLocks(): Promise<PeriodLock[]> {
    return this.db.periodLocks.toArray();
  }

  async savePeriodLock(lock: PeriodLock): Promise<void> {
    await this.db.periodLocks.put(lock);
  }

  async getNextSequenceNumber(prefix: string, year: number): Promise<string> {
    const existing = await this.db.sequences.get(prefix);
    const nextNum = existing && existing.year === year ? existing.lastNumber + 1 : 1;
    await this.db.sequences.put({ prefix, year, lastNumber: nextNum });
    return `${prefix}-${year}-${String(nextNum).padStart(4, '0')}`;
  }

  async getAuditLogs(): Promise<AuditLogEntry[]> {
    const list = await this.db.auditLogs.toArray();
    return list.sort((a, b) => b.timestamp.localeCompare(a.timestamp));
  }

  async addAuditLog(entry: Omit<AuditLogEntry, 'id' | 'timestamp'>): Promise<void> {
    await this.db.auditLogs.put({
      ...entry,
      id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      timestamp: new Date().toISOString(),
    });
  }

  async getUsers(): Promise<AppUser[]> {
    return this.db.users.toArray();
  }

  async saveUser(user: AppUser): Promise<void> {
    await this.db.users.put(user);
  }

  async getAttachments(): Promise<DocumentAttachment[]> {
    const list = await this.db.attachments.toArray();
    return list.sort((a, b) => b.uploadedAt.localeCompare(a.uploadedAt));
  }

  async saveAttachment(att: DocumentAttachment): Promise<void> {
    const dup = await this.db.attachments
      .where('sha256Hash')
      .equals(att.sha256Hash)
      .filter((x) => x.entityId === att.entityId)
      .first();
    if (dup) {
      throw new Error(`هذا الملف مرفق بالفعل بنفس المحتوى (SHA-256: ${att.sha256Hash.slice(0, 10)}...) على هذا المستند.`);
    }
    await this.db.attachments.put(att);
  }

  async deleteAttachment(id: string): Promise<void> {
    await this.db.attachments.delete(id);
  }

  async getImportBatches(): Promise<ImportBatchRecord[]> {
    const list = await this.db.importBatches.toArray();
    return list.sort((a, b) => b.importedAt.localeCompare(a.importedAt));
  }

  async saveImportBatch(batch: ImportBatchRecord): Promise<void> {
    await this.db.importBatches.put(batch);
  }

  async rollbackImportBatch(batchId: string): Promise<void> {
    const batch = await this.db.importBatches.get(batchId);
    if (!batch) throw new Error('دفعة الاستيراد غير موجودة.');
    if (batch.status === 'ROLLED_BACK') throw new Error('تم التراجع عن هذه الدفعة مسبقاً.');

    if (batch.entityType === 'ITEMS') {
      const txList = await this.db.stockTransactions.toArray();
      const used = txList.some((tx) => batch.createdEntityIds.includes(tx.itemId));
      if (used) {
        throw new Error('لا يمكن التراجع عن الدفعة لأن بعض الأصناف المستوردة تم ترحيل حركات مخزنية أو فواتير عليها.');
      }
      await this.db.items.bulkDelete(batch.createdEntityIds);
    } else if (batch.entityType === 'CUSTOMERS' || batch.entityType === 'SUPPLIERS') {
      await this.db.parties.bulkDelete(batch.createdEntityIds);
    } else if (batch.entityType === 'ACCOUNTS') {
      await this.db.accounts.bulkDelete(batch.createdEntityIds);
    } else if (batch.entityType === 'EXCHANGE_RATES') {
      await this.db.exchangeRates.bulkDelete(batch.createdEntityIds);
    } else if (batch.entityType === 'OPENING_BALANCES') {
      await this.db.journalEntries.bulkDelete(batch.createdEntityIds);
    }

    batch.status = 'ROLLED_BACK';
    await this.db.importBatches.put(batch);
  }

  async exportFullBackup(): Promise<CompanyBackupPayload> {
    const meta = await this.getCompanyMeta();
    if (!meta) throw new Error('لا توجد بيانات منشأة للتصدير');
    return {
      version: 2,
      exportedAt: new Date().toISOString(),
      companyMeta: meta,
      accounts: await this.getAccounts(),
      currencies: await this.getCurrencies(),
      exchangeRates: await this.getExchangeRates(),
      costCenters: await this.getCostCenters(),
      journalEntries: await this.getJournalEntries(),
      items: await this.getItems(),
      equipmentUnits: await this.getEquipmentUnits(),
      warehouses: await this.getWarehouses(),
      stockTransactions: await this.getStockTransactions(),
      parties: await this.getParties(),
      importShipments: await this.getImportShipments(),
      invoices: await this.getInvoices(),
      treasuryVouchers: await this.getTreasuryVouchers(),
      cheques: await this.getCheques(),
      periodLocks: await this.getPeriodLocks(),
      sequences: await this.db.sequences.toArray(),
      auditLogs: await this.getAuditLogs(),
      users: await this.getUsers(),
      attachments: await this.getAttachments(),
      importBatches: await this.getImportBatches(),
    };
  }

  async importFullBackup(payload: CompanyBackupPayload): Promise<void> {
    await this.db.transaction(
      'rw',
      [
        this.db.companyMeta,
        this.db.accounts,
        this.db.currencies,
        this.db.exchangeRates,
        this.db.costCenters,
        this.db.journalEntries,
        this.db.items,
        this.db.equipmentUnits,
        this.db.warehouses,
        this.db.stockTransactions,
        this.db.parties,
        this.db.importShipments,
        this.db.invoices,
        this.db.treasuryVouchers,
        this.db.cheques,
        this.db.periodLocks,
        this.db.sequences,
        this.db.auditLogs,
        this.db.users,
        this.db.attachments,
        this.db.importBatches,
      ],
      async () => {
        await this.db.companyMeta.clear();
        await this.db.accounts.clear();
        await this.db.currencies.clear();
        await this.db.exchangeRates.clear();
        await this.db.costCenters.clear();
        await this.db.journalEntries.clear();
        await this.db.items.clear();
        await this.db.equipmentUnits.clear();
        await this.db.warehouses.clear();
        await this.db.stockTransactions.clear();
        await this.db.parties.clear();
        await this.db.importShipments.clear();
        await this.db.invoices.clear();
        await this.db.treasuryVouchers.clear();
        await this.db.cheques.clear();
        await this.db.periodLocks.clear();
        await this.db.sequences.clear();
        await this.db.auditLogs.clear();
        await this.db.users.clear();
        await this.db.attachments.clear();
        await this.db.importBatches.clear();

        if (payload.companyMeta) await this.db.companyMeta.put(payload.companyMeta);
        if (payload.accounts?.length) await this.db.accounts.bulkPut(payload.accounts);
        if (payload.currencies?.length) await this.db.currencies.bulkPut(payload.currencies);
        if (payload.exchangeRates?.length) await this.db.exchangeRates.bulkPut(payload.exchangeRates);
        if (payload.costCenters?.length) await this.db.costCenters.bulkPut(payload.costCenters);
        if (payload.journalEntries?.length) await this.db.journalEntries.bulkPut(payload.journalEntries);
        if (payload.items?.length) await this.db.items.bulkPut(payload.items);
        if (payload.equipmentUnits?.length) await this.db.equipmentUnits.bulkPut(payload.equipmentUnits);
        if (payload.warehouses?.length) await this.db.warehouses.bulkPut(payload.warehouses);
        if (payload.stockTransactions?.length) await this.db.stockTransactions.bulkPut(payload.stockTransactions);
        if (payload.parties?.length) await this.db.parties.bulkPut(payload.parties);
        if (payload.importShipments?.length) await this.db.importShipments.bulkPut(payload.importShipments);
        if (payload.invoices?.length) await this.db.invoices.bulkPut(payload.invoices);
        if (payload.treasuryVouchers?.length) await this.db.treasuryVouchers.bulkPut(payload.treasuryVouchers);
        if (payload.cheques?.length) await this.db.cheques.bulkPut(payload.cheques);
        if (payload.periodLocks?.length) await this.db.periodLocks.bulkPut(payload.periodLocks);
        if (payload.sequences?.length) await this.db.sequences.bulkPut(payload.sequences);
        if (payload.auditLogs?.length) await this.db.auditLogs.bulkPut(payload.auditLogs);
        if (payload.users?.length) await this.db.users.bulkPut(payload.users);
        if (payload.attachments?.length) await this.db.attachments.bulkPut(payload.attachments);
        if (payload.importBatches?.length) await this.db.importBatches.bulkPut(payload.importBatches);
      }
    );
  }

  async clearAllTransactions(): Promise<void> {
    await this.db.journalEntries.clear();
    await this.db.stockTransactions.clear();
    await this.db.importShipments.clear();
    await this.db.invoices.clear();
    await this.db.treasuryVouchers.clear();
    await this.db.cheques.clear();
    await this.db.equipmentUnits.clear();
    await this.db.sequences.clear();
    const items = await this.db.items.toArray();
    for (const item of items) {
      item.totalQtyOnHand = 0;
      await this.db.items.put(item);
    }
  }
}

// سجل المنشآت المتعددة على نفس الجهاز
const COMPANIES_REGISTRY_KEY = 'almizan_erp_companies_registry_v1';
const ACTIVE_COMPANY_KEY = 'almizan_erp_active_company_id_v1';

export interface CompanyRegistryItem {
  id: string;
  slug: string;
  nameAr: string;
  nameEn: string;
  taxNumber: string;
  setupCompleted: boolean;
  createdAt: string;
}

export function getRegisteredCompanies(): CompanyRegistryItem[] {
  try {
    const raw = localStorage.getItem(COMPANIES_REGISTRY_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function saveRegisteredCompany(item: CompanyRegistryItem): void {
  const list = getRegisteredCompanies();
  const idx = list.findIndex((c) => c.id === item.id);
  if (idx >= 0) {
    list[idx] = item;
  } else {
    list.push(item);
  }
  localStorage.setItem(COMPANIES_REGISTRY_KEY, JSON.stringify(list));
}

export function getActiveCompanyId(): string | null {
  return localStorage.getItem(ACTIVE_COMPANY_KEY);
}

export function setActiveCompanyId(id: string | null): void {
  if (id) {
    localStorage.setItem(ACTIVE_COMPANY_KEY, id);
  } else {
    localStorage.removeItem(ACTIVE_COMPANY_KEY);
  }
}
