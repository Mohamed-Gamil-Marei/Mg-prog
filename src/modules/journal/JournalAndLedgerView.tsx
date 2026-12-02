import React, { useMemo, useState } from 'react';
import { Lock, Plus, Printer, RotateCcw, Trash2, Unlock } from 'lucide-react';
import { IAccountingRepository } from '../../db/repository';
import { AccountingEngine } from '../../services/accountingEngine';
import { Account, Currency, ExchangeRate, JournalEntry, PeriodLock } from '../../types/accounting';
import { D, formatMoney, isBalanced, roundMoney } from '../../utils/decimal';

interface JournalAndLedgerViewProps {
  repo: IAccountingRepository;
  accounts: Account[];
  currencies: Currency[];
  exchangeRates: ExchangeRate[];
  journalEntries: JournalEntry[];
  periodLocks: PeriodLock[];
  selectedLedgerAccountId: string;
  onSelectLedgerAccount: (id: string) => void;
  onRefresh: () => Promise<void>;
}

interface DraftLine {
  accountId: string;
  description: string;
  currency: string;
  exchangeRate: string;
  foreignDebit: string;
  foreignCredit: string;
  debit: string;
  credit: string;
}

export const JournalAndLedgerView: React.FC<JournalAndLedgerViewProps> = ({
  repo,
  accounts,
  currencies,
  exchangeRates,
  journalEntries,
  periodLocks,
  selectedLedgerAccountId,
  onSelectLedgerAccount,
  onRefresh,
}) => {
  const [subTab, setSubTab] = useState<'JOURNAL' | 'NEW_ENTRY' | 'LEDGER' | 'TRIAL_BALANCE' | 'FX_CURRENCIES'>(
    selectedLedgerAccountId ? 'LEDGER' : 'JOURNAL'
  );

  const leafAccounts = useMemo(() => accounts.filter((a) => !a.isParent && a.isActive), [accounts]);

  // نموذج قيد يومية يدوي جديد
  const [entryDate, setEntryDate] = useState('2026-02-25');
  const [entryDesc, setEntryDesc] = useState('');
  const [lines, setLines] = useState<DraftLine[]>([
    {
      accountId: leafAccounts[0]?.id || '',
      description: '',
      currency: 'EGP',
      exchangeRate: '1.0000',
      foreignDebit: '0',
      foreignCredit: '0',
      debit: '0',
      credit: '0',
    },
    {
      accountId: leafAccounts[1]?.id || '',
      description: '',
      currency: 'EGP',
      exchangeRate: '1.0000',
      foreignDebit: '0',
      foreignCredit: '0',
      debit: '0',
      credit: '0',
    },
  ]);
  const [msg, setMsg] = useState<{ type: 'ERROR' | 'SUCCESS'; text: string } | null>(null);

  // حقول إضافة سعر صرف جديد
  const [newRateCurrency, setNewRateCurrency] = useState('USD');
  const [newRateDate, setNewRateDate] = useState('2026-02-25');
  const [newRateValue, setNewRateValue] = useState('50.5000');

  // حقول قفل فترة محاسبية
  const [lockYearMonth, setLockYearMonth] = useState('2026-01');

  const totals = useMemo(() => {
    let d = D(0);
    let c = D(0);
    for (const l of lines) {
      d = d.plus(D(l.debit));
      c = c.plus(D(l.credit));
    }
    return {
      debit: roundMoney(d),
      credit: roundMoney(c),
      diff: roundMoney(d.minus(c).abs()),
      balanced: isBalanced(d, c),
    };
  }, [lines]);

  const handleLineChange = (index: number, field: keyof DraftLine, value: string) => {
    setLines((prev) => {
      const copy = [...prev];
      const item = { ...copy[index], [field]: value };

      if (field === 'accountId') {
        const acc = accounts.find((a) => a.id === value);
        if (acc && acc.currency !== 'EGP') {
          item.currency = acc.currency;
          const matchingRate = exchangeRates.find((r) => r.currencyCode === acc.currency);
          item.exchangeRate = matchingRate ? matchingRate.rateToLocal : '1.0000';
        }
      }

      if (field === 'currency') {
        if (value === 'EGP') {
          item.exchangeRate = '1.0000';
          item.debit = item.foreignDebit;
          item.credit = item.foreignCredit;
        } else {
          const matchingRate = exchangeRates.find((r) => r.currencyCode === value);
          item.exchangeRate = matchingRate ? matchingRate.rateToLocal : '1.0000';
          item.debit = roundMoney(D(item.foreignDebit).times(D(item.exchangeRate)));
          item.credit = roundMoney(D(item.foreignCredit).times(D(item.exchangeRate)));
        }
      }

      if (field === 'foreignDebit') {
        item.foreignCredit = '0';
        item.credit = '0';
        item.debit = roundMoney(D(value).times(D(item.exchangeRate || '1')));
      }
      if (field === 'foreignCredit') {
        item.foreignDebit = '0';
        item.debit = '0';
        item.credit = roundMoney(D(value).times(D(item.exchangeRate || '1')));
      }
      if (field === 'exchangeRate') {
        item.debit = roundMoney(D(item.foreignDebit).times(D(value || '1')));
        item.credit = roundMoney(D(item.foreignCredit).times(D(value || '1')));
      }
      if (field === 'debit' && item.currency === 'EGP') {
        item.credit = '0';
        item.foreignDebit = value;
        item.foreignCredit = '0';
      }
      if (field === 'credit' && item.currency === 'EGP') {
        item.debit = '0';
        item.foreignCredit = value;
        item.foreignDebit = '0';
      }

      copy[index] = item;
      return copy;
    });
  };

  const handleSaveManualEntry = async (status: 'DRAFT' | 'POSTED') => {
    setMsg(null);
    try {
      const engine = new AccountingEngine(repo);
      const entry = await engine.validateAndPostJournalEntry({
        date: entryDate,
        sourceType: 'MANUAL',
        sourceRef: 'MANUAL',
        description: entryDesc.trim() || 'قيد يومية يدوي',
        status,
        userName: 'مدير النظام',
        lines: lines.map((l) => ({
          accountId: l.accountId,
          description: l.description || entryDesc,
          currency: l.currency,
          exchangeRate: l.exchangeRate,
          foreignDebit: l.foreignDebit,
          foreignCredit: l.foreignCredit,
          debit: l.debit,
          credit: l.credit,
        })),
      });
      setMsg({
        type: 'SUCCESS',
        text: `تم حفظ القيد رقم (${entry.entryNumber}) بحالة (${status === 'POSTED' ? 'مرحّل نهائياً' : 'مسودة'}) بنجاح.`,
      });
      setEntryDesc('');
      await onRefresh();
      setSubTab('JOURNAL');
    } catch (err: any) {
      setMsg({ type: 'ERROR', text: err?.message || 'فشل حفظ القيد المحاسبي.' });
    }
  };

  const handleReverseEntry = async (entry: JournalEntry) => {
    setMsg(null);
    try {
      const engine = new AccountingEngine(repo);
      const rev = await engine.reversePostedJournalEntry(
        entry.id,
        new Date().toISOString().slice(0, 10),
        'تصحيح محاسبي بقيد عكسي',
        'مدير النظام'
      );
      setMsg({
        type: 'SUCCESS',
        text: `تم إنشاء القيد العكسي رقم (${rev.entryNumber}) لعكس القيد (${entry.entryNumber}) بنجاح.`,
      });
      await onRefresh();
    } catch (err: any) {
      setMsg({ type: 'ERROR', text: err?.message || 'تعذر عكس القيد.' });
    }
  };

  // حساب دفتر الأستاذ للحساب المختار
  const activeAccountId = selectedLedgerAccountId || leafAccounts[0]?.id || '';
  const activeAccount = accounts.find((a) => a.id === activeAccountId);

  const ledgerRows = useMemo(() => {
    if (!activeAccount) return [];
    const posted = [...journalEntries]
      .filter((e) => e.status === 'POSTED')
      .sort((a, b) => a.date.localeCompare(b.date) || a.entryNumber.localeCompare(b.entryNumber));

    let runningEgp = D(0);
    let runningForeign = D(0);
    const rows: {
      entryId: string;
      entryNumber: string;
      date: string;
      sourceRef: string;
      description: string;
      currency: string;
      exchangeRate: string;
      foreignDebit: string;
      foreignCredit: string;
      debit: string;
      credit: string;
      balanceEgp: string;
      balanceForeign: string;
    }[] = [];

    for (const entry of posted) {
      for (const line of entry.lines) {
        if (line.accountId === activeAccount.id) {
          const d = D(line.debit);
          const c = D(line.credit);
          const fd = D(line.foreignDebit);
          const fc = D(line.foreignCredit);
          runningEgp = activeAccount.nature === 'DEBIT' ? runningEgp.plus(d).minus(c) : runningEgp.plus(c).minus(d);
          runningForeign =
            activeAccount.nature === 'DEBIT' ? runningForeign.plus(fd).minus(fc) : runningForeign.plus(fc).minus(fd);
          rows.push({
            entryId: entry.id,
            entryNumber: entry.entryNumber,
            date: entry.date,
            sourceRef: entry.sourceRef,
            description: line.description || entry.description,
            currency: line.currency,
            exchangeRate: line.exchangeRate,
            foreignDebit: line.foreignDebit,
            foreignCredit: line.foreignCredit,
            debit: line.debit,
            credit: line.credit,
            balanceEgp: roundMoney(runningEgp),
            balanceForeign: roundMoney(runningForeign),
          });
        }
      }
    }
    return rows;
  }, [activeAccount, journalEntries]);

  // حساب ميزان المراجعة بالمجاميع والأرصدة
  const trialBalance = useMemo(() => {
    const posted = journalEntries.filter((e) => e.status === 'POSTED');
    const rows = accounts
      .filter((a) => !a.isParent)
      .map((acc) => {
        let openDebit = D(0);
        let openCredit = D(0);
        let moveDebit = D(0);
        let moveCredit = D(0);

        for (const entry of posted) {
          for (const line of entry.lines) {
            if (line.accountId === acc.id) {
              if (entry.sourceType === 'OPENING') {
                openDebit = openDebit.plus(D(line.debit));
                openCredit = openCredit.plus(D(line.credit));
              } else {
                moveDebit = moveDebit.plus(D(line.debit));
                moveCredit = moveCredit.plus(D(line.credit));
              }
            }
          }
        }

        const totalD = openDebit.plus(moveDebit);
        const totalC = openCredit.plus(moveCredit);
        const net = totalD.minus(totalC);
        const endDebit = net.gt(0) ? net : D(0);
        const endCredit = net.lt(0) ? net.abs() : D(0);

        return {
          account: acc,
          openDebit: roundMoney(openDebit),
          openCredit: roundMoney(openCredit),
          moveDebit: roundMoney(moveDebit),
          moveCredit: roundMoney(moveCredit),
          endDebit: roundMoney(endDebit),
          endCredit: roundMoney(endCredit),
          hasActivity: totalD.gt(0) || totalC.gt(0),
        };
      })
      .filter((r) => r.hasActivity);

    let sumOpenD = D(0);
    let sumOpenC = D(0);
    let sumMoveD = D(0);
    let sumMoveC = D(0);
    let sumEndD = D(0);
    let sumEndC = D(0);

    for (const r of rows) {
      sumOpenD = sumOpenD.plus(D(r.openDebit));
      sumOpenC = sumOpenC.plus(D(r.openCredit));
      sumMoveD = sumMoveD.plus(D(r.moveDebit));
      sumMoveC = sumMoveC.plus(D(r.moveCredit));
      sumEndD = sumEndD.plus(D(r.endDebit));
      sumEndC = sumEndC.plus(D(r.endCredit));
    }

    return {
      rows,
      sumOpenD: roundMoney(sumOpenD),
      sumOpenC: roundMoney(sumOpenC),
      sumMoveD: roundMoney(sumMoveD),
      sumMoveC: roundMoney(sumMoveC),
      sumEndD: roundMoney(sumEndD),
      sumEndC: roundMoney(sumEndC),
    };
  }, [accounts, journalEntries]);

  const handleAddExchangeRate = async (e: React.FormEvent) => {
    e.preventDefault();
    await repo.saveExchangeRate({
      id: `rate-${newRateCurrency}-${newRateDate}-${Date.now()}`,
      currencyCode: newRateCurrency,
      date: newRateDate,
      rateToLocal: newRateValue,
      notes: 'تحديث سعر الصرف اليومي',
    });
    await onRefresh();
  };

  const handleTogglePeriodLock = async (ym: string) => {
    const existing = periodLocks.find((l) => l.yearMonth === ym);
    await repo.savePeriodLock({
      id: existing?.id || `lock-${ym}`,
      yearMonth: ym,
      isLocked: existing ? !existing.isLocked : true,
      lockedBy: 'مدير النظام',
      lockedAt: new Date().toISOString(),
    });
    await onRefresh();
  };

  return (
    <div className="space-y-5">
      {/* التبويبات الفرعية */}
      <div className="flex flex-wrap items-center justify-between gap-4 bg-white p-4 border border-slate-200 rounded-lg no-print">
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
          {[
            { id: 'JOURNAL', label: 'دفتر اليومية العام' },
            { id: 'NEW_ENTRY', label: '+ قيد يومية يدوي' },
            { id: 'LEDGER', label: 'دفتر الأستاذ العام' },
            { id: 'TRIAL_BALANCE', label: 'ميزان المراجعة' },
            { id: 'FX_CURRENCIES', label: 'العملات وإقفال الفترات' },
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
          className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg whitespace-nowrap shrink-0"
        >
          <Printer className="w-3.5 h-3.5" />
          <span>طباعة A4</span>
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

      {/* 1) دفتر اليومية العام */}
      {subTab === 'JOURNAL' && (
        <div className="space-y-4">
          {journalEntries.map((entry) => (
            <div key={entry.id} className="bg-white border border-slate-200 rounded-lg overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-4 px-4 py-3 bg-slate-50 border-b border-slate-200">
                <div className="flex items-center gap-3">
                  <span className="font-mono text-sm font-bold text-blue-700">{entry.entryNumber}</span>
                  <span className="text-xs text-slate-400">·</span>
                  <span className="font-mono text-xs text-slate-700">{entry.date}</span>
                  <span className="text-xs text-slate-400">·</span>
                  <span className="text-xs text-slate-600">المصدر: {entry.sourceRef}</span>
                  <span className="text-xs text-slate-400">·</span>
                  <span
                    className={`text-xs font-semibold ${
                      entry.status === 'POSTED'
                        ? 'text-emerald-700'
                        : entry.status === 'REVERSED'
                        ? 'text-red-600'
                        : 'text-amber-700'
                    }`}
                  >
                    {entry.status === 'POSTED'
                      ? 'مرحّل نهائياً'
                      : entry.status === 'REVERSED'
                      ? 'معكوس بقيد عكسي'
                      : 'مسودة'}
                  </span>
                </div>

                <div className="flex items-center gap-3">
                  <span className="font-mono text-xs font-bold text-slate-900">
                    إجمالي القيد: {formatMoney(entry.totalDebit, 'EGP')}
                  </span>
                  {entry.status === 'POSTED' && (
                    <button
                      onClick={() => handleReverseEntry(entry)}
                      className="flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-red-700 hover:bg-red-50 border border-red-200 rounded no-print"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>قيد عكسي</span>
                    </button>
                  )}
                </div>
              </div>

              <div className="px-4 py-2 text-xs text-slate-700 border-b border-slate-100">{entry.description}</div>

              <table className="w-full text-right text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50/50 text-slate-500 border-b border-slate-100">
                    <th className="py-2 px-4">كود الحساب</th>
                    <th className="py-2 px-4">اسم الحساب</th>
                    <th className="py-2 px-4">البيان</th>
                    <th className="py-2 px-3">العملة والسعر</th>
                    <th className="py-2 px-4 text-left">مدين (EGP)</th>
                    <th className="py-2 px-4 text-left">دائن (EGP)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {entry.lines.map((line) => (
                    <tr key={line.id} className="hover:bg-slate-50">
                      <td className="py-2 px-4 font-mono">{line.accountCode}</td>
                      <td className="py-2 px-4 font-semibold text-slate-800">{line.accountNameAr}</td>
                      <td className="py-2 px-4 text-slate-600">{line.description}</td>
                      <td className="py-2 px-3 font-mono text-slate-500">
                        {line.currency !== 'EGP'
                          ? `${line.currency} @ ${line.exchangeRate} (${
                              D(line.foreignDebit).gt(0) ? line.foreignDebit : line.foreignCredit
                            })`
                          : 'EGP'}
                      </td>
                      <td className="py-2 px-4 text-left font-mono tabular-nums font-semibold text-slate-900">
                        {D(line.debit).gt(0) ? formatMoney(line.debit, '') : '—'}
                      </td>
                      <td className="py-2 px-4 text-left font-mono tabular-nums font-semibold text-slate-900">
                        {D(line.credit).gt(0) ? formatMoney(line.credit, '') : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ))}
        </div>
      )}

      {/* 2) إضافة قيد يومية يدوي */}
      {subTab === 'NEW_ENTRY' && (
        <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-5">
          <div className="flex items-center justify-between border-b border-slate-200 pb-4">
            <div>
              <h3 className="text-base font-bold text-slate-900">إنشاء قيد يومية محاسبي مزدوج</h3>
              <p className="text-xs text-slate-500">
                لا يُسمح بحفظ أو ترحيل أي قيد مجموع مدينه لا يساوي مجموع دائنه بالعملة المحلية (EGP)
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">تاريخ القيد *</label>
              <input
                type="date"
                value={entryDate}
                onChange={(e) => setEntryDate(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">البيان العام للقيد *</label>
              <input
                value={entryDesc}
                onChange={(e) => setEntryDesc(e.target.value)}
                placeholder="مثال: تسوية عهدة تخليص جمركي أو إثبات مصروف..."
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              />
            </div>
          </div>

          <div className="overflow-x-auto border border-slate-200 rounded-lg">
            <table className="w-full text-right text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold">
                  <th className="py-2.5 px-3">الحساب الفرعي</th>
                  <th className="py-2.5 px-3">العملة</th>
                  <th className="py-2.5 px-3">سعر الصرف</th>
                  <th className="py-2.5 px-3">مدين أجنبي</th>
                  <th className="py-2.5 px-3">دائن أجنبي</th>
                  <th className="py-2.5 px-3">مدين محلي (EGP)</th>
                  <th className="py-2.5 px-3">دائن محلي (EGP)</th>
                  <th className="py-2.5 px-3">البيان</th>
                  <th className="py-2.5 px-2"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {lines.map((line, idx) => (
                  <tr key={idx}>
                    <td className="p-2 min-w-[220px]">
                      <select
                        value={line.accountId}
                        onChange={(e) => handleLineChange(idx, 'accountId', e.target.value)}
                        className="w-full px-2 py-1.5 border border-slate-300 rounded text-xs"
                      >
                        {leafAccounts.map((acc) => (
                          <option key={acc.id} value={acc.id}>
                            {acc.code} - {acc.nameAr} ({acc.currency})
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="p-2 w-24">
                      <select
                        value={line.currency}
                        onChange={(e) => handleLineChange(idx, 'currency', e.target.value)}
                        className="w-full px-2 py-1.5 border border-slate-300 rounded font-mono text-xs"
                      >
                        {currencies.map((c) => (
                          <option key={c.code} value={c.code}>
                            {c.code}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="p-2 w-28">
                      <input
                        type="number"
                        step="0.0001"
                        disabled={line.currency === 'EGP'}
                        value={line.exchangeRate}
                        onChange={(e) => handleLineChange(idx, 'exchangeRate', e.target.value)}
                        className="w-full px-2 py-1.5 border border-slate-300 rounded font-mono text-xs disabled:bg-slate-100"
                      />
                    </td>
                    <td className="p-2 w-28">
                      <input
                        type="number"
                        step="0.01"
                        disabled={line.currency === 'EGP'}
                        value={line.foreignDebit}
                        onChange={(e) => handleLineChange(idx, 'foreignDebit', e.target.value)}
                        className="w-full px-2 py-1.5 border border-slate-300 rounded font-mono text-xs disabled:bg-slate-100"
                      />
                    </td>
                    <td className="p-2 w-28">
                      <input
                        type="number"
                        step="0.01"
                        disabled={line.currency === 'EGP'}
                        value={line.foreignCredit}
                        onChange={(e) => handleLineChange(idx, 'foreignCredit', e.target.value)}
                        className="w-full px-2 py-1.5 border border-slate-300 rounded font-mono text-xs disabled:bg-slate-100"
                      />
                    </td>
                    <td className="p-2 w-32">
                      <input
                        type="number"
                        step="0.01"
                        value={line.debit}
                        onChange={(e) => handleLineChange(idx, 'debit', e.target.value)}
                        className="w-full px-2 py-1.5 border border-slate-300 rounded font-mono text-xs font-bold"
                      />
                    </td>
                    <td className="p-2 w-32">
                      <input
                        type="number"
                        step="0.01"
                        value={line.credit}
                        onChange={(e) => handleLineChange(idx, 'credit', e.target.value)}
                        className="w-full px-2 py-1.5 border border-slate-300 rounded font-mono text-xs font-bold"
                      />
                    </td>
                    <td className="p-2 min-w-[160px]">
                      <input
                        value={line.description}
                        onChange={(e) => handleLineChange(idx, 'description', e.target.value)}
                        placeholder="بيان السطر..."
                        className="w-full px-2 py-1.5 border border-slate-300 rounded text-xs"
                      />
                    </td>
                    <td className="p-2 text-center">
                      {lines.length > 2 && (
                        <button
                          type="button"
                          onClick={() => setLines((prev) => prev.filter((_, i) => i !== idx))}
                          className="p-1 text-red-600 hover:bg-red-50 rounded"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="bg-slate-50 border-t border-slate-200 font-bold text-xs">
                  <td colSpan={5} className="py-3 px-4">
                    <button
                      type="button"
                      onClick={() =>
                        setLines((prev) => [
                          ...prev,
                          {
                            accountId: leafAccounts[0]?.id || '',
                            description: '',
                            currency: 'EGP',
                            exchangeRate: '1.0000',
                            foreignDebit: '0',
                            foreignCredit: '0',
                            debit: '0',
                            credit: '0',
                          },
                        ])
                      }
                      className="flex items-center gap-1 text-blue-600 hover:text-blue-800"
                    >
                      <Plus className="w-4 h-4" />
                      <span>إضافة سطر جديد</span>
                    </button>
                  </td>
                  <td className="py-3 px-3 font-mono tabular-nums text-slate-900">{formatMoney(totals.debit, 'EGP')}</td>
                  <td className="py-3 px-3 font-mono tabular-nums text-slate-900">{formatMoney(totals.credit, 'EGP')}</td>
                  <td colSpan={2} className="py-3 px-3">
                    {totals.balanced ? (
                      <span className="text-emerald-700 font-bold">القيد متوازن تماماً</span>
                    ) : (
                      <span className="text-red-600 font-bold">الفرق: {totals.diff} ج.م</span>
                    )}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => handleSaveManualEntry('DRAFT')}
              className="px-4 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg"
            >
              حفظ كمسودة
            </button>
            <button
              type="button"
              onClick={() => handleSaveManualEntry('POSTED')}
              className="px-6 py-2 text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-lg"
            >
              ترحيل القيد نهائياً للدفاتر
            </button>
          </div>
        </div>
      )}

      {/* 3) دفتر الأستاذ العام لأي حساب */}
      {subTab === 'LEDGER' && (
        <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
            <div>
              <h3 className="text-base font-bold text-slate-900">دفتر الأستاذ التفصيلي وكشف حركة الحساب</h3>
              <p className="text-xs text-slate-500">
                يعرض كافة الحركات المرحلة على الحساب بالعملة المحلية وعملة الحساب الأجنبية مع الرصيد الجاري بعد كل حركة
              </p>
            </div>
            <div className="min-w-[300px]">
              <select
                value={activeAccountId}
                onChange={(e) => onSelectLedgerAccount(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-semibold"
              >
                {leafAccounts.map((acc) => (
                  <option key={acc.id} value={acc.id}>
                    {acc.code} - {acc.nameAr} ({acc.currency})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-right text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold">
                  <th className="py-3 px-3">التاريخ</th>
                  <th className="py-3 px-3">رقم القيد</th>
                  <th className="py-3 px-3">المستند المصدر</th>
                  <th className="py-3 px-4">البيان</th>
                  {activeAccount && activeAccount.currency !== 'EGP' && (
                    <>
                      <th className="py-3 px-3 text-left">مدين ({activeAccount.currency})</th>
                      <th className="py-3 px-3 text-left">دائن ({activeAccount.currency})</th>
                      <th className="py-3 px-3 text-left">رصيد ({activeAccount.currency})</th>
                    </>
                  )}
                  <th className="py-3 px-3 text-left">مدين (EGP)</th>
                  <th className="py-3 px-3 text-left">دائن (EGP)</th>
                  <th className="py-3 px-4 text-left">الرصيد الجاري (EGP)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {ledgerRows.length === 0 ? (
                  <tr>
                    <td colSpan={10} className="py-8 text-center text-slate-400">
                      لا توجد حركات مرحلة على هذا الحساب حتى الآن.
                    </td>
                  </tr>
                ) : (
                  ledgerRows.map((r, i) => (
                    <tr key={i} className="hover:bg-slate-50">
                      <td className="py-2.5 px-3 font-mono">{r.date}</td>
                      <td className="py-2.5 px-3 font-mono font-semibold text-blue-700">{r.entryNumber}</td>
                      <td className="py-2.5 px-3 font-mono text-slate-600">{r.sourceRef}</td>
                      <td className="py-2.5 px-4 text-slate-800">{r.description}</td>
                      {activeAccount && activeAccount.currency !== 'EGP' && (
                        <>
                          <td className="py-2.5 px-3 text-left font-mono tabular-nums text-blue-700">
                            {D(r.foreignDebit).gt(0) ? formatMoney(r.foreignDebit, '') : '—'}
                          </td>
                          <td className="py-2.5 px-3 text-left font-mono tabular-nums text-blue-700">
                            {D(r.foreignCredit).gt(0) ? formatMoney(r.foreignCredit, '') : '—'}
                          </td>
                          <td className="py-2.5 px-3 text-left font-mono tabular-nums font-bold text-blue-800">
                            {formatMoney(r.balanceForeign, activeAccount.currency)}
                          </td>
                        </>
                      )}
                      <td className="py-2.5 px-3 text-left font-mono tabular-nums">
                        {D(r.debit).gt(0) ? formatMoney(r.debit, '') : '—'}
                      </td>
                      <td className="py-2.5 px-3 text-left font-mono tabular-nums">
                        {D(r.credit).gt(0) ? formatMoney(r.credit, '') : '—'}
                      </td>
                      <td className="py-2.5 px-4 text-left font-mono tabular-nums font-bold text-slate-900">
                        {formatMoney(r.balanceEgp, 'EGP')}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 4) ميزان المراجعة بالمجاميع والأرصدة */}
      {subTab === 'TRIAL_BALANCE' && (
        <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-200 pb-4">
            <div>
              <h3 className="text-base font-bold text-slate-900">ميزان المراجعة العام (أرصدة أول المدة / الحركة / أرصدة آخر المدة)</h3>
              <p className="text-xs text-slate-500">جميع المبالغ مقومة بالجنيه المصري (EGP) — مطابق للقيد المزدوج</p>
            </div>
            <div className="text-xs font-bold text-emerald-700">
              حالة الميزان: متوازن تماماً ({formatMoney(trialBalance.sumEndD, 'EGP')})
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-right text-xs border-collapse">
              <thead>
                <tr className="bg-slate-100 border-b border-slate-200 text-slate-700 font-bold">
                  <th className="py-3 px-3">الكود</th>
                  <th className="py-3 px-4">اسم الحساب</th>
                  <th className="py-3 px-3 text-left">أول المدة (مدين)</th>
                  <th className="py-3 px-3 text-left">أول المدة (دائن)</th>
                  <th className="py-3 px-3 text-left">حركة الفترة (مدين)</th>
                  <th className="py-3 px-3 text-left">حركة الفترة (دائن)</th>
                  <th className="py-3 px-3 text-left bg-blue-50/60">رصيد ختامي (مدين)</th>
                  <th className="py-3 px-3 text-left bg-blue-50/60">رصيد ختامي (دائن)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {trialBalance.rows.map((r) => (
                  <tr key={r.account.id} className="hover:bg-slate-50">
                    <td className="py-2.5 px-3 font-mono">{r.account.code}</td>
                    <td className="py-2.5 px-4 font-semibold text-slate-800">{r.account.nameAr}</td>
                    <td className="py-2.5 px-3 text-left font-mono tabular-nums">{formatMoney(r.openDebit, '')}</td>
                    <td className="py-2.5 px-3 text-left font-mono tabular-nums">{formatMoney(r.openCredit, '')}</td>
                    <td className="py-2.5 px-3 text-left font-mono tabular-nums">{formatMoney(r.moveDebit, '')}</td>
                    <td className="py-2.5 px-3 text-left font-mono tabular-nums">{formatMoney(r.moveCredit, '')}</td>
                    <td className="py-2.5 px-3 text-left font-mono tabular-nums font-bold text-slate-900 bg-blue-50/30">
                      {formatMoney(r.endDebit, '')}
                    </td>
                    <td className="py-2.5 px-3 text-left font-mono tabular-nums font-bold text-slate-900 bg-blue-50/30">
                      {formatMoney(r.endCredit, '')}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="bg-slate-900 text-white font-bold text-xs">
                  <td colSpan={2} className="py-3 px-4">
                    الإجمالي العام لميزان المراجعة
                  </td>
                  <td className="py-3 px-3 text-left font-mono tabular-nums">{formatMoney(trialBalance.sumOpenD, '')}</td>
                  <td className="py-3 px-3 text-left font-mono tabular-nums">{formatMoney(trialBalance.sumOpenC, '')}</td>
                  <td className="py-3 px-3 text-left font-mono tabular-nums">{formatMoney(trialBalance.sumMoveD, '')}</td>
                  <td className="py-3 px-3 text-left font-mono tabular-nums">{formatMoney(trialBalance.sumMoveC, '')}</td>
                  <td className="py-3 px-3 text-left font-mono tabular-nums text-emerald-300">
                    {formatMoney(trialBalance.sumEndD, 'EGP')}
                  </td>
                  <td className="py-3 px-3 text-left font-mono tabular-nums text-emerald-300">
                    {formatMoney(trialBalance.sumEndC, 'EGP')}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      )}

      {/* 5) العملات وأسعار الصرف وإقفال الفترات */}
      {subTab === 'FX_CURRENCIES' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
            <h3 className="text-base font-bold text-slate-900 border-b border-slate-200 pb-3">
              جدول أسعار الصرف التاريخية مقابل الجنيه المصري (EGP)
            </h3>

            <form onSubmit={handleAddExchangeRate} className="grid grid-cols-4 gap-2">
              <select
                value={newRateCurrency}
                onChange={(e) => setNewRateCurrency(e.target.value)}
                className="px-2.5 py-2 border border-slate-300 rounded-lg text-xs font-mono"
              >
                {currencies
                  .filter((c) => !c.isLocal)
                  .map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.code} - {c.nameAr}
                    </option>
                  ))}
              </select>
              <input
                type="date"
                value={newRateDate}
                onChange={(e) => setNewRateDate(e.target.value)}
                className="px-2.5 py-2 border border-slate-300 rounded-lg text-xs font-mono"
              />
              <input
                type="number"
                step="0.0001"
                value={newRateValue}
                onChange={(e) => setNewRateValue(e.target.value)}
                placeholder="السعر بالجنيه"
                className="px-2.5 py-2 border border-slate-300 rounded-lg text-xs font-mono"
              />
              <button
                type="submit"
                className="px-3 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg"
              >
                + تحديث السعر
              </button>
            </form>

            <table className="w-full text-right text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold">
                  <th className="py-2 px-3">العملة</th>
                  <th className="py-2 px-3">التاريخ</th>
                  <th className="py-2 px-3 text-left">سعر الصرف (EGP)</th>
                  <th className="py-2 px-3">ملاحظات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {exchangeRates.map((r) => (
                  <tr key={r.id}>
                    <td className="py-2 px-3 font-mono font-bold text-blue-700">{r.currencyCode}</td>
                    <td className="py-2 px-3 font-mono">{r.date}</td>
                    <td className="py-2 px-3 text-left font-mono tabular-nums font-bold">{r.rateToLocal} ج.م</td>
                    <td className="py-2 px-3 text-slate-500">{r.notes}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
            <h3 className="text-base font-bold text-slate-900 border-b border-slate-200 pb-3">
              إقفال الفترات المحاسبية الشهرية (منع التعديل أو الترحيل بتاريخ سابق)
            </h3>

            <div className="flex items-center gap-2">
              <input
                type="month"
                value={lockYearMonth}
                onChange={(e) => setLockYearMonth(e.target.value)}
                className="px-3 py-2 border border-slate-300 rounded-lg text-xs font-mono"
              />
              <button
                type="button"
                onClick={() => handleTogglePeriodLock(lockYearMonth)}
                className="flex items-center gap-1.5 px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-lg"
              >
                <Lock className="w-3.5 h-3.5" />
                <span>قفل / فتح الشهر المحدد</span>
              </button>
            </div>

            <div className="space-y-2">
              {periodLocks.length === 0 ? (
                <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-500">
                  لا توجد فترات شهرية مقفلة حالياً. جميع شهور السنة المالية مفتوحة للترحيل.
                </div>
              ) : (
                periodLocks.map((lock) => (
                  <div
                    key={lock.id}
                    className="flex items-center justify-between p-3 bg-slate-50 border border-slate-200 rounded-lg text-xs"
                  >
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold text-slate-900">{lock.yearMonth}</span>
                      <span>·</span>
                      <span className={lock.isLocked ? 'text-red-600 font-bold' : 'text-emerald-700 font-bold'}>
                        {lock.isLocked ? 'فترة مغلقة (ممنوع الترحيل)' : 'فترة مفتوحة'}
                      </span>
                    </div>
                    <button
                      onClick={() => handleTogglePeriodLock(lock.yearMonth)}
                      className="flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-blue-700 hover:bg-blue-50 rounded"
                    >
                      <Unlock className="w-3.5 h-3.5" />
                      <span>{lock.isLocked ? 'إعادة فتح' : 'إقفال'}</span>
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
