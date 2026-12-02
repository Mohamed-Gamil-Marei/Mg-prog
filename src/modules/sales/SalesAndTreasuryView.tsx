import React, { useMemo, useState } from 'react';
import { ArrowDownLeft, ArrowUpRight, CheckCircle2, CreditCard, FileText, Plus, Printer } from 'lucide-react';
import { IAccountingRepository } from '../../db/repository';
import { AccountingEngine } from '../../services/accountingEngine';
import {
  Account,
  Cheque,
  Currency,
  EquipmentUnit,
  Invoice,
  Item,
  Party,
  TreasuryVoucher,
  Warehouse,
} from '../../types/accounting';
import { D, formatMoney, roundMoney } from '../../utils/decimal';

interface SalesAndTreasuryViewProps {
  repo: IAccountingRepository;
  invoices: Invoice[];
  items: Item[];
  equipmentUnits: EquipmentUnit[];
  parties: Party[];
  warehouses: Warehouse[];
  currencies: Currency[];
  accounts: Account[];
  treasuryVouchers: TreasuryVoucher[];
  cheques: Cheque[];
  onRefresh: () => Promise<void>;
}

export const SalesAndTreasuryView: React.FC<SalesAndTreasuryViewProps> = ({
  repo,
  invoices,
  items,
  equipmentUnits,
  parties,
  warehouses,
  accounts,
  treasuryVouchers,
  cheques,
  onRefresh,
}) => {
  const [subTab, setSubTab] = useState<'INVOICES' | 'NEW_SALE' | 'NEW_LOCAL_PURCHASE' | 'TREASURY_FX' | 'CHEQUES'>(
    'INVOICES'
  );
  const [msg, setMsg] = useState<{ type: 'SUCCESS' | 'ERROR'; text: string } | null>(null);

  const customers = useMemo(() => parties.filter((p) => p.type === 'CUSTOMER'), [parties]);
  const suppliers = useMemo(() => parties.filter((p) => p.type === 'SUPPLIER'), [parties]);
  const availableEquipment = useMemo(
    () => equipmentUnits.filter((u) => u.status === 'IN_STOCK'),
    [equipmentUnits]
  );
  const treasuryAccounts = useMemo(
    () => accounts.filter((a) => !a.isParent && (a.code.startsWith('1201') || a.code.startsWith('1202') || a.code.startsWith('1210'))),
    [accounts]
  );

  // نموذج فاتورة بيع / شراء جديدة
  const [invDate, setInvDate] = useState('2026-02-26');
  const [selectedPartyId, setSelectedPartyId] = useState(customers[0]?.id || '');
  const [selectedWarehouseId, setSelectedWarehouseId] = useState(warehouses[0]?.id || '');
  const [selectedItemId, setSelectedItemId] = useState(items[0]?.id || '');
  const [selectedEqUnitId, setSelectedEqUnitId] = useState(availableEquipment[0]?.id || '');
  const [qty, setQty] = useState(10);
  const [unitPrice, setUnitPrice] = useState('19500');
  const [vatRate, setVatRate] = useState(14);
  const [whtRate, setWhtRate] = useState(1);

  // نموذج سند قبض / صرف مع حساب فروق العملة المحققة تلقائياً
  const [voucherType, setVoucherType] = useState<'PAYMENT' | 'RECEIPT'>('PAYMENT');
  const [voucherDate, setVoucherDate] = useState('2026-02-26');
  const [voucherPartyId, setVoucherPartyId] = useState(suppliers[0]?.id || '');
  const [voucherTreasuryAccId, setVoucherTreasuryAccId] = useState('acc-121002'); // بنك دولار
  const [voucherCurrency, setVoucherCurrency] = useState('USD');
  const [voucherAmountForeign, setVoucherAmountForeign] = useState('20000');
  const [originalInvoiceRate, setOriginalInvoiceRate] = useState('48.0000');
  const [paymentActualRate, setPaymentActualRate] = useState('50.5000');
  const [voucherDesc, setVoucherDesc] = useState('سداد دفعة لمورد خارجي مع تسوية فرق العملة المحقق');

  // نموذج شيك جديد (وارد أو صادر)
  const [chequeNumber, setChequeNumber] = useState('CHQ-889120');
  const [chequeDirection, setChequeDirection] = useState<'INCOMING' | 'OUTGOING'>('INCOMING');
  const [chequeBank, setChequeBank] = useState('البنك التجاري الدولي CIB');
  const [chequeDueDate, setChequeDueDate] = useState('2026-03-15');
  const [chequePartyId, setChequePartyId] = useState(customers[0]?.id || '');
  const [chequeAmountEgp, setChequeAmountEgp] = useState('450000');

  const engine = useMemo(() => new AccountingEngine(repo), [repo]);

  const handleCreateInvoice = async (type: 'SALES' | 'LOCAL_PURCHASE') => {
    setMsg(null);
    try {
      const party = parties.find((p) => p.id === selectedPartyId);
      const item = items.find((i) => i.id === selectedItemId);
      if (!party || !item) throw new Error('يرجى اختيار العميل/المورد والصنف.');

      const actualQty = item.category === 'EQUIPMENT' ? 1 : qty;
      const net = D(actualQty).times(D(unitPrice));
      const vat = net.times(D(vatRate).div(100));
      const wht = net.times(D(whtRate).div(100));
      const grand = net.plus(vat).minus(wht);

      const eqUnit = item.category === 'EQUIPMENT' ? equipmentUnits.find((u) => u.id === selectedEqUnitId) : undefined;
      const unitCost = eqUnit ? D(eqUnit.actualLandedCostEgp) : D(item.weightedAvgCost);
      const totalCost = unitCost.times(D(actualQty));

      const prefix = type === 'SALES' ? 'SI' : 'PI';
      const invNum = await repo.getNextSequenceNumber(prefix, 2026);

      const newInv: Invoice = {
        id: `inv-${Date.now()}`,
        invoiceNumber: invNum,
        type,
        date: invDate,
        dueDate: invDate,
        partyId: party.id,
        partyNameAr: party.nameAr,
        warehouseId: selectedWarehouseId,
        currency: 'EGP',
        exchangeRate: '1.0000',
        subtotal: roundMoney(net),
        discountTotal: '0.00',
        vatRate,
        vatAmount: roundMoney(vat),
        tableTaxRate: 0,
        tableTaxAmount: '0.00',
        whtRate,
        whtAmount: roundMoney(wht),
        grandTotalForeign: roundMoney(grand),
        grandTotalEgp: roundMoney(grand),
        totalCogsEgp: roundMoney(totalCost),
        paidAmountEgp: '0.00',
        paymentMethod: 'CREDIT',
        status: 'POSTED',
        lines: [
          {
            id: `inl-${Date.now()}`,
            itemId: item.id,
            itemCode: item.code,
            itemNameAr: item.nameAr,
            category: item.category,
            equipmentUnitId: eqUnit?.id,
            serialNumber: eqUnit?.serialNumber,
            qty: actualQty,
            unitPrice: roundMoney(unitPrice),
            discountAmount: '0.00',
            netAmount: roundMoney(net),
            unitCostEgp: roundMoney(unitCost),
            totalCostEgp: roundMoney(totalCost),
          },
        ],
      };

      await engine.postInvoice(newInv, 'مدير النظام');
      setMsg({
        type: 'SUCCESS',
        text: `تم ترحيل الفاتورة (${invNum}) وتوليد قيد اليومية وقيد التكلفة والضرائب وتحديث المخزون بنجاح.`,
      });
      await onRefresh();
      setSubTab('INVOICES');
    } catch (err: any) {
      setMsg({ type: 'ERROR', text: err?.message || 'تعذر حفظ الفاتورة.' });
    }
  };

  // حساب معاينة فرق العملة المحقق في سندات الخزينة والبنوك
  const fxPreview = useMemo(() => {
    const amt = D(voucherAmountForeign);
    const origR = D(voucherCurrency === 'EGP' ? '1' : originalInvoiceRate);
    const payR = D(voucherCurrency === 'EGP' ? '1' : paymentActualRate);
    const bookEgp = amt.times(origR);
    const actualEgp = amt.times(payR);
    // في حالة سداد مورد خارجي: إذا ارتفع سعر الصرف من 48 إلى 50.5 فهذا خسارة فرق عملة
    const diff = voucherType === 'PAYMENT' ? bookEgp.minus(actualEgp) : actualEgp.minus(bookEgp);
    return {
      bookEgp: roundMoney(bookEgp),
      actualEgp: roundMoney(actualEgp),
      diffEgp: roundMoney(diff),
      isLoss: diff.lt(0),
      isGain: diff.gt(0),
    };
  }, [voucherAmountForeign, voucherCurrency, originalInvoiceRate, paymentActualRate, voucherType]);

  const handlePostTreasuryVoucher = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    try {
      const party = parties.find((p) => p.id === voucherPartyId);
      if (!party) throw new Error('يرجى اختيار العميل أو المورد.');

      const prefix = voucherType === 'PAYMENT' ? 'PV' : 'RV';
      const vNum = await repo.getNextSequenceNumber(prefix, 2026);
      const lines: any[] = [];

      if (voucherType === 'PAYMENT') {
        // مدين: المورد بالقيمة الدفترية الأصلية
        lines.push({
          accountId: party.accountId,
          description: `سداد دفعة للمورد (${party.nameAr}) - سند ${vNum}`,
          currency: voucherCurrency,
          exchangeRate: voucherCurrency === 'EGP' ? '1.0000' : originalInvoiceRate,
          foreignDebit: voucherAmountForeign,
          foreignCredit: '0.00',
          debit: fxPreview.bookEgp,
          credit: '0.00',
          partyId: party.id,
        });

        // دائن: البنك/الخزينة بالسعر الفعلي يوم السداد
        lines.push({
          accountId: voucherTreasuryAccId,
          description: `صرف من البنك/الخزينة - سند ${vNum}`,
          currency: voucherCurrency,
          exchangeRate: voucherCurrency === 'EGP' ? '1.0000' : paymentActualRate,
          foreignDebit: '0.00',
          foreignCredit: voucherAmountForeign,
          debit: '0.00',
          credit: fxPreview.actualEgp,
        });

        // فرق العملة المحقق
        const absDiff = roundMoney(D(fxPreview.diffEgp).abs());
        if (D(absDiff).gt(0)) {
          if (fxPreview.isLoss) {
            lines.push({
              accountId: 'acc-6303', // خسائر فروق عملة محققة
              description: `خسائر فروق عملة محققة عند السداد (فرق السعر من ${originalInvoiceRate} إلى ${paymentActualRate})`,
              currency: 'EGP',
              exchangeRate: '1.0000',
              foreignDebit: absDiff,
              foreignCredit: '0.00',
              debit: absDiff,
              credit: '0.00',
            });
          } else {
            lines.push({
              accountId: 'acc-4201', // أرباح فروق عملة محققة
              description: `أرباح فروق عملة محققة عند السداد (فرق السعر من ${originalInvoiceRate} إلى ${paymentActualRate})`,
              currency: 'EGP',
              exchangeRate: '1.0000',
              foreignDebit: '0.00',
              foreignCredit: absDiff,
              debit: '0.00',
              credit: absDiff,
            });
          }
        }
      } else {
        // سند قبض من عميل
        lines.push({
          accountId: voucherTreasuryAccId,
          description: `تحصيل نقدي/بنكي من العميل (${party.nameAr}) - سند ${vNum}`,
          currency: voucherCurrency,
          exchangeRate: voucherCurrency === 'EGP' ? '1.0000' : paymentActualRate,
          foreignDebit: voucherAmountForeign,
          foreignCredit: '0.00',
          debit: fxPreview.actualEgp,
          credit: '0.00',
        });
        lines.push({
          accountId: party.accountId,
          description: `سداد من حساب العميل (${party.nameAr}) - سند ${vNum}`,
          currency: voucherCurrency,
          exchangeRate: voucherCurrency === 'EGP' ? '1.0000' : originalInvoiceRate,
          foreignDebit: '0.00',
          foreignCredit: voucherAmountForeign,
          debit: '0.00',
          credit: fxPreview.bookEgp,
          partyId: party.id,
        });
      }

      const entry = await engine.validateAndPostJournalEntry({
        date: voucherDate,
        sourceType: voucherType === 'PAYMENT' ? 'PAYMENT_VOUCHER' : 'RECEIPT_VOUCHER',
        sourceRef: vNum,
        description: voucherDesc,
        status: 'POSTED',
        userName: 'مدير النظام',
        lines,
      });

      await repo.saveTreasuryVoucher({
        id: `tv-${Date.now()}`,
        voucherNumber: vNum,
        type: voucherType,
        date: voucherDate,
        method: 'BANK',
        treasuryAccountId: voucherTreasuryAccId,
        counterAccountId: party.accountId,
        partyId: party.id,
        currency: voucherCurrency,
        exchangeRate: paymentActualRate,
        invoiceOriginalRate: originalInvoiceRate,
        amountForeign: roundMoney(voucherAmountForeign),
        amountEgp: fxPreview.actualEgp,
        fxDiffEgp: fxPreview.diffEgp,
        description: voucherDesc,
        journalEntryId: entry.id,
      });

      setMsg({
        type: 'SUCCESS',
        text: `تم ترحيل السند (${vNum}) وإثبات قيد اليومية وفروق العملة المحققة (${fxPreview.diffEgp} ج.م) بنجاح.`,
      });
      await onRefresh();
    } catch (err: any) {
      setMsg({ type: 'ERROR', text: err?.message || 'فشل حفظ السند.' });
    }
  };

  const handleCreateCheque = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    try {
      const party = parties.find((p) => p.id === chequePartyId);
      if (!party) throw new Error('يرجى اختيار الطرف.');

      const amt = roundMoney(chequeAmountEgp);
      const entry = await engine.validateAndPostJournalEntry({
        date: new Date().toISOString().slice(0, 10),
        sourceType: 'CHEQUE_ACTION',
        sourceRef: chequeNumber,
        description:
          chequeDirection === 'INCOMING'
            ? `استلام شيك وارد تحت التحصيل رقم ${chequeNumber} من ${party.nameAr}`
            : `إصدار شيك صادر رقم ${chequeNumber} لأمر ${party.nameAr}`,
        status: 'POSTED',
        userName: 'مدير النظام',
        lines:
          chequeDirection === 'INCOMING'
            ? [
                {
                  accountId: 'acc-1221', // أوراق القبض
                  description: `شيك وارد رقم ${chequeNumber} على ${chequeBank}`,
                  currency: 'EGP',
                  exchangeRate: '1.0000',
                  foreignDebit: amt,
                  foreignCredit: '0.00',
                  debit: amt,
                  credit: '0.00',
                },
                {
                  accountId: party.accountId,
                  description: `دفعة بشيك رقم ${chequeNumber}`,
                  currency: 'EGP',
                  exchangeRate: '1.0000',
                  foreignDebit: '0.00',
                  foreignCredit: amt,
                  debit: '0.00',
                  credit: amt,
                  partyId: party.id,
                },
              ]
            : [
                {
                  accountId: party.accountId,
                  description: `سداد بشيك صادر رقم ${chequeNumber}`,
                  currency: 'EGP',
                  exchangeRate: '1.0000',
                  foreignDebit: amt,
                  foreignCredit: '0.00',
                  debit: amt,
                  credit: '0.00',
                  partyId: party.id,
                },
                {
                  accountId: 'acc-2210', // أوراق الدفع
                  description: `شيك صادر رقم ${chequeNumber} مسحوب على ${chequeBank}`,
                  currency: 'EGP',
                  exchangeRate: '1.0000',
                  foreignDebit: '0.00',
                  foreignCredit: amt,
                  debit: '0.00',
                  credit: amt,
                },
              ],
      });

      await repo.saveCheque({
        id: `chq-${Date.now()}`,
        chequeNumber,
        direction: chequeDirection,
        bankName: chequeBank,
        issueDate: new Date().toISOString().slice(0, 10),
        dueDate: chequeDueDate,
        partyId: party.id,
        partyNameAr: party.nameAr,
        currency: 'EGP',
        exchangeRate: '1.0000',
        amountForeign: amt,
        amountEgp: amt,
        status: chequeDirection === 'INCOMING' ? 'UNDER_COLLECTION' : 'ISSUED',
        settlementAccountId: 'acc-121001',
        lastJournalEntryId: entry.id,
      });

      setMsg({ type: 'SUCCESS', text: `تم تسجيل الشيك (${chequeNumber}) وترحيل قيد أوراق القبض/الدفع تلقائياً.` });
      await onRefresh();
    } catch (err: any) {
      setMsg({ type: 'ERROR', text: err?.message || 'تعذر حفظ الشيك.' });
    }
  };

  const handleUpdateChequeStatus = async (chq: Cheque, newStatus: 'COLLECTED' | 'BOUNCED' | 'CLEARED') => {
    setMsg(null);
    try {
      const party = parties.find((p) => p.id === chq.partyId);
      const amt = chq.amountEgp;
      let lines: any[] = [];
      let desc = '';

      if (newStatus === 'COLLECTED') {
        desc = `تحصيل شيك وارد رقم ${chq.chequeNumber} وإيداعه بالبنك`;
        lines = [
          {
            accountId: 'acc-121001', // البنك CIB
            description: desc,
            currency: 'EGP',
            exchangeRate: '1.0000',
            foreignDebit: amt,
            foreignCredit: '0.00',
            debit: amt,
            credit: '0.00',
          },
          {
            accountId: 'acc-1221', // أوراق القبض
            description: desc,
            currency: 'EGP',
            exchangeRate: '1.0000',
            foreignDebit: '0.00',
            foreignCredit: amt,
            debit: '0.00',
            credit: amt,
          },
        ];
      } else if (newStatus === 'BOUNCED') {
        desc = `ارتداد شيك وارد رقم ${chq.chequeNumber} وإعادة إثباته على العميل (${chq.partyNameAr})`;
        lines = [
          {
            accountId: party?.accountId || 'acc-1225',
            description: desc,
            currency: 'EGP',
            exchangeRate: '1.0000',
            foreignDebit: amt,
            foreignCredit: '0.00',
            debit: amt,
            credit: '0.00',
            partyId: chq.partyId,
          },
          {
            accountId: 'acc-1221',
            description: desc,
            currency: 'EGP',
            exchangeRate: '1.0000',
            foreignDebit: '0.00',
            foreignCredit: amt,
            debit: '0.00',
            credit: amt,
          },
        ];
      } else if (newStatus === 'CLEARED') {
        desc = `صرف شيك صادر رقم ${chq.chequeNumber} من الحساب البنكي`;
        lines = [
          {
            accountId: 'acc-2210', // أوراق الدفع
            description: desc,
            currency: 'EGP',
            exchangeRate: '1.0000',
            foreignDebit: amt,
            foreignCredit: '0.00',
            debit: amt,
            credit: '0.00',
          },
          {
            accountId: 'acc-121001',
            description: desc,
            currency: 'EGP',
            exchangeRate: '1.0000',
            foreignDebit: '0.00',
            foreignCredit: amt,
            debit: '0.00',
            credit: amt,
          },
        ];
      }

      const entry = await engine.validateAndPostJournalEntry({
        date: new Date().toISOString().slice(0, 10),
        sourceType: 'CHEQUE_ACTION',
        sourceRef: chq.chequeNumber,
        description: desc,
        status: 'POSTED',
        userName: 'مدير النظام',
        lines,
      });

      chq.status = newStatus;
      chq.lastJournalEntryId = entry.id;
      await repo.saveCheque(chq);
      setMsg({ type: 'SUCCESS', text: `تم تحديث حالة الشيك (${chq.chequeNumber}) وتوليد القيد المحاسبي (${entry.entryNumber}).` });
      await onRefresh();
    } catch (err: any) {
      setMsg({ type: 'ERROR', text: err?.message || 'فشل تحديث حالة الشيك.' });
    }
  };

  return (
    <div className="space-y-5">
      {/* التبويبات الفرعية */}
      <div className="flex flex-wrap items-center justify-between gap-4 bg-white p-4 border border-slate-200 rounded-lg no-print">
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
          {[
            { id: 'INVOICES', label: 'سجل فواتير المبيعات والمشتريات وربحية كل فاتورة' },
            { id: 'NEW_SALE', label: '+ فاتورة مبيعات جديدة' },
            { id: 'NEW_LOCAL_PURCHASE', label: '+ فاتورة مشتريات محلية' },
            { id: 'TREASURY_FX', label: 'سندات الخزينة والبنوك وفروق العملة المحققة' },
            { id: 'CHEQUES', label: 'حافظة الشيكات (أوراق القبض والدفع)' },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => {
                setSubTab(t.id as any);
                if (t.id === 'NEW_SALE') setSelectedPartyId(customers[0]?.id || '');
                if (t.id === 'NEW_LOCAL_PURCHASE') setSelectedPartyId(suppliers[0]?.id || '');
              }}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                subTab === t.id ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <button
          onClick={() => window.print()}
          className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg"
        >
          <Printer className="w-3.5 h-3.5" />
          <span>طباعة الفاتورة / السجل</span>
        </button>
      </div>

      {msg && (
        <div
          className={`p-3.5 rounded-lg text-sm border ${
            msg.type === 'ERROR'
              ? 'bg-red-50 border-red-200 text-red-700'
              : 'bg-emerald-50 border-emerald-200 text-emerald-800'
          }`}
        >
          {msg.text}
        </div>
      )}

      {/* 1) سجل الفواتير وربحية الفاتورة */}
      {subTab === 'INVOICES' && (
        <div className="space-y-4">
          {invoices.map((inv) => {
            const grossProfit = D(inv.subtotal).minus(D(inv.totalCogsEgp));
            return (
              <div key={inv.id} className="bg-white border border-slate-200 rounded-lg overflow-hidden">
                <div className="p-4 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <FileText className="w-4 h-4 text-blue-600" />
                      <span className="font-mono font-bold text-sm text-blue-700">{inv.invoiceNumber}</span>
                      <span className="text-slate-400">·</span>
                      <span className="font-bold text-sm text-slate-900">
                        {inv.type === 'SALES' ? 'فاتورة مبيعات ضريبية' : 'فاتورة مشتريات محلية'} — {inv.partyNameAr}
                      </span>
                      <span className="text-slate-400">·</span>
                      <span className="font-mono text-xs text-slate-600">{inv.date}</span>
                    </div>
                    <div className="text-xs text-slate-500 mt-1">
                      صافي البضاعة: {formatMoney(inv.subtotal, 'EGP')} · ضريبة القيمة المضافة ({inv.vatRate}%):{' '}
                      {formatMoney(inv.vatAmount, 'EGP')} · خصم المنبع ({inv.whtRate}%): -
                      {formatMoney(inv.whtAmount, 'EGP')}
                    </div>
                  </div>

                  <div className="flex items-center gap-6">
                    {inv.type === 'SALES' && (
                      <div className="text-left">
                        <div className="text-xs text-slate-500">مجمل ربح الفاتورة (الإيراد − تكلفة المبيعات)</div>
                        <div className="font-mono text-sm font-bold text-emerald-700 tabular-nums">
                          + {formatMoney(grossProfit, 'EGP')} (التكلفة: {formatMoney(inv.totalCogsEgp, 'EGP')})
                        </div>
                      </div>
                    )}
                    <div className="text-left">
                      <div className="text-xs text-slate-500">صافي الفاتورة المستحق</div>
                      <div className="font-mono text-base font-bold text-slate-900 tabular-nums">
                        {formatMoney(inv.grandTotalEgp, 'EGP')}
                      </div>
                    </div>
                  </div>
                </div>

                <table className="w-full text-right text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-50/50 border-b border-slate-100 text-slate-500">
                      <th className="py-2 px-4">كود الصنف</th>
                      <th className="py-2 px-4">بيان الصنف والرقم التسلسلي</th>
                      <th className="py-2 px-3 text-left">الكمية</th>
                      <th className="py-2 px-3 text-left">سعر الوحدة</th>
                      <th className="py-2 px-3 text-left">تكلفة الوحدة (Landed)</th>
                      <th className="py-2 px-4 text-left">إجمالي السطر</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {inv.lines.map((l) => (
                      <tr key={l.id}>
                        <td className="py-2 px-4 font-mono">{l.itemCode}</td>
                        <td className="py-2 px-4 font-semibold text-slate-900">
                          {l.itemNameAr}{' '}
                          {l.serialNumber && <span className="font-mono text-blue-700">({l.serialNumber})</span>}
                        </td>
                        <td className="py-2 px-3 text-left font-mono tabular-nums font-bold">{l.qty}</td>
                        <td className="py-2 px-3 text-left font-mono tabular-nums">{formatMoney(l.unitPrice, '')}</td>
                        <td className="py-2 px-3 text-left font-mono tabular-nums text-slate-500">
                          {formatMoney(l.unitCostEgp, '')}
                        </td>
                        <td className="py-2 px-4 text-left font-mono tabular-nums font-bold">
                          {formatMoney(l.netAmount, 'EGP')}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );
          })}
        </div>
      )}

      {/* 2 & 3) إنشاء فاتورة مبيعات أو مشتريات محلية */}
      {(subTab === 'NEW_SALE' || subTab === 'NEW_LOCAL_PURCHASE') && (
        <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-5">
          <div className="border-b border-slate-200 pb-4">
            <h3 className="text-base font-bold text-slate-900">
              {subTab === 'NEW_SALE'
                ? 'إصدار فاتورة مبيعات ضريبية (مع قيد التكلفة الآلي COGS)'
                : 'إصدار فاتورة مشتريات محلية (تحديث المتوسط المرجح للمخزون)'}
            </h3>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {subTab === 'NEW_SALE' ? 'العميل *' : 'المورد المحلي *'}
              </label>
              <select
                value={selectedPartyId}
                onChange={(e) => setSelectedPartyId(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs font-semibold"
              >
                {(subTab === 'NEW_SALE' ? customers : suppliers).map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nameAr} (ض: {p.taxNumber})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">المخزن *</label>
              <select
                value={selectedWarehouseId}
                onChange={(e) => setSelectedWarehouseId(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs font-semibold"
              >
                {warehouses.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.nameAr}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">تاريخ الفاتورة</label>
              <input
                type="date"
                value={invDate}
                onChange={(e) => setInvDate(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs font-mono"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 p-4 bg-slate-50 border border-slate-200 rounded-lg">
            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">الصنف *</label>
              <select
                value={selectedItemId}
                onChange={(e) => {
                  const found = items.find((i) => i.id === e.target.value);
                  setSelectedItemId(e.target.value);
                  if (found) setUnitPrice(found.defaultSalePrice);
                }}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs font-semibold bg-white"
              >
                {items.map((it) => (
                  <option key={it.id} value={it.id}>
                    {it.code} - {it.nameAr} (رصيد: {it.totalQtyOnHand} | تكلفة: {it.weightedAvgCost})
                  </option>
                ))}
              </select>
            </div>

            {items.find((i) => i.id === selectedItemId)?.category === 'EQUIPMENT' && subTab === 'NEW_SALE' ? (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">الرقم التسلسلي للمعدة (الشاسيه)</label>
                <select
                  value={selectedEqUnitId}
                  onChange={(e) => setSelectedEqUnitId(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs font-mono bg-white"
                >
                  {availableEquipment.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.serialNumber} (شاسيه: {u.chassisNumber})
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">الكمية</label>
                <input
                  type="number"
                  value={qty}
                  onChange={(e) => setQty(Number(e.target.value))}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs font-mono bg-white"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">سعر الوحدة (EGP)</label>
              <input
                type="number"
                value={unitPrice}
                onChange={(e) => setUnitPrice(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs font-mono font-bold bg-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">ضريبة القيمة المضافة (%)</label>
              <input
                type="number"
                value={vatRate}
                onChange={(e) => setVatRate(Number(e.target.value))}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">ضريبة الخصم والإضافة (%)</label>
              <input
                type="number"
                step="0.5"
                value={whtRate}
                onChange={(e) => setWhtRate(Number(e.target.value))}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs font-mono"
              />
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="button"
              onClick={() => handleCreateInvoice(subTab === 'NEW_SALE' ? 'SALES' : 'LOCAL_PURCHASE')}
              className="flex items-center gap-2 px-6 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-lg"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>اعتماد وترحيل الفاتورة وتوليد القيود</span>
            </button>
          </div>
        </div>
      )}

      {/* 4) سندات الخزينة والبنوك وفروق العملة المحققة */}
      {subTab === 'TREASURY_FX' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
            <h3 className="text-base font-bold text-slate-900 border-b border-slate-200 pb-3">
              إصدار سند صرف / قبض مع حساب فروق العملة المحققة تلقائياً
            </h3>
            <form onSubmit={handlePostTreasuryVoucher} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">نوع السند</label>
                  <select
                    value={voucherType}
                    onChange={(e) => setVoucherType(e.target.value as any)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs font-semibold"
                  >
                    <option value="PAYMENT">سند صرف / تحويل لمورد</option>
                    <option value="RECEIPT">سند قبض / تحصيل من عميل</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">تاريخ السند</label>
                  <input
                    type="date"
                    value={voucherDate}
                    onChange={(e) => setVoucherDate(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">المورد / العميل *</label>
                  <select
                    value={voucherPartyId}
                    onChange={(e) => setVoucherPartyId(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs font-semibold"
                  >
                    {parties.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.nameAr} ({p.currency})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">حساب الخزينة / البنك *</label>
                  <select
                    value={voucherTreasuryAccId}
                    onChange={(e) => setVoucherTreasuryAccId(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs font-semibold"
                  >
                    {treasuryAccounts.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.code} - {a.nameAr} ({a.currency})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3 p-3 bg-slate-50 border border-slate-200 rounded-lg">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">المبلغ بالعملة</label>
                  <input
                    type="number"
                    value={voucherAmountForeign}
                    onChange={(e) => setVoucherAmountForeign(e.target.value)}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded text-xs font-mono font-bold bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">سعر الفاتورة الأصلي</label>
                  <input
                    type="number"
                    step="0.01"
                    value={originalInvoiceRate}
                    onChange={(e) => setOriginalInvoiceRate(e.target.value)}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded text-xs font-mono bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">سعر السداد الفعلي</label>
                  <input
                    type="number"
                    step="0.01"
                    value={paymentActualRate}
                    onChange={(e) => setPaymentActualRate(e.target.value)}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded text-xs font-mono font-bold bg-white"
                  />
                </div>
              </div>

              {/* معاينة فرق العملة المحقق قبل الترحيل */}
              <div className="p-3.5 bg-slate-900 text-white rounded-lg text-xs space-y-1">
                <div className="flex justify-between">
                  <span className="text-slate-400">القيمة الدفترية بسعر الفاتورة ({originalInvoiceRate}):</span>
                  <span className="font-mono">{formatMoney(fxPreview.bookEgp, 'EGP')}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">القيمة الفعلية المسددة بسعر اليوم ({paymentActualRate}):</span>
                  <span className="font-mono font-bold">{formatMoney(fxPreview.actualEgp, 'EGP')}</span>
                </div>
                <div className="flex justify-between border-t border-slate-700 pt-1.5">
                  <span className="text-slate-300 font-semibold">فرق العملة المحقق (يُرحل تلقائياً للقيد):</span>
                  <span
                    className={`font-mono font-bold ${
                      fxPreview.isLoss ? 'text-red-400' : fxPreview.isGain ? 'text-emerald-400' : 'text-slate-300'
                    }`}
                  >
                    {fxPreview.diffEgp} ج.م ({fxPreview.isLoss ? 'خسائر فروق عملة 6303' : 'أرباح فروق عملة 4201'})
                  </span>
                </div>
              </div>

              <button
                type="submit"
                className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-lg"
              >
                ترحيل السند وإثبات قيد فرق العملة
              </button>
            </form>
          </div>

          <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
            <h3 className="text-base font-bold text-slate-900 border-b border-slate-200 pb-3">
              سجل سندات الخزينة والبنوك وفروق العملة المحققة
            </h3>
            <div className="space-y-3">
              {treasuryVouchers.map((tv) => (
                <div key={tv.id} className="p-3.5 border border-slate-200 rounded-lg text-xs space-y-1">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      {tv.type === 'PAYMENT' ? (
                        <ArrowUpRight className="w-4 h-4 text-red-600" />
                      ) : (
                        <ArrowDownLeft className="w-4 h-4 text-emerald-600" />
                      )}
                      <span className="font-mono font-bold text-blue-700">{tv.voucherNumber}</span>
                      <span>·</span>
                      <span className="font-mono text-slate-600">{tv.date}</span>
                    </div>
                    <span className="font-mono font-bold text-slate-900">
                      {formatMoney(tv.amountForeign, tv.currency)} ({formatMoney(tv.amountEgp, 'EGP')})
                    </span>
                  </div>
                  <div className="text-slate-700">{tv.description}</div>
                  {D(tv.fxDiffEgp).abs().gt(0) && (
                    <div className="font-mono text-xs font-semibold text-amber-700">
                      فرق عملة محقق مرحّل: {formatMoney(tv.fxDiffEgp, 'EGP')} (سعر الفاتورة {tv.invoiceOriginalRate} ← سعر السداد {tv.exchangeRate})
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 5) حافظة الشيكات (أوراق القبض وأوراق الدفع) */}
      {subTab === 'CHEQUES' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
            <h3 className="text-sm font-bold text-slate-900 border-b border-slate-200 pb-3">
              تسجيل شيك جديد (وارد أو صادر)
            </h3>
            <form onSubmit={handleCreateCheque} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">نوع الشيك</label>
                <select
                  value={chequeDirection}
                  onChange={(e) => setChequeDirection(e.target.value as any)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs font-semibold"
                >
                  <option value="INCOMING">شيك وارد من عميل (أوراق قبض 1221)</option>
                  <option value="OUTGOING">شيك صادر لمورد (أوراق دفع 2210)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">رقم الشيك والبنك المسحوب عليه</label>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    value={chequeNumber}
                    onChange={(e) => setChequeNumber(e.target.value)}
                    className="px-3 py-2 border border-slate-300 rounded-lg text-xs font-mono"
                    required
                  />
                  <input
                    value={chequeBank}
                    onChange={(e) => setChequeBank(e.target.value)}
                    className="px-3 py-2 border border-slate-300 rounded-lg text-xs"
                    required
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">العميل / المورد</label>
                <select
                  value={chequePartyId}
                  onChange={(e) => setChequePartyId(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs font-semibold"
                >
                  {parties.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.nameAr}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">تاريخ الاستحقاق</label>
                  <input
                    type="date"
                    value={chequeDueDate}
                    onChange={(e) => setChequeDueDate(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">المبلغ (EGP)</label>
                  <input
                    type="number"
                    value={chequeAmountEgp}
                    onChange={(e) => setChequeAmountEgp(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs font-mono font-bold"
                  />
                </div>
              </div>
              <button
                type="submit"
                className="w-full py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold rounded-lg"
              >
                حفظ الشيك وترحيل القيد
              </button>
            </form>
          </div>

          <div className="lg:col-span-2 bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="p-4 bg-slate-50 border-b border-slate-200 font-bold text-sm text-slate-900">
              حافظة الشيكات الواردة والصادرة (تتولد القيود تلقائياً عند التحصيل أو الارتداد أو الصرف)
            </div>
            <table className="w-full text-right text-xs border-collapse">
              <thead>
                <tr className="bg-slate-100 border-b border-slate-200 text-slate-700 font-bold">
                  <th className="py-2.5 px-3">رقم الشيك</th>
                  <th className="py-2.5 px-3">النوع والطرف</th>
                  <th className="py-2.5 px-3">تاريخ الاستحقاق</th>
                  <th className="py-2.5 px-3 text-left">المبلغ (EGP)</th>
                  <th className="py-2.5 px-3">الحالة</th>
                  <th className="py-2.5 px-3 text-left">إجراء محاسبي</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {cheques.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-slate-400">
                      لا توجد شيكات مسجلة حالياً. يمكنك إضافة شيك من النموذج الجانبي.
                    </td>
                  </tr>
                ) : (
                  cheques.map((chq) => (
                    <tr key={chq.id}>
                      <td className="py-2.5 px-3 font-mono font-bold text-blue-700">{chq.chequeNumber}</td>
                      <td className="py-2.5 px-3">
                        <div className="font-bold">{chq.partyNameAr}</div>
                        <div className="text-slate-500">
                          {chq.direction === 'INCOMING' ? 'وارد' : 'صادر'} · {chq.bankName}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 font-mono">{chq.dueDate}</td>
                      <td className="py-2.5 px-3 text-left font-mono tabular-nums font-bold">
                        {formatMoney(chq.amountEgp, 'EGP')}
                      </td>
                      <td className="py-2.5 px-3 font-bold">
                        {chq.status === 'UNDER_COLLECTION'
                          ? 'تحت التحصيل'
                          : chq.status === 'COLLECTED'
                          ? 'تم التحصيل بالبنك'
                          : chq.status === 'BOUNCED'
                          ? 'شيك مرتد'
                          : chq.status === 'ISSUED'
                          ? 'صادر تحت الصرف'
                          : 'تم الصرف'}
                      </td>
                      <td className="py-2.5 px-3 text-left">
                        {chq.status === 'UNDER_COLLECTION' && (
                          <div className="flex items-center justify-end gap-1">
                            <button
                              onClick={() => handleUpdateChequeStatus(chq, 'COLLECTED')}
                              className="px-2 py-1 text-xs font-semibold bg-emerald-600 text-white rounded"
                            >
                              تحصيل
                            </button>
                            <button
                              onClick={() => handleUpdateChequeStatus(chq, 'BOUNCED')}
                              className="px-2 py-1 text-xs font-semibold bg-red-600 text-white rounded"
                            >
                              ارتداد
                            </button>
                          </div>
                        )}
                        {chq.status === 'ISSUED' && (
                          <button
                            onClick={() => handleUpdateChequeStatus(chq, 'CLEARED')}
                            className="px-2 py-1 text-xs font-semibold bg-blue-600 text-white rounded"
                          >
                            صرف من البنك
                          </button>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
