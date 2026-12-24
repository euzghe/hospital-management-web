// server/routes/patientRoutes.js
import express from 'express';
// 1. Kullanacağınız TÜM controller fonksiyonlarını buraya ekleyin
import {
    searchPatientByTc,
    getPatientAppointmentsByTc,
    updatePatientProfile, // Bunu eklemeyi unutmayın
    getPatientProfile,    // Eğer profil çekme rotası da buradaysa ekleyin
    getPatientByIdForStaff,
    getPatientHistoryByIdForStaff
} from '../controllers/patientController.js';

// 2. Middleware ismini kontrol edin.
// Eğer dosyanızda adı 'ensureAuthenticated' ise aşağıda da onu kullanmalısınız.
import { ensureAuthenticated, ensureStaff } from '../middleware/authMiddleware.js';

const router = express.Router();

// 3. HATA DÜZELTME: 'authenticateToken' yerine 'ensureAuthenticated' kullanın
// (ya da middleware dosyanızdaki gerçek isim hangisiyse)
router.put('/profile/update', ensureAuthenticated, updatePatientProfile);

// Diğer rotalar
// TC ile hasta arama ve tıbbi geçmiş: sadece doktor ve admin (hasta başkasının kaydını göremez)
router.get('/search', ensureStaff, searchPatientByTc);
router.get('/history/:tcNo', ensureStaff, getPatientAppointmentsByTc);
router.get('/profile', ensureAuthenticated, getPatientProfile);
// Hasta id'si ile (randevudaki patient_id): sadece doktor ve admin. Sadece rakam kabul eder, /profile ile çakışmaz.
router.get('/:id(\\d+)', ensureStaff, getPatientByIdForStaff);
router.get('/:id(\\d+)/history', ensureStaff, getPatientHistoryByIdForStaff);
export default router;