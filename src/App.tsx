import React, { useCallback, useEffect, useState } from 'react';
import {
  BookOpen,
  Building2,
  FileSpreadsheet,
  FolderTree,
  Info,
  LayoutDashboard,
  Package,
  Paperclip,
  Ship,
  Wallet,
} from 'lucide-react';
import { MGBrandLogo } from './components/MGBrandLogo';
import {
  CompanyRegistryItem,
  DexieAccountingRepository,
  getActiveCompanyId,
  getRegisteredCompanies,
  setActiveCompanyId,
} from './db/repository';
import { ChartOfAccountsView } from './modules/accounts/ChartOfAccountsView';
import { DashboardAndSettingsView } from './modules/dashboard/DashboardAndSettingsView';
import { ImportExportAttachmentsView } from './modules/import_export/ImportExportAttachmentsView';
import { ImportAndLandedCostView } from './modules/imports/ImportAndLandedCostView';
import { InventoryAndPartiesView } from './modules/inventory/InventoryAndPartiesView';
import { JournalAndLedgerView } from './modules/journal/JournalAndLedgerView';
import { FinancialStatementsAndTaxesView } from './modules/reports/FinancialStatementsAndTaxesView';
import { SalesAndTreasuryView } from './modules/sales/SalesAndTreasuryView';
import { CompanySetupWizard } from './modules/setup/CompanySetupWizard';
import { initializeNewCompanyDatabase, seedFullDemoData } from './services/seedService';
import {
  Account,
  AuditLogEntry,
  Cheque,
  CompanyMeta,
  Currency,
  DocumentAttachment,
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
} from './types/accounting';

type MainTab =
  | 'DASHBOARD'
  | 'CHART'
  | 'JOURNAL'
  | 'INVENTORY'
  | 'IMPORTS'
  | 'SALES'
  | 'REPORTS'
  | 'IMPORT_EXPORT';

export default function App() {
  const [companies, setCompanies] = useState<CompanyRegistryItem[]>(() => getRegisteredCompanies());
  const [activeCompanyId, setActiveCompanyState] = useState<string | null>(() => getActiveCompanyId());
  const [showSetupOrSwitch, setShowSetupOrSwitch] = useState<boolean>(false);
  const [showAboutModal, setShowAboutModal] = useState<boolean>(false);
  const [activeTab, setActiveTab] = useState<MainTab>('DASHBOARD');
  const [selectedLedgerAccountId, setSelectedLedgerAccountId] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(true);

  // بيانات المنشأة النشطة
  const [companyMeta, setCompanyMeta] = useState<CompanyMeta | null>(null);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [currencies, setCurrencies] = useState<Currency[]>([]);
  const [exchangeRates, setExchangeRates] = useState<ExchangeRate[]>([]);
  const [journalEntries, setJournalEntries] = useState<JournalEntry[]>([]);
  const [items, setItems] = useState<Item[]>([]);
  const [equipmentUnits, setEquipmentUnits] = useState<EquipmentUnit[]>([]);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [stockTransactions, setStockTransactions] = useState<StockTransaction[]>([]);
  const [parties, setParties] = useState<Party[]>([]);
  const [shipments, setShipments] = useState<ImportShipment[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [treasuryVouchers, setTreasuryVouchers] = useState<TreasuryVoucher[]>([]);
  const [cheques, setCheques] = useState<Cheque[]>([]);
  const [periodLocks, setPeriodLocks] = useState<PeriodLock[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [attachments, setAttachments] = useState<DocumentAttachment[]>([]);
  const [importBatches, setImportBatches] = useState<ImportBatchRecord[]>([]);

  const ensureDefaultCompanyIfEmpty = useCallback(async () => {
    const existingList = getRegisteredCompanies();
    if (existingList.length === 0) {
      const defaultId = 'comp-intl-machinery-eg';
      const defaultMeta: CompanyMeta = {
        id: defaultId,
        slug: 'intl-machinery-eg',
        nameAr: 'الشركة الدولية لاستيراد المعدات الثقيلة والإطارات (ش.ذ.م.م)',
        nameEn: 'International Heavy Machinery & Tires Import Co.',
        legalForm: 'LLC',
        activity: 'استيراد وتجارة المعدات الثقيلة والخفيفة وقطع الغيار الأصلية والإطارات (الكاوتش)',
        taxNumber: '528-914-703',
        commercialReg: '188420',
        taxCardNumber: '528-914-703',
        taxOffice: 'مأمورية ضرائب كبار الممولين - القاهرة',
        address: 'المنطقة الصناعية الثالثة - مدينة العاشر من رمضان',
        governorate: 'القاهرة / الشرقية',
        phone: '01009988776 - 0226543210',
        email: 'finance@intl-machinery-eg.com',
        website: 'www.intl-machinery-eg.com',
        bankDetailsFooter:
          'البنك التجاري الدولي CIB (جنيه: 100044558899) | البنك الأهلي المصري NBE (دولار: 01234567890USD)',
        ownerName: 'م. عبد الرحمن الشناوي',
        fiscalYearStart: '2026-01-01',
        openingBalancesDate: '2026-01-01',
        localCurrency: 'EGP',
        decimalPlaces: 2,
        vatRegistered: true,
        defaultVatRate: 14,
        defaultTableTaxRate: 0,
        defaultWhtRate: 1,
        enableCostCenters: true,
        preventNegativeStock: true,
        setupCompleted: true,
        createdAt: new Date().toISOString(),
      };
      const repo = new DexieAccountingRepository(defaultId);
      await initializeNewCompanyDatabase(repo, defaultMeta, true, 'admin', defaultMeta.ownerName);
      await seedFullDemoData(repo, defaultMeta.ownerName);
      setActiveCompanyId(defaultId);
      setActiveCompanyState(defaultId);
      setCompanies(getRegisteredCompanies());
    }
  }, []);

  const loadCompanyData = useCallback(async (compId: string) => {
    setIsLoading(true);
    try {
      const repo = new DexieAccountingRepository(compId);
      const meta = await repo.getCompanyMeta();
      if (!meta) {
        setShowSetupOrSwitch(true);
        setIsLoading(false);
        return;
      }
      setCompanyMeta(meta);
      document.title = `MG Accounting - ${meta.nameAr}`;
      setAccounts(await repo.getAccounts());
      setCurrencies(await repo.getCurrencies());
      setExchangeRates(await repo.getExchangeRates());
      setJournalEntries(await repo.getJournalEntries());
      setItems(await repo.getItems());
      setEquipmentUnits(await repo.getEquipmentUnits());
      setWarehouses(await repo.getWarehouses());
      setStockTransactions(await repo.getStockTransactions());
      setParties(await repo.getParties());
      setShipments(await repo.getImportShipments());
      setInvoices(await repo.getInvoices());
      setTreasuryVouchers(await repo.getTreasuryVouchers());
      setCheques(await repo.getCheques());
      setPeriodLocks(await repo.getPeriodLocks());
      setAuditLogs(await repo.getAuditLogs());
      setAttachments(await repo.getAttachments());
      setImportBatches(await repo.getImportBatches());
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    (async () => {
      await ensureDefaultCompanyIfEmpty();
      const currentId = getActiveCompanyId() || getRegisteredCompanies()[0]?.id;
      if (currentId) {
        setActiveCompanyState(currentId);
        await loadCompanyData(currentId);
      } else {
        setShowSetupOrSwitch(true);
        setIsLoading(false);
      }
    })();
  }, [ensureDefaultCompanyIfEmpty, loadCompanyData]);

  if (showSetupOrSwitch || (!activeCompanyId && !isLoading)) {
    return (
      <CompanySetupWizard
        companies={companies}
        existingMeta={companyMeta || undefined}
        onCompanySelected={async (compId) => {
          setCompanies(getRegisteredCompanies());
          setActiveCompanyState(compId);
          setShowSetupOrSwitch(false);
          await loadCompanyData(compId);
        }}
      />
    );
  }

  if (isLoading || !companyMeta || !activeCompanyId) {
    return (
      <div className="min-h-screen bg-slate-900 text-white flex items-center justify-center p-6">
        <div className="text-center space-y-3">
          <div className="flex justify-center">
            <MGBrandLogo size="lg" showText={false} />
          </div>
          <div className="text-lg font-bold">MG Accounting — إم جي أكاونتنج</div>
          <div className="text-xs text-slate-400">
            جاري تهيئة قاعدة البيانات المحاسبية...
          </div>
        </div>
      </div>
    );
  }

  const repo = new DexieAccountingRepository(activeCompanyId);

  const navItems: { id: MainTab; label: string; icon: React.ReactNode }[] = [
    { id: 'DASHBOARD', label: 'لوحة التحكم والإعدادات', icon: <LayoutDashboard className="w-4 h-4" /> },
    { id: 'CHART', label: 'شجرة الحسابات', icon: <FolderTree className="w-4 h-4" /> },
    { id: 'JOURNAL', label: 'اليومية والأستاذ والميزان', icon: <BookOpen className="w-4 h-4" /> },
    { id: 'IMPORTS', label: 'الاستيراد والتكلفة النهائية', icon: <Ship className="w-4 h-4" /> },
    { id: 'INVENTORY', label: 'المخازن والمعدات والأطراف', icon: <Package className="w-4 h-4" /> },
    { id: 'SALES', label: 'المبيعات والخزينة والشيكات', icon: <Wallet className="w-4 h-4" /> },
    { id: 'REPORTS', label: 'القوائم المالية والضرائب', icon: <FileSpreadsheet className="w-4 h-4" /> },
    { id: 'IMPORT_EXPORT', label: 'الاستيراد والتصدير والمرفقات', icon: <Paperclip className="w-4 h-4" /> },
  ];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* Top Bar Contract: 3 Zones separated by gap-8 */}
      <header className="flex items-center justify-between gap-8 px-6 py-3.5 bg-slate-900 text-white border-b border-slate-800 no-print">
        {/* Zone 1: Single text element wordmark */}
        <a
          href="#dashboard"
          onClick={(e) => {
            e.preventDefault();
            setActiveTab('DASHBOARD');
          }}
          className="text-base font-bold tracking-tight text-white whitespace-nowrap shrink-0"
        >
          MG Accounting - {companyMeta.nameAr}
        </a>

        {/* Zone 2: 5 Concise single-line navigation links */}
        <nav className="hidden xl:flex items-center gap-6 text-xs font-semibold text-slate-300">
          <a
            href="#chart"
            onClick={(e) => {
              e.preventDefault();
              setActiveTab('CHART');
            }}
            className="hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            شجرة الحسابات
          </a>
          <a
            href="#journal"
            onClick={(e) => {
              e.preventDefault();
              setActiveTab('JOURNAL');
            }}
            className="hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            اليومية والميزان
          </a>
          <a
            href="#imports"
            onClick={(e) => {
              e.preventDefault();
              setActiveTab('IMPORTS');
            }}
            className="hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            شحنات الاستيراد
          </a>
          <a
            href="#import-export"
            onClick={(e) => {
              e.preventDefault();
              setActiveTab('IMPORT_EXPORT');
            }}
            className="hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            استيراد الملفات والمرفقات
          </a>
          <a
            href="#reports"
            onClick={(e) => {
              e.preventDefault();
              setActiveTab('REPORTS');
            }}
            className="hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            القوائم والضرائب
          </a>
        </nav>

        {/* Zone 3: 1 Primary Action */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            onClick={() => setShowSetupOrSwitch(true)}
            className="px-3.5 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            إعدادات المنشأة / تبديل الشركة
          </button>
        </div>
      </header>

      {/* ترويسة المطبوعات والتقارير الرسمية: تعرض بيانات المنشأة فقط (وليس اسم البرنامج) حسب البند 0 */}
      <div className="hidden print:block p-6 border-b-2 border-slate-900 mb-4">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold">{companyMeta.nameAr}</h1>
            <p className="text-xs">{companyMeta.nameEn}</p>
            <p className="text-xs mt-1">{companyMeta.activity}</p>
          </div>
          <div className="text-left text-xs font-mono">
            <div>رقم التسجيل الضريبي: {companyMeta.taxNumber}</div>
            <div>السجل التجاري: {companyMeta.commercialReg}</div>
            <div>{companyMeta.taxOffice}</div>
          </div>
        </div>
      </div>

      {/* مساحة العمل الرئيسية: قائمة جانبية يمين RTL + المحتوى */}
      <div className="flex-1 flex">
        <aside className="w-64 bg-white border-l border-slate-200 p-4 flex flex-col justify-between shrink-0 no-print">
          <div className="space-y-4">
            {/* شعار وهوية MG Accounting أعلى القائمة الجانبية */}
            <div className="pb-3 border-b border-slate-200 flex items-center justify-between">
              <MGBrandLogo size="md" showText={true} />
              <button
                onClick={() => setShowAboutModal(true)}
                className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg"
                title="عن البرنامج"
              >
                <Info className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-1">
              {navItems.map((item) => (
                <button
                  key={item.id}
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
                    activeTab === item.id
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg text-xs space-y-1">
            <div className="font-bold text-slate-900 flex items-center gap-1.5">
              <Building2 className="w-3.5 h-3.5 text-blue-600" />
              <span className="truncate">{companyMeta.nameAr}</span>
            </div>
            <div className="text-slate-500 font-mono">ض.م: {companyMeta.taxNumber}</div>
            <div className="text-slate-500">السنة المالية: {companyMeta.fiscalYearStart.slice(0, 4)}</div>
            <div className="text-slate-500 font-mono text-[11px]">C:\MG-Accounting\data</div>
          </div>
        </aside>

        <main className="flex-1 p-6 overflow-x-hidden flex flex-col justify-between">
          <div>
            {activeTab === 'DASHBOARD' && (
              <DashboardAndSettingsView
                repo={repo}
                companyMeta={companyMeta}
                accounts={accounts}
                journalEntries={journalEntries}
                items={items}
                equipmentUnits={equipmentUnits}
                shipments={shipments}
                invoices={invoices}
                parties={parties}
                onNavigateTab={(t) => setActiveTab(t as MainTab)}
                onSwitchCompany={() => setShowSetupOrSwitch(true)}
                onRefresh={() => loadCompanyData(activeCompanyId)}
              />
            )}

            {activeTab === 'CHART' && (
              <ChartOfAccountsView
                repo={repo}
                accounts={accounts}
                currencies={currencies}
                journalEntries={journalEntries}
                onRefresh={() => loadCompanyData(activeCompanyId)}
                onOpenLedgerForAccount={(accId) => {
                  setSelectedLedgerAccountId(accId);
                  setActiveTab('JOURNAL');
                }}
              />
            )}

            {activeTab === 'JOURNAL' && (
              <JournalAndLedgerView
                repo={repo}
                accounts={accounts}
                currencies={currencies}
                exchangeRates={exchangeRates}
                journalEntries={journalEntries}
                periodLocks={periodLocks}
                selectedLedgerAccountId={selectedLedgerAccountId}
                onSelectLedgerAccount={(id) => setSelectedLedgerAccountId(id)}
                onRefresh={() => loadCompanyData(activeCompanyId)}
              />
            )}

            {activeTab === 'IMPORTS' && (
              <ImportAndLandedCostView
                repo={repo}
                shipments={shipments}
                items={items}
                parties={parties}
                warehouses={warehouses}
                currencies={currencies}
                accounts={accounts}
                onRefresh={() => loadCompanyData(activeCompanyId)}
              />
            )}

            {activeTab === 'INVENTORY' && (
              <InventoryAndPartiesView
                repo={repo}
                items={items}
                equipmentUnits={equipmentUnits}
                warehouses={warehouses}
                stockTransactions={stockTransactions}
                parties={parties}
                accounts={accounts}
                currencies={currencies}
                journalEntries={journalEntries}
                onRefresh={() => loadCompanyData(activeCompanyId)}
                onOpenLedgerForAccount={(accId) => {
                  setSelectedLedgerAccountId(accId);
                  setActiveTab('JOURNAL');
                }}
              />
            )}

            {activeTab === 'SALES' && (
              <SalesAndTreasuryView
                repo={repo}
                invoices={invoices}
                items={items}
                equipmentUnits={equipmentUnits}
                parties={parties}
                warehouses={warehouses}
                currencies={currencies}
                accounts={accounts}
                treasuryVouchers={treasuryVouchers}
                cheques={cheques}
                onRefresh={() => loadCompanyData(activeCompanyId)}
              />
            )}

            {activeTab === 'REPORTS' && (
              <FinancialStatementsAndTaxesView
                repo={repo}
                companyMeta={companyMeta}
                accounts={accounts}
                journalEntries={journalEntries}
                invoices={invoices}
                auditLogs={auditLogs}
              />
            )}

            {activeTab === 'IMPORT_EXPORT' && (
              <ImportExportAttachmentsView
                repo={repo}
                companyMeta={companyMeta}
                accounts={accounts}
                items={items}
                parties={parties}
                invoices={invoices}
                shipments={shipments}
                journalEntries={journalEntries}
                attachments={attachments}
                importBatches={importBatches}
                onRefresh={() => loadCompanyData(activeCompanyId)}
              />
            )}
          </div>

          {/* تذييل المطبوعات بخط صغير يذكر اسم البرنامج حسب البند 0 */}
          <footer className="mt-8 pt-3 border-t border-slate-200 text-[11px] text-slate-400 flex items-center justify-between">
            <span>{companyMeta.nameAr} — جميع المبالغ مقومة طبقاً لمعايير المحاسبة المصرية</span>
            <span className="font-mono">Printed via MG Accounting (إم جي أكاونتنج) v1.0.0</span>
          </footer>
        </main>
      </div>

      {/* نافذة "عن البرنامج" (About MG Accounting) */}
      {showAboutModal && (
        <div className="fixed inset-0 bg-slate-900/60 flex items-center justify-center p-4 z-50 no-print">
          <div className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-center gap-3 border-b border-slate-200 pb-4">
              <MGBrandLogo size="lg" showText={false} />
              <div>
                <h3 className="text-lg font-bold text-slate-900">MG Accounting — إم جي أكاونتنج</h3>
                <p className="text-xs text-slate-500 font-mono">Version 1.0.0 · App ID: com.mg.accounting</p>
              </div>
            </div>

            <div className="text-xs text-slate-700 space-y-2 leading-relaxed">
              <p>
                نظام محاسبي متكامل (ERP) مصمم لشركات استيراد وتجارة المعدات الثقيلة والخفيفة وقطع الغيار الأصلية والإطارات (الكاوتش) في مصر.
              </p>
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg font-mono text-[11px] space-y-1">
                <div>productName: MG Accounting</div>
                <div>appId: com.mg.accounting</div>
                <div>package: mg-accounting</div>
                <div>Default Install Path: C:\MG-Accounting</div>
                <div>Installer: MG-Accounting-Setup-1.0.0.exe</div>
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <button
                onClick={() => setShowAboutModal(false)}
                className="px-5 py-2 bg-slate-900 text-white text-xs font-bold rounded-lg"
              >
                إغلاق
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
