import React, { useMemo, useState } from 'react';
import { Package, Plus, Search, Truck, Users } from 'lucide-react';
import { IAccountingRepository } from '../../db/repository';
import {
  Account,
  Currency,
  EquipmentUnit,
  Item,
  ItemCategory,
  JournalEntry,
  Party,
  StockTransaction,
  Warehouse,
} from '../../types/accounting';
import { D, formatMoney } from '../../utils/decimal';

interface InventoryAndPartiesViewProps {
  repo: IAccountingRepository;
  items: Item[];
  equipmentUnits: EquipmentUnit[];
  warehouses: Warehouse[];
  stockTransactions: StockTransaction[];
  parties: Party[];
  accounts: Account[];
  currencies: Currency[];
  journalEntries: JournalEntry[];
  onRefresh: () => Promise<void>;
  onOpenLedgerForAccount: (accountId: string) => void;
}

export const InventoryAndPartiesView: React.FC<InventoryAndPartiesViewProps> = ({
  repo,
  items,
  equipmentUnits,
  warehouses,
  stockTransactions,
  parties,
  accounts,
  currencies,
  journalEntries,
  onRefresh,
  onOpenLedgerForAccount,
}) => {
  const [subTab, setSubTab] = useState<'ITEMS' | 'EQUIPMENT_SERIALS' | 'STOCK_CARD' | 'PARTIES'>('ITEMS');
  const [catFilter, setCatFilter] = useState<string>('ALL');
  const [search, setSearch] = useState('');

  // نموذج إضافة صنف جديد
  const [showItemModal, setShowItemModal] = useState(false);
  const [itemCode, setItemCode] = useState('');
  const [itemNameAr, setItemNameAr] = useState('');
  const [itemNameEn, setItemNameEn] = useState('');
  const [itemCategory, setItemCategory] = useState<ItemCategory>('TIRE');
  const [itemBrand, setItemBrand] = useState('Bridgestone');
  const [itemOrigin, setItemOrigin] = useState('اليابان');
  const [itemHsCode, setItemHsCode] = useState('4011.20.00');
  const [itemSalePrice, setItemSalePrice] = useState('19500');
  const [itemMinStock, setItemMinStock] = useState(10);
  // حقول خاصة
  const [partNoOem, setPartNoOem] = useState('');
  const [compatibleModels, setCompatibleModels] = useState('');
  const [tireSize, setTireSize] = useState('315/80R22.5');
  const [plyRating, setPlyRating] = useState('18PR');
  const [dotWeekYear, setDotWeekYear] = useState('4425');
  const [eqModel, setEqModel] = useState('CAT 966H');

  // نموذج إضافة عميل أو مورد جديد
  const [showPartyModal, setShowPartyModal] = useState(false);
  const [partyType, setPartyType] = useState<'CUSTOMER' | 'SUPPLIER'>('CUSTOMER');
  const [partyOrigin, setPartyOrigin] = useState<'LOCAL' | 'FOREIGN'>('LOCAL');
  const [partyNameAr, setPartyNameAr] = useState('');
  const [partyNameEn, setPartyNameEn] = useState('');
  const [partyCountry, setPartyCountry] = useState('مصر');
  const [partyCurrency, setPartyCurrency] = useState('EGP');
  const [partyTaxNo, setPartyTaxNo] = useState('');
  const [partyCommReg, setPartyCommReg] = useState('');
  const [partyPhone, setPartyPhone] = useState('');
  const [partyCreditLimit, setPartyCreditLimit] = useState('2000000');
  const [partyWhtRate, setPartyWhtRate] = useState(1);

  const filteredItems = useMemo(() => {
    return items.filter((it) => {
      if (catFilter !== 'ALL' && it.category !== catFilter) return false;
      if (!search.trim()) return true;
      const q = search.trim().toLowerCase();
      return (
        it.code.toLowerCase().includes(q) ||
        it.nameAr.toLowerCase().includes(q) ||
        (it.partNumberOem && it.partNumberOem.toLowerCase().includes(q)) ||
        (it.tireSize && it.tireSize.toLowerCase().includes(q)) ||
        (it.compatibleModels && it.compatibleModels.toLowerCase().includes(q))
      );
    });
  }, [items, catFilter, search]);

  // حساب أرصدة العملاء والموردين بالعملة الأجنبية والمحلية
  const partyBalances = useMemo(() => {
    const map = new Map<string, { egp: string; foreign: string }>();
    const posted = journalEntries.filter((e) => e.status === 'POSTED');
    for (const p of parties) {
      let d = D(0);
      let c = D(0);
      let fd = D(0);
      let fc = D(0);
      for (const entry of posted) {
        for (const line of entry.lines) {
          if (line.accountId === p.accountId || line.partyId === p.id) {
            d = d.plus(D(line.debit));
            c = c.plus(D(line.credit));
            fd = fd.plus(D(line.foreignDebit));
            fc = fc.plus(D(line.foreignCredit));
          }
        }
      }
      const netEgp = p.type === 'CUSTOMER' ? d.minus(c) : c.minus(d);
      const netForeign = p.type === 'CUSTOMER' ? fd.minus(fc) : fc.minus(fd);
      map.set(p.id, {
        egp: netEgp.toFixed(2),
        foreign: netForeign.toFixed(2),
      });
    }
    return map;
  }, [parties, journalEntries]);

  const handleCreateItem = async (e: React.FormEvent) => {
    e.preventDefault();
    const newItem: Item = {
      id: `itm-${Date.now()}`,
      code: itemCode.trim() || `ITM-${Date.now().toString().slice(-4)}`,
      nameAr: itemNameAr.trim(),
      nameEn: itemNameEn.trim() || itemNameAr.trim(),
      category: itemCategory,
      subCategory:
        itemCategory === 'EQUIPMENT' ? 'معدات ثقيلة' : itemCategory === 'SPARE_PART' ? 'قطع غيار أصلية' : 'كاوتش وإطارات',
      unit: itemCategory === 'EQUIPMENT' ? 'معدة' : itemCategory === 'SPARE_PART' ? 'قطعة' : 'فردة',
      brand: itemBrand,
      originCountry: itemOrigin,
      hsCode: itemHsCode,
      defaultSalePrice: D(itemSalePrice).toFixed(2),
      minStockLevel: itemMinStock,
      weightedAvgCost: '0.00',
      totalQtyOnHand: 0,
      model: itemCategory === 'EQUIPMENT' ? eqModel : undefined,
      partNumberOem: itemCategory === 'SPARE_PART' ? partNoOem : undefined,
      compatibleModels: itemCategory === 'SPARE_PART' ? compatibleModels : undefined,
      tireSize: itemCategory === 'TIRE' ? tireSize : undefined,
      plyRating: itemCategory === 'TIRE' ? plyRating : undefined,
      dotWeekYear: itemCategory === 'TIRE' ? dotWeekYear : undefined,
      isActive: true,
    };
    await repo.saveItem(newItem);
    setShowItemModal(false);
    await onRefresh();
  };

  const handleCreateParty = async (e: React.FormEvent) => {
    e.preventDefault();
    // إنشاء حساب فرعي تلقائي في شجرة الحسابات تحت العملاء أو الموردين
    const parentAccId = partyType === 'CUSTOMER' ? 'acc-12' : 'acc-22';
    const baseCode = partyType === 'CUSTOMER' ? '1220' : partyOrigin === 'FOREIGN' ? '2202' : '2201';
    const existingChildren = accounts.filter((a) => a.code.startsWith(baseCode) && a.code.length > 4);
    const newAccCode = `${baseCode}${String(existingChildren.length + 1).padStart(2, '0')}`;
    const newAccId = `acc-${newAccCode}-${Date.now()}`;

    const newAcc: Account = {
      id: newAccId,
      code: newAccCode,
      nameAr: `${partyNameAr.trim()} (${partyCurrency})`,
      nameEn: partyNameEn.trim() || partyNameAr.trim(),
      type: partyType === 'CUSTOMER' ? 'ASSET' : 'LIABILITY',
      nature: partyType === 'CUSTOMER' ? 'DEBIT' : 'CREDIT',
      parentId: parentAccId,
      level: 4,
      isParent: false,
      currency: partyCurrency,
      isActive: true,
    };
    await repo.saveAccount(newAcc);

    const newParty: Party = {
      id: `pty-${Date.now()}`,
      code: `${partyType === 'CUSTOMER' ? 'CUS' : 'SUP'}-${String(parties.length + 1).padStart(3, '0')}`,
      type: partyType,
      origin: partyOrigin,
      nameAr: partyNameAr.trim(),
      nameEn: partyNameEn.trim() || partyNameAr.trim(),
      country: partyCountry,
      currency: partyCurrency,
      taxNumber: partyTaxNo,
      commercialReg: partyCommReg,
      phone: partyPhone,
      address: partyCountry,
      paymentTermsDays: 30,
      creditLimitEgp: D(partyCreditLimit).toFixed(2),
      whtRate: partyWhtRate,
      accountId: newAccId,
      isActive: true,
    };
    await repo.saveParty(newParty);
    setShowPartyModal(false);
    await onRefresh();
  };

  return (
    <div className="space-y-5">
      {/* شريط التبويبات */}
      <div className="flex flex-wrap items-center justify-between gap-4 bg-white p-4 border border-slate-200 rounded-lg">
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
          {[
            { id: 'ITEMS', label: 'بطاقات الأصناف وتقييم المخزون' },
            { id: 'EQUIPMENT_SERIALS', label: 'سجل المعدات بالأرقام التسلسلية (شاسيه/محرك)' },
            { id: 'STOCK_CARD', label: 'كارت حركة الصنف والمخازن' },
            { id: 'PARTIES', label: 'العملاء والموردون (محلي وخارجي)' },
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

        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowItemModal(true)}
            className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>إضافة صنف (معدة / قطعة / كاوتش)</span>
          </button>
          <button
            onClick={() => setShowPartyModal(true)}
            className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg whitespace-nowrap shrink-0"
          >
            <Users className="w-4 h-4" />
            <span>+ عميل / مورد جديد</span>
          </button>
        </div>
      </div>

      {/* 1) بطاقات الأصناف وتقييم المخزون */}
      {subTab === 'ITEMS' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4 bg-white p-4 border border-slate-200 rounded-lg">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-slate-400 absolute right-3 top-2.5" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="بحث بالكود، الاسم، رقم القطعة Part No، مقاس الكاوتش (315/80R22.5)..."
                className="w-full pr-9 pl-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>

            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              {[
                { id: 'ALL', label: 'جميع الأصناف' },
                { id: 'EQUIPMENT', label: 'المعدات الثقيلة والخفيفة' },
                { id: 'SPARE_PART', label: 'قطع الغيار (OEM)' },
                { id: 'TIRE', label: 'الإطارات والكاوتش' },
              ].map((c) => (
                <button
                  key={c.id}
                  onClick={() => setCatFilter(c.id)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    catFilter === c.id ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {c.label}
                </button>
              ))}
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <table className="w-full text-right text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold">
                  <th className="py-3 px-3">كود الصنف</th>
                  <th className="py-3 px-4">اسم الصنف والمواصفات الفنية</th>
                  <th className="py-3 px-3">المجموعة</th>
                  <th className="py-3 px-3">البند الجمركي HS</th>
                  <th className="py-3 px-3 text-left">الكمية بالمخازن</th>
                  <th className="py-3 px-3 text-left">متوسط التكلفة (Landed)</th>
                  <th className="py-3 px-3 text-left">إجمالي قيمة المخزون</th>
                  <th className="py-3 px-3 text-left">سعر البيع الافتراضي</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {filteredItems.map((it) => {
                  const totalValue = D(it.totalQtyOnHand).times(D(it.weightedAvgCost));
                  return (
                    <tr key={it.id} className="hover:bg-slate-50">
                      <td className="py-3 px-3 font-mono font-bold text-blue-700">{it.code}</td>
                      <td className="py-3 px-4">
                        <div className="font-bold text-slate-900 text-sm">{it.nameAr}</div>
                        <div className="text-xs text-slate-500 mt-0.5 flex flex-wrap items-center gap-2">
                          <span>الماركة: {it.brand}</span>
                          <span>·</span>
                          <span>المنشأ: {it.originCountry}</span>
                          {it.tireSize && (
                            <>
                              <span>·</span>
                              <span className="font-mono text-slate-800">
                                المقاس: {it.tireSize} ({it.plyRating} - DOT {it.dotWeekYear})
                              </span>
                            </>
                          )}
                          {it.partNumberOem && (
                            <>
                              <span>·</span>
                              <span className="font-mono text-slate-800">
                                Part No: {it.partNumberOem} ({it.compatibleModels})
                              </span>
                            </>
                          )}
                          {it.model && (
                            <>
                              <span>·</span>
                              <span className="font-mono text-slate-800">الموديل: {it.model}</span>
                            </>
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-3 font-semibold text-slate-700">
                        {it.category === 'EQUIPMENT'
                          ? 'معدات'
                          : it.category === 'SPARE_PART'
                          ? 'قطع غيار'
                          : 'إطارات وكاوتش'}
                      </td>
                      <td className="py-3 px-3 font-mono text-slate-600">{it.hsCode}</td>
                      <td className="py-3 px-3 text-left font-mono tabular-nums font-bold">
                        <span className={it.totalQtyOnHand <= it.minStockLevel ? 'text-amber-600' : 'text-slate-900'}>
                          {it.totalQtyOnHand} {it.unit}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-left font-mono tabular-nums font-semibold text-slate-800">
                        {formatMoney(it.weightedAvgCost, 'EGP')}
                      </td>
                      <td className="py-3 px-3 text-left font-mono tabular-nums font-bold text-emerald-700">
                        {formatMoney(totalValue, 'EGP')}
                      </td>
                      <td className="py-3 px-3 text-left font-mono tabular-nums text-slate-700">
                        {formatMoney(it.defaultSalePrice, 'EGP')}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 2) سجل المعدات بالأرقام التسلسلية والشاسيه والمحرك */}
      {subTab === 'EQUIPMENT_SERIALS' && (
        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="p-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                تتبع المعدات الثقيلة والخفيفة بالرقم التسلسلي الفريد (Serial / Chassis / Engine)
              </h3>
              <p className="text-xs text-slate-500">
                تُقوّم كل معدة بتكلفتها الفعلية المستقلة شاملة نصيبها من الجمارك والشحن والتخليص (Actual Landed Cost)
              </p>
            </div>
          </div>
          <table className="w-full text-right text-xs border-collapse">
            <thead>
              <tr className="bg-slate-100 border-b border-slate-200 text-slate-700 font-bold">
                <th className="py-3 px-3">الرقم التسلسلي Serial</th>
                <th className="py-3 px-4">المعدة والموديل</th>
                <th className="py-3 px-3">رقم الشاسيه</th>
                <th className="py-3 px-3">رقم المحرك</th>
                <th className="py-3 px-3">ساعات التشغيل</th>
                <th className="py-3 px-3">الحالة</th>
                <th className="py-3 px-3 text-left">سعر الشراء الأجنبي</th>
                <th className="py-3 px-4 text-left">التكلفة الفعلية النهائية (EGP)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {equipmentUnits.map((u) => (
                <tr key={u.id} className="hover:bg-slate-50">
                  <td className="py-3 px-3 font-mono font-bold text-blue-700">{u.serialNumber}</td>
                  <td className="py-3 px-4 font-bold text-slate-900">
                    {u.itemNameAr} ({u.year})
                  </td>
                  <td className="py-3 px-3 font-mono text-slate-700">{u.chassisNumber}</td>
                  <td className="py-3 px-3 font-mono text-slate-700">{u.engineNumber}</td>
                  <td className="py-3 px-3 font-mono">{u.operatingHours} ساعة</td>
                  <td className="py-3 px-3 font-bold">
                    <span className={u.status === 'IN_STOCK' ? 'text-emerald-700' : 'text-slate-500'}>
                      {u.status === 'IN_STOCK'
                        ? 'متاحة بالمخزن'
                        : u.status === 'SOLD'
                        ? 'مباعة للعميل'
                        : 'بضاعة بالطريق'}
                    </span>
                  </td>
                  <td className="py-3 px-3 text-left font-mono tabular-nums text-blue-700">
                    {formatMoney(u.purchaseForeignCost, u.purchaseCurrency)}
                  </td>
                  <td className="py-3 px-4 text-left font-mono tabular-nums font-bold text-slate-900">
                    {formatMoney(u.actualLandedCostEgp, 'EGP')}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* 3) كارت حركة الصنف والمخازن */}
      {subTab === 'STOCK_CARD' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {warehouses.map((wh) => (
              <div key={wh.id} className="bg-white p-4 border border-slate-200 rounded-lg">
                <div className="text-xs font-mono text-blue-700 font-bold">{wh.code}</div>
                <div className="text-sm font-bold text-slate-900 mt-1">{wh.nameAr}</div>
                <div className="text-xs text-slate-500 mt-1">
                  {wh.location} · أمين المخزن: {wh.keeperName}
                </div>
              </div>
            ))}
          </div>

          <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="p-4 bg-slate-50 border-b border-slate-200 font-bold text-sm text-slate-900">
              سجل حركات المخزون (استلام شحنات استيراد / مشتريات محلية / صرف مبيعات)
            </div>
            <table className="w-full text-right text-xs border-collapse">
              <thead>
                <tr className="bg-slate-100 border-b border-slate-200 text-slate-700 font-bold">
                  <th className="py-2.5 px-3">التاريخ</th>
                  <th className="py-2.5 px-3">رقم المستند</th>
                  <th className="py-2.5 px-4">الصنف</th>
                  <th className="py-2.5 px-3">نوع الحركة</th>
                  <th className="py-2.5 px-3 text-left">كمية واردة</th>
                  <th className="py-2.5 px-3 text-left">كمية منصرفة</th>
                  <th className="py-2.5 px-3 text-left">تكلفة الوحدة (EGP)</th>
                  <th className="py-2.5 px-4 text-left">إجمالي القيمة (EGP)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {stockTransactions.map((tx) => {
                  const it = items.find((i) => i.id === tx.itemId);
                  return (
                    <tr key={tx.id} className="hover:bg-slate-50">
                      <td className="py-2.5 px-3 font-mono">{tx.date}</td>
                      <td className="py-2.5 px-3 font-mono font-bold text-blue-700">{tx.referenceNumber}</td>
                      <td className="py-2.5 px-4 font-semibold text-slate-900">{it?.nameAr || tx.itemId}</td>
                      <td className="py-2.5 px-3">
                        {tx.type === 'IN_IMPORT'
                          ? 'وارد استيراد (Landed)'
                          : tx.type === 'IN_PURCHASE'
                          ? 'وارد شراء محلي'
                          : 'منصرف مبيعات'}
                      </td>
                      <td className="py-2.5 px-3 text-left font-mono tabular-nums font-bold text-emerald-700">
                        {tx.qtyIn > 0 ? `+${tx.qtyIn}` : '—'}
                      </td>
                      <td className="py-2.5 px-3 text-left font-mono tabular-nums font-bold text-red-600">
                        {tx.qtyOut > 0 ? `-${tx.qtyOut}` : '—'}
                      </td>
                      <td className="py-2.5 px-3 text-left font-mono tabular-nums">{formatMoney(tx.unitCostEgp, '')}</td>
                      <td className="py-2.5 px-4 text-left font-mono tabular-nums font-bold">
                        {formatMoney(tx.totalCostEgp, 'EGP')}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 4) العملاء والموردون (محليون وخارجيون) */}
      {subTab === 'PARTIES' && (
        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <table className="w-full text-right text-xs border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold">
                <th className="py-3 px-3">الكود</th>
                <th className="py-3 px-4">الاسم والبلد</th>
                <th className="py-3 px-3">التصنيف</th>
                <th className="py-3 px-3">الرقم الضريبي / السجل</th>
                <th className="py-3 px-3">عملة التعامل</th>
                <th className="py-3 px-3 text-left">الرصيد بالعملة الأجنبية</th>
                <th className="py-3 px-4 text-left">الرصيد المقابل بالجنيه (EGP)</th>
                <th className="py-3 px-3 text-left">كشف الحساب</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {parties.map((p) => {
                const bal = partyBalances.get(p.id);
                return (
                  <tr key={p.id} className="hover:bg-slate-50">
                    <td className="py-3 px-3 font-mono font-bold text-slate-900">{p.code}</td>
                    <td className="py-3 px-4">
                      <div className="font-bold text-slate-900 text-sm">{p.nameAr}</div>
                      <div className="text-xs text-slate-500">
                        {p.nameEn} · {p.country} · هاتف: {p.phone}
                      </div>
                    </td>
                    <td className="py-3 px-3 font-semibold">
                      {p.type === 'CUSTOMER' ? 'عميل' : 'مورد'} ({p.origin === 'FOREIGN' ? 'خارجي - استيراد' : 'محلي'})
                    </td>
                    <td className="py-3 px-3 font-mono text-slate-600">
                      ض: {p.taxNumber} / س: {p.commercialReg}
                    </td>
                    <td className="py-3 px-3 font-mono font-bold text-blue-700">{p.currency}</td>
                    <td className="py-3 px-3 text-left font-mono tabular-nums font-bold text-blue-700">
                      {p.currency !== 'EGP' && bal ? formatMoney(bal.foreign, p.currency) : '—'}
                    </td>
                    <td className="py-3 px-4 text-left font-mono tabular-nums font-bold text-slate-900">
                      {bal ? formatMoney(bal.egp, 'EGP') : '0.00 EGP'}
                    </td>
                    <td className="py-3 px-3 text-left">
                      <button
                        onClick={() => onOpenLedgerForAccount(p.accountId)}
                        className="px-2.5 py-1 text-xs font-semibold text-emerald-700 hover:bg-emerald-50 rounded"
                      >
                        كشف الحساب بالعملتين
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* نافذة إضافة صنف */}
      {showItemModal && (
        <div className="fixed inset-0 bg-slate-900/60 flex items-center justify-center p-4 z-50">
          <div className="bg-white border border-slate-200 rounded-xl max-w-xl w-full p-6">
            <h3 className="text-base font-bold text-slate-900 border-b border-slate-200 pb-3 mb-4">
              إضافة بطاقة صنف جديدة (معدة / قطعة غيار / إطار كاوتش)
            </h3>
            <form onSubmit={handleCreateItem} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">المجموعة الرئيسية *</label>
                  <select
                    value={itemCategory}
                    onChange={(e) => setItemCategory(e.target.value as ItemCategory)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-semibold"
                  >
                    <option value="EQUIPMENT">معدات ثقيلة وخفيفة (تتبع بالرقم التسلسلي)</option>
                    <option value="SPARE_PART">قطع غيار (متوسط مرجح + Part No)</option>
                    <option value="TIRE">كاوتش وإطارات (متوسط مرجح + المقاس وDOT)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">كود الصنف *</label>
                  <input
                    value={itemCode}
                    onChange={(e) => setItemCode(e.target.value)}
                    placeholder="مثال: TR-BS-315"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">اسم الصنف بالعربية *</label>
                  <input
                    value={itemNameAr}
                    onChange={(e) => setItemNameAr(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">الماركة وبلد المنشأ</label>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      value={itemBrand}
                      onChange={(e) => setItemBrand(e.target.value)}
                      placeholder="الماركة"
                      className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
                    />
                    <input
                      value={itemOrigin}
                      onChange={(e) => setItemOrigin(e.target.value)}
                      placeholder="المنشأ"
                      className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
                    />
                  </div>
                </div>
              </div>

              {itemCategory === 'TIRE' && (
                <div className="grid grid-cols-3 gap-3 p-3 bg-slate-50 border border-slate-200 rounded-lg">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">مقاس الكاوتش</label>
                    <input
                      value={tireSize}
                      onChange={(e) => setTireSize(e.target.value)}
                      className="w-full px-2.5 py-1.5 border border-slate-300 rounded text-xs font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">عدد الطبقات (PR)</label>
                    <input
                      value={plyRating}
                      onChange={(e) => setPlyRating(e.target.value)}
                      className="w-full px-2.5 py-1.5 border border-slate-300 rounded text-xs font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">تاريخ الإنتاج (DOT)</label>
                    <input
                      value={dotWeekYear}
                      onChange={(e) => setDotWeekYear(e.target.value)}
                      className="w-full px-2.5 py-1.5 border border-slate-300 rounded text-xs font-mono"
                    />
                  </div>
                </div>
              )}

              {itemCategory === 'SPARE_PART' && (
                <div className="grid grid-cols-2 gap-3 p-3 bg-slate-50 border border-slate-200 rounded-lg">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">رقم القطعة الأصلي (Part No / OEM)</label>
                    <input
                      value={partNoOem}
                      onChange={(e) => setPartNoOem(e.target.value)}
                      className="w-full px-2.5 py-1.5 border border-slate-300 rounded text-xs font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">الموديلات المتوافقة</label>
                    <input
                      value={compatibleModels}
                      onChange={(e) => setCompatibleModels(e.target.value)}
                      className="w-full px-2.5 py-1.5 border border-slate-300 rounded text-xs"
                    />
                  </div>
                </div>
              )}

              {itemCategory === 'EQUIPMENT' && (
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">طراز وموديل المعدة</label>
                  <input
                    value={eqModel}
                    onChange={(e) => setEqModel(e.target.value)}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded text-xs"
                  />
                </div>
              )}

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">البند الجمركي (HS Code)</label>
                  <input
                    value={itemHsCode}
                    onChange={(e) => setItemHsCode(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">سعر البيع الافتراضي (EGP)</label>
                  <input
                    type="number"
                    value={itemSalePrice}
                    onChange={(e) => setItemSalePrice(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">حد الطلب الأدنى</label>
                  <input
                    type="number"
                    value={itemMinStock}
                    onChange={(e) => setItemMinStock(Number(e.target.value))}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs font-mono"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 border-t border-slate-200 pt-4">
                <button
                  type="button"
                  onClick={() => setShowItemModal(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-lg"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg"
                >
                  حفظ بطاقة الصنف
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* نافذة إضافة عميل / مورد */}
      {showPartyModal && (
        <div className="fixed inset-0 bg-slate-900/60 flex items-center justify-center p-4 z-50">
          <div className="bg-white border border-slate-200 rounded-xl max-w-lg w-full p-6">
            <h3 className="text-base font-bold text-slate-900 border-b border-slate-200 pb-3 mb-4">
              إضافة عميل أو مورد جديد (مع فتح حساب فرعي تلقائي في الشجرة)
            </h3>
            <form onSubmit={handleCreateParty} className="space-y-4">
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">النوع</label>
                  <select
                    value={partyType}
                    onChange={(e) => setPartyType(e.target.value as any)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs font-semibold"
                  >
                    <option value="CUSTOMER">عميل</option>
                    <option value="SUPPLIER">مورد</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">التصنيف الجغرافي</label>
                  <select
                    value={partyOrigin}
                    onChange={(e) => {
                      const val = e.target.value as 'LOCAL' | 'FOREIGN';
                      setPartyOrigin(val);
                      if (val === 'FOREIGN') setPartyCurrency('USD');
                      else setPartyCurrency('EGP');
                    }}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs font-semibold"
                  >
                    <option value="LOCAL">محلي (مصر)</option>
                    <option value="FOREIGN">خارجي (استيراد)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">عملة الحساب</label>
                  <select
                    value={partyCurrency}
                    onChange={(e) => setPartyCurrency(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs font-mono"
                  >
                    {currencies.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.code}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">الاسم بالعربية *</label>
                <input
                  value={partyNameAr}
                  onChange={(e) => setPartyNameAr(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">الرقم الضريبي</label>
                  <input
                    value={partyTaxNo}
                    onChange={(e) => setPartyTaxNo(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">السجل التجاري</label>
                  <input
                    value={partyCommReg}
                    onChange={(e) => setPartyCommReg(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">الحد الائتماني (EGP)</label>
                  <input
                    type="number"
                    value={partyCreditLimit}
                    onChange={(e) => setPartyCreditLimit(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">نسبة الخصم والإضافة (%)</label>
                  <input
                    type="number"
                    step="0.5"
                    value={partyWhtRate}
                    onChange={(e) => setPartyWhtRate(Number(e.target.value))}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs font-mono"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 border-t border-slate-200 pt-4">
                <button
                  type="button"
                  onClick={() => setShowPartyModal(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-lg"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg"
                >
                  حفظ الطرف وفتح الحساب
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
