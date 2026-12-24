import express from 'express';
// Controller'ı import ediyoruz
import { registerUser, loginUser } from '../controllers/authController.js';
import { ensureCanRegisterRole } from '../middleware/authMiddleware.js';

const router = express.Router();

// --- KULLANICI KAYIT (Register) ---
// Hasta kaydı herkese açık; doktor/admin kaydı sadece admin token'ı ile
router.post('/register', ensureCanRegisterRole, registerUser);

// --- KULLANICI GİRİŞ (Login) ---
router.post('/login', loginUser);

export default router;