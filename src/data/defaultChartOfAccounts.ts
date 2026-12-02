import { Account, Currency, ExchangeRate, Warehouse } from '../types/accounting';

export const DEFAULT_CURRENCIES: Currency[] = [
  { code: 'EGP', nameAr: 'جنيه مصري', nameEn: 'Egyptian Pound', symbol: 'ج.م', decimals: 2, isLocal: true, isActive: true },
  { code: 'USD', nameAr: 'دولار أمريكي', nameEn: 'US Dollar', symbol: '$', decimals: 2, isLocal: false, isActive: true },
  { code: 'EUR', nameAr: 'يورو أوروبي', nameEn: 'Euro', symbol: '€', decimals: 2, isLocal: false, isActive: true },
  { code: 'CNY', nameAr: 'يوان صيني', nameEn: 'Chinese Yuan', symbol: '¥', decimals: 2, isLocal: false, isActive: true },
  { code: 'JPY', nameAr: 'ين ياباني', nameEn: 'Japanese Yen', symbol: '¥', decimals: 0, isLocal: false, isActive: true },
  { code: 'GBP', nameAr: 'جنيه إسترليني', nameEn: 'British Pound', symbol: '£', decimals: 2, isLocal: false, isActive: true },
  { code: 'AED', nameAr: 'درهم إماراتي', nameEn: 'UAE Dirham', symbol: 'د.إ', decimals: 2, isLocal: false, isActive: true },
  { code: 'SAR', nameAr: 'ريال سعودي', nameEn: 'Saudi Riyal', symbol: 'ر.س', decimals: 2, isLocal: false, isActive: true },
];

export const DEFAULT_EXCHANGE_RATES: ExchangeRate[] = [
  { id: 'rate-usd-1', currencyCode: 'USD', date: '2026-01-01', rateToLocal: '48.5000', notes: 'سعر افتتاحي' },
  { id: 'rate-eur-1', currencyCode: 'EUR', date: '2026-01-01', rateToLocal: '52.8000', notes: 'سعر افتتاحي' },
  { id: 'rate-cny-1', currencyCode: 'CNY', date: '2026-01-01', rateToLocal: '6.7500', notes: 'سعر افتتاحي (استيراد الصين)' },
  { id: 'rate-jpy-1', currencyCode: 'JPY', date: '2026-01-01', rateToLocal: '0.3300', notes: 'سعر افتتاحي (معدات ياباني)' },
  { id: 'rate-gbp-1', currencyCode: 'GBP', date: '2026-01-01', rateToLocal: '61.4000', notes: 'سعر افتتاحي' },
  { id: 'rate-aed-1', currencyCode: 'AED', date: '2026-01-01', rateToLocal: '13.2000', notes: 'سعر افتتاحي' },
  { id: 'rate-sar-1', currencyCode: 'SAR', date: '2026-01-01', rateToLocal: '12.9300', notes: 'سعر افتتاحي' },
];

export const DEFAULT_WAREHOUSES: Warehouse[] = [
  { id: 'wh-main', code: 'WH-01', nameAr: 'ساحة المعدات الثقيلة - العاشر من رمضان', location: 'المنطقة الصناعية الثالثة', keeperName: 'م. طارق عبد العزيز', isActive: true },
  { id: 'wh-parts', code: 'WH-02', nameAr: 'مخزن قطع الغيار الرئيسي - جسر السويس', location: 'جسر السويس - القاهرة', keeperName: 'أ. محمود السيد', isActive: true },
  { id: 'wh-tires', code: 'WH-03', nameAr: 'مخزن الإطارات والكاوتش - الإسكندرية', location: 'العامرية - قرب الميناء', keeperName: 'أ. حسن الشاذلي', isActive: true },
];

export const DEFAULT_CHART_OF_ACCOUNTS: Account[] = [
  // 1 الأصول
  { id: 'acc-1', code: '1', nameAr: 'الأصول', nameEn: 'Assets', type: 'ASSET', nature: 'DEBIT', parentId: null, level: 1, isParent: true, currency: 'EGP', isActive: true },
  { id: 'acc-11', code: '11', nameAr: 'الأصول غير المتداولة', nameEn: 'Non-Current Assets', type: 'ASSET', nature: 'DEBIT', parentId: 'acc-1', level: 2, isParent: true, currency: 'EGP', isActive: true },
  { id: 'acc-1101', code: '1101', nameAr: 'أراضي', nameEn: 'Lands', type: 'ASSET', nature: 'DEBIT', parentId: 'acc-11', level: 3, isParent: false, currency: 'EGP', isActive: true },
  { id: 'acc-1102', code: '1102', nameAr: 'مباني وإنشاءات', nameEn: 'Buildings', type: 'ASSET', nature: 'DEBIT', parentId: 'acc-11', level: 3, isParent: false, currency: 'EGP', isActive: true },
  { id: 'acc-1103', code: '1103', nameAr: 'آلات ومعدات ورش', nameEn: 'Machinery & Workshop Equipment', type: 'ASSET', nature: 'DEBIT', parentId: 'acc-11', level: 3, isParent: false, currency: 'EGP', isActive: true },
  { id: 'acc-1104', code: '1104', nameAr: 'وسائل نقل وانتقال', nameEn: 'Vehicles', type: 'ASSET', nature: 'DEBIT', parentId: 'acc-11', level: 3, isParent: false, currency: 'EGP', isActive: true },
  { id: 'acc-1105', code: '1105', nameAr: 'أثاث وتجهيزات مكتبية', nameEn: 'Furniture & Fixtures', type: 'ASSET', nature: 'DEBIT', parentId: 'acc-11', level: 3, isParent: false, currency: 'EGP', isActive: true },
  { id: 'acc-1106', code: '1106', nameAr: 'أجهزة حاسب وبرمجيات', nameEn: 'Computers & Software', type: 'ASSET', nature: 'DEBIT', parentId: 'acc-11', level: 3, isParent: false, currency: 'EGP', isActive: true },
  { id: 'acc-1109', code: '1109', nameAr: 'مجمع إهلاك الأصول الثابتة', nameEn: 'Accumulated Depreciation', type: 'ASSET', nature: 'CREDIT', parentId: 'acc-11', level: 3, isParent: false, currency: 'EGP', isActive: true },

  // 12 الأصول المتداولة
  { id: 'acc-12', code: '12', nameAr: 'الأصول المتداولة', nameEn: 'Current Assets', type: 'ASSET', nature: 'DEBIT', parentId: 'acc-1', level: 2, isParent: true, currency: 'EGP', isActive: true },
  { id: 'acc-1201', code: '1201', nameAr: 'الصندوق (خزينة رئيسية بالجنيه)', nameEn: 'Main Cash Safe (EGP)', type: 'ASSET', nature: 'DEBIT', parentId: 'acc-12', level: 3, isParent: false, currency: 'EGP', isActive: true, systemKey: 'CASH_EGP' },
  { id: 'acc-1202', code: '1202', nameAr: 'خزائن بعملات أجنبية (USD)', nameEn: 'Foreign Currency Safe (USD)', type: 'ASSET', nature: 'DEBIT', parentId: 'acc-12', level: 3, isParent: false, currency: 'USD', isActive: true, systemKey: 'CASH_USD' },
  { id: 'acc-1210', code: '1210', nameAr: 'البنوك', nameEn: 'Banks', type: 'ASSET', nature: 'DEBIT', parentId: 'acc-12', level: 3, isParent: true, currency: 'EGP', isActive: true },
  { id: 'acc-121001', code: '121001', nameAr: 'البنك التجاري الدولي CIB - جاري جنيه', nameEn: 'CIB Bank - EGP Current', type: 'ASSET', nature: 'DEBIT', parentId: 'acc-1210', level: 4, isParent: false, currency: 'EGP', isActive: true, systemKey: 'BANK_EGP' },
  { id: 'acc-121002', code: '121002', nameAr: 'البنك الأهلي المصري NBE - دولار USD', nameEn: 'NBE Bank - USD Account', type: 'ASSET', nature: 'DEBIT', parentId: 'acc-1210', level: 4, isParent: false, currency: 'USD', isActive: true, systemKey: 'BANK_USD' },
  { id: 'acc-1220', code: '1220', nameAr: 'العملاء', nameEn: 'Accounts Receivable (Customers)', type: 'ASSET', nature: 'DEBIT', parentId: 'acc-12', level: 3, isParent: false, currency: 'EGP', isActive: true, systemKey: 'CUSTOMERS_CONTROL' },
  { id: 'acc-1221', code: '1221', nameAr: 'أوراق القبض (شيكات وكمبيالات تحت التحصيل)', nameEn: 'Notes Receivable', type: 'ASSET', nature: 'DEBIT', parentId: 'acc-12', level: 3, isParent: false, currency: 'EGP', isActive: true, systemKey: 'NOTES_RECEIVABLE' },
  { id: 'acc-1225', code: '1225', nameAr: 'شيكات مرتدة من العملاء', nameEn: 'Bounced Cheques', type: 'ASSET', nature: 'DEBIT', parentId: 'acc-12', level: 3, isParent: false, currency: 'EGP', isActive: true, systemKey: 'BOUNCED_CHEQUES' },
  { id: 'acc-1230', code: '1230', nameAr: 'سلف العاملين والعهد', nameEn: 'Employee Advances & Custody', type: 'ASSET', nature: 'DEBIT', parentId: 'acc-12', level: 3, isParent: false, currency: 'EGP', isActive: true },
  { id: 'acc-1235', code: '1235', nameAr: 'مصروفات مقدمة', nameEn: 'Prepaid Expenses', type: 'ASSET', nature: 'DEBIT', parentId: 'acc-12', level: 3, isParent: false, currency: 'EGP', isActive: true },
  { id: 'acc-1240', code: '1240', nameAr: 'دفعات مقدمة للموردين', nameEn: 'Advances to Suppliers', type: 'ASSET', nature: 'DEBIT', parentId: 'acc-12', level: 3, isParent: false, currency: 'EGP', isActive: true, systemKey: 'SUPPLIER_ADVANCES' },

  // 1250 المخزون
  { id: 'acc-1250', code: '1250', nameAr: 'المخزون', nameEn: 'Inventory', type: 'ASSET', nature: 'DEBIT', parentId: 'acc-12', level: 3, isParent: true, currency: 'EGP', isActive: true },
  { id: 'acc-125001', code: '125001', nameAr: 'مخزون معدات ثقيلة وخفيفة', nameEn: 'Equipment Inventory', type: 'ASSET', nature: 'DEBIT', parentId: 'acc-1250', level: 4, isParent: false, currency: 'EGP', isActive: true, systemKey: 'INV_EQUIPMENT' },
  { id: 'acc-125002', code: '125002', nameAr: 'مخزون قطع غيار', nameEn: 'Spare Parts Inventory', type: 'ASSET', nature: 'DEBIT', parentId: 'acc-1250', level: 4, isParent: false, currency: 'EGP', isActive: true, systemKey: 'INV_SPARE_PARTS' },
  { id: 'acc-125003', code: '125003', nameAr: 'مخزون كاوتش وإطارات', nameEn: 'Tires Inventory', type: 'ASSET', nature: 'DEBIT', parentId: 'acc-1250', level: 4, isParent: false, currency: 'EGP', isActive: true, systemKey: 'INV_TIRES' },
  { id: 'acc-125004', code: '125004', nameAr: 'بضاعة بالطريق (شحنات استيراد لم تصل)', nameEn: 'Goods in Transit', type: 'ASSET', nature: 'DEBIT', parentId: 'acc-1250', level: 4, isParent: false, currency: 'EGP', isActive: true, systemKey: 'GOODS_IN_TRANSIT' },
  { id: 'acc-125005', code: '125005', nameAr: 'اعتمادات مستندية مفتوحة (تأمين مدفوع)', nameEn: 'Letters of Credit (LC Margin)', type: 'ASSET', nature: 'DEBIT', parentId: 'acc-1250', level: 4, isParent: false, currency: 'EGP', isActive: true, systemKey: 'LC_MARGIN' },

  // الضرائب المدينة
  { id: 'acc-1260', code: '1260', nameAr: 'ضريبة القيمة المضافة - مدخلات', nameEn: 'VAT Input Tax', type: 'ASSET', nature: 'DEBIT', parentId: 'acc-12', level: 3, isParent: false, currency: 'EGP', isActive: true, systemKey: 'VAT_INPUT' },
  { id: 'acc-1261', code: '1261', nameAr: 'ضريبة خصم وإضافة (مخصومة من المنبع لدى الغير)', nameEn: 'WHT Receivable (Deducted by Customers)', type: 'ASSET', nature: 'DEBIT', parentId: 'acc-12', level: 3, isParent: false, currency: 'EGP', isActive: true, systemKey: 'WHT_RECEIVABLE' },
  { id: 'acc-1270', code: '1270', nameAr: 'جمارك وضرائب مسددة تحت التسوية', nameEn: 'Customs & Taxes Under Settlement', type: 'ASSET', nature: 'DEBIT', parentId: 'acc-12', level: 3, isParent: false, currency: 'EGP', isActive: true },

  // 2 الخصوم
  { id: 'acc-2', code: '2', nameAr: 'الخصوم', nameEn: 'Liabilities', type: 'LIABILITY', nature: 'CREDIT', parentId: null, level: 1, isParent: true, currency: 'EGP', isActive: true },
  { id: 'acc-21', code: '21', nameAr: 'الخصوم غير المتداولة', nameEn: 'Non-Current Liabilities', type: 'LIABILITY', nature: 'CREDIT', parentId: 'acc-2', level: 2, isParent: true, currency: 'EGP', isActive: true },
  { id: 'acc-2101', code: '2101', nameAr: 'قروض طويلة الأجل', nameEn: 'Long-Term Loans', type: 'LIABILITY', nature: 'CREDIT', parentId: 'acc-21', level: 3, isParent: false, currency: 'EGP', isActive: true },
  { id: 'acc-22', code: '22', nameAr: 'الخصوم المتداولة', nameEn: 'Current Liabilities', type: 'LIABILITY', nature: 'CREDIT', parentId: 'acc-2', level: 2, isParent: true, currency: 'EGP', isActive: true },
  { id: 'acc-2201', code: '2201', nameAr: 'الموردون (محليون)', nameEn: 'Local Suppliers', type: 'LIABILITY', nature: 'CREDIT', parentId: 'acc-22', level: 3, isParent: false, currency: 'EGP', isActive: true, systemKey: 'LOCAL_SUPPLIERS' },
  { id: 'acc-2202', code: '2202', nameAr: 'الموردون (خارجيون - استيراد)', nameEn: 'Foreign Suppliers', type: 'LIABILITY', nature: 'CREDIT', parentId: 'acc-22', level: 3, isParent: false, currency: 'USD', isActive: true, systemKey: 'FOREIGN_SUPPLIERS' },
  { id: 'acc-2210', code: '2210', nameAr: 'أوراق الدفع (شيكات وكمبيالات صادرة)', nameEn: 'Notes Payable', type: 'LIABILITY', nature: 'CREDIT', parentId: 'acc-22', level: 3, isParent: false, currency: 'EGP', isActive: true, systemKey: 'NOTES_PAYABLE' },
  { id: 'acc-2220', code: '2220', nameAr: 'عملاء - دفعات مقدمة (عربون)', nameEn: 'Customer Advances', type: 'LIABILITY', nature: 'CREDIT', parentId: 'acc-22', level: 3, isParent: false, currency: 'EGP', isActive: true, systemKey: 'CUSTOMER_ADVANCES' },
  { id: 'acc-2230', code: '2230', nameAr: 'مصروفات مستحقة', nameEn: 'Accrued Expenses', type: 'LIABILITY', nature: 'CREDIT', parentId: 'acc-22', level: 3, isParent: false, currency: 'EGP', isActive: true },
  { id: 'acc-2240', code: '2240', nameAr: 'ضريبة القيمة المضافة - مخرجات', nameEn: 'VAT Output Tax', type: 'LIABILITY', nature: 'CREDIT', parentId: 'acc-22', level: 3, isParent: false, currency: 'EGP', isActive: true, systemKey: 'VAT_OUTPUT' },
  { id: 'acc-2241', code: '2241', nameAr: 'ضريبة القيمة المضافة - تسوية شهرية', nameEn: 'VAT Settlement Account', type: 'LIABILITY', nature: 'CREDIT', parentId: 'acc-22', level: 3, isParent: false, currency: 'EGP', isActive: true, systemKey: 'VAT_SETTLEMENT' },
  { id: 'acc-2245', code: '2245', nameAr: 'ضريبة الجدول المستحقة', nameEn: 'Table Tax Payable', type: 'LIABILITY', nature: 'CREDIT', parentId: 'acc-22', level: 3, isParent: false, currency: 'EGP', isActive: true, systemKey: 'TABLE_TAX_PAYABLE' },
  { id: 'acc-2250', code: '2250', nameAr: 'ضريبة خصم وإضافة مستحقة (مخصومة من الموردين)', nameEn: 'WHT Payable (Deducted from Suppliers)', type: 'LIABILITY', nature: 'CREDIT', parentId: 'acc-22', level: 3, isParent: false, currency: 'EGP', isActive: true, systemKey: 'WHT_PAYABLE' },
  { id: 'acc-2260', code: '2260', nameAr: 'ضريبة كسب العمل', nameEn: 'Payroll Tax Payable', type: 'LIABILITY', nature: 'CREDIT', parentId: 'acc-22', level: 3, isParent: false, currency: 'EGP', isActive: true },
  { id: 'acc-2270', code: '2270', nameAr: 'التأمينات الاجتماعية المستحقة', nameEn: 'Social Insurance Payable', type: 'LIABILITY', nature: 'CREDIT', parentId: 'acc-22', level: 3, isParent: false, currency: 'EGP', isActive: true },
  { id: 'acc-2280', code: '2280', nameAr: 'ضريبة الدخل المستحقة', nameEn: 'Corporate Income Tax Payable', type: 'LIABILITY', nature: 'CREDIT', parentId: 'acc-22', level: 3, isParent: false, currency: 'EGP', isActive: true },
  { id: 'acc-2290', code: '2290', nameAr: 'بنوك سحب على المكشوف / تسهيلات ائتمانية', nameEn: 'Bank Overdraft & Short-Term Credit', type: 'LIABILITY', nature: 'CREDIT', parentId: 'acc-22', level: 3, isParent: false, currency: 'EGP', isActive: true },
  { id: 'acc-2295', code: '2295', nameAr: 'أرصدة دائنة أخرى', nameEn: 'Other Credit Balances', type: 'LIABILITY', nature: 'CREDIT', parentId: 'acc-22', level: 3, isParent: false, currency: 'EGP', isActive: true },

  // 3 حقوق الملكية
  { id: 'acc-3', code: '3', nameAr: 'حقوق الملكية', nameEn: 'Equity', type: 'EQUITY', nature: 'CREDIT', parentId: null, level: 1, isParent: true, currency: 'EGP', isActive: true },
  { id: 'acc-3101', code: '3101', nameAr: 'رأس المال المدفوع', nameEn: 'Paid-in Capital', type: 'EQUITY', nature: 'CREDIT', parentId: 'acc-3', level: 2, isParent: false, currency: 'EGP', isActive: true, systemKey: 'CAPITAL' },
  { id: 'acc-3102', code: '3102', nameAr: 'جاري الشركاء', nameEn: 'Partners Current Account', type: 'EQUITY', nature: 'CREDIT', parentId: 'acc-3', level: 2, isParent: false, currency: 'EGP', isActive: true },
  { id: 'acc-3103', code: '3103', nameAr: 'احتياطي قانوني', nameEn: 'Legal Reserve', type: 'EQUITY', nature: 'CREDIT', parentId: 'acc-3', level: 2, isParent: false, currency: 'EGP', isActive: true },
  { id: 'acc-3104', code: '3104', nameAr: 'أرباح (خسائر) مرحلة', nameEn: 'Retained Earnings', type: 'EQUITY', nature: 'CREDIT', parentId: 'acc-3', level: 2, isParent: false, currency: 'EGP', isActive: true, systemKey: 'RETAINED_EARNINGS' },
  { id: 'acc-3105', code: '3105', nameAr: 'أرباح (خسائر) العام', nameEn: 'Current Year Profit/Loss', type: 'EQUITY', nature: 'CREDIT', parentId: 'acc-3', level: 2, isParent: false, currency: 'EGP', isActive: true },

  // 4 الإيرادات
  { id: 'acc-4', code: '4', nameAr: 'الإيرادات', nameEn: 'Revenues', type: 'REVENUE', nature: 'CREDIT', parentId: null, level: 1, isParent: true, currency: 'EGP', isActive: true },
  { id: 'acc-4101', code: '4101', nameAr: 'مبيعات معدات ثقيلة وخفيفة', nameEn: 'Equipment Sales Revenue', type: 'REVENUE', nature: 'CREDIT', parentId: 'acc-4', level: 2, isParent: false, currency: 'EGP', isActive: true, systemKey: 'REV_EQUIPMENT' },
  { id: 'acc-4102', code: '4102', nameAr: 'مبيعات قطع غيار', nameEn: 'Spare Parts Sales Revenue', type: 'REVENUE', nature: 'CREDIT', parentId: 'acc-4', level: 2, isParent: false, currency: 'EGP', isActive: true, systemKey: 'REV_SPARE_PARTS' },
  { id: 'acc-4103', code: '4103', nameAr: 'مبيعات كاوتش وإطارات', nameEn: 'Tires Sales Revenue', type: 'REVENUE', nature: 'CREDIT', parentId: 'acc-4', level: 2, isParent: false, currency: 'EGP', isActive: true, systemKey: 'REV_TIRES' },
  { id: 'acc-4104', code: '4104', nameAr: 'إيرادات خدمات وصيانة', nameEn: 'Maintenance & Service Revenue', type: 'REVENUE', nature: 'CREDIT', parentId: 'acc-4', level: 2, isParent: false, currency: 'EGP', isActive: true },
  { id: 'acc-4105', code: '4105', nameAr: 'مردودات ومسموحات المبيعات', nameEn: 'Sales Returns & Allowances', type: 'REVENUE', nature: 'DEBIT', parentId: 'acc-4', level: 2, isParent: false, currency: 'EGP', isActive: true },
  { id: 'acc-4106', code: '4106', nameAr: 'خصم مسموح به', nameEn: 'Sales Discount Allowed', type: 'REVENUE', nature: 'DEBIT', parentId: 'acc-4', level: 2, isParent: false, currency: 'EGP', isActive: true, systemKey: 'SALES_DISCOUNT' },
  { id: 'acc-4201', code: '4201', nameAr: 'أرباح فروق عملة محققة', nameEn: 'Realized FX Gain', type: 'REVENUE', nature: 'CREDIT', parentId: 'acc-4', level: 2, isParent: false, currency: 'EGP', isActive: true, systemKey: 'FX_GAIN_REALIZED' },
  { id: 'acc-4202', code: '4202', nameAr: 'أرباح فروق تقييم عملة غير محققة', nameEn: 'Unrealized FX Revaluation Gain', type: 'REVENUE', nature: 'CREDIT', parentId: 'acc-4', level: 2, isParent: false, currency: 'EGP', isActive: true, systemKey: 'FX_GAIN_UNREALIZED' },
  { id: 'acc-4301', code: '4301', nameAr: 'إيرادات أخرى', nameEn: 'Other Revenues', type: 'REVENUE', nature: 'CREDIT', parentId: 'acc-4', level: 2, isParent: false, currency: 'EGP', isActive: true },

  // 5 تكلفة المبيعات
  { id: 'acc-5', code: '5', nameAr: 'تكلفة المبيعات', nameEn: 'Cost of Goods Sold (COGS)', type: 'COGS', nature: 'DEBIT', parentId: null, level: 1, isParent: true, currency: 'EGP', isActive: true },
  { id: 'acc-5101', code: '5101', nameAr: 'تكلفة مبيعات معدات', nameEn: 'COGS - Equipment', type: 'COGS', nature: 'DEBIT', parentId: 'acc-5', level: 2, isParent: false, currency: 'EGP', isActive: true, systemKey: 'COGS_EQUIPMENT' },
  { id: 'acc-5102', code: '5102', nameAr: 'تكلفة مبيعات قطع غيار', nameEn: 'COGS - Spare Parts', type: 'COGS', nature: 'DEBIT', parentId: 'acc-5', level: 2, isParent: false, currency: 'EGP', isActive: true, systemKey: 'COGS_SPARE_PARTS' },
  { id: 'acc-5103', code: '5103', nameAr: 'تكلفة مبيعات كاوتش', nameEn: 'COGS - Tires', type: 'COGS', nature: 'DEBIT', parentId: 'acc-5', level: 2, isParent: false, currency: 'EGP', isActive: true, systemKey: 'COGS_TIRES' },
  { id: 'acc-5104', code: '5104', nameAr: 'مردودات المشتريات وخصم مكتسب', nameEn: 'Purchase Returns & Discounts', type: 'COGS', nature: 'CREDIT', parentId: 'acc-5', level: 2, isParent: false, currency: 'EGP', isActive: true },
  { id: 'acc-5105', code: '5105', nameAr: 'فروق جرد المخزون', nameEn: 'Inventory Count Variance', type: 'COGS', nature: 'DEBIT', parentId: 'acc-5', level: 2, isParent: false, currency: 'EGP', isActive: true, systemKey: 'INV_VARIANCE' },
  { id: 'acc-5106', code: '5106', nameAr: 'مخصص هبوط أسعار المخزون', nameEn: 'Inventory Write-Down Provision', type: 'COGS', nature: 'DEBIT', parentId: 'acc-5', level: 2, isParent: false, currency: 'EGP', isActive: true },

  // 6 المصروفات
  { id: 'acc-6', code: '6', nameAr: 'المصروفات', nameEn: 'Expenses', type: 'EXPENSE', nature: 'DEBIT', parentId: null, level: 1, isParent: true, currency: 'EGP', isActive: true },
  { id: 'acc-61', code: '61', nameAr: 'مصروفات بيع وتوزيع', nameEn: 'Selling & Distribution Expenses', type: 'EXPENSE', nature: 'DEBIT', parentId: 'acc-6', level: 2, isParent: true, currency: 'EGP', isActive: true },
  { id: 'acc-6101', code: '6101', nameAr: 'عمولات وحوافز مبيعات', nameEn: 'Sales Commissions', type: 'EXPENSE', nature: 'DEBIT', parentId: 'acc-61', level: 3, isParent: false, currency: 'EGP', isActive: true },
  { id: 'acc-6102', code: '6102', nameAr: 'نقل وشحن داخلي للمبيعات', nameEn: 'Outbound Freight & Transport', type: 'EXPENSE', nature: 'DEBIT', parentId: 'acc-61', level: 3, isParent: false, currency: 'EGP', isActive: true },
  { id: 'acc-6103', code: '6103', nameAr: 'دعاية وإعلان ومعارض', nameEn: 'Advertising & Exhibitions', type: 'EXPENSE', nature: 'DEBIT', parentId: 'acc-61', level: 3, isParent: false, currency: 'EGP', isActive: true },
  { id: 'acc-6104', code: '6104', nameAr: 'ضمان وخدمة ما بعد البيع', nameEn: 'Warranty & After-Sales Service', type: 'EXPENSE', nature: 'DEBIT', parentId: 'acc-61', level: 3, isParent: false, currency: 'EGP', isActive: true },

  { id: 'acc-62', code: '62', nameAr: 'مصروفات إدارية وعمومية', nameEn: 'General & Administrative Expenses', type: 'EXPENSE', nature: 'DEBIT', parentId: 'acc-6', level: 2, isParent: true, currency: 'EGP', isActive: true },
  { id: 'acc-6201', code: '6201', nameAr: 'مرتبات وأجور', nameEn: 'Salaries & Wages', type: 'EXPENSE', nature: 'DEBIT', parentId: 'acc-62', level: 3, isParent: false, currency: 'EGP', isActive: true },
  { id: 'acc-6202', code: '6202', nameAr: 'تأمينات اجتماعية (حصة صاحب العمل)', nameEn: 'Employer Social Insurance', type: 'EXPENSE', nature: 'DEBIT', parentId: 'acc-62', level: 3, isParent: false, currency: 'EGP', isActive: true },
  { id: 'acc-6203', code: '6203', nameAr: 'إيجارات مقرات ومخازن', nameEn: 'Rent Expense', type: 'EXPENSE', nature: 'DEBIT', parentId: 'acc-62', level: 3, isParent: false, currency: 'EGP', isActive: true },
  { id: 'acc-6204', code: '6204', nameAr: 'كهرباء ومياه وغاز', nameEn: 'Utilities', type: 'EXPENSE', nature: 'DEBIT', parentId: 'acc-62', level: 3, isParent: false, currency: 'EGP', isActive: true },
  { id: 'acc-6205', code: '6205', nameAr: 'اتصالات وإنترنت', nameEn: 'Telecommunications & Internet', type: 'EXPENSE', nature: 'DEBIT', parentId: 'acc-62', level: 3, isParent: false, currency: 'EGP', isActive: true },
  { id: 'acc-6206', code: '6206', nameAr: 'صيانة وإصلاح', nameEn: 'Repairs & Maintenance', type: 'EXPENSE', nature: 'DEBIT', parentId: 'acc-62', level: 3, isParent: false, currency: 'EGP', isActive: true },
  { id: 'acc-6207', code: '6207', nameAr: 'أدوات مكتبية ومطبوعات', nameEn: 'Stationery & Printing', type: 'EXPENSE', nature: 'DEBIT', parentId: 'acc-62', level: 3, isParent: false, currency: 'EGP', isActive: true },
  { id: 'acc-6208', code: '6208', nameAr: 'رسوم حكومية وتراخيص', nameEn: 'Government Fees & Licenses', type: 'EXPENSE', nature: 'DEBIT', parentId: 'acc-62', level: 3, isParent: false, currency: 'EGP', isActive: true },
  { id: 'acc-6209', code: '6209', nameAr: 'أتعاب مهنية واستشارات محاسبية وقانونية', nameEn: 'Professional & Audit Fees', type: 'EXPENSE', nature: 'DEBIT', parentId: 'acc-62', level: 3, isParent: false, currency: 'EGP', isActive: true },
  { id: 'acc-6210', code: '6210', nameAr: 'ضيافة وانتقالات', nameEn: 'Hospitality & Travel', type: 'EXPENSE', nature: 'DEBIT', parentId: 'acc-62', level: 3, isParent: false, currency: 'EGP', isActive: true },
  { id: 'acc-6211', code: '6211', nameAr: 'مصروفات سيارات ووقود', nameEn: 'Vehicles & Fuel Expense', type: 'EXPENSE', nature: 'DEBIT', parentId: 'acc-62', level: 3, isParent: false, currency: 'EGP', isActive: true },
  { id: 'acc-6212', code: '6212', nameAr: 'إهلاك الأصول الثابتة', nameEn: 'Depreciation Expense', type: 'EXPENSE', nature: 'DEBIT', parentId: 'acc-62', level: 3, isParent: false, currency: 'EGP', isActive: true },
  { id: 'acc-6213', code: '6213', nameAr: 'مصروفات عمومية متنوعة', nameEn: 'Miscellaneous G&A Expenses', type: 'EXPENSE', nature: 'DEBIT', parentId: 'acc-62', level: 3, isParent: false, currency: 'EGP', isActive: true },

  { id: 'acc-63', code: '63', nameAr: 'مصروفات تمويلية وبنكية', nameEn: 'Financial & Banking Expenses', type: 'EXPENSE', nature: 'DEBIT', parentId: 'acc-6', level: 2, isParent: true, currency: 'EGP', isActive: true },
  { id: 'acc-6301', code: '6301', nameAr: 'فوائد وعمولات بنكية', nameEn: 'Bank Charges & Interest', type: 'EXPENSE', nature: 'DEBIT', parentId: 'acc-63', level: 3, isParent: false, currency: 'EGP', isActive: true },
  { id: 'acc-6302', code: '6302', nameAr: 'مصاريف خطابات الضمان والاعتمادات المستندية', nameEn: 'LC & LG Banking Fees', type: 'EXPENSE', nature: 'DEBIT', parentId: 'acc-63', level: 3, isParent: false, currency: 'EGP', isActive: true },
  { id: 'acc-6303', code: '6303', nameAr: 'خسائر فروق عملة محققة', nameEn: 'Realized FX Loss', type: 'EXPENSE', nature: 'DEBIT', parentId: 'acc-63', level: 3, isParent: false, currency: 'EGP', isActive: true, systemKey: 'FX_LOSS_REALIZED' },
  { id: 'acc-6304', code: '6304', nameAr: 'خسائر فروق تقييم عملة غير محققة', nameEn: 'Unrealized FX Revaluation Loss', type: 'EXPENSE', nature: 'DEBIT', parentId: 'acc-63', level: 3, isParent: false, currency: 'EGP', isActive: true, systemKey: 'FX_LOSS_UNREALIZED' },

  { id: 'acc-64', code: '64', nameAr: 'مصروفات استيراد غير محمّلة على المخزون', nameEn: 'Non-Capitalized Import Expenses', type: 'EXPENSE', nature: 'DEBIT', parentId: 'acc-6', level: 2, isParent: true, currency: 'EGP', isActive: true },
  { id: 'acc-6401', code: '6401', nameAr: 'غرامات أرضيات وتأخير حاويات', nameEn: 'Demurrage & Detention Penalties', type: 'EXPENSE', nature: 'DEBIT', parentId: 'acc-64', level: 3, isParent: false, currency: 'EGP', isActive: true, systemKey: 'DEMURRAGE_EXPENSE' },
  { id: 'acc-6402', code: '6402', nameAr: 'تالف وفاقد شحنات استيراد', nameEn: 'Import Shipment Damage & Loss', type: 'EXPENSE', nature: 'DEBIT', parentId: 'acc-64', level: 3, isParent: false, currency: 'EGP', isActive: true },
];
