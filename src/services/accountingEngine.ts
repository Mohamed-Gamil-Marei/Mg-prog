import { IAccountingRepository } from '../db/repository';
import {
  Account,
  DocumentStatus,
  ImportShipment,
  Invoice,
  JournalEntry,
  JournalLine,
  LandedCostExpense,
  ShipmentLine,
  SourceType,
} from '../types/accounting';
import { D, isBalanced, roundMoney, roundRate } from '../utils/decimal';

export class AccountingEngine {
  constructor(private repo: IAccountingRepository) {}

  async getExchangeRateForDate(currencyCode: string, date: string): Promise<string> {
    if (currencyCode === 'EGP') return '1.0000';
    const rates = await this.repo.getExchangeRates();
    const matching = rates
      .filter((r) => r.currencyCode === currencyCode && r.date <= date)
      .sort((a, b) => b.date.localeCompare(a.date));
    if (matching.length > 0) {
      return matching[0].rateToLocal;
    }
    const anyRate = rates.find((r) => r.currencyCode === currencyCode);
    return anyRate ? anyRate.rateToLocal : '1.0000';
  }

  async ensurePeriodOpen(date: string): Promise<void> {
    const yearMonth = date.slice(0, 7);
    const locks = await this.repo.getPeriodLocks();
    const locked = locks.find((l) => l.yearMonth === yearMonth && l.isLocked);
    if (locked) {
      throw new Error(`الفترة المحاسبية (${yearMonth}) مغلقة ولا يُسمح بالترحيل أو التعديل داخلها.`);
    }
  }

  async validateAndPostJournalEntry(params: {
    id?: string;
    entryNumber?: string;
    date: string;
    sourceType: SourceType;
    sourceRef: string;
    sourceId?: string;
    description: string;
    status: DocumentStatus;
    lines: Omit<JournalLine, 'id' | 'accountCode' | 'accountNameAr'>[];
    userName: string;
  }): Promise<JournalEntry> {
    await this.ensurePeriodOpen(params.date);

    const accounts = await this.repo.getAccounts();
    const accountMap = new Map<string, Account>(accounts.map((a) => [a.id, a]));

    if (!params.lines || params.lines.length < 2) {
      throw new Error('يجب أن يحتوي القيد المحاسبي على طرفين (مدين ودائن) على الأقل.');
    }

    let sumDebit = D(0);
    let sumCredit = D(0);
    const normalizedLines: JournalLine[] = [];

    for (let i = 0; i < params.lines.length; i++) {
      const raw = params.lines[i];
      const acc = accountMap.get(raw.accountId);
      if (!acc) {
        throw new Error(`الحساب في السطر رقم ${i + 1} غير موجود في شجرة الحسابات.`);
      }
      if (acc.isParent) {
        throw new Error(`الحساب (${acc.code} - ${acc.nameAr}) حساب رئيسي تجميعي، والترحيل مسموح على الحسابات الفرعية فقط.`);
      }
      if (!acc.isActive) {
        throw new Error(`الحساب (${acc.code} - ${acc.nameAr}) موقوف حالياً.`);
      }

      const rate = D(raw.exchangeRate || '1').gt(0) ? D(raw.exchangeRate) : D(1);
      const debitLocal = D(raw.debit);
      const creditLocal = D(raw.credit);

      if (debitLocal.lt(0) || creditLocal.lt(0)) {
        throw new Error(`لا يُسمح بقيم سالبة في المدين أو الدائن (السطر ${i + 1}).`);
      }
      if (debitLocal.gt(0) && creditLocal.gt(0)) {
        throw new Error(`لا يمكن أن يكون السطر الواحد مديناً ودائناً في نفس الوقت (السطر ${i + 1}).`);
      }
      if (debitLocal.eq(0) && creditLocal.eq(0)) {
        continue;
      }

      sumDebit = sumDebit.plus(debitLocal);
      sumCredit = sumCredit.plus(creditLocal);

      normalizedLines.push({
        id: `jl-${Date.now()}-${i}`,
        accountId: acc.id,
        accountCode: acc.code,
        accountNameAr: acc.nameAr,
        description: raw.description || params.description,
        currency: raw.currency || 'EGP',
        exchangeRate: roundRate(rate),
        foreignDebit: roundMoney(raw.foreignDebit || (raw.currency === 'EGP' ? debitLocal : debitLocal.div(rate))),
        foreignCredit: roundMoney(raw.foreignCredit || (raw.currency === 'EGP' ? creditLocal : creditLocal.div(rate))),
        debit: roundMoney(debitLocal),
        credit: roundMoney(creditLocal),
        costCenterId: raw.costCenterId,
        partyId: raw.partyId,
      });
    }

    if (!isBalanced(sumDebit, sumCredit)) {
      throw new Error(
        `القيد غير متوازن! إجمالي المدين (${roundMoney(sumDebit)} ج.م) لا يساوي إجمالي الدائن (${roundMoney(sumCredit)} ج.م).`
      );
    }

    const year = Number(params.date.slice(0, 4)) || new Date().getFullYear();
    const entryNumber = params.entryNumber || (await this.repo.getNextSequenceNumber('JE', year));

    const entry: JournalEntry = {
      id: params.id || `je-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      entryNumber,
      date: params.date,
      sourceType: params.sourceType,
      sourceRef: params.sourceRef || entryNumber,
      sourceId: params.sourceId,
      description: params.description,
      status: params.status,
      totalDebit: roundMoney(sumDebit),
      totalCredit: roundMoney(sumCredit),
      createdBy: params.userName,
      createdAt: new Date().toISOString(),
      postedAt: params.status === 'POSTED' ? new Date().toISOString() : undefined,
      lines: normalizedLines,
    };

    await this.repo.saveJournalEntry(entry);
    await this.repo.addAuditLog({
      userName: params.userName,
      userRole: 'مدير النظام',
      action: params.status === 'POSTED' ? 'POST' : 'CREATE',
      entityType: 'قيد يومية',
      entityRef: entry.entryNumber,
      detailsAr: `${params.description} — بقيمة ${entry.totalDebit} ج.م`,
    });

    return entry;
  }

  async reversePostedJournalEntry(entryId: string, reversalDate: string, reason: string, userName: string): Promise<JournalEntry> {
    await this.ensurePeriodOpen(reversalDate);
    const original = await this.repo.getJournalEntryById(entryId);
    if (!original) throw new Error('القيد المطلوب عكسه غير موجود.');
    if (original.status !== 'POSTED') throw new Error('لا يمكن عكس قيد غير مرحّل أو تم عكسه مسبقاً.');

    const reversedLines = original.lines.map((line) => ({
      accountId: line.accountId,
      description: `عكس قيد ${original.entryNumber}: ${reason}`,
      currency: line.currency,
      exchangeRate: line.exchangeRate,
      foreignDebit: line.foreignCredit,
      foreignCredit: line.foreignDebit,
      debit: line.credit,
      credit: line.debit,
      costCenterId: line.costCenterId,
      partyId: line.partyId,
    }));

    const reversalEntry = await this.validateAndPostJournalEntry({
      date: reversalDate,
      sourceType: 'REVERSAL',
      sourceRef: original.entryNumber,
      sourceId: original.id,
      description: `قيد عكسي للقيد رقم ${original.entryNumber} — السبب: ${reason}`,
      status: 'POSTED',
      lines: reversedLines,
      userName,
    });

    reversalEntry.reversesEntryId = original.id;
    await this.repo.saveJournalEntry(reversalEntry);

    original.status = 'REVERSED';
    original.reversedByEntryId = reversalEntry.id;
    await this.repo.saveJournalEntry(original);

    await this.repo.addAuditLog({
      userName,
      userRole: 'مدير النظام',
      action: 'REVERSE',
      entityType: 'قيد عكسي',
      entityRef: reversalEntry.entryNumber,
      detailsAr: `عكس القيد المرحّل ${original.entryNumber} بقيد عكسي ${reversalEntry.entryNumber}`,
    });

    return reversalEntry;
  }

  /**
   * حساب توزيع مصاريف الاستيراد والتكلفة النهائية (Landed Cost Engine)
   * ضريبة القيمة المضافة على الاستيراد لا تدخل في التكلفة بل تُرحل لحساب ضريبة مدخلات (1260)
   */
  calculateShipmentLandedCost(params: {
    currency: string;
    exchangeRate: string;
    allocationMethod: 'VALUE' | 'WEIGHT' | 'QTY' | 'VOLUME';
    lines: ShipmentLine[];
    expenses: LandedCostExpense[];
  }): {
    updatedLines: ShipmentLine[];
    totalFobForeign: string;
    totalFobEgp: string;
    totalCapitalizedExpensesEgp: string;
    totalImportVatEgp: string;
    totalNonCapitalizedEgp: string;
    totalFinalLandedEgp: string;
  } {
    const rate = D(params.exchangeRate).gt(0) ? D(params.exchangeRate) : D(1);

    let totalFobForeign = D(0);
    let totalFobEgp = D(0);
    let totalWeight = D(0);
    let totalQty = D(0);
    let totalVolume = D(0);

    const baseLines = params.lines.map((line) => {
      const totalFor = D(line.qty).times(D(line.unitPriceForeign));
      const fobLocal = totalFor.times(rate);
      totalFobForeign = totalFobForeign.plus(totalFor);
      totalFobEgp = totalFobEgp.plus(fobLocal);
      totalWeight = totalWeight.plus(D(line.weightKg));
      totalQty = totalQty.plus(D(line.qty));
      totalVolume = totalVolume.plus(D(line.volumeCbm));
      return {
        ...line,
        totalForeign: roundMoney(totalFor),
        fobEgp: roundMoney(fobLocal),
      };
    });

    let totalCapitalizedExpensesEgp = D(0);
    let totalImportVatEgp = D(0);
    let totalNonCapitalizedEgp = D(0);

    for (const exp of params.expenses) {
      const expEgp = D(exp.amountForeign).times(D(exp.exchangeRate || '1'));
      if (exp.type === 'IMPORT_VAT') {
        totalImportVatEgp = totalImportVatEgp.plus(expEgp);
      } else if (exp.capitalizeToCost) {
        totalCapitalizedExpensesEgp = totalCapitalizedExpensesEgp.plus(expEgp);
      } else {
        totalNonCapitalizedEgp = totalNonCapitalizedEgp.plus(expEgp);
      }
    }

    let allocatedSoFar = D(0);
    const updatedLines: ShipmentLine[] = baseLines.map((line, idx) => {
      let ratio = D(0);
      if (params.allocationMethod === 'WEIGHT' && totalWeight.gt(0)) {
        ratio = D(line.weightKg).div(totalWeight);
      } else if (params.allocationMethod === 'QTY' && totalQty.gt(0)) {
        ratio = D(line.qty).div(totalQty);
      } else if (params.allocationMethod === 'VOLUME' && totalVolume.gt(0)) {
        ratio = D(line.volumeCbm).div(totalVolume);
      } else if (totalFobEgp.gt(0)) {
        ratio = D(line.fobEgp).div(totalFobEgp);
      }

      const isLast = idx === baseLines.length - 1;
      const allocated = isLast
        ? totalCapitalizedExpensesEgp.minus(allocatedSoFar)
        : D(roundMoney(totalCapitalizedExpensesEgp.times(ratio)));

      allocatedSoFar = allocatedSoFar.plus(allocated);
      const totalLanded = D(line.fobEgp).plus(allocated);
      const unitLanded = D(line.qty).gt(0) ? totalLanded.div(D(line.qty)) : D(0);

      return {
        ...line,
        allocatedExpensesEgp: roundMoney(allocated),
        totalLandedCostEgp: roundMoney(totalLanded),
        unitLandedCostEgp: roundMoney(unitLanded),
      };
    });

    const totalFinalLandedEgp = totalFobEgp.plus(totalCapitalizedExpensesEgp);

    return {
      updatedLines,
      totalFobForeign: roundMoney(totalFobForeign),
      totalFobEgp: roundMoney(totalFobEgp),
      totalCapitalizedExpensesEgp: roundMoney(totalCapitalizedExpensesEgp),
      totalImportVatEgp: roundMoney(totalImportVatEgp),
      totalNonCapitalizedEgp: roundMoney(totalNonCapitalizedEgp),
      totalFinalLandedEgp: roundMoney(totalFinalLandedEgp),
    };
  }

  /**
   * ترحيل شحنة استيراد واستلامها في المخزن مع تحديث المتوسط المرجح والأرقام التسلسلية للمعدات
   */
  async postImportShipmentAndReceiveStock(shipment: ImportShipment, userName: string): Promise<ImportShipment> {
    const calc = this.calculateShipmentLandedCost({
      currency: shipment.currency,
      exchangeRate: shipment.exchangeRate,
      allocationMethod: shipment.allocationMethod,
      lines: shipment.lines,
      expenses: shipment.expenses,
    });

    shipment.lines = calc.updatedLines;
    shipment.totalFobForeign = calc.totalFobForeign;
    shipment.totalFobEgp = calc.totalFobEgp;
    shipment.totalCapitalizedExpensesEgp = calc.totalCapitalizedExpensesEgp;
    shipment.totalImportVatEgp = calc.totalImportVatEgp;
    shipment.totalFinalLandedEgp = calc.totalFinalLandedEgp;

    const accounts = await this.repo.getAccounts();
    const parties = await this.repo.getParties();
    const supplier = parties.find((p) => p.id === shipment.supplierId);

    const findAccByKey = (key: string, fallbackCode: string) =>
      accounts.find((a) => a.systemKey === key) || accounts.find((a) => a.code === fallbackCode)!;

    const supplierAccId = supplier?.accountId || findAccByKey('FOREIGN_SUPPLIERS', '2202').id;
    const invEquipAcc = findAccByKey('INV_EQUIPMENT', '125001');
    const invPartsAcc = findAccByKey('INV_SPARE_PARTS', '125002');
    const invTiresAcc = findAccByKey('INV_TIRES', '125003');
    const vatInputAcc = findAccByKey('VAT_INPUT', '1260');
    const demurrageAcc = findAccByKey('DEMURRAGE_EXPENSE', '6401');

    const journalLines: Omit<JournalLine, 'id' | 'accountCode' | 'accountNameAr'>[] = [];

    // مدين: حسابات المخزون بالتكلفة النهائية (Landed Cost)
    for (const line of shipment.lines) {
      const targetAcc =
        line.category === 'EQUIPMENT' ? invEquipAcc : line.category === 'SPARE_PART' ? invPartsAcc : invTiresAcc;
      journalLines.push({
        accountId: targetAcc.id,
        description: `استلام شحنة ${shipment.shipmentNumber} - ${line.itemNameAr} (${line.qty} وحدة)`,
        currency: 'EGP',
        exchangeRate: '1.0000',
        foreignDebit: line.totalLandedCostEgp,
        foreignCredit: '0.00',
        debit: line.totalLandedCostEgp,
        credit: '0.00',
      });
    }

    // مدين: ضريبة القيمة المضافة على الاستيراد (مدخلات)
    if (D(shipment.totalImportVatEgp).gt(0)) {
      journalLines.push({
        accountId: vatInputAcc.id,
        description: `ضريبة القيمة المضافة المفرج عنها جمركياً - شحنة ${shipment.shipmentNumber}`,
        currency: 'EGP',
        exchangeRate: '1.0000',
        foreignDebit: shipment.totalImportVatEgp,
        foreignCredit: '0.00',
        debit: shipment.totalImportVatEgp,
        credit: '0.00',
      });
    }

    // مدين: غرامات أرضيات غير محملة على التكلفة
    if (D(calc.totalNonCapitalizedEgp).gt(0)) {
      journalLines.push({
        accountId: demurrageAcc.id,
        description: `مصاريف استيراد غير محملة (أرضيات/تأخير) - شحنة ${shipment.shipmentNumber}`,
        currency: 'EGP',
        exchangeRate: '1.0000',
        foreignDebit: calc.totalNonCapitalizedEgp,
        foreignCredit: '0.00',
        debit: calc.totalNonCapitalizedEgp,
        credit: '0.00',
      });
    }

    // دائن: المورد الخارجي بقيمة FOB بالعملة الأجنبية
    journalLines.push({
      accountId: supplierAccId,
      description: `استحقاق المورد الخارجي (${shipment.supplierNameAr}) - بوليصة ${shipment.blNumber}`,
      currency: shipment.currency,
      exchangeRate: shipment.exchangeRate,
      foreignDebit: '0.00',
      foreignCredit: shipment.totalFobForeign,
      debit: '0.00',
      credit: shipment.totalFobEgp,
      partyId: shipment.supplierId,
    });

    // دائن: الخزينة/البنك لكل بند من مصاريف التخليص والجمارك
    for (const exp of shipment.expenses) {
      const expEgp = roundMoney(D(exp.amountForeign).times(D(exp.exchangeRate || '1')));
      if (D(expEgp).gt(0)) {
        journalLines.push({
          accountId: exp.paidFromAccountId,
          description: `سداد ${exp.labelAr} - شحنة ${shipment.shipmentNumber}`,
          currency: exp.currency,
          exchangeRate: exp.exchangeRate,
          foreignDebit: '0.00',
          foreignCredit: exp.amountForeign,
          debit: '0.00',
          credit: expEgp,
        });
      }
    }

    const postedEntry = await this.validateAndPostJournalEntry({
      date: shipment.actualArrivalDate || shipment.etaDate,
      sourceType: 'LANDED_COST',
      sourceRef: shipment.shipmentNumber,
      sourceId: shipment.id,
      description: `تسوية التكلفة النهائية واستلام شحنة استيراد رقم ${shipment.shipmentNumber} (B/L: ${shipment.blNumber})`,
      status: 'POSTED',
      lines: journalLines,
      userName,
    });

    shipment.status = 'CLEARED_RECEIVED';
    shipment.landedJournalEntryId = postedEntry.id;
    await this.repo.saveImportShipment(shipment);

    // تحديث أرصدة الأصناف والمتوسط المرجح وإنشاء وحدات المعدات بالأرقام التسلسلية
    const items = await this.repo.getItems();
    for (const line of shipment.lines) {
      const item = items.find((it) => it.id === line.itemId);
      if (item) {
        const oldQty = D(item.totalQtyOnHand);
        const oldCost = D(item.weightedAvgCost);
        const newQty = oldQty.plus(D(line.qty));
        const newTotalVal = oldQty.times(oldCost).plus(D(line.totalLandedCostEgp));
        item.totalQtyOnHand = newQty.toNumber();
        item.weightedAvgCost = newQty.gt(0) ? roundMoney(newTotalVal.div(newQty)) : line.unitLandedCostEgp;
        await this.repo.saveItem(item);
      }

      await this.repo.saveStockTransaction({
        id: `stx-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        date: shipment.actualArrivalDate || shipment.etaDate,
        warehouseId: shipment.warehouseId,
        itemId: line.itemId,
        type: 'IN_IMPORT',
        referenceNumber: shipment.shipmentNumber,
        qtyIn: line.qty,
        qtyOut: 0,
        unitCostEgp: line.unitLandedCostEgp,
        totalCostEgp: line.totalLandedCostEgp,
        notes: `استلام شحنة استيراد بوليصة ${shipment.blNumber}`,
      });

      if (line.category === 'EQUIPMENT' && line.equipmentUnits?.length) {
        for (const eq of line.equipmentUnits) {
          await this.repo.saveEquipmentUnit({
            id: `equ-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            itemId: line.itemId,
            itemCode: line.itemCode,
            itemNameAr: line.itemNameAr,
            serialNumber: eq.serialNumber,
            chassisNumber: eq.chassisNumber,
            engineNumber: eq.engineNumber,
            year: eq.year,
            model: eq.model,
            operatingHours: eq.operatingHours,
            color: eq.color,
            warehouseId: shipment.warehouseId,
            status: 'IN_STOCK',
            purchaseForeignCost: line.unitPriceForeign,
            purchaseCurrency: shipment.currency,
            actualLandedCostEgp: line.unitLandedCostEgp,
            shipmentId: shipment.id,
          });
        }
      }
    }

    return shipment;
  }

  /**
   * ترحيل فاتورة مبيعات أو مشتريات محلية مع قيد الضرائب وقيد تكلفة المبيعات (COGS)
   */
  async postInvoice(invoice: Invoice, userName: string): Promise<Invoice> {
    await this.ensurePeriodOpen(invoice.date);
    const accounts = await this.repo.getAccounts();
    const parties = await this.repo.getParties();
    const items = await this.repo.getItems();
    const equipmentUnits = await this.repo.getEquipmentUnits();

    const party = parties.find((p) => p.id === invoice.partyId);
    const findAccByKey = (key: string, fallbackCode: string) =>
      accounts.find((a) => a.systemKey === key) || accounts.find((a) => a.code === fallbackCode)!;

    const rate = D(invoice.exchangeRate || '1');
    const journalLines: Omit<JournalLine, 'id' | 'accountCode' | 'accountNameAr'>[] = [];

    if (invoice.type === 'LOCAL_PURCHASE') {
      const supplierAccId = party?.accountId || findAccByKey('LOCAL_SUPPLIERS', '2201').id;
      const vatInputAcc = findAccByKey('VAT_INPUT', '1260');
      const whtPayableAcc = findAccByKey('WHT_PAYABLE', '2250');

      for (const line of invoice.lines) {
        const invAcc =
          line.category === 'EQUIPMENT'
            ? findAccByKey('INV_EQUIPMENT', '125001')
            : line.category === 'SPARE_PART'
            ? findAccByKey('INV_SPARE_PARTS', '125002')
            : findAccByKey('INV_TIRES', '125003');

        const lineLocal = roundMoney(D(line.netAmount).times(rate));
        journalLines.push({
          accountId: invAcc.id,
          description: `مشتريات محلية ${line.itemNameAr} - فاتورة ${invoice.invoiceNumber}`,
          currency: invoice.currency,
          exchangeRate: invoice.exchangeRate,
          foreignDebit: line.netAmount,
          foreignCredit: '0.00',
          debit: lineLocal,
          credit: '0.00',
        });
      }

      if (D(invoice.vatAmount).gt(0)) {
        const vatLocal = roundMoney(D(invoice.vatAmount).times(rate));
        journalLines.push({
          accountId: vatInputAcc.id,
          description: `ضريبة قيمة مضافة مدخلات (${invoice.vatRate}%) - فاتورة ${invoice.invoiceNumber}`,
          currency: 'EGP',
          exchangeRate: '1.0000',
          foreignDebit: vatLocal,
          foreignCredit: '0.00',
          debit: vatLocal,
          credit: '0.00',
        });
      }

      if (D(invoice.whtAmount).gt(0)) {
        const whtLocal = roundMoney(D(invoice.whtAmount).times(rate));
        journalLines.push({
          accountId: whtPayableAcc.id,
          description: `ضريبة خصم وإضافة مستحقة (${invoice.whtRate}%) - فاتورة ${invoice.invoiceNumber}`,
          currency: 'EGP',
          exchangeRate: '1.0000',
          foreignDebit: '0.00',
          foreignCredit: whtLocal,
          debit: '0.00',
          credit: whtLocal,
        });
      }

      journalLines.push({
        accountId: supplierAccId,
        description: `استحقاق مورد محلي (${invoice.partyNameAr}) - فاتورة ${invoice.invoiceNumber}`,
        currency: invoice.currency,
        exchangeRate: invoice.exchangeRate,
        foreignDebit: '0.00',
        foreignCredit: invoice.grandTotalForeign,
        debit: '0.00',
        credit: invoice.grandTotalEgp,
        partyId: invoice.partyId,
      });

      const entry = await this.validateAndPostJournalEntry({
        date: invoice.date,
        sourceType: 'PURCHASE_INVOICE',
        sourceRef: invoice.invoiceNumber,
        sourceId: invoice.id,
        description: `فاتورة مشتريات محلية رقم ${invoice.invoiceNumber} من ${invoice.partyNameAr}`,
        status: 'POSTED',
        lines: journalLines,
        userName,
      });

      invoice.status = 'POSTED';
      invoice.journalEntryId = entry.id;
      await this.repo.saveInvoice(invoice);

      // تحديث المخزون والمتوسط المرجح
      for (const line of invoice.lines) {
        const item = items.find((i) => i.id === line.itemId);
        const lineLocalCost = D(line.netAmount).times(rate);
        const unitLocalCost = D(line.qty).gt(0) ? lineLocalCost.div(D(line.qty)) : D(0);

        if (item) {
          const oldQty = D(item.totalQtyOnHand);
          const oldAvg = D(item.weightedAvgCost);
          const newQty = oldQty.plus(D(line.qty));
          const newVal = oldQty.times(oldAvg).plus(lineLocalCost);
          item.totalQtyOnHand = newQty.toNumber();
          item.weightedAvgCost = newQty.gt(0) ? roundMoney(newVal.div(newQty)) : roundMoney(unitLocalCost);
          await this.repo.saveItem(item);
        }

        await this.repo.saveStockTransaction({
          id: `stx-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          date: invoice.date,
          warehouseId: invoice.warehouseId,
          itemId: line.itemId,
          type: 'IN_PURCHASE',
          referenceNumber: invoice.invoiceNumber,
          qtyIn: line.qty,
          qtyOut: 0,
          unitCostEgp: roundMoney(unitLocalCost),
          totalCostEgp: roundMoney(lineLocalCost),
        });
      }
    } else {
      // فاتورة مبيعات (SALES)
      const customerAccId = party?.accountId || findAccByKey('CUSTOMERS_CONTROL', '1220').id;
      const vatOutputAcc = findAccByKey('VAT_OUTPUT', '2240');
      const tableTaxAcc = findAccByKey('TABLE_TAX_PAYABLE', '2245');
      const whtReceivableAcc = findAccByKey('WHT_RECEIVABLE', '1261');

      // مدين: العميل بصافي المستحق
      journalLines.push({
        accountId: customerAccId,
        description: `فاتورة مبيعات رقم ${invoice.invoiceNumber} - ${invoice.partyNameAr}`,
        currency: invoice.currency,
        exchangeRate: invoice.exchangeRate,
        foreignDebit: invoice.grandTotalForeign,
        foreignCredit: '0.00',
        debit: invoice.grandTotalEgp,
        credit: '0.00',
        partyId: invoice.partyId,
      });

      // مدين: ضريبة خصم وإضافة مخصومة من المنبع لدى العميل
      if (D(invoice.whtAmount).gt(0)) {
        const whtLocal = roundMoney(D(invoice.whtAmount).times(rate));
        journalLines.push({
          accountId: whtReceivableAcc.id,
          description: `ضريبة خصم منبع (${invoice.whtRate}%) على فاتورة مبيعات ${invoice.invoiceNumber}`,
          currency: 'EGP',
          exchangeRate: '1.0000',
          foreignDebit: whtLocal,
          foreignCredit: '0.00',
          debit: whtLocal,
          credit: '0.00',
        });
      }

      // دائن: إيرادات المبيعات لكل مجموعة + قيد التكلفة (COGS)
      let totalCogs = D(0);
      for (const line of invoice.lines) {
        const revAcc =
          line.category === 'EQUIPMENT'
            ? findAccByKey('REV_EQUIPMENT', '4101')
            : line.category === 'SPARE_PART'
            ? findAccByKey('REV_SPARE_PARTS', '4102')
            : findAccByKey('REV_TIRES', '4103');

        const cogsAcc =
          line.category === 'EQUIPMENT'
            ? findAccByKey('COGS_EQUIPMENT', '5101')
            : line.category === 'SPARE_PART'
            ? findAccByKey('COGS_SPARE_PARTS', '5102')
            : findAccByKey('COGS_TIRES', '5103');

        const invAcc =
          line.category === 'EQUIPMENT'
            ? findAccByKey('INV_EQUIPMENT', '125001')
            : line.category === 'SPARE_PART'
            ? findAccByKey('INV_SPARE_PARTS', '125002')
            : findAccByKey('INV_TIRES', '125003');

        const lineRevEgp = roundMoney(D(line.netAmount).times(rate));
        journalLines.push({
          accountId: revAcc.id,
          description: `مبيعات ${line.itemNameAr} - فاتورة ${invoice.invoiceNumber}`,
          currency: invoice.currency,
          exchangeRate: invoice.exchangeRate,
          foreignDebit: '0.00',
          foreignCredit: line.netAmount,
          debit: '0.00',
          credit: lineRevEgp,
        });

        // حساب تكلفة البند (التكلفة الفعلية للرقم التسلسلي للمعدة، أو المتوسط المرجح للقطع والكاوتش)
        let lineCogs = D(line.totalCostEgp);
        if (lineCogs.lte(0)) {
          if (line.equipmentUnitId) {
            const eq = equipmentUnits.find((u) => u.id === line.equipmentUnitId);
            lineCogs = eq ? D(eq.actualLandedCostEgp) : D(0);
          } else {
            const item = items.find((i) => i.id === line.itemId);
            lineCogs = item ? D(item.weightedAvgCost).times(D(line.qty)) : D(0);
          }
        }
        line.totalCostEgp = roundMoney(lineCogs);
        line.unitCostEgp = D(line.qty).gt(0) ? roundMoney(lineCogs.div(D(line.qty))) : '0.00';
        totalCogs = totalCogs.plus(lineCogs);

        if (lineCogs.gt(0)) {
          journalLines.push({
            accountId: cogsAcc.id,
            description: `تكلفة مبيعات ${line.itemNameAr} - فاتورة ${invoice.invoiceNumber}`,
            currency: 'EGP',
            exchangeRate: '1.0000',
            foreignDebit: roundMoney(lineCogs),
            foreignCredit: '0.00',
            debit: roundMoney(lineCogs),
            credit: '0.00',
          });
          journalLines.push({
            accountId: invAcc.id,
            description: `صرف مخزني ${line.itemNameAr} - فاتورة ${invoice.invoiceNumber}`,
            currency: 'EGP',
            exchangeRate: '1.0000',
            foreignDebit: '0.00',
            foreignCredit: roundMoney(lineCogs),
            debit: '0.00',
            credit: roundMoney(lineCogs),
          });
        }
      }

      // دائن: ضريبة القيمة المضافة مخرجات
      if (D(invoice.vatAmount).gt(0)) {
        const vatLocal = roundMoney(D(invoice.vatAmount).times(rate));
        journalLines.push({
          accountId: vatOutputAcc.id,
          description: `ضريبة القيمة المضافة مخرجات (${invoice.vatRate}%) - فاتورة ${invoice.invoiceNumber}`,
          currency: 'EGP',
          exchangeRate: '1.0000',
          foreignDebit: '0.00',
          foreignCredit: vatLocal,
          debit: '0.00',
          credit: vatLocal,
        });
      }

      // دائن: ضريبة الجدول
      if (D(invoice.tableTaxAmount).gt(0)) {
        const tblLocal = roundMoney(D(invoice.tableTaxAmount).times(rate));
        journalLines.push({
          accountId: tableTaxAcc.id,
          description: `ضريبة الجدول (${invoice.tableTaxRate}%) - فاتورة ${invoice.invoiceNumber}`,
          currency: 'EGP',
          exchangeRate: '1.0000',
          foreignDebit: '0.00',
          foreignCredit: tblLocal,
          debit: '0.00',
          credit: tblLocal,
        });
      }

      invoice.totalCogsEgp = roundMoney(totalCogs);

      const entry = await this.validateAndPostJournalEntry({
        date: invoice.date,
        sourceType: 'SALES_INVOICE',
        sourceRef: invoice.invoiceNumber,
        sourceId: invoice.id,
        description: `فاتورة مبيعات رقم ${invoice.invoiceNumber} للعميل ${invoice.partyNameAr}`,
        status: 'POSTED',
        lines: journalLines,
        userName,
      });

      invoice.status = 'POSTED';
      invoice.journalEntryId = entry.id;
      await this.repo.saveInvoice(invoice);

      // خصم الكمية من المخزون وتحديث حالة المعدة المباعة
      for (const line of invoice.lines) {
        const item = items.find((i) => i.id === line.itemId);
        if (item) {
          item.totalQtyOnHand = Math.max(0, item.totalQtyOnHand - line.qty);
          await this.repo.saveItem(item);
        }
        if (line.equipmentUnitId) {
          const eq = equipmentUnits.find((u) => u.id === line.equipmentUnitId);
          if (eq) {
            eq.status = 'SOLD';
            eq.salesInvoiceId = invoice.id;
            await this.repo.saveEquipmentUnit(eq);
          }
        }
        await this.repo.saveStockTransaction({
          id: `stx-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          date: invoice.date,
          warehouseId: invoice.warehouseId,
          itemId: line.itemId,
          equipmentUnitId: line.equipmentUnitId,
          type: 'OUT_SALE',
          referenceNumber: invoice.invoiceNumber,
          qtyIn: 0,
          qtyOut: line.qty,
          unitCostEgp: line.unitCostEgp,
          totalCostEgp: line.totalCostEgp,
        });
      }
    }

    return invoice;
  }
}
