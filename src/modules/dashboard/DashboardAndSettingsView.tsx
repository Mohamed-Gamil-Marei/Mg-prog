import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  Building2,
  Database,
  Download,
  FileSpreadsheet,
  FolderTree,
  LayoutDashboard,
  Package,
  RefreshCw,
  Ship,
  Trash2,
  Upload,
  Wallet,
} from 'lucide-react';
import { CompanyBackupPayload, IAccountingRepository } from '../../db/repository';
import { seedFullDemoData } from '../../services/seedService';
import {
  Account,
  CompanyMeta,
  EquipmentUnit,
  ImportShipment,
  Invoice,
  Item,
  JournalEntry,
  Party,
} from '../../types/accounting';
import { D, formatMoney, roundMoney } from '../../utils/decimal';

interface DashboardAndSettingsViewProps {
  repo: IAccountingRepository;
  companyMeta: CompanyMeta;
  accounts: Account[];
  journalEntries: JournalEntry[];
  items: Item[];
  equipmentUnits: EquipmentUnit[];
  shipments: ImportShipment[];
  invoices: Invoice[];
  parties: Party[];
  onNavigateTab: (tab: string) => void;
  onSwitchCompany: () => void;
  onRefresh: () => Promise<void>;
}

export const DashboardAndSettingsView: React.FC<DashboardAndSettingsViewProps> = ({
  repo,
  companyMeta,
  accounts,
  journalEntries,
  items,
  equipmentUnits,
  shipments,
  invoices,
  onNavigateTab,
  onSwitchCompany,
  onRefresh,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);

  const kpis = useMemo(() => {
    const posted = journalEntries.filter((e) => e.status === 'POSTED');
    const getAccNet = (codePrefix: string, nature: 'DEBIT' | 'CREDIT') => {
      let d = D(0);
      let c = D(0);
      for (const entry of posted) {
        for (const l of entry.lines) {
          if (l.accountCode.startsWith(codePrefix)) {
            d = d.plus(D(l.debit));
            c = c.plus(D(l.credit));
          }
        }
      }
      return nature === 'DEBIT' ? d.minus(c) : c.minus(d);
    };

    const cashAndBanksEgp = getAccNet('120', 'DEBIT').plus(getAccNet('121', 'DEBIT'));
    const inventoryTotalEgp = getAccNet('125', 'DEBIT');
    const customersReceivable = getAccNet('1220', 'DEBIT');
    const suppliersPayable = getAccNet('220', 'CREDIT');
    const totalSalesRev = getAccNet('41', 'CREDIT');
    const totalCogs = getAccNet('51', 'DEBIT');

    return {
      cashAndBanksEgp: roundMoney(cashAndBanksEgp),
      inventoryTotalEgp: roundMoney(inventoryTotalEgp),
      customersReceivable: roundMoney(customersReceivable),
      suppliersPayable: roundMoney(suppliersPayable),
      totalSalesRev: roundMoney(totalSalesRev),
      grossProfit: roundMoney(totalSalesRev.minus(totalCogs)),
    };
  }, [journalEntries]);

  const handleExportBackupJson = async () => {
    const payload = await repo.exportFullBackup();
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `MG_Accounting_Backup_${companyMeta.slug}_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    await repo.addAuditLog({
      userName: 'مدير النظام',
      userRole: 'ADMIN',
      action: 'BACKUP',
      entityType: 'نسخة احتياطية',
      entityRef: companyMeta.slug,
      detailsAr: 'تم تصدير نسخة احتياطية كاملة بصيغة JSON',
    });
    setStatusMsg('تم تصدير النسخة الاحتياطية الكاملة للمنشأة بنجاح.');
    await onRefresh();
  };

  const handleImportBackupJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const payload: CompanyBackupPayload = JSON.parse(text);
      await repo.importFullBackup(payload);
      setStatusMsg('تم استعادة النسخة الاحتياطية وتحديث جميع الجداول بنجاح.');
      await onRefresh();
    } catch (err: any) {
      setStatusMsg(err?.message || 'ملف النسخة الاحتياطية غير صالح.');
    }
  };

  const handleLoadDemoSeed = async () => {
    setIsBusy(true);
    try {
      await repo.clearAllTransactions();
      await seedFullDemoData(repo, companyMeta.ownerName || 'مدير النظام');
      setStatusMsg('تم تحميل دورة البيانات التجريبية الكاملة (استيراد معدات وكاوتش + جمارك + مبيعات + فروق عملة).');
      await onRefresh();
    } finally {
      setIsBusy(false);
    }
  };

  const handleClearTransactions = async () => {
    setIsBusy(true);
    try {
      await repo.clearAllTransactions();
      setStatusMsg('تم مسح جميع الحركات التجريبية والقيود مع الاحتفاظ بشجرة الحسابات وبيانات المنشأة.');
      await onRefresh();
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {statusMsg && (
        <div className="p-3.5 bg-blue-50 border border-blue-200 text-blue-900 text-xs font-semibold rounded-lg flex items-center justify-between">
          <span>{statusMsg}</span>
          <button onClick={() => setStatusMsg(null)} className="text-blue-700 hover:underline">
            إغلاق
          </button>
        </div>
      )}

      {/* مؤشرات السيولة والمركز المالي */}
      <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-6 gap-4">
        <div className="bg-white p-4 border border-slate-200 rounded-lg">
          <div className="text-xs text-slate-500">إجمالي السيولة (خزائن وبنوك)</div>
          <div className="font-mono text-base font-bold text-slate-900 mt-1.5 tabular-nums">
            {formatMoney(kpis.cashAndBanksEgp, 'EGP')}
          </div>
        </div>
        <div className="bg-white p-4 border border-slate-200 rounded-lg">
          <div className="text-xs text-slate-500">قيمة المخزون بالتكلفة النهائية</div>
          <div className="font-mono text-base font-bold text-blue-700 mt-1.5 tabular-nums">
            {formatMoney(kpis.inventoryTotalEgp, 'EGP')}
          </div>
        </div>
        <div className="bg-white p-4 border border-slate-200 rounded-lg">
          <div className="text-xs text-slate-500">مديونيات العملاء (محلي)</div>
          <div className="font-mono text-base font-bold text-slate-900 mt-1.5 tabular-nums">
            {formatMoney(kpis.customersReceivable, 'EGP')}
          </div>
        </div>
        <div className="bg-white p-4 border border-slate-200 rounded-lg">
          <div className="text-xs text-slate-500">مستحقات الموردين (محلي وخارجي)</div>
          <div className="font-mono text-base font-bold text-amber-700 mt-1.5 tabular-nums">
            {formatMoney(kpis.suppliersPayable, 'EGP')}
          </div>
        </div>
        <div className="bg-white p-4 border border-slate-200 rounded-lg">
          <div className="text-xs text-slate-500">إجمالي إيرادات المبيعات</div>
          <div className="font-mono text-base font-bold text-slate-900 mt-1.5 tabular-nums">
            {formatMoney(kpis.totalSalesRev, 'EGP')}
          </div>
        </div>
        <div className="bg-white p-4 border border-slate-200 rounded-lg">
          <div className="text-xs text-slate-500">مجمل الربح التشغيلي</div>
          <div className="font-mono text-base font-bold text-emerald-700 mt-1.5 tabular-nums">
            {formatMoney(kpis.grossProfit, 'EGP')}
          </div>
        </div>
      </div>

      {/* اختصارات الدورات المحاسبية */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white p-5 border border-slate-200 rounded-lg flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <Ship className="w-4 h-4 text-blue-600" />
              <span>دورة الاستيراد والتكلفة النهائية (Landed Cost)</span>
            </div>
            <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">
              تسجيل شحنات المعدات والكاوتش وقطع الغيار بالعملة الأجنبية، وتوزيع الجمارك والتخليص والنقل على تكلفة الوحدة، مع فصل ضريبة القيمة المضافة كمدخلات.
            </p>
          </div>
          <button
            onClick={() => onNavigateTab('IMPORTS')}
            className="mt-4 w-full py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-lg"
          >
            فتح شحنات الاستيراد وحاسبة التكلفة ({shipments.length})
          </button>
        </div>

        <div className="bg-white p-5 border border-slate-200 rounded-lg flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <Package className="w-4 h-4 text-emerald-600" />
              <span>المخازن وتتبع شاسيهات المعدات ومقاسات الكاوتش</span>
            </div>
            <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">
              تتبع كل معدة برقم شاسيه ومحرك وتكلفة فعلية مستقلة، وتقييم قطع الغيار والكاوتش بالمتوسط المرجح المتحرك بعد كل شحنة.
            </p>
          </div>
          <button
            onClick={() => onNavigateTab('INVENTORY')}
            className="mt-4 w-full py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-lg"
          >
            فتح بطاقات الأصناف والمعدات ({items.length} صنف / {equipmentUnits.length} معدة)
          </button>
        </div>

        <div className="bg-white p-5 border border-slate-200 rounded-lg flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <Wallet className="w-4 h-4 text-amber-600" />
              <span>المبيعات والخزينة وفروق العملة المحققة</span>
            </div>
            <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">
              إصدار فواتير بيع المعدات والكاوتش مع قيد التكلفة الآلي، وسداد الموردين الخارجيين مع حساب أرباح وخسائر فروق العملة تلقائياً.
            </p>
          </div>
          <button
            onClick={() => onNavigateTab('SALES')}
            className="mt-4 w-full py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-lg"
          >
            فتح الفواتير والخزينة والشيكات ({invoices.length} فاتورة)
          </button>
        </div>
      </div>

      {/* إدارة البيانات، النسخ الاحتياطي، وتعدد المنشآت */}
      <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
        <div className="border-b border-slate-200 pb-3 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h3 className="text-base font-bold text-slate-900">
              إدارة قاعدة بيانات المنشأة والنسخ الاحتياطي ({companyMeta.nameAr})
            </h3>
            <p className="text-xs text-slate-500">
              المسار المحلي لقاعدة البيانات في نسخة الديسكتوب: <span className="font-mono">data/companies/{companyMeta.slug}/accounting.db</span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={handleExportBackupJson}
              className="flex items-center gap-1.5 px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg"
            >
              <Download className="w-3.5 h-3.5" />
              <span>تصدير نسخة احتياطية (JSON)</span>
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept=".json"
              onChange={handleImportBackupJson}
              className="hidden"
            />
            <button
              onClick={() => fileInputRef.current?.click()}
              className="flex items-center gap-1.5 px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold rounded-lg"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>استعادة نسخة احتياطية</span>
            </button>

            <button
              onClick={handleLoadDemoSeed}
              disabled={isBusy}
              className="flex items-center gap-1.5 px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-lg"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>إعادة تحميل البيانات التجريبية</span>
            </button>

            <button
              onClick={handleClearTransactions}
              disabled={isBusy}
              className="flex items-center gap-1.5 px-3.5 py-2 bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 text-xs font-semibold rounded-lg"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>مسح الحركات التجريبية</span>
            </button>

            <button
              onClick={onSwitchCompany}
              className="flex items-center gap-1.5 px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-lg"
            >
              <ArrowLeftRight className="w-3.5 h-3.5" />
              <span>تبديل المنشأة / معالج التأسيس</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs text-slate-600">
          <div>
            <span className="font-bold text-slate-900">الشكل القانوني والنشاط: </span>
            {companyMeta.activity}
          </div>
          <div>
            <span className="font-bold text-slate-900">البيانات الضريبية: </span>
            الرقم الضريبي {companyMeta.taxNumber} · سجل تجاري {companyMeta.commercialReg} · {companyMeta.taxOffice}
          </div>
          <div>
            <span className="font-bold text-slate-900">الحسابات البنكية المعتمدة: </span>
            {companyMeta.bankDetailsFooter}
          </div>
        </div>
      </div>
    </div>
  );
};
