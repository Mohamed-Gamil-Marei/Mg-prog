import React, { useMemo, useState } from 'react';
import { FolderTree, Plus, RefreshCw, Search } from 'lucide-react';
import { DEFAULT_CHART_OF_ACCOUNTS } from '../../data/defaultChartOfAccounts';
import { IAccountingRepository } from '../../db/repository';
import { Account, AccountNature, AccountType, Currency, JournalEntry } from '../../types/accounting';
import { D, formatMoney } from '../../utils/decimal';

interface ChartOfAccountsViewProps {
  repo: IAccountingRepository;
  accounts: Account[];
  currencies: Currency[];
  journalEntries: JournalEntry[];
  onRefresh: () => Promise<void>;
  onOpenLedgerForAccount: (accountId: string) => void;
}

const ACCOUNT_TYPE_LABELS: Record<AccountType, string> = {
  ASSET: 'أصول',
  LIABILITY: 'خصوم',
  EQUITY: 'حقوق ملكية',
  REVENUE: 'إيرادات',
  COGS: 'تكلفة مبيعات',
  EXPENSE: 'مصروفات',
};

export const ChartOfAccountsView: React.FC<ChartOfAccountsViewProps> = ({
  repo,
  accounts,
  currencies,
  journalEntries,
  onRefresh,
  onOpenLedgerForAccount,
}) => {
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<string>('ALL');
  const [showModal, setShowModal] = useState(false);
  const [editingAcc, setEditingAcc] = useState<Account | null>(null);

  // حقول النموذج
  const [code, setCode] = useState('');
  const [nameAr, setNameAr] = useState('');
  const [nameEn, setNameEn] = useState('');
  const [type, setType] = useState<AccountType>('ASSET');
  const [nature, setNature] = useState<AccountNature>('DEBIT');
  const [parentId, setParentId] = useState<string>('');
  const [isParent, setIsParent] = useState(false);
  const [currency, setCurrency] = useState('EGP');
  const [isActive, setIsActive] = useState(true);
  const [formError, setFormError] = useState('');

  // حساب أرصدة الحسابات من القيود المرحلة
  const balancesMap = useMemo(() => {
    const map = new Map<string, { debit: string; credit: string; netEgp: string; netForeign: string }>();
    const postedEntries = journalEntries.filter((e) => e.status === 'POSTED');

    for (const acc of accounts) {
      let d = D(0);
      let c = D(0);
      let fd = D(0);
      let fc = D(0);
      for (const entry of postedEntries) {
        for (const line of entry.lines) {
          if (line.accountId === acc.id) {
            d = d.plus(D(line.debit));
            c = c.plus(D(line.credit));
            fd = fd.plus(D(line.foreignDebit));
            fc = fc.plus(D(line.foreignCredit));
          }
        }
      }
      const netEgp = acc.nature === 'DEBIT' ? d.minus(c) : c.minus(d);
      const netForeign = acc.nature === 'DEBIT' ? fd.minus(fc) : fc.minus(fd);
      map.set(acc.id, {
        debit: d.toFixed(2),
        credit: c.toFixed(2),
        netEgp: netEgp.toFixed(2),
        netForeign: netForeign.toFixed(2),
      });
    }
    return map;
  }, [accounts, journalEntries]);

  const filteredAccounts = useMemo(() => {
    return accounts.filter((acc) => {
      if (typeFilter !== 'ALL' && acc.type !== typeFilter) return false;
      if (!search.trim()) return true;
      const q = search.trim().toLowerCase();
      return (
        acc.code.toLowerCase().includes(q) ||
        acc.nameAr.toLowerCase().includes(q) ||
        acc.nameEn.toLowerCase().includes(q)
      );
    });
  }, [accounts, search, typeFilter]);

  const openAddModal = (parentAcc?: Account) => {
    setEditingAcc(null);
    setFormError('');
    if (parentAcc) {
      setParentId(parentAcc.id);
      setType(parentAcc.type);
      setNature(parentAcc.nature);
      const children = accounts.filter((a) => a.parentId === parentAcc.id);
      setCode(`${parentAcc.code}${String(children.length + 1).padStart(2, '0')}`);
    } else {
      setParentId('');
      setCode('');
      setType('ASSET');
      setNature('DEBIT');
    }
    setNameAr('');
    setNameEn('');
    setIsParent(false);
    setCurrency('EGP');
    setIsActive(true);
    setShowModal(true);
  };

  const openEditModal = (acc: Account) => {
    setEditingAcc(acc);
    setFormError('');
    setCode(acc.code);
    setNameAr(acc.nameAr);
    setNameEn(acc.nameEn);
    setType(acc.type);
    setNature(acc.nature);
    setParentId(acc.parentId || '');
    setIsParent(acc.isParent);
    setCurrency(acc.currency);
    setIsActive(acc.isActive);
    setShowModal(true);
  };

  const handleSaveAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!code.trim() || !nameAr.trim()) {
      setFormError('يرجى إدخال كود الحساب والاسم بالعربية.');
      return;
    }
    const duplicate = accounts.find((a) => a.code === code.trim() && a.id !== editingAcc?.id);
    if (duplicate) {
      setFormError(`كود الحساب (${code}) مستخدم بالفعل لحساب (${duplicate.nameAr}).`);
      return;
    }
    const parentAcc = accounts.find((a) => a.id === parentId);
    const level = parentAcc ? Math.min(5, parentAcc.level + 1) : 1;

    const saved: Account = {
      id: editingAcc?.id || `acc-${code.trim()}-${Date.now()}`,
      code: code.trim(),
      nameAr: nameAr.trim(),
      nameEn: nameEn.trim() || nameAr.trim(),
      type,
      nature,
      parentId: parentId || null,
      level,
      isParent,
      currency,
      isActive,
      systemKey: editingAcc?.systemKey,
    };

    await repo.saveAccount(saved);
    await repo.addAuditLog({
      userName: 'مدير النظام',
      userRole: 'ADMIN',
      action: editingAcc ? 'UPDATE' : 'CREATE',
      entityType: 'شجرة الحسابات',
      entityRef: saved.code,
      detailsAr: `${editingAcc ? 'تعديل' : 'إضافة'} حساب (${saved.code} - ${saved.nameAr})`,
    });
    setShowModal(false);
    await onRefresh();
  };

  const handleReloadDefaultChart = async () => {
    await repo.saveAccountsBulk(DEFAULT_CHART_OF_ACCOUNTS);
    await onRefresh();
  };

  return (
    <div className="space-y-5">
      {/* شريط الأدوات والفلترة */}
      <div className="flex flex-wrap items-center justify-between gap-4 bg-white p-4 border border-slate-200 rounded-lg">
        <div className="flex items-center gap-3 flex-1 min-w-[260px]">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute right-3 top-2.5" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="بحث بكود الحساب أو الاسم بالعربية أو الإنجليزية..."
              className="w-full pr-9 pl-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600"
            />
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {[
              { id: 'ALL', label: 'الكل' },
              { id: 'ASSET', label: 'الأصول' },
              { id: 'LIABILITY', label: 'الخصوم' },
              { id: 'EQUITY', label: 'الملكية' },
              { id: 'REVENUE', label: 'الإيرادات' },
              { id: 'COGS', label: 'التكلفة' },
              { id: 'EXPENSE', label: 'المصروفات' },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setTypeFilter(tab.id)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  typeFilter === tab.id ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handleReloadDefaultChart}
            className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>استعادة الشجرة القياسية</span>
          </button>
          <button
            onClick={() => openAddModal()}
            className="flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>إضافة حساب جديد</span>
          </button>
        </div>
      </div>

      {/* جدول شجرة الحسابات */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-right border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-bold text-slate-600">
                <th className="py-3 px-4">كود الحساب</th>
                <th className="py-3 px-4">اسم الحساب (عربي / إنجليزي)</th>
                <th className="py-3 px-3">التصنيف والطبيعة</th>
                <th className="py-3 px-3">النوع</th>
                <th className="py-3 px-3">العملة</th>
                <th className="py-3 px-4 text-left">الرصيد الحالي (بالجنيه)</th>
                <th className="py-3 px-4 text-left">إجراءات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-sm">
              {filteredAccounts.map((acc) => {
                const bal = balancesMap.get(acc.id);
                const indentPx = (acc.level - 1) * 18;
                return (
                  <tr
                    key={acc.id}
                    className={`hover:bg-slate-50 transition-colors ${
                      acc.isParent ? 'bg-slate-50/60 font-bold text-slate-900' : 'text-slate-700'
                    }`}
                  >
                    <td className="py-2.5 px-4 font-mono text-xs whitespace-nowrap">{acc.code}</td>
                    <td className="py-2.5 px-4">
                      <div style={{ paddingRight: `${indentPx}px` }} className="flex items-center gap-2">
                        {acc.isParent && <FolderTree className="w-4 h-4 text-blue-600 shrink-0" />}
                        <div>
                          <div>{acc.nameAr}</div>
                          <div className="text-xs text-slate-400 font-normal">{acc.nameEn}</div>
                        </div>
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-xs text-slate-600 whitespace-nowrap">
                      <span>{ACCOUNT_TYPE_LABELS[acc.type]}</span>
                      <span className="mx-1">·</span>
                      <span>{acc.nature === 'DEBIT' ? 'مدين' : 'دائن'}</span>
                    </td>
                    <td className="py-2.5 px-3 text-xs text-slate-600 whitespace-nowrap">
                      {acc.isParent ? 'رئيسي (تجميعي)' : 'فرعي (حركي)'}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-xs text-slate-700 whitespace-nowrap">{acc.currency}</td>
                    <td className="py-2.5 px-4 text-left font-mono text-xs tabular-nums whitespace-nowrap">
                      {!acc.isParent && bal ? (
                        <div>
                          <div className="font-semibold text-slate-900">{formatMoney(bal.netEgp, 'EGP')}</div>
                          {acc.currency !== 'EGP' && (
                            <div className="text-xs text-blue-700">{formatMoney(bal.netForeign, acc.currency)}</div>
                          )}
                        </div>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="py-2.5 px-4 text-left whitespace-nowrap">
                      <div className="flex items-center justify-end gap-2">
                        {acc.isParent ? (
                          <button
                            onClick={() => openAddModal(acc)}
                            className="px-2.5 py-1 text-xs font-medium text-blue-700 hover:bg-blue-50 rounded"
                          >
                            + فرعي
                          </button>
                        ) : (
                          <button
                            onClick={() => onOpenLedgerForAccount(acc.id)}
                            className="px-2.5 py-1 text-xs font-medium text-emerald-700 hover:bg-emerald-50 rounded"
                          >
                            دفتر الأستاذ
                          </button>
                        )}
                        <button
                          onClick={() => openEditModal(acc)}
                          className="px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100 rounded"
                        >
                          تعديل
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* نافذة إضافة / تعديل حساب */}
      {showModal && (
        <div className="fixed inset-0 bg-slate-900/60 flex items-center justify-center p-4 z-50">
          <div className="bg-white border border-slate-200 rounded-xl max-w-lg w-full p-6">
            <h3 className="text-base font-bold text-slate-900 border-b border-slate-200 pb-3 mb-4">
              {editingAcc ? `تعديل حساب (${editingAcc.code})` : 'إضافة حساب جديد في الشجرة'}
            </h3>

            {formError && (
              <div className="mb-4 p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded-lg">
                {formError}
              </div>
            )}

            <form onSubmit={handleSaveAccount} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">كود الحساب *</label>
                  <input
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">الحساب الأب</label>
                  <select
                    value={parentId}
                    onChange={(e) => setParentId(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  >
                    <option value="">— حساب مستوى أول —</option>
                    {accounts
                      .filter((a) => a.isParent)
                      .map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.code} - {a.nameAr}
                        </option>
                      ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">اسم الحساب بالعربية *</label>
                  <input
                    value={nameAr}
                    onChange={(e) => setNameAr(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">الاسم بالإنجليزية</label>
                  <input
                    value={nameEn}
                    onChange={(e) => setNameEn(e.target.value)}
                    dir="ltr"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">التصنيف</label>
                  <select
                    value={type}
                    onChange={(e) => setType(e.target.value as AccountType)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  >
                    <option value="ASSET">أصول</option>
                    <option value="LIABILITY">خصوم</option>
                    <option value="EQUITY">حقوق ملكية</option>
                    <option value="REVENUE">إيرادات</option>
                    <option value="COGS">تكلفة مبيعات</option>
                    <option value="EXPENSE">مصروفات</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">الطبيعة</label>
                  <select
                    value={nature}
                    onChange={(e) => setNature(e.target.value as AccountNature)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  >
                    <option value="DEBIT">مدين</option>
                    <option value="CREDIT">دائن</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">عملة الحساب</label>
                  <select
                    value={currency}
                    onChange={(e) => setCurrency(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono"
                  >
                    {currencies.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.code} - {c.nameAr}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex items-center gap-6 pt-2">
                <label className="flex items-center gap-2 text-xs font-semibold text-slate-700">
                  <input
                    type="checkbox"
                    checked={isParent}
                    onChange={(e) => setIsParent(e.target.checked)}
                    className="w-4 h-4"
                  />
                  <span>حساب رئيسي تجميعي (لا يقبل الترحيل المباشر)</span>
                </label>
                <label className="flex items-center gap-2 text-xs font-semibold text-slate-700">
                  <input
                    type="checkbox"
                    checked={isActive}
                    onChange={(e) => setIsActive(e.target.checked)}
                    className="w-4 h-4"
                  />
                  <span>نشط</span>
                </label>
              </div>

              <div className="flex items-center justify-end gap-2 border-t border-slate-200 pt-4 mt-4">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-lg"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg"
                >
                  حفظ الحساب
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
