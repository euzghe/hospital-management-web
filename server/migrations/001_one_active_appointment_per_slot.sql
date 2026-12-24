-- Aynı doktorun aynı gün ve saatte en fazla BİR aktif (scheduled) randevusu olabilir.
--
-- Uygulamadaki "bu saat dolu mu?" kontrolü, aynı anda gelen iki isteği durduramaz:
-- ikisi de kontrolden "boş" görerek geçer ve iki randevu yazılır (race condition).
-- Kuralı veritabanına koyarsak, eşzamanlı isteklerden sadece biri kaydedilebilir.
--
-- MySQL'de koşullu benzersiz indeks (UNIQUE ... WHERE status = 'scheduled') yok. Onun yerine
-- sadece aktif randevularda dolu, iptal/tamamlanmış randevularda NULL olan bir sütun üretip
-- ona UNIQUE koyuyoruz. UNIQUE indeks birden fazla NULL'a izin verdiği için iptal edilen
-- bir saat tekrar alınabilir.
--
-- Sütun VIRTUAL (sanal): değer saklanmaz, okunurken hesaplanır ve indekslenir.
-- STORED kullanılamaz: doctor_id/patient_id yabancı anahtarlarında ON DELETE CASCADE var ve MySQL,
-- cascade'li yabancı anahtarın temel sütunlarından STORED bir sütun üretilmesine izin vermiyor
-- ("Cannot add foreign key constraint" hatası).
--
-- Çalıştırmadan önce mevcut çakışmaları kontrol edin (sonuç boş olmalı):
--   SELECT doctor_id, DATE(appointment_date) AS gun, time, COUNT(*) AS adet
--   FROM appointments WHERE status = 'scheduled'
--   GROUP BY doctor_id, DATE(appointment_date), time HAVING COUNT(*) > 1;

ALTER TABLE appointments
  ADD COLUMN active_slot VARCHAR(40)
    GENERATED ALWAYS AS (
      IF(status = 'scheduled', CONCAT(doctor_id, '|', DATE(appointment_date), '|', time), NULL)
    ) VIRTUAL,
  ADD UNIQUE KEY uniq_active_slot (active_slot);
