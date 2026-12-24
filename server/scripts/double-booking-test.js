// Eşzamanlılık testi: aynı doktorun aynı saatine 20 hasta AYNI ANDA randevu almaya çalışır.
// Beklenen: tam olarak 1 randevu oluşur, diğer 19 istek 409 (çakışma) alır.
//
// Kullanım (sunucu çalışırken, server klasöründen):  node scripts/double-booking-test.js
// Test kendi oluşturduğu hastaları ve randevuları sonunda siler.
import pool from '../db.js';

const API = process.env.API || 'http://localhost:5001/api';
const PARALLEL = 20;
const TIME = '16:30';
const stamp = Date.now();

// 1) Test için bir doktor ve ileri bir hafta içi gün seç
const [[doctor]] = await pool.execute(
    'SELECT id, first_name, last_name FROM doctors ORDER BY leave_dates IS NULL DESC, id LIMIT 1'
);
const day = new Date();
day.setDate(day.getDate() + 60);
while (day.getDay() === 0 || day.getDay() === 6) day.setDate(day.getDate() + 1);
const date = day.toISOString().split('T')[0];
console.log(`Doktor: ${doctor.first_name} ${doctor.last_name} (id ${doctor.id}), ${date} saat ${TIME}`);

// 2) 20 ayrı test hastası oluştur ve giriş yap
const emails = Array.from({ length: PARALLEL }, (_, i) => `yaris-testi-${stamp}-${i}@test.com`);
const tokens = [];
for (const email of emails) {
    await fetch(`${API}/auth/register`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password: 'Test1234!', role: 'patient', first_name: 'Yarış', last_name: 'Testi' }),
    });
    const login = await fetch(`${API}/auth/login`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password: 'Test1234!' }),
    });
    tokens.push((await login.json()).token);
}

// 3) Hepsi aynı anda aynı saate randevu istesin
const results = await Promise.all(tokens.map((token) =>
    fetch(`${API}/appointments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ doctorId: doctor.id, appointmentDate: date, time: TIME, reason: 'Yarış testi', appointmentType: 'Muayene' }),
    }).then((r) => r.status)
));

const created = results.filter((s) => s === 201).length;
const conflicts = results.filter((s) => s === 409).length;
const [[{ count }]] = await pool.execute(
    "SELECT COUNT(*) AS count FROM appointments WHERE doctor_id = ? AND DATE(appointment_date) = ? AND time = ? AND status = 'scheduled'",
    [doctor.id, date, TIME]
);

console.log(`\n${PARALLEL} eşzamanlı istek → ${created} başarılı (201), ${conflicts} çakışma (409), diğer: ${PARALLEL - created - conflicts}`);
console.log(`Veritabanında o saatteki aktif randevu sayısı: ${count}`);
console.log(Number(count) === 1 ? '✅ Çift randevu yok' : `❌ ÇİFT RANDEVU: aynı saate ${count} randevu yazıldı!`);

// 4) Temizlik: test hastalarını sil (randevuları da ON DELETE CASCADE ile silinir)
await pool.query('DELETE FROM users WHERE email IN (?)', [emails]);
await pool.end();
process.exit(Number(count) === 1 ? 0 : 1);
