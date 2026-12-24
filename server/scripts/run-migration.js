// Bir SQL migration dosyasını .env'deki veritabanında çalıştırır.
// Kullanım (server klasöründen):  node scripts/run-migration.js migrations/001_one_active_appointment_per_slot.sql
import { readFile } from 'node:fs/promises';
import pool from '../db.js';

const file = process.argv[2];
if (!file) {
    console.error('Kullanım: node scripts/run-migration.js <dosya.sql>');
    process.exit(1);
}
const sql = await readFile(file, 'utf8');
try {
    await pool.query(sql);
    console.log(`✅ Uygulandı: ${file}`);
} catch (error) {
    console.error(`❌ ${file} uygulanamadı: ${error.message}`);
    process.exitCode = 1;
} finally {
    await pool.end();
}
