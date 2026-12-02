# MG Accounting — إم جي أكاونتنج
**نظام محاسبي متكامل (ERP) لاستيراد وتجارة المعدات الثقيلة والخفيفة وقطع الغيار والكاوتش (الإطارات)**

---

## 1) الهوية والمعرفات التقنية
- **اسم البرنامج**: `MG Accounting` (إم جي أكاونتنج)
- **معرّف التطبيق (App ID)**: `com.mg.accounting`
- **اسم الحزمة**: `mg-accounting`
- **مسار التسطيب الافتراضي على ويندوز**: `C:\MG-Accounting` (خارج `Program Files` لضمان صلاحية القراءة والكتابة الكاملة لفولدر البيانات `data/`).
- **اسم ملف التسطيب الناتج**: `MG-Accounting-Setup-1.0.0.exe` بالإضافة إلى النسخة المحمولة `MG-Accounting-Portable-1.0.0.exe`.

---

## 2) هيكل تخزين البيانات والمرفقات والنسخ الاحتياطية
يحفظ البرنامج بيانات كل منشأة في فولدر مستقل تماماً بجانب ملف التشغيل داخل فولدر التسطيب:
```text
C:\MG-Accounting\
├── MG Accounting.exe
└── data\
    ├── app-settings.json
    └── companies\
        └── <اسم-المنشأة>\
            ├── accounting.db          (قاعدة البيانات الحقيقية SQLite بوضع WAL)
            ├── attachments\           (المرفقات والفواتير المصورة وبوالص الشحن مقسمة بالسنة والشهر YYYY/MM)
            └── backups\               (النسخ الاحتياطية اليومية التلقائية واليدوية)
```

---

## 3) خطوات بناء ملف التسطيب (`.exe`) على جهاز ويندوز
1. **تثبيت Node.js**: ثبّت الإصدار `Node.js 20 LTS` أو أحدث من الموقع الرسمي.
2. **تثبيت الحزم**: افتح موجه الأوامر (`CMD` أو `PowerShell`) داخل مجلد المشروع ونفّذ:
   ```bash
   npm install
   ```
3. **تشغيل النسخة التطويرية**:
   ```bash
   npm run dev
   ```
4. **بناء الواجهة وتغليف ملف التسطيب `.exe`**:
   ```bash
   npm run build
   npx electron-builder --config electron-builder.json --win
   ```
   ستجد ملف التسطيب `MG-Accounting-Setup-1.0.0.exe` والنسخة المحمولة داخل مجلد `release/`.

---

## 4) حل المشاكل الشائعة على ويندوز
- **إعادة بناء مكتبة `better-sqlite3` لتتوافق مع نواة Electron**:
  إذا ظهر خطأ `NODE_MODULE_VERSION mismatch` عند تشغيل Electron، نفّذ الأمر:
  ```bash
  npx @electron/rebuild -f -w better-sqlite3
  ```
- **تحذير Windows SmartScreen عند تشغيل ملف التسطيب لأول مرة**:
  نظراً لعدم وجود شهادة توقيع رقمي مدفوعة (Code Signing Certificate)، قد يعرض ويندوز نافذة *"Windows protected your PC"*. اضغط على **More info (مزيد من المعلومات)** ثم **Run anyway (تشغيل على أي حال)**.
- **التحديث وإعادة التسطيب**:
  مثبّت `NSIS` مضبوط بخاصية `deleteAppDataOnUninstall: false`، وبالتالي فإن تثبيت إصدار أحدث فوق النسخة القديمة في `C:\MG-Accounting` يحافظ تلقائياً على مجلد `data/` بالكامل ويشغّل هجرات قاعدة البيانات (`Migrations`) دون فقد أي قيد أو مرفق.
