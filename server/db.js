import mysql from 'mysql2/promise';
import 'dotenv/config';

// Bağlantı bilgileri server/.env dosyasından okunur (bkz. server/.env.example).
// Şifre koda yazılmaz: .env git'e eklenmez.
if (!process.env.DB_PASSWORD) {
    throw new Error("DB_PASSWORD tanımlı değil! server/.env.example dosyasını server/.env olarak kopyalayıp doldurun.");
}

const dbConfig = {
    host: process.env.DB_HOST || 'localhost',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME || 'seng429_db',
};

const pool = mysql.createPool(dbConfig);

// Bağlantıyı test etme fonksiyonu
async function testConnection() {
    try {
        await pool.getConnection();
        console.log('✅ MySQL Veritabanına Başarıyla Bağlanıldı!');
        // Eğer veritabanı (seng429_db) yoksa, bu aşamada oluşturabilirsiniz.

    } catch (error) {
        console.error('❌ MySQL Bağlantı Hatası:', error.message);
        // Hata durumunda Node.js uygulamasının sonlanması genellikle tercih edilir
        process.exit(1);
    }
}

testConnection();

export default pool;