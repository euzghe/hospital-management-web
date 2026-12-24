import jwt from 'jsonwebtoken';
import 'dotenv/config';

const jwtSecret = process.env.JWT_SECRET;

// 🔐 1. KİMLİK DOĞRULAMA (TOKEN KONTROLÜ)
const ensureAuthenticated = (req, res, next) => {
    if (!jwtSecret) {
        console.error('JWT_SECRET ortam değişkeni yüklü değil!');
        return res.status(500).send('Sunucu yapılandırma hatası.');
    }

    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).send('Erişim reddedildi: Token bulunamadı.');
    }

    const token = authHeader.split(' ')[1];

    try {
        const decoded = jwt.verify(token, jwtSecret);
        // Token içindeki bilgileri (id ve role) request nesnesine ekliyoruz
        req.user = {
            id: decoded.id,
            role: decoded.role
        };
        next();
    } catch (error) {
        console.error('JWT doğrulama hatası:', error);
        return res.status(401).send('Geçersiz veya süresi dolmuş token.');
    }
};

// 👨‍💼 2. ADMIN YETKİ KONTROLÜ (Zincirleme Middleware)
const ensureAdmin = [
    ensureAuthenticated,
    (req, res, next) => {
        if (req.user.role !== 'admin') {
            return res.status(403).send('Yalnızca Admin bu kaynağa erişebilir.');
        }
        next();
    }
];

// 👨‍⚕️ 3. DOKTOR YETKİ KONTROLÜ (Zincirleme Middleware)
const ensureDoctor = [
    ensureAuthenticated,
    (req, res, next) => {
        if (req.user.role !== 'doctor') {
            return res.status(403).send('Yalnızca Doktor bu kaynağa erişebilir.');
        }
        next();
    }
];

// 🩺 4. SAĞLIK PERSONELİ KONTROLÜ (Doktor veya Admin)
// Hasta kayıtlarını (TC ile arama, tıbbi geçmiş) sadece personel görebilir.
// Sağlık verisi KVKK'ya göre özel nitelikli kişisel veridir.
const ensureStaff = [
    ensureAuthenticated,
    (req, res, next) => {
        if (req.user.role !== 'doctor' && req.user.role !== 'admin') {
            return res.status(403).send('Hasta kayıtlarına sadece doktor ve admin erişebilir.');
        }
        next();
    }
];

// 📝 5. KAYIT YETKİSİ
// Herkes kendini HASTA olarak kaydedebilir. Doktor veya admin hesabını sadece bir admin açabilir.
// Rol istemciden gelir; ona güvenmek, herkesin kendini admin yapabilmesi demektir.
const ALLOWED_ROLES = ['patient', 'doctor', 'admin'];

const ensureCanRegisterRole = (req, res, next) => {
    const role = req.body.role || 'patient';
    if (!ALLOWED_ROLES.includes(role)) {
        return res.status(400).send('Geçersiz rol.');
    }
    req.body.role = role;
    if (role === 'patient') {
        return next();
    }
    // Doktor/admin kaydı: önce token, sonra admin kontrolü
    ensureAuthenticated(req, res, () => {
        if (req.user.role !== 'admin') {
            return res.status(403).send('Doktor veya admin hesabını sadece admin oluşturabilir.');
        }
        next();
    });
};

// 📦 6. TEK BİR EXPORT BLOĞU
export {
    ensureAuthenticated,
    ensureAdmin,
    ensureDoctor,
    ensureStaff,
    ensureCanRegisterRole
};