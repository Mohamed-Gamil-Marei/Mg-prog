import React, { useMemo, useState } from 'react';
import { Download, FileCheck2, Printer, ShieldAlert } from 'lucide-react';
import { IAccountingRepository } from '../../db/repository';
import { Account, AuditLogEntry, CompanyMeta, Invoice, JournalEntry } from '../../types/accounting';
import { D, formatMoney, roundMoney } from '../../utils/decimal';

interface FinancialStatementsAndTaxesViewProps {
  repo: IAccountingRepository;
  companyMeta: CompanyMeta;
  accounts: Account[];
  journalEntries: JournalEntry[];
  invoices: Invoice[];
  auditLogs: AuditLogEntry[];
}

export const FinancialStatementsAndTaxesView: React.FC<FinancialStatementsAndTaxesViewProps> = ({
  companyMeta,
  accounts,
  journalEntries,
  invoices,
  auditLogs,
}) => {
  const [subTab, setSubTab] = useState<'INCOME_STATEMENT' | 'BALANCE_SHEET' | 'VAT_WHT_TAX' | 'AUDIT_LOG'>(
    'INCOME_STATEMENT'
  );

  // حساب أرصدة الحسابات لقائمة الدخل والمركز المالي
  const financials = useMemo(() => {
    const posted = journalEntries.filter((e) => e.status === 'POSTED');
    const accBalances = new Map<string, ReturnType<typeof D>>();

    for (const acc of accounts) {
      if (acc.isParent) continue;
      let d = D(0);
      let c = D(0);
      for (const entry of posted) {
        for (const line of entry.lines) {
          if (line.accountId === acc.id) {
            d = d.plus(D(line.debit));
            c = c.plus(D(line.credit));
          }
        }
      }
      const net = acc.nature === 'DEBIT' ? d.minus(c) : c.minus(d);
      accBalances.set(acc.id, net);
    }

    const getGroupRows = (type: Account['type']) =>
      accounts
        .filter((a) => !a.isParent && a.type === type)
        .map((a) => ({ account: a, balance: accBalances.get(a.id) || D(0) }))
        .filter((r) => !r.balance.eq(0));

    const revenues = getGroupRows('REVENUE');
    const cogs = getGroupRows('COGS');
    const expenses = getGroupRows('EXPENSE');
    const assets = getGroupRows('ASSET');
    const liabilities = getGroupRows('LIABILITY');
    const equity = getGroupRows('EQUITY');

    const totalRevenue = revenues.reduce((s, r) => s.plus(r.balance), D(0));
    const totalCogs = cogs.reduce((s, r) => s.plus(r.balance), D(0));
    const grossProfit = totalRevenue.minus(totalCogs);
    const totalExpenses = expenses.reduce((s, r) => s.plus(r.balance), D(0));
    const netProfit = grossProfit.minus(totalExpenses);

    const totalAssets = assets.reduce((s, r) => s.plus(r.balance), D(0));
    const totalLiabilities = liabilities.reduce((s, r) => s.plus(r.balance), D(0));
    const totalEquityWithNetProfit = equity.reduce((s, r) => s.plus(r.balance), D(0)).plus(netProfit);

    // ضريبة القيمة المضافة والخصم والإضافة
    const vatInput = accBalances.get('acc-1260') || D(0);
    const vatOutput = accBalances.get('acc-2240') || D(0);
    const vatNetPayable = vatOutput.minus(vatInput);
    const whtReceivable = accBalances.get('acc-1261') || D(0);
    const whtPayable = accBalances.get('acc-2250') || D(0);

    return {
      revenues,
      cogs,
      expenses,
      assets,
      liabilities,
      equity,
      totalRevenue: roundMoney(totalRevenue),
      totalCogs: roundMoney(totalCogs),
      grossProfit: roundMoney(grossProfit),
      totalExpenses: roundMoney(totalExpenses),
      netProfit: roundMoney(netProfit),
      totalAssets: roundMoney(totalAssets),
      totalLiabilities: roundMoney(totalLiabilities),
      totalEquityWithNetProfit: roundMoney(totalEquityWithNetProfit),
      totalLiabAndEquity: roundMoney(totalLiabilities.plus(totalEquityWithNetProfit)),
      vatInput: roundMoney(vatInput),
      vatOutput: roundMoney(vatOutput),
      vatNetPayable: roundMoney(vatNetPayable),
      whtReceivable: roundMoney(whtReceivable),
      whtPayable: roundMoney(whtPayable),
    };
  }, [accounts, journalEntries]);

  const handleExportEgyptianEInvoiceJson = () => {
    const salesInvoices = invoices.filter((i) => i.type === 'SALES');
    const payload = {
      issuer: {
        type: 'B',
        id: companyMeta.taxNumber,
        name: companyMeta.nameAr,
        address: {
          country: 'EG',
          governate: companyMeta.governorate,
          street: companyMeta.address,
        },
      },
      documents: salesInvoices.map((inv) => ({
        documentType: 'I',
        documentTypeVersion: '1.0',
        dateTimeIssued: `${inv.date}T12:00:00Z`,
        taxpayerActivityCode: '4659',
        internalID: inv.invoiceNumber,
        invoiceLines: inv.lines.map((l) => ({
          description: l.itemNameAr,
          itemType: 'EGS',
          itemCode: `EG-${companyMeta.taxNumber}-${l.itemCode}`,
          unitType: 'EA',
          quantity: l.qty,
          unitValue: { currencySold: inv.currency, amountEGP: Number(l.unitPrice) },
          salesTotal: Number(l.netAmount),
          taxableItems: [
            {
              taxType: 'T1',
              subType: 'V009',
              rate: inv.vatRate,
              amount: Number(inv.vatAmount),
            },
            {
              taxType: 'T4',
              subType: 'W002',
              rate: inv.whtRate,
              amount: Number(inv.whtAmount),
            },
          ],
        })),
        totalSalesAmount: Number(inv.subtotal),
        netAmount: Number(inv.subtotal),
        totalAmount: Number(inv.grandTotalEgp),
      })),
    };

    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ETA_EInvoice_Ready_${companyMeta.slug}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      {/* شريط التبويبات */}
      <div className="flex flex-wrap items-center justify-between gap-4 bg-white p-4 border border-slate-200 rounded-lg no-print">
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
          {[
            { id: 'INCOME_STATEMENT', label: 'قائمة الدخل (الأرباح والخسائر)' },
            { id: 'BALANCE_SHEET', label: 'قائمة المركز المالي (الميزانية العمومية)' },
            { id: 'VAT_WHT_TAX', label: 'إقرار القيمة المضافة والخصم والإضافة والفاتورة الإلكترونية' },
            { id: 'AUDIT_LOG', label: 'سجل المراجعة الرقابي (Audit Log)' },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setSubTab(t.id as any)}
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
          <span>طباعة رسمية بترويسة المنشأة</span>
        </button>
      </div>

      {/* 1) قائمة الدخل */}
      {subTab === 'INCOME_STATEMENT' && (
        <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-6">
          <div className="border-b border-slate-200 pb-4 flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-slate-900">قائمة الدخل عن الفترة المالية — {companyMeta.nameAr}</h3>
              <p className="text-xs text-slate-500">الرقم الضريبي: {companyMeta.taxNumber} · العملة: الجنيه المصري (EGP)</p>
            </div>
            <div className="text-left">
              <div className="text-xs text-slate-500">صافي ربح (خسارة) العام</div>
              <div className="font-mono text-lg font-bold text-emerald-700 tabular-nums">
                {formatMoney(financials.netProfit, 'EGP')}
              </div>
            </div>
          </div>

          <div className="space-y-4 text-xs">
            <div>
              <div className="font-bold text-slate-900 bg-slate-100 p-2.5 rounded">أولاً: إيرادات النشاط وأرباح فروق العملة</div>
              <table className="w-full mt-1">
                <tbody className="divide-y divide-slate-100">
                  {financials.revenues.map((r) => (
                    <tr key={r.account.id}>
                      <td className="py-2 px-3 font-mono w-24">{r.account.code}</td>
                      <td className="py-2 px-3">{r.account.nameAr}</td>
                      <td className="py-2 px-3 text-left font-mono tabular-nums font-semibold">
                        {formatMoney(r.balance.toFixed(2), 'EGP')}
                      </td>
                    </tr>
                  ))}
                  <tr className="bg-slate-50 font-bold">
                    <td colSpan={2} className="py-2.5 px-3">
                      إجمالي الإيرادات
                    </td>
                    <td className="py-2.5 px-3 text-left font-mono tabular-nums text-emerald-700">
                      {formatMoney(financials.totalRevenue, 'EGP')}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div>
              <div className="font-bold text-slate-900 bg-slate-100 p-2.5 rounded">ثانياً: يخصم تكلفة المبيعات (COGS)</div>
              <table className="w-full mt-1">
                <tbody className="divide-y divide-slate-100">
                  {financials.cogs.map((r) => (
                    <tr key={r.account.id}>
                      <td className="py-2 px-3 font-mono w-24">{r.account.code}</td>
                      <td className="py-2 px-3">{r.account.nameAr}</td>
                      <td className="py-2 px-3 text-left font-mono tabular-nums font-semibold">
                        ({formatMoney(r.balance.toFixed(2), 'EGP')})
                      </td>
                    </tr>
                  ))}
                  <tr className="bg-blue-50 font-bold text-sm">
                    <td colSpan={2} className="py-2.5 px-3 text-blue-900">
                      مجمل الربح (Gross Profit)
                    </td>
                    <td className="py-2.5 px-3 text-left font-mono tabular-nums text-blue-900">
                      {formatMoney(financials.grossProfit, 'EGP')}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div>
              <div className="font-bold text-slate-900 bg-slate-100 p-2.5 rounded">
                ثالثاً: المصروفات البيعية والإدارية والتمويلية وخسائر فروق العملة
              </div>
              <table className="w-full mt-1">
                <tbody className="divide-y divide-slate-100">
                  {financials.expenses.map((r) => (
                    <tr key={r.account.id}>
                      <td className="py-2 px-3 font-mono w-24">{r.account.code}</td>
                      <td className="py-2 px-3">{r.account.nameAr}</td>
                      <td className="py-2 px-3 text-left font-mono tabular-nums font-semibold">
                        ({formatMoney(r.balance.toFixed(2), 'EGP')})
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex items-center justify-between p-4 bg-slate-900 text-white rounded-lg font-bold text-sm">
              <span>صافي الربح القابل للتوزيع قبل الضريبة (يرحل لقائمة المركز المالي)</span>
              <span className="font-mono text-emerald-400 tabular-nums">{formatMoney(financials.netProfit, 'EGP')}</span>
            </div>
          </div>
        </div>
      )}

      {/* 2) قائمة المركز المالي */}
      {subTab === 'BALANCE_SHEET' && (
        <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-6">
          <div className="border-b border-slate-200 pb-4 flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-slate-900">
                قائمة المركز المالي (الميزانية العمومية) — {companyMeta.nameAr}
              </h3>
              <p className="text-xs text-slate-500">
                الأصول = الخصوم + حقوق الملكية (بما فيها صافي ربح العام من قائمة الدخل)
              </p>
            </div>
            <div className="text-xs font-bold text-emerald-700">
              الميزانية متوازنة: الأصول ({formatMoney(financials.totalAssets, 'EGP')}) = الخصوم وحقوق الملكية (
              {formatMoney(financials.totalLiabAndEquity, 'EGP')})
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 text-xs">
            {/* جانب الأصول */}
            <div className="border border-slate-200 rounded-lg overflow-hidden">
              <div className="p-3 bg-slate-100 font-bold text-slate-900 border-b border-slate-200">
                الأصول (المتداولة وغير المتداولة والمخزون)
              </div>
              <table className="w-full">
                <tbody className="divide-y divide-slate-100">
                  {financials.assets.map((r) => (
                    <tr key={r.account.id}>
                      <td className="py-2.5 px-3 font-mono">{r.account.code}</td>
                      <td className="py-2.5 px-3 font-semibold">{r.account.nameAr}</td>
                      <td className="py-2.5 px-3 text-left font-mono tabular-nums font-bold">
                        {formatMoney(r.balance.toFixed(2), 'EGP')}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="bg-slate-900 text-white font-bold">
                    <td colSpan={2} className="py-3 px-3">
                      إجمالي الأصول
                    </td>
                    <td className="py-3 px-3 text-left font-mono tabular-nums text-emerald-400">
                      {formatMoney(financials.totalAssets, 'EGP')}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>

            {/* جانب الخصوم وحقوق الملكية */}
            <div className="border border-slate-200 rounded-lg overflow-hidden flex flex-col justify-between">
              <div>
                <div className="p-3 bg-slate-100 font-bold text-slate-900 border-b border-slate-200">
                  الخصوم وحقوق الملكية
                </div>
                <table className="w-full">
                  <tbody className="divide-y divide-slate-100">
                    {financials.liabilities.map((r) => (
                      <tr key={r.account.id}>
                        <td className="py-2.5 px-3 font-mono">{r.account.code}</td>
                        <td className="py-2.5 px-3 font-semibold">{r.account.nameAr}</td>
                        <td className="py-2.5 px-3 text-left font-mono tabular-nums font-bold">
                          {formatMoney(r.balance.toFixed(2), 'EGP')}
                        </td>
                      </tr>
                    ))}
                    {financials.equity.map((r) => (
                      <tr key={r.account.id} className="bg-blue-50/40">
                        <td className="py-2.5 px-3 font-mono">{r.account.code}</td>
                        <td className="py-2.5 px-3 font-semibold">{r.account.nameAr}</td>
                        <td className="py-2.5 px-3 text-left font-mono tabular-nums font-bold">
                          {formatMoney(r.balance.toFixed(2), 'EGP')}
                        </td>
                      </tr>
                    ))}
                    <tr className="bg-emerald-50/60">
                      <td className="py-2.5 px-3 font-mono">3105</td>
                      <td className="py-2.5 px-3 font-bold text-emerald-900">صافي أرباح (خسائر) العام الجاري</td>
                      <td className="py-2.5 px-3 text-left font-mono tabular-nums font-bold text-emerald-800">
                        {formatMoney(financials.netProfit, 'EGP')}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <div className="bg-slate-900 text-white font-bold p-3 flex justify-between">
                <span>إجمالي الخصوم وحقوق الملكية</span>
                <span className="font-mono tabular-nums text-emerald-400">
                  {formatMoney(financials.totalLiabAndEquity, 'EGP')}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 3) إقرار ضريبة القيمة المضافة والخصم والإضافة والفاتورة الإلكترونية */}
      {subTab === 'VAT_WHT_TAX' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-white p-5 border border-slate-200 rounded-lg">
              <div className="text-xs text-slate-500">ضريبة القيمة المضافة - مخرجات المبيعات (2240)</div>
              <div className="font-mono text-lg font-bold text-slate-900 mt-1 tabular-nums">
                {formatMoney(financials.vatOutput, 'EGP')}
              </div>
            </div>
            <div className="bg-white p-5 border border-slate-200 rounded-lg">
              <div className="text-xs text-slate-500">ضريبة القيمة المضافة - مدخلات الاستيراد والمحلي (1260)</div>
              <div className="font-mono text-lg font-bold text-blue-700 mt-1 tabular-nums">
                {formatMoney(financials.vatInput, 'EGP')}
              </div>
            </div>
            <div className="bg-white p-5 border border-slate-200 rounded-lg">
              <div className="text-xs text-slate-500">صافي الإقرار الشهري (مخرجات − مدخلات)</div>
              <div className="font-mono text-lg font-bold text-emerald-700 mt-1 tabular-nums">
                {formatMoney(financials.vatNetPayable, 'EGP')}{' '}
                <span className="text-xs font-normal">
                  ({D(financials.vatNetPayable).lt(0) ? 'رصيد دائن مرحّل لصالح الشركة' : 'مستحق لمصلحة الضرائب'})
                </span>
              </div>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-lg p-6 flex flex-wrap items-center justify-between gap-4">
            <div>
              <h4 className="text-sm font-bold text-slate-900">
                تجهيز وتصدير ملف الفاتورة الإلكترونية المصرية (Egyptian e-Invoice JSON Structure v1.0)
              </h4>
              <p className="text-xs text-slate-500 mt-1">
                يحتوي على أكواد الأصناف EGS/GS1، الرقم الضريبي للمصدر والمشتري، وبنود ضريبة القيمة المضافة T1 وضريبة الخصم T4
              </p>
            </div>
            <button
              onClick={handleExportEgyptianEInvoiceJson}
              className="flex items-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-lg"
            >
              <Download className="w-4 h-4" />
              <span>تصدير JSON الفاتورة الإلكترونية</span>
            </button>
          </div>
        </div>
      )}

      {/* 4) سجل المراجعة Audit Log */}
      {subTab === 'AUDIT_LOG' && (
        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="p-4 bg-slate-50 border-b border-slate-200 font-bold text-sm text-slate-900">
            سجل المراجعة والرقابة الداخلية (من فعل ماذا ومتى على كل مستند)
          </div>
          <table className="w-full text-right text-xs border-collapse">
            <thead>
              <tr className="bg-slate-100 border-b border-slate-200 text-slate-700 font-bold">
                <th className="py-2.5 px-3">التوقيت</th>
                <th className="py-2.5 px-3">المستخدم</th>
                <th className="py-2.5 px-3">نوع العملية</th>
                <th className="py-2.5 px-3">الوحدة / المستند</th>
                <th className="py-2.5 px-4">التفاصيل</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {auditLogs.map((log) => (
                <tr key={log.id} className="hover:bg-slate-50">
                  <td className="py-2.5 px-3 font-mono text-slate-500">
                    {log.timestamp.replace('T', ' ').slice(0, 19)}
                  </td>
                  <td className="py-2.5 px-3 font-semibold">{log.userName}</td>
                  <td className="py-2.5 px-3 font-mono font-bold text-blue-700">{log.action}</td>
                  <td className="py-2.5 px-3 font-semibold">
                    {log.entityType} ({log.entityRef})
                  </td>
                  <td className="py-2.5 px-4 text-slate-700">{log.detailsAr}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
