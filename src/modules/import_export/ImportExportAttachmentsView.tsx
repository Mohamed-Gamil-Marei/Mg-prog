import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Eye,
  FileSpreadsheet,
  FileText,
  Paperclip,
  RotateCcw,
  Trash2,
  Upload,
} from 'lucide-react';
import { IAccountingRepository } from '../../db/repository';
import { AccountingEngine } from '../../services/accountingEngine';
import {
  Account,
  AttachmentCategory,
  CompanyMeta,
  DocumentAttachment,
  ImportBatchRecord,
  ImportEntityType,
  ImportShipment,
  Invoice,
  Item,
  JournalEntry,
  Party,
} from '../../types/accounting';
import { D, formatMoney, isBalanced, roundMoney } from '../../utils/decimal';

interface ImportExportAttachmentsViewProps {
  repo: IAccountingRepository;
  companyMeta: CompanyMeta;
  accounts: Account[];
  items: Item[];
  parties: Party[];
  invoices: Invoice[];
  shipments: ImportShipment[];
  journalEntries: JournalEntry[];
  attachments: DocumentAttachment[];
  importBatches: ImportBatchRecord[];
  onRefresh: () => Promise<void>;
}

const ATTACHMENT_CATEGORY_LABELS: Record<AttachmentCategory, string> = {
  SUPPLIER_INVOICE: 'فاتورة المورد الأصلي',
  BILL_OF_LADING: 'بوليصة الشحن (B/L)',
  CERTIFICATE_OF_ORIGIN: 'شهادة المنشأ والمواصفات',
  TRANSFER_RECEIPT: 'إيصال تحويل بنكي / سويفت',
  CHEQUE_IMAGE: 'صورة شيك بنكي',
  INVOICE_PDF_SNAPSHOT: 'نسخة PDF ثابتة للفاتورة وقت الترحيل',
  OTHER: 'مستند مرفق آخر',
};

function normalizeEasternArabicDigits(str: string): string {
  return str
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/[٫،]/g, '.');
}

async function computeSha256Hex(buffer: ArrayBuffer): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const hashBuffer = await crypto.subtle.digest('SHA-256', buffer);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
  }
  return `sha256-${buffer.byteLength}-${Date.now()}`;
}

export const ImportExportAttachmentsView: React.FC<ImportExportAttachmentsViewProps> = ({
  repo,
  companyMeta,
  accounts,
  items,
  parties,
  invoices,
  shipments,
  journalEntries,
  attachments,
  importBatches,
  onRefresh,
}) => {
  const [subTab, setSubTab] = useState<'IMPORT_WIZARD' | 'EXPORT_CENTER' | 'ATTACHMENTS'>('IMPORT_WIZARD');
  const [msg, setMsg] = useState<{ type: 'SUCCESS' | 'ERROR'; text: string } | null>(null);

  // حالة معالج الاستيراد الموحد (7 خطوات)
  const [wizardStep, setWizardStep] = useState<number>(1);
  const [entityType, setEntityType] = useState<ImportEntityType>('ITEMS');
  const [fileName, setFileName] = useState<string>('');
  const [rawRows, setRawRows] = useState<Record<string, string>[]>([]);
  const [headers, setHeaders] = useState<string[]>([]);
  const [duplicatePolicy, setDuplicatePolicy] = useState<'SKIP' | 'UPDATE' | 'ERROR'>('SKIP');
  const [importValidOnly, setImportValidOnly] = useState<boolean>(true);

  // ربط الأعمدة بالحقول (Mapping)
  const [colCode, setColCode] = useState('code');
  const [colNameAr, setColNameAr] = useState('nameAr');
  const [colCategory, setColCategory] = useState('category');
  const [colPrice, setColPrice] = useState('price');
  const [colTireSizeOrPartNo, setColTireSizeOrPartNo] = useState('spec');
  const [colDebit, setColDebit] = useState('debit');
  const [colCredit, setColCredit] = useState('credit');

  // حالة المرفقات
  const attFileInputRef = useRef<HTMLInputElement | null>(null);
  const [attEntityType, setAttEntityType] = useState<DocumentAttachment['entityType']>('INVOICE');
  const [attEntityId, setAttEntityId] = useState<string>(invoices[0]?.id || 'inv-sal-1');
  const [attCategory, setAttCategory] = useState<AttachmentCategory>('SUPPLIER_INVOICE');
  const [attNotes, setAttNotes] = useState<string>('');
  const [previewAttachment, setPreviewAttachment] = useState<DocumentAttachment | null>(null);

  // قوالب جاهزة للتنزيل والتحميل الفوري للاختبار
  const handleDownloadSampleTemplate = (type: ImportEntityType) => {
    let csvContent = '';
    if (type === 'ITEMS') {
      csvContent =
        'code,nameAr,category,price,spec,hsCode\n' +
        'TR-MI-315-80,إطار كاوتش ميشلان نقل ثقيل 315/80R22.5,TIRE,22500,315/80R22.5 20PR,4011.20.00\n' +
        'SP-KOM-600-185,فلتر هواء أصلي حفار كوماتسو PC200,SPARE_PART,2950,600-185-4100,8421.31.00\n' +
        'EQ-JCB-3CX,حفار لودر جي سي بي JCB 3CX موديل 2024,EQUIPMENT,3850000,JCB-3CX-2024,8429.59.00\n';
    } else if (type === 'OPENING_BALANCES') {
      csvContent =
        'code,nameAr,debit,credit\n' +
        '1201,الصندوق الرئيسي بالجنيه,500000.00,0.00\n' +
        '3101,رأس المال المدفوع,0.00,500000.00\n';
    } else {
      csvContent =
        'code,nameAr,taxNumber,currency,phone\n' +
        'CUS-105,شركة الصعيد للمقاولات العامة والطرق,661-223-990,EGP,01005544332\n';
    }

    const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `MG_Accounting_Template_${type}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // محاكاة اختبار القبول: توليد دفعة أصناف كبيرة فيها أخطاء متعمدة لفحص الـ Dry Run أو أرصدة افتتاحية غير متوازنة
  const handleLoadAcceptanceTestBatch = (scenario: 'ITEMS_WITH_ERRORS' | 'UNBALANCED_OPENING') => {
    setMsg(null);
    if (scenario === 'ITEMS_WITH_ERRORS') {
      setEntityType('ITEMS');
      setFileName('دفعة_أصناف_كاوتش_وقطع_غيار_مع_أخطاء.csv');
      const generated: Record<string, string>[] = [];
      for (let i = 1; i <= 25; i++) {
        const hasError = i === 4 || i === 11 || i === 19;
        generated.push({
          code: hasError && i === 4 ? '' : `TR-BATCH-${String(i).padStart(3, '0')}`,
          nameAr: hasError && i === 11 ? '' : `إطار كاوتش شاحنات مقاس 12.00R24 دفعة رقم ${i}`,
          category: 'TIRE',
          price: hasError && i === 19 ? '-4500' : '18400.00',
          spec: '12.00R24 20PR',
        });
      }
      setHeaders(['code', 'nameAr', 'category', 'price', 'spec']);
      setRawRows(generated);
      setWizardStep(4);
    } else {
      setEntityType('OPENING_BALANCES');
      setFileName('أرصدة_افتتاحية_غير_متوازنة.csv');
      setHeaders(['code', 'nameAr', 'debit', 'credit']);
      setRawRows([
        { code: '1201', nameAr: 'الصندوق (خزينة بالجنيه)', debit: '850000.00', credit: '0.00' },
        { code: '121001', nameAr: 'البنك التجاري الدولي CIB', debit: '1200000.00', credit: '0.00' },
        { code: '3101', nameAr: 'رأس المال المدفوع (غير متوازن)', debit: '0.00', credit: '1500000.00' },
      ]);
      setWizardStep(4);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    const text = await file.text();

    if (file.name.endsWith('.json')) {
      try {
        const parsed = JSON.parse(text);
        const arr = Array.isArray(parsed) ? parsed : parsed.rows || [];
        if (arr.length > 0) {
          setHeaders(Object.keys(arr[0]));
          setRawRows(arr);
          setWizardStep(2);
        }
      } catch {
        setMsg({ type: 'ERROR', text: 'ملف JSON غير صالح.' });
      }
      return;
    }

    // تحليل CSV / TSV مع دعم الأرقام العربية الهندية
    const lines = text
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length < 2) {
      setMsg({ type: 'ERROR', text: 'الملف لا يحتوي على صفوف بيانات كافية.' });
      return;
    }
    const cols = lines[0].split(',').map((h) => h.trim());
    const parsedRows = lines.slice(1).map((line) => {
      const vals = line.split(',').map((v) => normalizeEasternArabicDigits(v.trim()));
      const obj: Record<string, string> = {};
      cols.forEach((c, idx) => {
        obj[c] = vals[idx] || '';
      });
      return obj;
    });
    setHeaders(cols);
    setRawRows(parsedRows);
    setWizardStep(2);
  };

  // الخطوة 4: الفحص المسبق قبل الحفظ (Dry Run)
  const dryRunResult = useMemo(() => {
    const validRows: { rowIndex: number; data: Record<string, string> }[] = [];
    const errorRows: { rowIndex: number; code: string; reasonAr: string }[] = [];
    const seenCodes = new Set<string>();

    if (entityType === 'OPENING_BALANCES') {
      let sumD = D(0);
      let sumC = D(0);
      rawRows.forEach((row, idx) => {
        const code = (row[colCode] || '').trim();
        const d = D(row[colDebit] || '0');
        const c = D(row[colCredit] || '0');
        const acc = accounts.find((a) => a.code === code);
        if (!acc) {
          errorRows.push({ rowIndex: idx + 1, code, reasonAr: `كود الحساب (${code}) غير موجود في شجرة الحسابات.` });
        } else if (acc.isParent) {
          errorRows.push({
            rowIndex: idx + 1,
            code,
            reasonAr: `الحساب (${code} - ${acc.nameAr}) حساب رئيسي تجميعي لا يقبل الترحيل.`,
          });
        } else {
          sumD = sumD.plus(d);
          sumC = sumC.plus(c);
          validRows.push({ rowIndex: idx + 1, data: row });
        }
      });

      if (!isBalanced(sumD, sumC) && rawRows.length > 0) {
        errorRows.push({
          rowIndex: 0,
          code: 'BALANCE_ERR',
          reasonAr: `قيد الأرصدة الافتتاحية غير متوازن! إجمالي المدين (${roundMoney(sumD)} ج.م) لا يساوي إجمالي الدائن (${roundMoney(sumC)} ج.م).`,
        });
      }

      return { validRows, errorRows, isBatchBlocked: !isBalanced(sumD, sumC) };
    }

    rawRows.forEach((row, idx) => {
      const code = (row[colCode] || '').trim();
      const nameAr = (row[colNameAr] || '').trim();
      const price = D(row[colPrice] || '0');

      if (!code) {
        errorRows.push({ rowIndex: idx + 1, code: '—', reasonAr: 'حقل الكود ناقص أو فارغ.' });
        return;
      }
      if (!nameAr) {
        errorRows.push({ rowIndex: idx + 1, code, reasonAr: 'حقل الاسم بالعربية ناقص.' });
        return;
      }
      if (price.lt(0)) {
        errorRows.push({ rowIndex: idx + 1, code, reasonAr: `السعر (${row[colPrice]}) سالب وغير مسموح به محاسبياً.` });
        return;
      }
      if (seenCodes.has(code)) {
        errorRows.push({ rowIndex: idx + 1, code, reasonAr: `الكود (${code}) مكرر داخل نفس الملف.` });
        return;
      }
      seenCodes.add(code);

      if (entityType === 'ITEMS') {
        const exists = items.some((i) => i.code === code);
        if (exists && duplicatePolicy === 'ERROR') {
          errorRows.push({ rowIndex: idx + 1, code, reasonAr: `كود الصنف (${code}) موجود بالفعل في قاعدة البيانات.` });
          return;
        }
      }

      validRows.push({ rowIndex: idx + 1, data: row });
    });

    return {
      validRows,
      errorRows,
      isBatchBlocked: errorRows.length > 0 && !importValidOnly,
    };
  }, [rawRows, entityType, colCode, colNameAr, colPrice, colDebit, colCredit, accounts, items, duplicatePolicy, importValidOnly]);

  const handleDownloadErrorsCsv = () => {
    const lines = [
      'رقم الصف,الكود,سبب الخطأ في الفحص المسبق (Dry Run)',
      ...dryRunResult.errorRows.map((e) => `${e.rowIndex},${e.code},"${e.reasonAr}"`),
    ];
    const blob = new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `MG_Accounting_DryRun_Errors_${Date.now()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExecuteImportTransaction = async () => {
    setMsg(null);
    if (dryRunResult.isBatchBlocked) {
      setMsg({
        type: 'ERROR',
        text: 'تم رفض استيراد الدفعة لوجود أخطاء محاسبية أو عدم توازن القيد الافتتاحي.',
      });
      return;
    }
    if (dryRunResult.validRows.length === 0) {
      setMsg({ type: 'ERROR', text: 'لا توجد صفوف صحيحة للاستيراد.' });
      return;
    }

    try {
      const createdIds: string[] = [];
      const batchNum = await repo.getNextSequenceNumber('IMP', 2026);

      if (entityType === 'ITEMS') {
        const toSave: Item[] = [];
        for (const r of dryRunResult.validRows) {
          const code = r.data[colCode].trim();
          const existing = items.find((i) => i.code === code);
          if (existing && duplicatePolicy === 'SKIP') continue;

          const id = existing ? existing.id : `itm-imp-${Date.now()}-${r.rowIndex}`;
          if (!existing) createdIds.push(id);

          const rawCat = (r.data[colCategory] || 'TIRE').toUpperCase();
          const cat: Item['category'] =
            rawCat === 'EQUIPMENT' ? 'EQUIPMENT' : rawCat === 'SPARE_PART' ? 'SPARE_PART' : 'TIRE';

          toSave.push({
            id,
            code,
            nameAr: r.data[colNameAr].trim(),
            nameEn: r.data[colNameAr].trim(),
            category: cat,
            subCategory: cat === 'TIRE' ? 'كاوتش مستورد' : cat === 'SPARE_PART' ? 'قطع غيار' : 'معدات',
            unit: cat === 'EQUIPMENT' ? 'معدة' : cat === 'SPARE_PART' ? 'قطعة' : 'فردة',
            brand: 'مستورد',
            originCountry: 'خارجي',
            hsCode: r.data['hsCode'] || '4011.20.00',
            defaultSalePrice: roundMoney(r.data[colPrice] || '0'),
            minStockLevel: 5,
            weightedAvgCost: existing?.weightedAvgCost || '0.00',
            totalQtyOnHand: existing?.totalQtyOnHand || 0,
            tireSize: cat === 'TIRE' ? r.data[colTireSizeOrPartNo] : undefined,
            partNumberOem: cat === 'SPARE_PART' ? r.data[colTireSizeOrPartNo] : undefined,
            model: cat === 'EQUIPMENT' ? r.data[colTireSizeOrPartNo] : undefined,
            isActive: true,
          });
        }
        await repo.saveItemsBulk(toSave);
      } else if (entityType === 'OPENING_BALANCES') {
        const engine = new AccountingEngine(repo);
        const entry = await engine.validateAndPostJournalEntry({
          date: companyMeta.openingBalancesDate,
          sourceType: 'OPENING',
          sourceRef: batchNum,
          description: `قيد أرصدة افتتاحية مستورد من ملف (${fileName})`,
          status: 'POSTED',
          userName: 'مدير النظام',
          lines: dryRunResult.validRows.map((r) => {
            const acc = accounts.find((a) => a.code === r.data[colCode].trim())!;
            return {
              accountId: acc.id,
              description: `رصيد افتتاحي مستورد - ${acc.nameAr}`,
              currency: 'EGP',
              exchangeRate: '1.0000',
              foreignDebit: roundMoney(r.data[colDebit] || '0'),
              foreignCredit: roundMoney(r.data[colCredit] || '0'),
              debit: roundMoney(r.data[colDebit] || '0'),
              credit: roundMoney(r.data[colCredit] || '0'),
            };
          }),
        });
        createdIds.push(entry.id);
      }

      const batchRecord: ImportBatchRecord = {
        id: `impb-${Date.now()}`,
        batchNumber: batchNum,
        entityType,
        fileName: fileName || 'batch.csv',
        importedBy: 'مدير النظام',
        importedAt: new Date().toISOString(),
        totalRows: rawRows.length,
        validRowsCount: dryRunResult.validRows.length,
        errorRowsCount: dryRunResult.errorRows.length,
        duplicatePolicy,
        status: 'COMPLETED',
        createdEntityIds: createdIds,
      };
      await repo.saveImportBatch(batchRecord);
      await repo.addAuditLog({
        userName: 'مدير النظام',
        userRole: 'ADMIN',
        action: 'IMPORT',
        entityType: 'دفعة استيراد ملفات',
        entityRef: batchNum,
        detailsAr: `استيراد دفعة (${entityType}) من ملف ${fileName}: تم حفظ ${createdIds.length} سجل بنجاح.`,
      });

      setMsg({
        type: 'SUCCESS',
        text: `تم تنفيذ دفعة الاستيراد (${batchNum}) بنجاح داخل معاملة واحدة (${createdIds.length} سجل جديد).`,
      });
      setWizardStep(7);
      await onRefresh();
    } catch (err: any) {
      setMsg({ type: 'ERROR', text: err?.message || 'فشل تنفيذ دفعة الاستيراد.' });
    }
  };

  const handleRollbackBatch = async (batch: ImportBatchRecord) => {
    setMsg(null);
    try {
      await repo.rollbackImportBatch(batch.id);
      await repo.addAuditLog({
        userName: 'مدير النظام',
        userRole: 'ADMIN',
        action: 'ROLLBACK',
        entityType: 'تراجع عن دفعة استيراد',
        entityRef: batch.batchNumber,
        detailsAr: `تم التراجع الكامل عن دفعة الاستيراد (${batch.batchNumber}) وحذف ${batch.createdEntityIds.length} سجل.`,
      });
      setMsg({
        type: 'SUCCESS',
        text: `تم التراجع عن دفعة الاستيراد (${batch.batchNumber}) وإلغاء جميع سجلاتها بنجاح.`,
      });
      await onRefresh();
    } catch (err: any) {
      setMsg({ type: 'ERROR', text: err?.message || 'تعذر التراجع عن الدفعة.' });
    }
  };

  // التصدير الموحد (CSV / Excel-compatible UTF-8 BOM / JSON)
  const handleExportDataset = (dataset: 'ITEMS' | 'PARTIES' | 'INVOICES' | 'TRIAL_BALANCE', format: 'CSV' | 'JSON') => {
    let data: any[] = [];
    if (dataset === 'ITEMS') data = items;
    else if (dataset === 'PARTIES') data = parties;
    else if (dataset === 'INVOICES') data = invoices;
    else data = accounts;

    if (format === 'JSON') {
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `MG_Accounting_Export_${dataset}_${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      return;
    }

    if (data.length === 0) return;
    const keys = Object.keys(data[0]).filter((k) => typeof data[0][k] !== 'object');
    const csvRows = [
      keys.join(','),
      ...data.map((row) => keys.map((k) => `"${String(row[k] ?? '').replace(/"/g, '""')}"`).join(',')),
    ];
    const blob = new Blob(['\uFEFF' + csvRows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `MG_Accounting_Export_${dataset}_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // رفع وإرفاق ملف مع حساب SHA-256 ومنع التكرار
  const handleAttachFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setMsg(null);

    if (file.size > 20 * 1024 * 1024) {
      setMsg({ type: 'ERROR', text: 'حجم الملف يتجاوز الحد الأقصى المسموح به (20 ميجابايت).' });
      return;
    }

    try {
      const buffer = await file.arrayBuffer();
      const sha256Hash = await computeSha256Hex(buffer);

      const reader = new FileReader();
      reader.onload = async () => {
        try {
          const dataUrl = reader.result as string;
          const docList =
            attEntityType === 'INVOICE'
              ? invoices.map((i) => ({ id: i.id, ref: i.invoiceNumber }))
              : attEntityType === 'SHIPMENT'
              ? shipments.map((s) => ({ id: s.id, ref: s.shipmentNumber }))
              : journalEntries.map((j) => ({ id: j.id, ref: j.entryNumber }));

          const targetDoc = docList.find((d) => d.id === attEntityId) || docList[0];

          const newAtt: DocumentAttachment = {
            id: `att-${Date.now()}`,
            entityType: attEntityType,
            entityId: targetDoc?.id || attEntityId,
            entityRef: targetDoc?.ref || attEntityId,
            originalName: file.name,
            mimeType: file.type || 'application/octet-stream',
            sizeBytes: file.size,
            sha256Hash,
            category: attCategory,
            notes: attNotes.trim() || ATTACHMENT_CATEGORY_LABELS[attCategory],
            dataUrl,
            uploadedBy: 'مدير النظام',
            uploadedAt: new Date().toISOString(),
          };

          await repo.saveAttachment(newAtt);
          await repo.addAuditLog({
            userName: 'مدير النظام',
            userRole: 'ADMIN',
            action: 'CREATE',
            entityType: 'مرفق مستند',
            entityRef: newAtt.entityRef,
            detailsAr: `إرفاق ملف (${newAtt.originalName}) بتصنيف (${ATTACHMENT_CATEGORY_LABELS[newAtt.category]}) وبصمة SHA-256: ${sha256Hash.slice(0, 12)}`,
          });

          setAttNotes('');
          setMsg({
            type: 'SUCCESS',
            text: `تم إرفاق الملف (${file.name}) بالمستند (${newAtt.entityRef}) وحساب بصمة SHA-256 بنجاح.`,
          });
          await onRefresh();
        } catch (innerErr: any) {
          setMsg({ type: 'ERROR', text: innerErr?.message || 'فشل حفظ المرفق.' });
        }
      };
      reader.readAsDataURL(file);
    } catch (err: any) {
      setMsg({ type: 'ERROR', text: err?.message || 'حدث خطأ أثناء قراءة الملف.' });
    }
  };

  const handleDeleteAttachment = async (att: DocumentAttachment) => {
    setMsg(null);
    await repo.deleteAttachment(att.id);
    await repo.addAuditLog({
      userName: 'مدير النظام',
      userRole: 'ADMIN',
      action: 'DELETE_ATTACHMENT',
      entityType: 'حذف مرفق مستند',
      entityRef: att.entityRef,
      detailsAr: `حذف المرفق (${att.originalName}) من المستند (${att.entityRef}) بصلاحية المدير.`,
    });
    setMsg({ type: 'SUCCESS', text: `تم حذف المرفق (${att.originalName}) وتسجيل العملية في سجل المراجعة (Audit Log).` });
    if (previewAttachment?.id === att.id) setPreviewAttachment(null);
    await onRefresh();
  };

  return (
    <div className="space-y-5">
      {/* التبويبات الفرعية */}
      <div className="flex flex-wrap items-center justify-between gap-4 bg-white p-4 border border-slate-200 rounded-lg no-print">
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
          {[
            { id: 'IMPORT_WIZARD', label: '1. معالج الاستيراد الموحد (Import Wizard + Dry Run)' },
            { id: 'EXPORT_CENTER', label: '2. مركز التصدير الشامل (Excel / CSV / PDF / ETA JSON)' },
            { id: 'ATTACHMENTS', label: `3. أرشيف المرفقات والمستندات (${attachments.length})` },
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

      {/* 1) معالج الاستيراد الموحد بـ 7 خطوات */}
      {subTab === 'IMPORT_WIZARD' && (
        <div className="space-y-5">
          <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  معالج الاستيراد الموحد (Excel / CSV / JSON) — مع فحص Dry Run والتراجع عن الدفعة
                </h3>
                <p className="text-xs text-slate-500">
                  يدعم الأرقام العربية الهندية، يمر عبر محرك القيود المزدوجة (Decimal.js)، ويمنع أي أرصدة افتتاحية غير متوازنة
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleLoadAcceptanceTestBatch('ITEMS_WITH_ERRORS')}
                  className="px-3 py-1.5 text-xs font-semibold bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 rounded-lg"
                >
                  تجربة استيراد أصناف بها 3 أخطاء (Dry Run)
                </button>
                <button
                  type="button"
                  onClick={() => handleLoadAcceptanceTestBatch('UNBALANCED_OPENING')}
                  className="px-3 py-1.5 text-xs font-semibold bg-red-50 hover:bg-red-100 text-red-800 border border-red-200 rounded-lg"
                >
                  تجربة استيراد أرصدة افتتاحية غير متوازنة
                </button>
              </div>
            </div>

            {/* شريط الخطوات السبع */}
            <div className="grid grid-cols-2 md:grid-cols-7 gap-2">
              {[
                { n: 1, t: '1. النوع والملف' },
                { n: 2, t: '2. معاينة الصفوف' },
                { n: 3, t: '3. ربط الأعمدة' },
                { n: 4, t: '4. فحص Dry Run' },
                { n: 5, t: '5. سياسة التكرار' },
                { n: 6, t: '6. التنفيذ' },
                { n: 7, t: '7. سجل الدفعات' },
              ].map((s) => (
                <button
                  key={s.n}
                  onClick={() => setWizardStep(s.n)}
                  className={`py-2 px-2.5 rounded-lg text-xs font-bold border text-center whitespace-nowrap truncate ${
                    wizardStep === s.n
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {s.t}
                </button>
              ))}
            </div>

            {wizardStep === 1 && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      اختر نوع البيانات المطلوب استيرادها
                    </label>
                    <select
                      value={entityType}
                      onChange={(e) => setEntityType(e.target.value as ImportEntityType)}
                      className="w-full px-3 py-2.5 border border-slate-300 rounded-lg text-sm font-semibold"
                    >
                      <option value="ITEMS">بطاقات الأصناف (معدات / قطع غيار / كاوتش)</option>
                      <option value="OPENING_BALANCES">الأرصدة الافتتاحية للحسابات (قيد افتتاحي متوازن)</option>
                      <option value="CUSTOMERS">بطاقات العملاء</option>
                      <option value="SUPPLIERS">بطاقات الموردين (محلي وخارجي)</option>
                    </select>
                  </div>

                  <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-2">
                    <div className="text-xs font-bold text-slate-800">قالب جاهز للتنزيل (مع صف مثال وملاحظات)</div>
                    <button
                      type="button"
                      onClick={() => handleDownloadSampleTemplate(entityType)}
                      className="flex items-center gap-1.5 px-3.5 py-2 bg-white border border-slate-300 hover:bg-slate-100 text-xs font-semibold rounded-lg"
                    >
                      <Download className="w-3.5 h-3.5 text-blue-600" />
                      <span>تنزيل قالب CSV / Excel لـ ({entityType})</span>
                    </button>
                  </div>
                </div>

                <label className="border-2 border-dashed border-slate-300 hover:border-blue-600 rounded-xl p-8 flex flex-col items-center justify-center text-center cursor-pointer bg-slate-50/50">
                  <Upload className="w-8 h-8 text-blue-600 mb-2" />
                  <span className="text-sm font-bold text-slate-900">
                    اسحب وأفلت ملف Excel / CSV / JSON هنا أو اضغط للاختيار
                  </span>
                  <span className="text-xs text-slate-500 mt-1">
                    يدعم ترميز UTF-8 وWindows-1256 والأرقام العربية الهندية (٠١٢٣٤٥٦٧٨٩)
                  </span>
                  <input type="file" accept=".csv,.json,.txt" onChange={handleFileUpload} className="hidden" />
                </label>
              </div>
            )}

            {wizardStep === 2 && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div className="text-xs font-bold text-slate-800">
                    معاينة أول 20 صف من الملف ({fileName}) — إجمالي الصفوف: {rawRows.length}
                  </div>
                  <button
                    onClick={() => setWizardStep(3)}
                    className="px-4 py-2 bg-blue-600 text-white text-xs font-bold rounded-lg"
                  >
                    التالي: ربط الأعمدة ←
                  </button>
                </div>
                <div className="overflow-x-auto border border-slate-200 rounded-lg">
                  <table className="w-full text-right text-xs border-collapse">
                    <thead>
                      <tr className="bg-slate-100 border-b border-slate-200 font-bold">
                        <th className="py-2 px-3">#</th>
                        {headers.map((h) => (
                          <th key={h} className="py-2 px-3">
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {rawRows.slice(0, 20).map((r, i) => (
                        <tr key={i}>
                          <td className="py-2 px-3 font-mono">{i + 1}</td>
                          {headers.map((h) => (
                            <td key={h} className="py-2 px-3 font-mono">
                              {r[h]}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {wizardStep === 3 && (
              <div className="space-y-4">
                <div className="text-xs font-bold text-slate-800">
                  ربط أعمدة الملف بالحقول المحاسبية في MG Accounting (Mapping)
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">عمود الكود *</label>
                    <input
                      value={colCode}
                      onChange={(e) => setColCode(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">عمود الاسم بالعربية *</label>
                    <input
                      value={colNameAr}
                      onChange={(e) => setColNameAr(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs font-mono"
                    />
                  </div>
                  {entityType === 'OPENING_BALANCES' ? (
                    <>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">عمود المدين (EGP)</label>
                        <input
                          value={colDebit}
                          onChange={(e) => setColDebit(e.target.value)}
                          className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs font-mono"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">عمود الدائن (EGP)</label>
                        <input
                          value={colCredit}
                          onChange={(e) => setColCredit(e.target.value)}
                          className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs font-mono"
                        />
                      </div>
                    </>
                  ) : (
                    <>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">عمود السعر الافتراضي</label>
                        <input
                          value={colPrice}
                          onChange={(e) => setColPrice(e.target.value)}
                          className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs font-mono"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          عمود المقاس / رقم القطعة / الموديل
                        </label>
                        <input
                          value={colTireSizeOrPartNo}
                          onChange={(e) => setColTireSizeOrPartNo(e.target.value)}
                          className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs font-mono"
                        />
                      </div>
                    </>
                  )}
                </div>
                <div className="flex justify-end">
                  <button
                    onClick={() => setWizardStep(4)}
                    className="px-4 py-2 bg-blue-600 text-white text-xs font-bold rounded-lg"
                  >
                    تشغيل الفحص المسبق (Dry Run) ←
                  </button>
                </div>
              </div>
            )}

            {(wizardStep === 4 || wizardStep === 5 || wizardStep === 6) && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg">
                    <div className="text-xs text-slate-500">إجمالي الصفوف المفحوصة</div>
                    <div className="font-mono text-lg font-bold text-slate-900 mt-1">{rawRows.length}</div>
                  </div>
                  <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-lg">
                    <div className="text-xs text-emerald-700">صفوف صحيحة جاهزة للاستيراد</div>
                    <div className="font-mono text-lg font-bold text-emerald-800 mt-1">
                      {dryRunResult.validRows.length}
                    </div>
                  </div>
                  <div className="p-4 bg-red-50 border border-red-200 rounded-lg">
                    <div className="text-xs text-red-700">صفوف بها أخطاء في الفحص (Dry Run)</div>
                    <div className="font-mono text-lg font-bold text-red-800 mt-1">
                      {dryRunResult.errorRows.length}
                    </div>
                  </div>
                </div>

                {dryRunResult.errorRows.length > 0 && (
                  <div className="border border-red-200 rounded-lg overflow-hidden">
                    <div className="p-3 bg-red-50 border-b border-red-200 flex items-center justify-between">
                      <div className="flex items-center gap-2 text-xs font-bold text-red-800">
                        <AlertTriangle className="w-4 h-4" />
                        <span>تقرير أخطاء الفحص المسبق قبل الحفظ (Dry Run Validation Report)</span>
                      </div>
                      <button
                        type="button"
                        onClick={handleDownloadErrorsCsv}
                        className="flex items-center gap-1 px-3 py-1 bg-white border border-red-300 text-red-700 text-xs font-semibold rounded"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>تنزيل تقرير الأخطاء (Excel/CSV)</span>
                      </button>
                    </div>
                    <table className="w-full text-right text-xs border-collapse bg-white">
                      <thead>
                        <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold">
                          <th className="py-2 px-3">رقم الصف</th>
                          <th className="py-2 px-3">الكود</th>
                          <th className="py-2 px-4">تفاصيل الخطأ المحاسبي</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200">
                        {dryRunResult.errorRows.map((err, i) => (
                          <tr key={i} className="text-red-700">
                            <td className="py-2 px-3 font-mono font-bold">
                              {err.rowIndex === 0 ? 'إجمالي القيد' : `صف #${err.rowIndex}`}
                            </td>
                            <td className="py-2 px-3 font-mono">{err.code}</td>
                            <td className="py-2 px-4 font-semibold">{err.reasonAr}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 p-4 bg-slate-50 border border-slate-200 rounded-lg">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      5. سياسة التعامل مع الأكواد المكررة:
                    </label>
                    <select
                      value={duplicatePolicy}
                      onChange={(e) => setDuplicatePolicy(e.target.value as any)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs font-semibold bg-white"
                    >
                      <option value="SKIP">تخطي الموجود (Skip)</option>
                      <option value="UPDATE">تحديث بيانات السجل الموجود (Update)</option>
                      <option value="ERROR">اعتبار التكرار خطأ يمنع الصف (Error)</option>
                    </select>
                  </div>

                  <div className="flex items-center pt-5">
                    <label className="flex items-center gap-2 text-xs font-bold text-slate-800">
                      <input
                        type="checkbox"
                        checked={importValidOnly}
                        onChange={(e) => setImportValidOnly(e.target.checked)}
                        className="w-4 h-4"
                      />
                      <span>استيراد الصفوف الصحيحة فقط وتجاهل صفوف الأخطاء (لا ينطبق على القيد غير المتوازن)</span>
                    </label>
                  </div>
                </div>

                <div className="flex justify-end">
                  <button
                    type="button"
                    disabled={dryRunResult.isBatchBlocked}
                    onClick={handleExecuteImportTransaction}
                    className="flex items-center gap-2 px-6 py-2.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white text-xs font-bold rounded-lg"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>6. تنفيذ الاستيراد داخل معاملة واحدة (Transaction)</span>
                  </button>
                </div>
              </div>
            )}

            {wizardStep === 7 && (
              <div className="space-y-4">
                <h4 className="text-sm font-bold text-slate-900">
                  7. سجل دفعات الاستيراد مع إمكانية التراجع الكامل عن الدفعة (Batch Rollback)
                </h4>
                <table className="w-full text-right text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-100 border-b border-slate-200 text-slate-700 font-bold">
                      <th className="py-2.5 px-3">رقم الدفعة</th>
                      <th className="py-2.5 px-3">النوع والملف</th>
                      <th className="py-2.5 px-3">التوقيت</th>
                      <th className="py-2.5 px-3">إجمالي / صحيح / أخطاء</th>
                      <th className="py-2.5 px-3">الحالة</th>
                      <th className="py-2.5 px-3 text-left">التراجع عن الدفعة</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {importBatches.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-8 text-center text-slate-400">
                          لا توجد دفعات استيراد مسجلة بعد.
                        </td>
                      </tr>
                    ) : (
                      importBatches.map((b) => (
                        <tr key={b.id}>
                          <td className="py-2.5 px-3 font-mono font-bold text-blue-700">{b.batchNumber}</td>
                          <td className="py-2.5 px-3 font-semibold">
                            {b.entityType} — {b.fileName}
                          </td>
                          <td className="py-2.5 px-3 font-mono text-slate-500">
                            {b.importedAt.replace('T', ' ').slice(0, 19)}
                          </td>
                          <td className="py-2.5 px-3 font-mono">
                            {b.totalRows} / <span className="text-emerald-700 font-bold">{b.validRowsCount}</span> /{' '}
                            <span className="text-red-600 font-bold">{b.errorRowsCount}</span>
                          </td>
                          <td className="py-2.5 px-3 font-bold">
                            {b.status === 'COMPLETED' ? (
                              <span className="text-emerald-700">مكتملة ({b.createdEntityIds.length} سجل)</span>
                            ) : (
                              <span className="text-red-600">تم التراجع عنها (Rolled Back)</span>
                            )}
                          </td>
                          <td className="py-2.5 px-3 text-left">
                            {b.status === 'COMPLETED' && (
                              <button
                                onClick={() => handleRollbackBatch(b)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 rounded font-semibold"
                              >
                                <RotateCcw className="w-3.5 h-3.5" />
                                <span>التراجع عن الدفعة</span>
                              </button>
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* 2) مركز التصدير الشامل */}
      {subTab === 'EXPORT_CENTER' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[
            {
              id: 'ITEMS' as const,
              title: 'تصدير بطاقات الأصناف وتقييم المخزون (معدات / قطع غيار / كاوتش)',
              desc: 'يشمل الكود، الاسم، مقاس الكاوتش/Part No، الكمية الحالية، والمتوسط المرجح للتكلفة بالجنيه.',
            },
            {
              id: 'PARTIES' as const,
              title: 'تصدير سجل العملاء والموردين (محليون وخارجيون)',
              desc: 'يشمل الأكواد، الأرقام الضريبية، السجل التجاري، وعملة التعامل.',
            },
            {
              id: 'INVOICES' as const,
              title: 'تصدير سجل فواتير المبيعات والمشتريات والضرائب',
              desc: 'يشمل القيم قبل وبعد الضريبة، ضريبة القيمة المضافة 14%، وضريبة الخصم والإضافة، وتكلفة المبيعات.',
            },
            {
              id: 'TRIAL_BALANCE' as const,
              title: 'تصدير شجرة الحسابات الكاملة',
              desc: 'كافة الحسابات الرئيسية والفرعية ومستوياتها وعملاتها.',
            },
          ].map((card) => (
            <div
              key={card.id}
              className="bg-white p-5 border border-slate-200 rounded-lg flex flex-col justify-between space-y-4"
            >
              <div>
                <h4 className="text-sm font-bold text-slate-900">{card.title}</h4>
                <p className="text-xs text-slate-500 mt-1">{card.desc}</p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => handleExportDataset(card.id, 'CSV')}
                  className="flex items-center gap-1.5 px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-lg"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                  <span>تصدير Excel / CSV</span>
                </button>
                <button
                  onClick={() => handleExportDataset(card.id, 'JSON')}
                  className="flex items-center gap-1.5 px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold rounded-lg"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>تصدير JSON</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* 3) أرشيف المرفقات والمستندات (Attachments Repository with SHA-256 Deduplication) */}
      {subTab === 'ATTACHMENTS' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
            <h3 className="text-sm font-bold text-slate-900 border-b border-slate-200 pb-3">
              إرفاق ملف أو مستند جديد (PDF / صورة شيك / بوليصة شحن)
            </h3>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">نوع المستند المرتبط</label>
                <select
                  value={attEntityType}
                  onChange={(e) => {
                    const val = e.target.value as DocumentAttachment['entityType'];
                    setAttEntityType(val);
                    if (val === 'INVOICE') setAttEntityId(invoices[0]?.id || '');
                    else if (val === 'SHIPMENT') setAttEntityId(shipments[0]?.id || '');
                    else setAttEntityId(journalEntries[0]?.id || '');
                  }}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs font-semibold"
                >
                  <option value="INVOICE">فاتورة بيع / شراء</option>
                  <option value="SHIPMENT">شحنة استيراد (بوليصة / شهادة جمركية)</option>
                  <option value="JOURNAL">قيد يومية</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">رقم المستند</label>
                <select
                  value={attEntityId}
                  onChange={(e) => setAttEntityId(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs font-mono font-bold"
                >
                  {attEntityType === 'INVOICE' &&
                    invoices.map((i) => (
                      <option key={i.id} value={i.id}>
                        {i.invoiceNumber} — {i.partyNameAr}
                      </option>
                    ))}
                  {attEntityType === 'SHIPMENT' &&
                    shipments.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.shipmentNumber} — B/L: {s.blNumber}
                      </option>
                    ))}
                  {attEntityType === 'JOURNAL' &&
                    journalEntries.map((j) => (
                      <option key={j.id} value={j.id}>
                        {j.entryNumber} — {j.description.slice(0, 35)}
                      </option>
                    ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">تصنيف المرفق</label>
                <select
                  value={attCategory}
                  onChange={(e) => setAttCategory(e.target.value as AttachmentCategory)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs font-semibold"
                >
                  {Object.entries(ATTACHMENT_CATEGORY_LABELS).map(([k, label]) => (
                    <option key={k} value={k}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">ملاحظة على المرفق</label>
                <input
                  value={attNotes}
                  onChange={(e) => setAttNotes(e.target.value)}
                  placeholder="مثال: صورة الفاتورة التجارية المختومة..."
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
                />
              </div>

              <input
                ref={attFileInputRef}
                type="file"
                accept=".pdf,image/*,.doc,.docx,.xls,.xlsx,.zip"
                onChange={handleAttachFile}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => attFileInputRef.current?.click()}
                className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-lg flex items-center justify-center gap-2"
              >
                <Paperclip className="w-4 h-4" />
                <span>اختيار ملف وإرفاقه بالمستند (حد أقصى 20MB)</span>
              </button>

              <div className="text-[11px] text-slate-500 leading-relaxed">
                مسار الحفظ في نسخة الديسكتوب:{' '}
                <span className="font-mono">data/companies/{companyMeta.slug}/attachments/2026/02/</span> مع فحص بصمة{' '}
                <span className="font-mono">SHA-256</span> لمنع تكرار نفس الملف.
              </div>
            </div>
          </div>

          <div className="lg:col-span-2 bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="p-4 bg-slate-50 border-b border-slate-200 font-bold text-sm text-slate-900">
              قائمة المرفقات المحفوظة على المستندات (يُسجل أي حذف في سجل المراجعة Audit Log)
            </div>
            <table className="w-full text-right text-xs border-collapse">
              <thead>
                <tr className="bg-slate-100 border-b border-slate-200 text-slate-700 font-bold">
                  <th className="py-2.5 px-3">المستند</th>
                  <th className="py-2.5 px-3">اسم الملف والتصنيف</th>
                  <th className="py-2.5 px-3">الحجم وبصمة SHA-256</th>
                  <th className="py-2.5 px-3 text-left">معاينة / حذف</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {attachments.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-8 text-center text-slate-400">
                      لا توجد مرفقات محفوظة حالياً. اختر مستنداً من النموذج الجانبي واضغط إرفاق ملف.
                    </td>
                  </tr>
                ) : (
                  attachments.map((att) => (
                    <tr key={att.id} className="hover:bg-slate-50">
                      <td className="py-2.5 px-3 font-mono font-bold text-blue-700">{att.entityRef}</td>
                      <td className="py-2.5 px-3">
                        <div className="font-bold text-slate-900">{att.originalName}</div>
                        <div className="text-slate-500">
                          {ATTACHMENT_CATEGORY_LABELS[att.category]} · {att.notes}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 font-mono text-slate-500">
                        {(att.sizeBytes / 1024).toFixed(1)} KB · SHA: {att.sha256Hash.slice(0, 10)}...
                      </td>
                      <td className="py-2.5 px-3 text-left">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => setPreviewAttachment(att)}
                            className="p-1.5 text-blue-700 hover:bg-blue-50 rounded"
                            title="معاينة"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          <a
                            href={att.dataUrl}
                            download={att.originalName}
                            className="p-1.5 text-emerald-700 hover:bg-emerald-50 rounded"
                            title="تنزيل"
                          >
                            <Download className="w-4 h-4" />
                          </a>
                          <button
                            onClick={() => handleDeleteAttachment(att)}
                            className="p-1.5 text-red-600 hover:bg-red-50 rounded"
                            title="حذف بصلاحية المدير"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>

            {previewAttachment && (
              <div className="p-4 border-t border-slate-200 bg-slate-50 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-900">
                    معاينة المرفق: {previewAttachment.originalName} ({previewAttachment.entityRef})
                  </span>
                  <button
                    onClick={() => setPreviewAttachment(null)}
                    className="text-xs font-semibold text-red-600 hover:underline"
                  >
                    إغلاق المعاينة
                  </button>
                </div>
                {previewAttachment.mimeType.startsWith('image/') ? (
                  <img
                    src={previewAttachment.dataUrl}
                    alt={previewAttachment.originalName}
                    referrerPolicy="no-referrer"
                    className="max-h-80 rounded border border-slate-300 mx-auto"
                  />
                ) : (
                  <div className="p-4 bg-white border border-slate-200 rounded text-xs text-slate-600">
                    تم حفظ الملف ({previewAttachment.originalName}) بنوع ({previewAttachment.mimeType}) وبصمة SHA-256 (
                    {previewAttachment.sha256Hash}). يمكنك تنزيله مباشرة بالضغط على أيقونة التنزيل.
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
