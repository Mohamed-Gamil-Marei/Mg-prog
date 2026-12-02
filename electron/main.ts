/**
 * MG Accounting — إم جي أكاونتنج
 * Electron Main Process + SQLite (better-sqlite3) & Single Instance Lock
 * يحفظ جميع قواعد البيانات والمرفقات والنسخ الاحتياطية في فولدر التسطيب:
 * data/companies/<اسم-المنشأة>/accounting.db
 * data/companies/<اسم-المنشأة>/attachments/YYYY/MM/
 * data/companies/<اسم-المنشأة>/backups/
 */

import fs from 'fs';
import path from 'path';

export interface DesktopStoragePaths {
  rootDataDir: string;
  appSettingsFile: string;
  companyDir: string;
  sqliteDbFile: string;
  attachmentsDir: string;
  backupsDir: string;
}

export function resolveMGAccountingCompanyPaths(baseExeDir: string, companySlug: string): DesktopStoragePaths {
  const rootDataDir = path.join(baseExeDir, 'data');
  const appSettingsFile = path.join(rootDataDir, 'app-settings.json');
  const companyDir = path.join(rootDataDir, 'companies', companySlug);
  const sqliteDbFile = path.join(companyDir, 'accounting.db');
  const attachmentsDir = path.join(companyDir, 'attachments');
  const backupsDir = path.join(companyDir, 'backups');

  for (const dir of [rootDataDir, companyDir, attachmentsDir, backupsDir]) {
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  }

  return {
    rootDataDir,
    appSettingsFile,
    companyDir,
    sqliteDbFile,
    attachmentsDir,
    backupsDir,
  };
}

export const SQLITE_MIGRATIONS_V1_V2 = [
  {
    version: 1,
    description: 'إنشاء الجداول المحاسبية الأساسية وشجرة الحسابات والقيود والمخزون والشحنات',
    sql: `
      PRAGMA journal_mode = WAL;
      PRAGMA foreign_keys = ON;

      CREATE TABLE IF NOT EXISTS companyMeta (
        id TEXT PRIMARY KEY,
        slug TEXT NOT NULL,
        payloadJson TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS accounts (
        id TEXT PRIMARY KEY,
        code TEXT UNIQUE NOT NULL,
        parentId TEXT,
        type TEXT NOT NULL,
        systemKey TEXT,
        payloadJson TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_accounts_code ON accounts(code);

      CREATE TABLE IF NOT EXISTS journalEntries (
        id TEXT PRIMARY KEY,
        entryNumber TEXT UNIQUE NOT NULL,
        date TEXT NOT NULL,
        sourceType TEXT NOT NULL,
        status TEXT NOT NULL,
        payloadJson TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_je_date ON journalEntries(date);

      CREATE TABLE IF NOT EXISTS items (
        id TEXT PRIMARY KEY,
        code TEXT UNIQUE NOT NULL,
        category TEXT NOT NULL,
        partNumberOem TEXT,
        tireSize TEXT,
        hsCode TEXT,
        payloadJson TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS equipmentUnits (
        id TEXT PRIMARY KEY,
        itemId TEXT NOT NULL,
        serialNumber TEXT UNIQUE NOT NULL,
        chassisNumber TEXT NOT NULL,
        status TEXT NOT NULL,
        warehouseId TEXT NOT NULL,
        payloadJson TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS importShipments (
        id TEXT PRIMARY KEY,
        shipmentNumber TEXT UNIQUE NOT NULL,
        supplierId TEXT NOT NULL,
        blNumber TEXT NOT NULL,
        status TEXT NOT NULL,
        payloadJson TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS invoices (
        id TEXT PRIMARY KEY,
        invoiceNumber TEXT UNIQUE NOT NULL,
        type TEXT NOT NULL,
        date TEXT NOT NULL,
        partyId TEXT NOT NULL,
        status TEXT NOT NULL,
        payloadJson TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS auditLogs (
        id TEXT PRIMARY KEY,
        timestamp TEXT NOT NULL,
        action TEXT NOT NULL,
        entityType TEXT NOT NULL,
        payloadJson TEXT NOT NULL
      );
    `,
  },
  {
    version: 2,
    description: 'إضافة جداول المرفقات (SHA-256) وسجل دفعات الاستيراد (Import Batches)',
    sql: `
      CREATE TABLE IF NOT EXISTS attachments (
        id TEXT PRIMARY KEY,
        entityType TEXT NOT NULL,
        entityId TEXT NOT NULL,
        sha256Hash TEXT NOT NULL,
        filePath TEXT NOT NULL,
        payloadJson TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_att_entity ON attachments(entityType, entityId);
      CREATE INDEX IF NOT EXISTS idx_att_hash ON attachments(sha256Hash);

      CREATE TABLE IF NOT EXISTS importBatches (
        id TEXT PRIMARY KEY,
        batchNumber TEXT UNIQUE NOT NULL,
        entityType TEXT NOT NULL,
        status TEXT NOT NULL,
        payloadJson TEXT NOT NULL
      );
    `,
  },
];
