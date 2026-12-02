import React, { useState } from 'react';
import { Check, ChevronLeft, ChevronRight, FolderPlus, Play, ShieldCheck } from 'lucide-react';
import { MGBrandLogo } from '../../components/MGBrandLogo';
import { CompanyRegistryItem, DexieAccountingRepository, setActiveCompanyId } from '../../db/repository';
import { initializeNewCompanyDatabase, seedFullDemoData } from '../../services/seedService';
import { CompanyMeta } from '../../types/accounting';

interface CompanySetupWizardProps {
  companies: CompanyRegistryItem[];
  onCompanySelected: (companyId: string) => void;
  initialMode?: 'SELECT' | 'WIZARD';
  existingMeta?: CompanyMeta;
}

export const CompanySetupWizard: React.FC<CompanySetupWizardProps> = ({
  companies,
  onCompanySelected,
  initialMode = 'SELECT',
  existingMeta,
}) => {
  const [mode, setMode] = useState<'SELECT' | 'WIZARD'>(
    companies.length === 0 || initialMode === 'WIZARD' ? 'WIZARD' : 'SELECT'
  );
  const [step, setStep] = useState<number>(1);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // بيانات الخطوات الست
  const [nameAr, setNameAr] = useState(existingMeta?.nameAr || 'الشركة الدولية لاستيراد المعدات الثقيلة والإطارات');
  const [nameEn, setNameEn] = useState(existingMeta?.nameEn || 'International Heavy Machinery & Tires Import Co.');
  const [legalForm, setLegalForm] = useState<'SOLE' | 'PARTNERSHIP' | 'LLC' | 'JSC'>(existingMeta?.legalForm || 'LLC');
  const [activity, setActivity] = useState(
    existingMeta?.activity || 'استيراد وتجارة المعدات الثقيلة والخفيفة وقطع الغيار الأصلية والإطارات (الكاوتش)'
  );
  const [taxNumber, setTaxNumber] = useState(existingMeta?.taxNumber || '528-914-703');
  const [commercialReg, setCommercialReg] = useState(existingMeta?.commercialReg || '188420');
  const [taxCardNumber, setTaxCardNumber] = useState(existingMeta?.taxCardNumber || '528-914-703');
  const [taxOffice, setTaxOffice] = useState(existingMeta?.taxOffice || 'مأمورية ضرائب كبار الممولين - القاهرة');
  const [address, setAddress] = useState(existingMeta?.address || 'المنطقة الصناعية الثالثة - مدينة العاشر من رمضان');
  const [governorate, setGovernorate] = useState(existingMeta?.governorate || 'القاهرة / الشرقية');
  const [phone, setPhone] = useState(existingMeta?.phone || '01009988776 - 0226543210');
  const [email, setEmail] = useState(existingMeta?.email || 'finance@intl-machinery-eg.com');
  const [website, setWebsite] = useState(existingMeta?.website || 'www.intl-machinery-eg.com');
  const [bankDetailsFooter, setBankDetailsFooter] = useState(
    existingMeta?.bankDetailsFooter ||
      'البنك التجاري الدولي CIB (حساب جنيه: 100044558899) | البنك الأهلي المصري NBE (حساب دولار: 01234567890USD)'
  );
  const [ownerName, setOwnerName] = useState(existingMeta?.ownerName || 'م. عبد الرحمن الشناوي');

  // خطوة 2: السنة المالية
  const [fiscalYearStart, setFiscalYearStart] = useState(existingMeta?.fiscalYearStart || '2026-01-01');
  const [openingBalancesDate, setOpeningBalancesDate] = useState(existingMeta?.openingBalancesDate || '2026-01-01');

  // خطوة 3: العملات
  const [localCurrency] = useState('EGP');
  const [decimalPlaces, setDecimalPlaces] = useState(existingMeta?.decimalPlaces ?? 2);

  // خطوة 4: الضرائب
  const [vatRegistered, setVatRegistered] = useState(existingMeta?.vatRegistered ?? true);
  const [defaultVatRate, setDefaultVatRate] = useState(existingMeta?.defaultVatRate ?? 14);
  const [defaultTableTaxRate, setDefaultTableTaxRate] = useState(existingMeta?.defaultTableTaxRate ?? 0);
  const [defaultWhtRate, setDefaultWhtRate] = useState(existingMeta?.defaultWhtRate ?? 1);

  // خطوة 5: شجرة الحسابات
  const [loadDefaultChart, setLoadDefaultChart] = useState(true);
  const [enableCostCenters, setEnableCostCenters] = useState(existingMeta?.enableCostCenters ?? true);
  const [preventNegativeStock, setPreventNegativeStock] = useState(existingMeta?.preventNegativeStock ?? true);
  const [loadDemoSeed, setLoadDemoSeed] = useState(true);

  // خطوة 6: المدير
  const [adminUsername, setAdminUsername] = useState('admin');
  const [adminPassword, setAdminPassword] = useState('123456');

  const handleQuickCreateWithSeed = async () => {
    setIsSubmitting(true);
    setErrorMsg('');
    try {
      const companyId = existingMeta?.id || `comp-${Date.now()}`;
      const slug = nameEn.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 35) || companyId;
      const meta: CompanyMeta = {
        id: companyId,
        slug,
        nameAr: nameAr.trim(),
        nameEn: nameEn.trim(),
        legalForm,
        activity,
        taxNumber,
        commercialReg,
        taxCardNumber,
        taxOffice,
        address,
        governorate,
        phone,
        email,
        website,
        bankDetailsFooter,
        ownerName,
        fiscalYearStart,
        openingBalancesDate,
        localCurrency,
        decimalPlaces,
        vatRegistered,
        defaultVatRate,
        defaultTableTaxRate,
        defaultWhtRate,
        enableCostCenters,
        preventNegativeStock,
        setupCompleted: true,
        createdAt: existingMeta?.createdAt || new Date().toISOString(),
      };

      const repo = new DexieAccountingRepository(companyId);
      await initializeNewCompanyDatabase(repo, meta, loadDefaultChart, adminUsername, ownerName);
      if (loadDemoSeed && !existingMeta) {
        await seedFullDemoData(repo, ownerName);
      }
      setActiveCompanyId(companyId);
      onCompanySelected(companyId);
    } catch (err: any) {
      setErrorMsg(err?.message || 'حدث خطأ أثناء تأسيس المنشأة.');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (mode === 'SELECT' && companies.length > 0) {
    return (
      <div className="min-h-screen bg-slate-900 text-slate-100 flex items-center justify-center p-6">
        <div className="w-full max-w-3xl bg-slate-800 border border-slate-700 rounded-xl p-8">
          <div className="flex items-center justify-between border-b border-slate-700 pb-6 mb-6">
            <div className="flex items-center gap-3">
              <MGBrandLogo size="lg" showText={false} />
              <div>
                <h1 className="text-2xl font-bold text-white">MG Accounting — إم جي أكاونتنج (اختيار المنشأة)</h1>
                <p className="text-sm text-slate-400 mt-1">
                  تعدد المنشآت: لكل منشأة قاعدة بيانات مستقلة داخل فولدر التسطيب (C:\MG-Accounting\data\companies\اسم-المنشأة\)
                </p>
              </div>
            </div>
            <button
              onClick={() => {
                setStep(1);
                setMode('WIZARD');
              }}
              className="flex items-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <FolderPlus className="w-4 h-4" />
              <span>إنشاء منشأة جديدة</span>
            </button>
          </div>

          <div className="space-y-3">
            {companies.map((c) => (
              <div
                key={c.id}
                className="flex items-center justify-between p-4 bg-slate-900/70 border border-slate-700 hover:border-blue-500 rounded-lg transition-colors"
              >
                <div>
                  <div className="text-base font-bold text-white">{c.nameAr}</div>
                  <div className="text-xs text-slate-400 mt-1 flex items-center gap-2">
                    <span>{c.nameEn}</span>
                    <span>·</span>
                    <span>الرقم الضريبي: {c.taxNumber}</span>
                    <span>·</span>
                    <span className="font-mono">data/companies/{c.slug}/accounting.db</span>
                  </div>
                </div>
                <button
                  onClick={() => {
                    setActiveCompanyId(c.id);
                    onCompanySelected(c.id);
                  }}
                  className="flex items-center gap-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  <Play className="w-4 h-4" />
                  <span>فتح المنشأة</span>
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-900 text-slate-100 flex flex-col justify-between p-6">
      <div className="max-w-4xl w-full mx-auto bg-slate-800 border border-slate-700 rounded-xl p-8 my-auto">
        <div className="flex items-center justify-between border-b border-slate-700 pb-5 mb-6">
          <div className="flex items-center gap-3">
            <MGBrandLogo size="md" showText={false} />
            <div>
              <h1 className="text-xl font-bold text-white">
                MG Accounting (إم جي أكاونتنج) — معالج إعداد وتأسيس المنشأة
              </h1>
              <p className="text-xs text-slate-400">
                استيراد وتجارة المعدات الثقيلة والخفيفة وقطع الغيار والكاوتش — متوافق مع المعايير المحاسبية والضريبية المصرية
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {companies.length > 0 && (
              <button
                onClick={() => setMode('SELECT')}
                className="px-3 py-1.5 text-xs font-medium text-slate-300 border border-slate-600 rounded-lg hover:bg-slate-700"
              >
                قائمة المنشآت ({companies.length})
              </button>
            )}
            <button
              onClick={handleQuickCreateWithSeed}
              disabled={isSubmitting}
              className="px-3.5 py-2 text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              تأسيس سريع مع بيانات تجريبية كاملة
            </button>
          </div>
        </div>

        {/* مؤشر الخطوات الست */}
        <div className="grid grid-cols-6 gap-2 mb-8">
          {[
            { num: 1, title: '1. بيانات المنشأة' },
            { num: 2, title: '2. السنة المالية' },
            { num: 3, title: '3. العملات' },
            { num: 4, title: '4. الضرائب بمصر' },
            { num: 5, title: '5. شجرة الحسابات' },
            { num: 6, title: '6. المدير والتشغيل' },
          ].map((s) => (
            <button
              key={s.num}
              type="button"
              onClick={() => setStep(s.num)}
              className={`py-2 px-3 rounded-lg text-xs font-semibold text-center border transition-colors whitespace-nowrap truncate ${
                step === s.num
                  ? 'bg-blue-600 border-blue-500 text-white'
                  : step > s.num
                  ? 'bg-slate-900/90 border-emerald-600/60 text-emerald-400'
                  : 'bg-slate-900/40 border-slate-700 text-slate-400'
              }`}
            >
              {s.title}
            </button>
          ))}
        </div>

        {errorMsg && (
          <div className="mb-6 p-3.5 bg-red-950/70 border border-red-700 text-red-200 text-sm rounded-lg">
            {errorMsg}
          </div>
        )}

        {/* محتوى كل خطوة */}
        {step === 1 && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-slate-300 mb-1">اسم المنشأة بالعربية *</label>
              <input
                value={nameAr}
                onChange={(e) => setNameAr(e.target.value)}
                className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-300 mb-1">اسم المنشأة بالإنجليزية *</label>
              <input
                value={nameEn}
                onChange={(e) => setNameEn(e.target.value)}
                dir="ltr"
                className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-300 mb-1">الشكل القانوني</label>
              <select
                value={legalForm}
                onChange={(e) => setLegalForm(e.target.value as any)}
                className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-sm text-white"
              >
                <option value="LLC">شركة ذات مسؤولية محدودة (ذ.م.م)</option>
                <option value="JSC">شركة مساهمة مصرية (ش.م.م)</option>
                <option value="PARTNERSHIP">شركة تضامن / توصية بسيطة</option>
                <option value="SOLE">منشأة فردية</option>
              </select>
            </div>
            <div>
              <label className="block text-xs text-slate-300 mb-1">النشاط الرئيسي</label>
              <input
                value={activity}
                onChange={(e) => setActivity(e.target.value)}
                className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-300 mb-1">رقم التسجيل الضريبي (9 أرقام)</label>
              <input
                value={taxNumber}
                onChange={(e) => setTaxNumber(e.target.value)}
                className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-sm font-mono text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-300 mb-1">رقم السجل التجاري والمأمورية</label>
              <div className="grid grid-cols-2 gap-2">
                <input
                  value={commercialReg}
                  onChange={(e) => setCommercialReg(e.target.value)}
                  placeholder="سجل تجاري"
                  className="px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-sm font-mono text-white"
                />
                <input
                  value={taxOffice}
                  onChange={(e) => setTaxOffice(e.target.value)}
                  placeholder="المأمورية"
                  className="px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-sm text-white"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs text-slate-300 mb-1">العنوان والمحافظة</label>
              <input
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-300 mb-1">التليفونات والبريد الإلكتروني</label>
              <div className="grid grid-cols-2 gap-2">
                <input
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-sm font-mono text-white"
                />
                <input
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  dir="ltr"
                  className="px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-sm text-white"
                />
              </div>
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs text-slate-300 mb-1">بيانات الحسابات البنكية في تذييل الفواتير والمطبوعات</label>
              <input
                value={bankDetailsFooter}
                onChange={(e) => setBankDetailsFooter(e.target.value)}
                className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-sm text-white"
              />
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs text-slate-300 mb-1">تاريخ بداية السنة المالية</label>
                <input
                  type="date"
                  value={fiscalYearStart}
                  onChange={(e) => setFiscalYearStart(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-sm font-mono text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-300 mb-1">تاريخ الأرصدة الافتتاحية وبدء الاستخدام</label>
                <input
                  type="date"
                  value={openingBalancesDate}
                  onChange={(e) => setOpeningBalancesDate(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-sm font-mono text-white"
                />
              </div>
            </div>
            <div className="p-4 bg-slate-900/70 border border-slate-700 rounded-lg text-xs text-slate-300 leading-relaxed">
              تُضبط السنة المالية افتراضياً من 1 يناير حتى 31 ديسمبر، مع إمكانية إقفال الفترات الشهرية لمنع أي تعديل أو ترحيل بتاريخ سابق بعد مراجعة ميزان المراجعة وإقرار القيمة المضافة.
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs text-slate-300 mb-1">العملة المحلية الأساسية (دفتر الأستاذ)</label>
                <input
                  value="EGP - الجنيه المصري (ج.م)"
                  disabled
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-sm text-slate-400"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-300 mb-1">عدد الكسور العشرية في المبالغ</label>
                <select
                  value={decimalPlaces}
                  onChange={(e) => setDecimalPlaces(Number(e.target.value))}
                  className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-sm text-white"
                >
                  <option value={2}>رقمان عشريان (0.00) — قياسي</option>
                  <option value={3}>3 أرقام عشرية (0.000)</option>
                </select>
              </div>
            </div>
            <div className="p-4 bg-slate-900/70 border border-slate-700 rounded-lg">
              <div className="text-xs font-semibold text-white mb-2">العملات الأجنبية المفعّلة للاستيراد والتقييم:</div>
              <div className="text-xs text-slate-300">
                USD (دولار أمريكي) · EUR (يورو أوروبي) · CNY (يوان صيني) · JPY (ين ياباني) · GBP (جنيه إسترليني) · AED (درهم إماراتي) · SAR (ريال سعودي)
              </div>
            </div>
          </div>
        )}

        {step === 4 && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="md:col-span-2 flex items-center gap-3 p-3 bg-slate-900 border border-slate-700 rounded-lg">
              <input
                type="checkbox"
                id="vatReg"
                checked={vatRegistered}
                onChange={(e) => setVatRegistered(e.target.checked)}
                className="w-4 h-4"
              />
              <label htmlFor="vatReg" className="text-sm text-white font-medium">
                المنشأة مسجلة في ضريبة القيمة المضافة بمصر (تفعيل حسابات المدخلات والمخرجات وإقرار الشهر)
              </label>
            </div>
            <div>
              <label className="block text-xs text-slate-300 mb-1">النسبة الافتراضية لضريبة القيمة المضافة (%)</label>
              <input
                type="number"
                value={defaultVatRate}
                onChange={(e) => setDefaultVatRate(Number(e.target.value))}
                className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-sm font-mono text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-300 mb-1">نسبة ضريبة الخصم والإضافة الافتراضية للتوريدات (%)</label>
              <input
                type="number"
                step="0.5"
                value={defaultWhtRate}
                onChange={(e) => setDefaultWhtRate(Number(e.target.value))}
                className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-sm font-mono text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-300 mb-1">نسبة ضريبة الجدول الافتراضية (%)</label>
              <input
                type="number"
                value={defaultTableTaxRate}
                onChange={(e) => setDefaultTableTaxRate(Number(e.target.value))}
                className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-sm font-mono text-white"
              />
            </div>
          </div>
        )}

        {step === 5 && (
          <div className="space-y-4">
            <div className="flex items-center gap-3 p-3.5 bg-slate-900 border border-slate-700 rounded-lg">
              <input
                type="checkbox"
                id="loadChart"
                checked={loadDefaultChart}
                onChange={(e) => setLoadDefaultChart(e.target.checked)}
                className="w-4 h-4"
              />
              <label htmlFor="loadChart" className="text-sm text-white font-medium">
                تحميل شجرة الحسابات القياسية الكاملة لاستيراد وتجارة المعدات وقطع الغيار والكاوتش (72 حساباً جاهزاً)
              </label>
            </div>
            <div className="flex items-center gap-3 p-3.5 bg-slate-900 border border-slate-700 rounded-lg">
              <input
                type="checkbox"
                id="costCenters"
                checked={enableCostCenters}
                onChange={(e) => setEnableCostCenters(e.target.checked)}
                className="w-4 h-4"
              />
              <label htmlFor="costCenters" className="text-sm text-white font-medium">
                تفعيل مراكز التكلفة (تتبع ربحية ومصاريف كل قطاع أو فرع أو شحنة)
              </label>
            </div>
            <div className="flex items-center gap-3 p-3.5 bg-slate-900 border border-slate-700 rounded-lg">
              <input
                type="checkbox"
                id="negStock"
                checked={preventNegativeStock}
                onChange={(e) => setPreventNegativeStock(e.target.checked)}
                className="w-4 h-4"
              />
              <label htmlFor="negStock" className="text-sm text-white font-medium">
                منع البيع بالسالب من المخازن (التحقق من الرصيد الفعلي والرقم التسلسلي للمعدة قبل الصرف)
              </label>
            </div>
          </div>
        )}

        {step === 6 && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs text-slate-300 mb-1">اسم المدير المسؤول</label>
                <input
                  value={ownerName}
                  onChange={(e) => setOwnerName(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-300 mb-1">اسم المستخدم (المدير)</label>
                <input
                  value={adminUsername}
                  onChange={(e) => setAdminUsername(e.target.value)}
                  dir="ltr"
                  className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-sm font-mono text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-300 mb-1">كلمة المرور</label>
                <input
                  type="password"
                  value={adminPassword}
                  onChange={(e) => setAdminPassword(e.target.value)}
                  dir="ltr"
                  className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-sm font-mono text-white"
                />
              </div>
            </div>

            {!existingMeta && (
              <div className="flex items-center gap-3 p-4 bg-blue-950/60 border border-blue-700 rounded-lg">
                <input
                  type="checkbox"
                  id="demoSeed"
                  checked={loadDemoSeed}
                  onChange={(e) => setLoadDemoSeed(e.target.checked)}
                  className="w-4 h-4"
                />
                <label htmlFor="demoSeed" className="text-sm text-blue-100 font-medium">
                  تحميل دورة بيانات تجريبية متكاملة (شحنة استيراد لودر كاتربيلر وحفار كوماتسو + 200 إطار بريدجستون + جمارك وتخليص + فاتورة مبيعات + سداد مورد خارجي بفروق عملة)
                </label>
              </div>
            )}
          </div>
        )}

        {/* أزرار التنقل */}
        <div className="flex items-center justify-between border-t border-slate-700 pt-6 mt-8">
          <button
            type="button"
            disabled={step === 1}
            onClick={() => setStep((s) => Math.max(1, s - 1))}
            className="flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-slate-300 bg-slate-900 border border-slate-700 rounded-lg disabled:opacity-40 hover:bg-slate-700"
          >
            <ChevronRight className="w-4 h-4" />
            <span>الخطوة السابقة</span>
          </button>

          {step < 6 ? (
            <button
              type="button"
              onClick={() => setStep((s) => Math.min(6, s + 1))}
              className="flex items-center gap-1.5 px-5 py-2 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded-lg"
            >
              <span>الخطوة التالية</span>
              <ChevronLeft className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={handleQuickCreateWithSeed}
              disabled={isSubmitting}
              className="flex items-center gap-2 px-6 py-2.5 text-sm font-bold text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg"
            >
              <Check className="w-4 h-4" />
              <span>{isSubmitting ? 'جاري التأسيس...' : 'حفظ الإعدادات وفتح البرنامج'}</span>
            </button>
          )}
        </div>
      </div>

      <footer className="max-w-4xl w-full mx-auto text-center text-xs text-slate-500 py-2">
        <div className="flex items-center justify-center gap-2">
          <ShieldCheck className="w-4 h-4 text-slate-400" />
          <span>
            MG Accounting (إم جي أكاونتنج) v1.0.0 — المسار الافتراضي للتسطيب C:\MG-Accounting — يدعم محول Dexie للمعاينة ومحول SQLite (better-sqlite3) للديسكتوب
          </span>
        </div>
      </footer>
    </div>
  );
};
