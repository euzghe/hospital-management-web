// Boş bir veritabanında ilk admin hesabını oluşturur (kayıt formu admin oluşturamaz, sadece admin oluşturabilir).
// Kullanım (server klasöründen):  node scripts/create-admin.js <email> <şifre>
import bcrypt from 'bcrypt';
import pool from '../db.js';

const [email, password] = process.argv.slice(2);
if (!email || !password) {
    console.error('Kullanım: node scripts/create-admin.js <email> <şifre>');
    process.exit(1);
}
if (password.length < 8) {
    console.error('❌ Şifre en az 8 karakter olmalı.');
    process.exit(1);
}

try {
    const hash = await bcrypt.hash(password, 10);
    await pool.execute("INSERT INTO users (email, password_hash, role) VALUES (?, ?, 'admin')", [email, hash]);
    console.log(`✅ Admin oluşturuldu: ${email}`);
} catch (error) {
    if (error.code === 'ER_DUP_ENTRY') console.error(`❌ ${email} zaten kayıtlı. Şifre sıfırlamak için: node scripts/set-password.js`);
    else console.error('❌ Admin oluşturulamadı:', error.message);
    process.exitCode = 1;
} finally {
    await pool.end();
}
