import React, { useMemo, useState } from 'react';
import { Anchor, Calculator, CheckCircle2, Plus, Ship, Trash2 } from 'lucide-react';
import { IAccountingRepository } from '../../db/repository';
import { AccountingEngine } from '../../services/accountingEngine';
import {
  Account,
  Currency,
  ImportShipment,
  Item,
  LandedCostExpense,
  Party,
  ShipmentLine,
  Warehouse,
} from '../../types/accounting';
import { D, formatMoney } from '../../utils/decimal';

interface ImportAndLandedCostViewProps {
  repo: IAccountingRepository;
  shipments: ImportShipment[];
  items: Item[];
  parties: Party[];
  warehouses: Warehouse[];
  currencies: Currency[];
  accounts: Account[];
  onRefresh: () => Promise<void>;
}

export const ImportAndLandedCostView: React.FC<ImportAndLandedCostViewProps> = ({
  repo,
  shipments,
  items,
  parties,
  warehouses,
  currencies,
  accounts,
  onRefresh,
}) => {
  const [subTab, setSubTab] = useState<'LIST' | 'NEW_SHIPMENT'>('LIST');
  const [msg, setMsg] = useState<{ type: 'SUCCESS' | 'ERROR'; text: string } | null>(null);

  const foreignSuppliers = useMemo(() => parties.filter((p) => p.type === 'SUPPLIER'), [parties]);
  const treasuryAccounts = useMemo(
    () => accounts.filter((a) => !a.isParent && (a.code.startsWith('1201') || a.code.startsWith('1210'))),
    [accounts]
  );

  // بيانات الشحنة الجديدة وحاسبة التكلفة النهائية
  const [supplierId, setSupplierId] = useState(foreignSuppliers[0]?.id || '');
  const [blNumber, setBlNumber] = useState('COSU99812034');
  const [shippingLine, setShippingLine] = useState('Maersk / COSCO Line');
  const [portOfLoading, setPortOfLoading] = useState('Qingdao / Tokyo');
  const [portOfDischarge, setPortOfDischarge] = useState('ميناء الإسكندرية');
  const [shipDate, setShipDate] = useState('2026-02-22');
  const [etaDate, setEtaDate] = useState('2026-02-28');
  const [containerNumbers, setContainerNumbers] = useState('MSKU8819201 (40HC)');
  const [lcNumber, setLcNumber] = useState('LC-CIB-2026-105');
  const [currency, setCurrency] = useState('USD');
  const [exchangeRate, setExchangeRate] = useState('48.5000');
  const [allocationMethod, setAllocationMethod] = useState<'VALUE' | 'WEIGHT' | 'QTY' | 'VOLUME'>('VALUE');
  const [warehouseId, setWarehouseId] = useState(warehouses[0]?.id || '');

  const [lines, setLines] = useState<ShipmentLine[]>(() => {
    const tireItem = items.find((i) => i.category === 'TIRE') || items[0];
    return tireItem
      ? [
          {
            id: 'sl-1',
            itemId: tireItem.id,
            itemCode: tireItem.code,
            itemNameAr: tireItem.nameAr,
            category: tireItem.category,
            qty: 100,
            weightKg: 6200,
            volumeCbm: 32,
            unitPriceForeign: '210.00',
            totalForeign: '21000.00',
            fobEgp: '0.00',
            allocatedExpensesEgp: '0.00',
            totalLandedCostEgp: '0.00',
            unitLandedCostEgp: '0.00',
          },
        ]
      : [];
  });

  const [expenses, setExpenses] = useState<LandedCostExpense[]>(() => [
    {
      id: 'lex-1',
      type: 'CUSTOMS_DUTY',
      labelAr: 'الضرائب والرسوم الجمركية الواردة بالشهادة الجمركية',
      amountForeign: '105000.00',
      currency: 'EGP',
      exchangeRate: '1.0000',
      amountEgp: '105000.00',
      capitalizeToCost: true,
      paidFromAccountId: treasuryAccounts[0]?.id || 'acc-1201',
    },
    {
      id: 'lex-2',
      type: 'CLEARANCE_FEES',
      labelAr: 'رسوم موانئ وتخليص جمركي ونقل داخلي للمخازن',
      amountForeign: '45000.00',
      currency: 'EGP',
      exchangeRate: '1.0000',
      amountEgp: '45000.00',
      capitalizeToCost: true,
      paidFromAccountId: treasuryAccounts[0]?.id || 'acc-1201',
    },
    {
      id: 'lex-3',
      type: 'IMPORT_VAT',
      labelAr: 'ضريبة القيمة المضافة على الاستيراد 14% (تُرحل مدخلات ولا تدخل بالتكلفة)',
      amountForeign: '163590.00',
      currency: 'EGP',
      exchangeRate: '1.0000',
      amountEgp: '163590.00',
      capitalizeToCost: false,
      paidFromAccountId: treasuryAccounts[0]?.id || 'acc-1201',
    },
  ]);

  const engine = useMemo(() => new AccountingEngine(repo), [repo]);

  const livePreview = useMemo(() => {
    return engine.calculateShipmentLandedCost({
      currency,
      exchangeRate,
      allocationMethod,
      lines,
      expenses,
    });
  }, [engine, currency, exchangeRate, allocationMethod, lines, expenses]);

  const handlePostShipment = async () => {
    setMsg(null);
    try {
      const supplier = parties.find((p) => p.id === supplierId);
      const year = Number(etaDate.slice(0, 4)) || 2026;
      const shipmentNumber = await repo.getNextSequenceNumber('SHP', year);

      const newShipment: ImportShipment = {
        id: `shp-${Date.now()}`,
        shipmentNumber,
        supplierId,
        supplierNameAr: supplier?.nameAr || 'مورد خارجي',
        blNumber,
        shippingLine,
        portOfLoading,
        portOfDischarge,
        shipDate,
        etaDate,
        actualArrivalDate: etaDate,
        containerNumbers,
        lcNumber,
        currency,
        exchangeRate,
        allocationMethod,
        status: 'CLEARED_RECEIVED',
        warehouseId,
        totalFobForeign: livePreview.totalFobForeign,
        totalFobEgp: livePreview.totalFobEgp,
        totalCapitalizedExpensesEgp: livePreview.totalCapitalizedExpensesEgp,
        totalImportVatEgp: livePreview.totalImportVatEgp,
        totalFinalLandedEgp: livePreview.totalFinalLandedEgp,
        lines: livePreview.updatedLines,
        expenses,
      };

      await engine.postImportShipmentAndReceiveStock(newShipment, 'مدير النظام');
      setMsg({
        type: 'SUCCESS',
        text: `تم استلام الشحنة (${shipmentNumber}) وترحيل قيد التكلفة النهائية (Landed Cost) وتحديث المتوسط المرجح للمخزون بنجاح.`,
      });
      await onRefresh();
      setSubTab('LIST');
    } catch (err: any) {
      setMsg({ type: 'ERROR', text: err?.message || 'حدث خطأ أثناء ترحيل الشحنة.' });
    }
  };

  return (
    <div className="space-y-5">
      {/* شريط التبويبات */}
      <div className="flex flex-wrap items-center justify-between gap-4 bg-white p-4 border border-slate-200 rounded-lg">
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
          <button
            onClick={() => setSubTab('LIST')}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
              subTab === 'LIST' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            سجل شحنات الاستيراد والاعتمادات المستندية ({shipments.length})
          </button>
          <button
            onClick={() => setSubTab('NEW_SHIPMENT')}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
              subTab === 'NEW_SHIPMENT' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            + شحنة استيراد جديدة وحاسبة التكلفة النهائية (Landed Cost)
          </button>
        </div>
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

      {/* 1) قائمة الشحنات وتفاصيل التكلفة المحملة */}
      {subTab === 'LIST' && (
        <div className="space-y-5">
          {shipments.map((shp) => (
            <div key={shp.id} className="bg-white border border-slate-200 rounded-lg overflow-hidden">
              <div className="p-4 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2">
                    <Ship className="w-4 h-4 text-blue-600" />
                    <span className="font-mono font-bold text-sm text-blue-700">{shp.shipmentNumber}</span>
                    <span className="text-slate-400">·</span>
                    <span className="font-bold text-sm text-slate-900">{shp.supplierNameAr}</span>
                    <span className="text-slate-400">·</span>
                    <span className="font-mono text-xs text-slate-600">B/L: {shp.blNumber}</span>
                    {shp.lcNumber && (
                      <>
                        <span className="text-slate-400">·</span>
                        <span className="font-mono text-xs text-slate-600">اعتماد مستندي: {shp.lcNumber}</span>
                      </>
                    )}
                  </div>
                  <div className="text-xs text-slate-500 mt-1">
                    ميناء الشحن: {shp.portOfLoading} ← ميناء الوصول: {shp.portOfDischarge} · الحاويات: {shp.containerNumbers} · طريقة التوزيع:{' '}
                    {shp.allocationMethod === 'VALUE'
                      ? 'بالقيمة FOB'
                      : shp.allocationMethod === 'WEIGHT'
                      ? 'بالوزن'
                      : shp.allocationMethod === 'QTY'
                      ? 'بالكمية'
                      : 'بالحجم'}
                  </div>
                </div>

                <div className="text-left">
                  <div className="text-xs text-slate-500">إجمالي التكلفة النهائية بالمخزن (Landed Cost)</div>
                  <div className="font-mono text-base font-bold text-emerald-700 tabular-nums">
                    {formatMoney(shp.totalFinalLandedEgp, 'EGP')}
                  </div>
                </div>
              </div>

              {/* ملخص الأرقام الأربعة للشحنة */}
              <div className="grid grid-cols-2 md:grid-cols-4 divide-x divide-x-reverse divide-slate-200 border-b border-slate-200 bg-white text-xs">
                <div className="p-3">
                  <div className="text-slate-500">قيمة الفاتورة الأجنبية (FOB)</div>
                  <div className="font-mono font-bold text-slate-900 mt-1">
                    {formatMoney(shp.totalFobForeign, shp.currency)} (@ {shp.exchangeRate})
                  </div>
                </div>
                <div className="p-3">
                  <div className="text-slate-500">المقابل المحلي للفاتورة (FOB EGP)</div>
                  <div className="font-mono font-bold text-slate-900 mt-1">{formatMoney(shp.totalFobEgp, 'EGP')}</div>
                </div>
                <div className="p-3">
                  <div className="text-slate-500">مصاريف الاستيراد المحمّلة على التكلفة</div>
                  <div className="font-mono font-bold text-amber-700 mt-1">
                    + {formatMoney(shp.totalCapitalizedExpensesEgp, 'EGP')}
                  </div>
                </div>
                <div className="p-3">
                  <div className="text-slate-500">ضريبة القيمة المضافة (مدخلات - لا تُحمّل)</div>
                  <div className="font-mono font-bold text-blue-700 mt-1">
                    {formatMoney(shp.totalImportVatEgp, 'EGP')}
                  </div>
                </div>
              </div>

              {/* جدول الأصناف وتكلفة الوحدة قبل وبعد التحميل */}
              <div className="overflow-x-auto">
                <table className="w-full text-right text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold">
                      <th className="py-2.5 px-4">الصنف</th>
                      <th className="py-2.5 px-3 text-left">الكمية</th>
                      <th className="py-2.5 px-3 text-left">سعر الوحدة ({shp.currency})</th>
                      <th className="py-2.5 px-3 text-left">قيمة البند FOB (EGP)</th>
                      <th className="py-2.5 px-3 text-left">نصيب البند من الجمارك والمصاريف</th>
                      <th className="py-2.5 px-3 text-left bg-emerald-50/60">التكلفة النهائية للوحدة (EGP)</th>
                      <th className="py-2.5 px-4 text-left bg-emerald-50/60">إجمالي التكلفة النهائية للبند</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {shp.lines.map((line) => (
                      <tr key={line.id} className="hover:bg-slate-50">
                        <td className="py-2.5 px-4 font-bold text-slate-900">
                          <div>{line.itemNameAr}</div>
                          {line.equipmentUnits && line.equipmentUnits.length > 0 && (
                            <div className="text-xs font-mono text-blue-700 font-normal">
                              شاسيه: {line.equipmentUnits.map((u) => u.chassisNumber).join(', ')}
                            </div>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-left font-mono tabular-nums font-bold">{line.qty}</td>
                        <td className="py-2.5 px-3 text-left font-mono tabular-nums">
                          {formatMoney(line.unitPriceForeign, shp.currency)}
                        </td>
                        <td className="py-2.5 px-3 text-left font-mono tabular-nums">{formatMoney(line.fobEgp, '')}</td>
                        <td className="py-2.5 px-3 text-left font-mono tabular-nums text-amber-700 font-semibold">
                          + {formatMoney(line.allocatedExpensesEgp, '')}
                        </td>
                        <td className="py-2.5 px-3 text-left font-mono tabular-nums font-bold text-emerald-800 bg-emerald-50/30">
                          {formatMoney(line.unitLandedCostEgp, 'EGP')}
                        </td>
                        <td className="py-2.5 px-4 text-left font-mono tabular-nums font-bold text-slate-900 bg-emerald-50/30">
                          {formatMoney(line.totalLandedCostEgp, 'EGP')}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* 2) إنشاء شحنة استيراد جديدة وحاسبة التكلفة النهائية */}
      {subTab === 'NEW_SHIPMENT' && (
        <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-6">
          <div className="border-b border-slate-200 pb-4 flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-slate-900">
                تسوية التكلفة النهائية لشحنة استيراد (Landed Cost Engine)
              </h3>
              <p className="text-xs text-slate-500">
                توزيع الجمارك ومصاريف الميناء والتخليص والنقل على الأصناف لتحديد التكلفة النهائية للوحدة، مع فصل ضريبة القيمة المضافة كمدخلات
              </p>
            </div>
          </div>

          {/* بيانات البوليصة والمورد */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">المورد الخارجي *</label>
              <select
                value={supplierId}
                onChange={(e) => setSupplierId(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs font-semibold"
              >
                {foreignSuppliers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.nameAr} ({s.currency})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">رقم البوليصة (B/L)</label>
              <input
                value={blNumber}
                onChange={(e) => setBlNumber(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">عملة الشحنة وسعر الصرف الجمركي</label>
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value)}
                  className="px-2 py-2 border border-slate-300 rounded-lg text-xs font-mono"
                >
                  {currencies
                    .filter((c) => !c.isLocal)
                    .map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.code}
                      </option>
                    ))}
                </select>
                <input
                  type="number"
                  step="0.01"
                  value={exchangeRate}
                  onChange={(e) => setExchangeRate(e.target.value)}
                  className="px-2 py-2 border border-slate-300 rounded-lg text-xs font-mono font-bold"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">طريقة توزيع المصاريف على الأصناف</label>
              <select
                value={allocationMethod}
                onChange={(e) => setAllocationMethod(e.target.value as any)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs font-semibold"
              >
                <option value="VALUE">حسب القيمة (FOB Value)</option>
                <option value="WEIGHT">حسب الوزن بالكيلوجرام (Weight)</option>
                <option value="QTY">حسب الكمية (Quantity)</option>
                <option value="VOLUME">حسب الحجم بالمتر المكعب (CBM)</option>
              </select>
            </div>
          </div>

          {/* جدول بنود الشحنة */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold text-slate-800">1. بنود البضاعة المستوردة في الشحنة</h4>
              <button
                type="button"
                onClick={() => {
                  const first = items[0];
                  if (!first) return;
                  setLines((prev) => [
                    ...prev,
                    {
                      id: `sl-${Date.now()}`,
                      itemId: first.id,
                      itemCode: first.code,
                      itemNameAr: first.nameAr,
                      category: first.category,
                      qty: 10,
                      weightKg: 500,
                      volumeCbm: 10,
                      unitPriceForeign: '100.00',
                      totalForeign: '1000.00',
                      fobEgp: '0.00',
                      allocatedExpensesEgp: '0.00',
                      totalLandedCostEgp: '0.00',
                      unitLandedCostEgp: '0.00',
                    },
                  ]);
                }}
                className="flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-800"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>إضافة صنف للشحنة</span>
              </button>
            </div>

            <div className="overflow-x-auto border border-slate-200 rounded-lg">
              <table className="w-full text-right text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold">
                    <th className="py-2 px-3">الصنف</th>
                    <th className="py-2 px-2">الكمية</th>
                    <th className="py-2 px-2">سعر الوحدة ({currency})</th>
                    <th className="py-2 px-2">الوزن كجم</th>
                    <th className="py-2 px-3 text-left">قيمة FOB (EGP)</th>
                    <th className="py-2 px-3 text-left">نصيب المصاريف (EGP)</th>
                    <th className="py-2 px-3 text-left bg-emerald-50">تكلفة الوحدة النهائية</th>
                    <th className="py-2 px-2"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {livePreview.updatedLines.map((line, idx) => (
                    <tr key={line.id}>
                      <td className="p-2 min-w-[220px]">
                        <select
                          value={line.itemId}
                          onChange={(e) => {
                            const found = items.find((i) => i.id === e.target.value);
                            if (!found) return;
                            setLines((prev) =>
                              prev.map((l, i) =>
                                i === idx
                                  ? {
                                      ...l,
                                      itemId: found.id,
                                      itemCode: found.code,
                                      itemNameAr: found.nameAr,
                                      category: found.category,
                                    }
                                  : l
                              )
                            );
                          }}
                          className="w-full px-2 py-1.5 border border-slate-300 rounded text-xs"
                        >
                          {items.map((it) => (
                            <option key={it.id} value={it.id}>
                              {it.code} - {it.nameAr}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="p-2 w-24">
                        <input
                          type="number"
                          value={line.qty}
                          onChange={(e) =>
                            setLines((prev) =>
                              prev.map((l, i) => (i === idx ? { ...l, qty: Number(e.target.value) } : l))
                            )
                          }
                          className="w-full px-2 py-1.5 border border-slate-300 rounded font-mono text-xs"
                        />
                      </td>
                      <td className="p-2 w-28">
                        <input
                          type="number"
                          step="0.01"
                          value={line.unitPriceForeign}
                          onChange={(e) =>
                            setLines((prev) =>
                              prev.map((l, i) => (i === idx ? { ...l, unitPriceForeign: e.target.value } : l))
                            )
                          }
                          className="w-full px-2 py-1.5 border border-slate-300 rounded font-mono text-xs"
                        />
                      </td>
                      <td className="p-2 w-24">
                        <input
                          type="number"
                          value={line.weightKg}
                          onChange={(e) =>
                            setLines((prev) =>
                              prev.map((l, i) => (i === idx ? { ...l, weightKg: Number(e.target.value) } : l))
                            )
                          }
                          className="w-full px-2 py-1.5 border border-slate-300 rounded font-mono text-xs"
                        />
                      </td>
                      <td className="p-2 text-left font-mono tabular-nums">{formatMoney(line.fobEgp, '')}</td>
                      <td className="p-2 text-left font-mono tabular-nums text-amber-700 font-semibold">
                        + {formatMoney(line.allocatedExpensesEgp, '')}
                      </td>
                      <td className="p-2 text-left font-mono tabular-nums font-bold text-emerald-800 bg-emerald-50/50">
                        {formatMoney(line.unitLandedCostEgp, 'EGP')}
                      </td>
                      <td className="p-2 text-center">
                        {lines.length > 1 && (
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
              </table>
            </div>
          </div>

          {/* جدول مصاريف الاستيراد والتخليص الجمركي */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold text-slate-800">
                2. بنود مصاريف الاستيراد (جمارك / رسوم ميناء / تخليص / نقل / ضريبة قيمة مضافة مدخلات)
              </h4>
              <button
                type="button"
                onClick={() =>
                  setExpenses((prev) => [
                    ...prev,
                    {
                      id: `lex-${Date.now()}`,
                      type: 'INLAND_TRANSPORT',
                      labelAr: 'نقل داخلي ومصاريف تفريغ',
                      amountForeign: '15000.00',
                      currency: 'EGP',
                      exchangeRate: '1.0000',
                      amountEgp: '15000.00',
                      capitalizeToCost: true,
                      paidFromAccountId: treasuryAccounts[0]?.id || 'acc-1201',
                    },
                  ])
                }
                className="flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-800"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>إضافة بند مصروف استيراد</span>
              </button>
            </div>

            <div className="overflow-x-auto border border-slate-200 rounded-lg">
              <table className="w-full text-right text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold">
                    <th className="py-2 px-3">نوع المصروف</th>
                    <th className="py-2 px-3">البيان</th>
                    <th className="py-2 px-3">المبلغ بالجنيه (EGP)</th>
                    <th className="py-2 px-3">المعالجة المحاسبية</th>
                    <th className="py-2 px-3">مسدد من حساب</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {expenses.map((exp, idx) => (
                    <tr key={exp.id}>
                      <td className="p-2 w-44">
                        <select
                          value={exp.type}
                          onChange={(e) => {
                            const val = e.target.value as LandedCostExpense['type'];
                            setExpenses((prev) =>
                              prev.map((x, i) =>
                                i === idx
                                  ? {
                                      ...x,
                                      type: val,
                                      capitalizeToCost: val !== 'IMPORT_VAT' && val !== 'DEMURRAGE',
                                    }
                                  : x
                              )
                            );
                          }}
                          className="w-full px-2 py-1.5 border border-slate-300 rounded text-xs"
                        >
                          <option value="CUSTOMS_DUTY">جمارك (رسوم وارد)</option>
                          <option value="IMPORT_VAT">ضريبة قيمة مضافة استيراد (مدخلات)</option>
                          <option value="PORT_FEES">رسوم ميناء وحاويات</option>
                          <option value="CLEARANCE_FEES">أجور تخليص جمركي</option>
                          <option value="INLAND_TRANSPORT">نقل داخلي للمخازن</option>
                          <option value="DEMURRAGE">غرامات أرضيات وتأخير (مصروف)</option>
                        </select>
                      </td>
                      <td className="p-2">
                        <input
                          value={exp.labelAr}
                          onChange={(e) =>
                            setExpenses((prev) =>
                              prev.map((x, i) => (i === idx ? { ...x, labelAr: e.target.value } : x))
                            )
                          }
                          className="w-full px-2 py-1.5 border border-slate-300 rounded text-xs"
                        />
                      </td>
                      <td className="p-2 w-36">
                        <input
                          type="number"
                          value={exp.amountForeign}
                          onChange={(e) =>
                            setExpenses((prev) =>
                              prev.map((x, i) =>
                                i === idx ? { ...x, amountForeign: e.target.value, amountEgp: e.target.value } : x
                              )
                            )
                          }
                          className="w-full px-2 py-1.5 border border-slate-300 rounded font-mono text-xs font-bold"
                        />
                      </td>
                      <td className="p-2 text-xs font-semibold">
                        {exp.type === 'IMPORT_VAT' ? (
                          <span className="text-blue-700">تُرحّل لحساب ضريبة مدخلات (1260)</span>
                        ) : exp.capitalizeToCost ? (
                          <span className="text-emerald-700">تُحمّل على تكلفة المخزون (Landed)</span>
                        ) : (
                          <span className="text-amber-700">مصروف غرامات غير محمّل (6401)</span>
                        )}
                      </td>
                      <td className="p-2 w-52">
                        <select
                          value={exp.paidFromAccountId}
                          onChange={(e) =>
                            setExpenses((prev) =>
                              prev.map((x, i) => (i === idx ? { ...x, paidFromAccountId: e.target.value } : x))
                            )
                          }
                          className="w-full px-2 py-1.5 border border-slate-300 rounded text-xs"
                        >
                          {treasuryAccounts.map((a) => (
                            <option key={a.id} value={a.id}>
                              {a.code} - {a.nameAr}
                            </option>
                          ))}
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="flex items-center justify-between p-4 bg-slate-900 text-white rounded-lg">
            <div className="flex items-center gap-6 text-xs">
              <div>
                <span className="text-slate-400">إجمالي FOB: </span>
                <span className="font-mono font-bold">{formatMoney(livePreview.totalFobEgp, 'EGP')}</span>
              </div>
              <div>
                <span className="text-slate-400">المصاريف المحملة: </span>
                <span className="font-mono font-bold text-amber-300">
                  + {formatMoney(livePreview.totalCapitalizedExpensesEgp, 'EGP')}
                </span>
              </div>
              <div>
                <span className="text-slate-400">التكلفة النهائية للمخزن: </span>
                <span className="font-mono text-sm font-bold text-emerald-400">
                  {formatMoney(livePreview.totalFinalLandedEgp, 'EGP')}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={handlePostShipment}
              className="flex items-center gap-2 px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-lg"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>اعتماد تسوية التكلفة واستلام الشحنة بالمخزن</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
