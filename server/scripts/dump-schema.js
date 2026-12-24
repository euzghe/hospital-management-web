// Çalışan veritabanının güncel şemasını (sadece tablo yapıları, veri yok) ../schema.sql dosyasına yazar.
// Kullanım (server klasöründen):  node scripts/dump-schema.js
// Şema değiştiğinde (yeni migration vb.) tekrar çalıştırıp schema.sql'i commit'leyin.
import { writeFile } from 'node:fs/promises';
import pool from '../db.js';

try {
    const [tables] = await pool.query(
        "SELECT TABLE_NAME AS name FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE() AND TABLE_TYPE = 'BASE TABLE' ORDER BY TABLE_NAME"
    );
    const parts = [
        '-- Hospital Management System: veritabanı şeması (veri içermez).',
        '-- Bu dosya server/scripts/dump-schema.js ile üretilir; elle düzenlemeyin.',
        '-- Kurulum: CREATE DATABASE seng429_db; USE seng429_db; sonra bu dosyayı çalıştırın.',
        '',
        'SET FOREIGN_KEY_CHECKS = 0;',
        '',
    ];
    for (const { name } of tables) {
        const [[row]] = await pool.query(`SHOW CREATE TABLE \`${name}\``);
        // AUTO_INCREMENT sayacı yerel veriye ait; şemaya girmemeli.
        const ddl = row['Create Table'].replace(/ AUTO_INCREMENT=\d+/, '');
        parts.push(`DROP TABLE IF EXISTS \`${name}\`;`, `${ddl};`, '');
    }
    parts.push('SET FOREIGN_KEY_CHECKS = 1;', '');
    await writeFile(new URL('../../schema.sql', import.meta.url), parts.join('\n'));
    console.log(`✅ schema.sql yazıldı: ${tables.length} tablo (${tables.map(t => t.name).join(', ')})`);
} catch (error) {
    console.error('❌ Şema alınamadı:', error.message);
    process.exitCode = 1;
} finally {
    await pool.end();
}
