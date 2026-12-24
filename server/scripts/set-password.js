// Yerel geliştirme aracı: bir kullanıcının şifresini sıfırlar (örn. unutulan admin şifresi).
// Kullanım (server klasöründen):  node scripts/set-password.js <email> <yeni-şifre>
// Sadece kendi bilgisayarındaki veritabanında çalışır; .env'deki bağlantı bilgilerini kullanır.
import bcrypt from 'bcrypt';
import pool from '../db.js';

const [email, newPassword] = process.argv.slice(2);
if (!email || !newPassword) {
    console.error('Kullanım: node scripts/set-password.js <email> <yeni-şifre>');
    process.exit(1);
}

const hash = await bcrypt.hash(newPassword, 10);
const [result] = await pool.execute('UPDATE users SET password_hash = ? WHERE email = ?', [hash, email]);
if (result.affectedRows === 0) {
    console.error(`❌ ${email} adında bir kullanıcı bulunamadı.`);
    const [admins] = await pool.execute("SELECT email FROM users WHERE role = 'admin'");
    console.error('Mevcut admin hesapları:', admins.map(a => a.email).join(', ') || '(yok)');
} else {
    console.log(`✅ ${email} kullanıcısının şifresi güncellendi.`);
}
await pool.end();
