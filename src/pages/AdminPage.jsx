// src/pages/AdminPage.jsx (NİHAİ VE TAM HALİ - Modal Detay ve Sarı Buton)
import axios from 'axios';
import { useState, useEffect, useMemo } from "react";
import "../styles/layout.css";
import "../styles/leave.css";
import "../styles/admin.css";

// --- Küçük yardımcılar (admin ekranları) ---
const initialsOf = (first, last) => `${first?.[0] ?? ''}${last?.[0] ?? ''}`.toLocaleUpperCase('tr-TR') || 'Dr';
const PATHS = {
    users: <><circle cx="9" cy="8" r="4" /><path d="M2 21a7 7 0 0 1 14 0" /><path d="M16 4a4 4 0 0 1 0 8M22 21a7 7 0 0 0-5-6.7" /></>,
    doctor: <><path d="M6 3v6a6 6 0 0 0 12 0V3" /><path d="M12 15v2a4 4 0 0 0 8 0v-3" /><circle cx="20" cy="12" r="2" /></>,
    patient: <><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></>,
    clinic: <><path d="M3 21h18M5 21V7l7-4 7 4v14" /><path d="M10 12h4M12 10v4" /></>,
    search: <><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></>,
    mail: <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m3 7 9 6 9-6" /></>,
    plus: <path d="M12 5v14M5 12h14" />,
    calendar: <><rect x="3" y="4" width="18" height="18" rx="2" /><path d="M16 2v4M8 2v4M3 10h18" /></>,
    chart: <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />,
};
const Icon = ({ name, size = 18 }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{PATHS[name]}</svg>
);

import {
    BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer
} from 'recharts';
import api, {
      getAppointmentsBySpecialization,
      getAllUsers,
      deleteUser,
      register,
      updateDoctor,
      getSpecializations,
      getGeneralReports,
      getAppointmentStats,
      initializeAuthToken,
      getDoctorsBySpecialization,
      getDoctorPerformance

} from "../services/api";

export default function AdminPage({ user, onLogout }) {
    const [activeSection, setActiveSection] = useState("overview");
const [statsData, setStatsData] = useState([]); // Grafik verileri
const [period, setPeriod] = useState('month');  // 'day', 'week', 'month'
    // --- USERS & LOADING STATE'LERİ ---
    const [allUsers, setAllUsers] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
const [specializationData, setSpecializationData] = useState([]);
const [doctorData, setDoctorData] = useState([]);
const [selectedSpec, setSelectedSpec] = useState(null);
const [selectedLog, setSelectedLog] = useState(null); // Tıklanan logu tutacak
const [performanceData, setPerformanceData] = useState([]);
const [perfSort, setPerfSort] = useState({ key: "score", dir: "desc" });
const [selectedDoctorDetails, setSelectedDoctorDetails] = useState(null);
// AdminPage.jsx içinde yeni bir state ve useEffect ekle
const [leaveRequests, setLeaveRequests] = useState([]);
const [leaveTab, setLeaveTab] = useState("pending"); // "pending", "approved", "rejected"
const filteredRequests = leaveRequests.filter(req =>
    req.status.toString().toLowerCase() === leaveTab.toLowerCase()
);

const fetchLeaveRequests = async () => {
    try {
        const res = await api.get('/admin/leave-requests');
        setLeaveRequests(res.data);
    } catch (err) {
        console.error("İzin verileri çekilemedi:", err);
        // Hatanın nedenini alert ile ekrana bas ki ne olduğunu anlayalım
        alert("Sunucu Hatası (500): " + (err.response?.data?.error || "Backend kodunu kontrol edin."));
    }
};

const handleApproveLeave = async (requestId, doctorId, startDate) => {
    try {
        await api.post('/admin/approve-leave', {
            requestId, // Talebin kendi ID'si
            doctorId,  // Doktorun ID'si
            startDate  // İzin günü
        });
        alert("İzin başarıyla onaylandı!");
        fetchLeaveRequests(); // İzin listesini yeniler (Böylece onaylananlara geçer)
        fetchUsers();         // Doktor detayındaki rozeti güncellemek için
    } catch (err) {
        alert("Hata oluştu.");
    }
};

const handleRejectLeave = async (requestId) => {
    if (!window.confirm("Bu izin talebini reddetmek istediğinize emin misiniz?")) return;
    try {
        // 'api' servisini kullanmak daha güvenlidir
        await api.post('/admin/reject-leave', { requestId });
        alert("İzin talebi reddedildi.");
        fetchLeaveRequests(); // Listeyi yeniler
    } catch (err) {
        console.error("Reddetme hatası:", err);
        alert(err.response?.data?.message || "Reddetme işlemi sırasında bir hata oluştu.");
    }
};
    // --- CANLI VERİ STATE'LERİ ---
    const [specializations, setSpecializations] = useState([]);
    const [reports, setReports] = useState(null);

    // POLİKLİNİK DETAY MODALI STATE'LERİ
    const [showClinicDetailModal, setShowClinicDetailModal] = useState(false);
    const [selectedClinicDetail, setSelectedClinicDetail] = useState(null); // Modalda gösterilecek klinik objesi


    // YENİ KULLANICI EKLEME İÇİN TEK BİR FORM KULLANIYORUZ
    const [registerForm, setRegisterForm] = useState({
        username: '',
        email: '',
        password: '',
        firstName: '',
        lastName: '',
        role: 'doctor',
         specializationId: '',
        title: 'Dr.'
    });
    const [registerMessage, setRegisterMessage] = useState(null);

    // --- DÜZENLEME STATE'LERİ ---
    const [editingDoctor, setEditingDoctor] = useState(null);
    const [showEditModal, setShowEditModal] = useState(false);
    const [editMessage, setEditMessage] = useState(null);


    // ARAMA
    const [doctorSearch, setDoctorSearch] = useState("");
    const [patientSearch, setPatientSearch] = useState("");
    const [patientFilter, setPatientFilter] = useState("all");

    // Ünvan seçenekleri
    const titleOptions = ['Dr.', 'Doç. Dr.', 'Prof. Dr.', 'Op. Dr.'];


    /* ================= DATA ANALYSIS ================= */

    // Poliklinik ve doktor verilerini hazırlayan useMemo
    const clinicData = useMemo(() => {
        // 1. Doktor sayısını sayan bir map oluştur
        const doctorCountMap = allUsers
            .filter(u => u.role === 'doctor')
            .reduce((acc, doctor) => {
                const spec = doctor.specialization;
                if (spec) {
                    acc[spec] = (acc[spec] || 0) + 1;
                }
                return acc;
            }, {});

        // 2. Poliklinik adlarını ve doktor sayılarını birleştir
        return specializations.map(specName => ({
            name: specName, // Poliklinik adı
            doctorCount: doctorCountMap[specName] || 0,
            doctors: allUsers.filter(u => u.role === 'doctor' && u.specialization === specName)
        }));
    }, [specializations, allUsers]);


    /* ================= FETCH DATA ================= */

    // --- KULLANICI LİSTESİNİ ÇEKME FONKSİYONU ---
    const fetchUsers = async () => {
        try {
            setLoading(true);
            const response = await getAllUsers();
            setAllUsers(response.data);
            setError(null);
        } catch (err) {
            setError('Kullanıcı listesi çekilemedi: ' + (err.response?.data || 'Sunucu hatası.'));
            setAllUsers([]);
        } finally {
            setLoading(false);
        }
    };
// handleSpecializationClick fonksiyonu
const handleSpecializationClick = (data) => {
    const spec = data?.department;

    if (!spec) return;

    setSelectedSpec(spec);

    getDoctorsBySpecialization(spec)
        .then(res => {
            setDoctorData(res.data || []);
        })
        .catch(err => {
            console.error("Doktor verisi çekilemedi:", err);
            setDoctorData([]);
        });
};







    // --- POLİKLİNİKLERİ ÇEKME FONKSİYONU ---
    const fetchSpecializations = async () => {
        try {
            const response = await getSpecializations();
            setSpecializations(Array.isArray(response.data) ? response.data : []);
        } catch (error) {
            console.error("Poliklinik çekme hatası:", error);
        }
    };

  const fetchReports = async () => {
      try {
          setLoading(true);
          initializeAuthToken();

          // Backend'e seçilen periyodu (day/week/month) gönderiyoruz
          const [reportsRes, statsRes] = await Promise.all([
              getGeneralReports(),
              getAppointmentStats(period) // 'period' state'i buradan API'ye gider
          ]);

          const sortedData = (statsRes.data || []).sort((a, b) => b.count - a.count);

          setReports(reportsRes.data);
          setStatsData(sortedData);
      } catch (error) {
          console.error("Rapor hatası:", error);
          setStatsData([]);
      } finally {
          setLoading(false);
      }
  };


    // --- useEffect: Veri Çekme ---
    useEffect(() => {
        fetchUsers();
        fetchSpecializations();
    }, []);

    useEffect(() => {
        if (activeSection === "reports") {
            fetchReports(); //
        }
        setShowClinicDetailModal(false);
    }, [activeSection, period]); //

useEffect(() => {
    if (activeSection === "performance") {
        getDoctorPerformance()
            .then(res => {
                console.log("📊 Performans verisi:", res.data);
                setPerformanceData(res.data);
            })
            .catch(err => {
                console.error("Performans verisi alınamadı:", err);
                setPerformanceData([]);
            });
    }
}, [activeSection]);


    /* ================= DATA FILTERING ================= */

    // --- Kullanıcıları Role Göre Filtreleme ve Adlandırma ---
    // Arama: ad, soyad, branş veya e-posta (önceden sadece ada bakıyordu)
    const doctorsList = allUsers.filter(u => u.role === 'doctor').filter(d =>
        [d.first_name, d.last_name, d.specialization, d.email].join(' ')
            .toLocaleLowerCase('tr-TR').includes(doctorSearch.toLocaleLowerCase('tr-TR'))
    );
    const patientsList = allUsers.filter(u => u.role === 'patient').filter(p =>
        [p.first_name, p.last_name, p.email].join(' ')
            .toLocaleLowerCase('tr-TR').includes(patientSearch.toLocaleLowerCase('tr-TR'))
    );


    /* ================= ACTIONS ================= */

    // --- SİLME İŞLEMİ (Rol kontrollü) ---
    const handleDelete = async (userId, role) => {
        const userRole = role || allUsers.find(u => u.id === userId)?.role || 'kullanıcı';

        if (!window.confirm(`${userRole} rolündeki ${userId} ID'li kullanıcıyı silmek istediğinizden emin misiniz?`)) return;

        try {
            await deleteUser(userId);
            setAllUsers(prev => prev.filter(u => u.id !== userId));
        } catch (err) {
            setError('Silme işlemi başarısız oldu: ' + (err.response?.data || 'Sunucu hatası.'));
        }
    };

  function handleRegisterFormChange(e) {
      const { name, value } = e.target;
      setRegisterForm((prev) => ({
          ...prev,
          [name]: value // Burada name="specialization" olduğu için state'e öyle kaydolur
      }));
  }

    const handleRegisterSubmit = async (e) => {
        e.preventDefault();
        setRegisterMessage(null);

        if (!registerForm.email || !registerForm.password || !registerForm.first_name || !registerForm.last_name) {
            setRegisterMessage({ type: 'error', text: 'Lütfen zorunlu alanları doldurun.' });
            return;
        }

        try {
            await register(registerForm); // Mevcut gönderme şeklin doğru
            setRegisterMessage({ type: "success", text: `Yeni ${registerForm.role} başarıyla eklendi.` });

            await fetchUsers();
            setRegisterForm({
                email: '',
                password: '',
                role: 'doctor',
                first_name: '',
                last_name: '',
                specialization: '',
                title: 'Dr.',
                academic_background: '' // Bunu ekledik
            });
        } catch (error) {
            setRegisterMessage({ type: 'error', text: 'Kayıt başarısız oldu: ' + (error.response?.data || 'Sunucu hatası.') });
        }
    };

    // --- DÜZENLEME İŞLEMLERİ ---
    const handleEditClick = (doctor) => {
        setEditingDoctor({ ...doctor }); // Düzenlenecek doktoru state'e yükle
        setShowEditModal(true);
        setEditMessage(null);
    };

    const handleEditChange = (e) => {
        setEditingDoctor((prev) => ({ ...prev, [e.target.name]: e.target.value }));
    };

    const handleEditSubmit = async (e) => {
        e.preventDefault();
        setEditMessage(null);

        if (!editingDoctor.email || !editingDoctor.first_name || !editingDoctor.last_name || !editingDoctor.specialization) {
            setEditMessage({ type: 'error', text: 'Lütfen zorunlu alanları doldurun.' });
            return;
        }

        try {
            // Backend API çağrısı
            await updateDoctor(editingDoctor.id, editingDoctor);

            setEditMessage({ type: "success", text: "Doktor bilgileri başarıyla güncellendi." });

            // Frontend listesini güncelle
            await fetchUsers();

            // Modal'ı kapat (Kısa bir süre sonra kapatabiliriz)
            setTimeout(() => {
                setShowEditModal(false);
                setEditingDoctor(null);
            }, 1500);

        } catch (error) {
            setEditMessage({ type: 'error', text: 'Güncelleme başarısız oldu: ' + (error.response?.data || 'Sunucu hatası.') });
        }
    };
// State ekle
const [logs, setLogs] = useState([]);

// Veri çekme fonksiyonunu bu şekilde güncelleyin
const fetchLogs = async () => {
    try {
         const res = await api.get('/admin/logs');
        setLogs(res.data);
    } catch (err) {
        console.error("Loglar yüklenemedi:", err);
        setLogs([]);
    }
};


function renderLeaveRequests() {
    return (
        <div className="card">
            <h2>⏳ Bekleyen İzin Talepleri</h2>
            {leaveRequests.length === 0 ? <p>Bekleyen talep yok.</p> : (
                <table className="doctor-table">
                    <thead>
                        <tr>
                            <th>Doktor</th>
                            <th>İzin Tarihi</th>
                            <th>İşlem</th>
                        </tr>
                    </thead>
                    <tbody>
                        {leaveRequests.map(req => (
                            <tr key={req.id}>
                                <td>{req.title} {req.first_name} {req.last_name}</td>
                                <td>{new Date(req.start_date).toLocaleDateString('tr-TR')}</td>
                                <td>
                                    <button
                                        className="primary-button"
                                        style={{ backgroundColor: '#2ecc71', marginRight: '5px' }}
                                        onClick={() => handleApproveLeave(req)}
                                    >
                                        Onayla
                                    </button>
                                    <button className="primary-button" style={{ backgroundColor: '#e74c3c' }}>Reddet</button>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            )}
        </div>
    );
}


// renderLogs Fonksiyonu
function renderLogs() {
    return (
        <div className="card">
            <h1 className="admin-title">Sistem Hareket İzleme</h1>
            <table className="admin-table">
                <thead>
                    <tr>
                        <th>Tarih</th>
                        <th>İşlem</th>
                        <th>Kullanıcı ID</th>
                    </tr>
                </thead>
                <tbody>
                    {logs.map(log => {
                        let parsedDetail = {};
                        try { parsedDetail = JSON.parse(log.details); } catch(e) { parsedDetail = {id: log.details}; }

                        return (
                            <tr key={log.id}
                                onClick={() => setSelectedLog(parsedDetail)}
                                style={{cursor: 'pointer'}}
                                className="hover-row">
                                <td>{new Date(log.created_at).toLocaleString('tr-TR')}</td>
                                <td><span className="chip-button chip-info">{log.action}</span></td>
                                <td>{parsedDetail.id || "Bilinmiyor"}</td>
                            </tr>
                        );
                    })}
                </tbody>
            </table>


             {selectedLog && (
                <div className="modal-backdrop">
                    <div className="modal" style={{ borderLeft: '5px solid #ffc107', padding: '20px' }}>
                        <h2>İşlem Detayı</h2>
                        <div style={{ marginTop: '15px', lineHeight: '2' }}>
                            {/* ID her iki işlemde de ortak */}
                            <p><strong>Kullanıcı ID:</strong> {selectedLog.id}</p>

                            {/* Rol kontrolü */}
                            <p><strong>Rol:</strong> {selectedLog.role === 'doctor' ? '👨‍⚕️ Doktor' : '👤 Hasta'}</p>

                            {/* ÖNEMLİ: Hem 'fullName' (silme) hem 'name' (ekleme) alanını kontrol ediyoruz */}
                            <p><strong>Ad Soyad:</strong> {
                                selectedLog.fullName || // Silme işlemi için
                                selectedLog.name ||     // Ekleme işlemi için
                                "Bilgi Mevcut Değil"
                            }</p>

                            {/* Doktor branş bilgisi için ekleme/silme anahtarlarını kontrol et */}
                              <p><strong>Branş:</strong> {selectedLog.specialization || "Bilgi Mevcut Değil"}</p>
                        </div>
                        <button
                            className="modal-button modal-cancel"
                            onClick={() => setSelectedLog(null)}
                            style={{ marginTop: '20px' }}
                        >
                            Kapat
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
}


    /* ================= RENDER SECTIONS ================= */

    function renderOverview() {
        // Sayılar filtrelenmemiş listeden: doktor aramasına yazılan metin genel bakışı değiştirmesin
        const doctorCount = allUsers.filter(u => u.role === 'doctor').length;
        const patientCount = allUsers.filter(u => u.role === 'patient').length;
        const adminCount = allUsers.length - doctorCount - patientCount;
        const clinics = [...clinicData].sort((a, b) => b.doctorCount - a.doctorCount);
        const max = Math.max(1, ...clinics.map(c => c.doctorCount));
        const kpis = [
            { label: 'Toplam kullanıcı', value: allUsers.length, sub: `${adminCount} yönetici`, icon: 'users', tone: 'tone-blue' },
            { label: 'Doktor', value: doctorCount, sub: `${clinics.filter(c => c.doctorCount > 0).length} poliklinikte`, icon: 'doctor', tone: 'tone-green' },
            { label: 'Hasta', value: patientCount, sub: 'kayıtlı hasta', icon: 'patient', tone: 'tone-amber' },
            { label: 'Poliklinik', value: specializations.length, sub: clinics[0] ? `en kalabalık: ${clinics[0].name}` : '', icon: 'clinic', tone: 'tone-violet' },
        ];

        return (
            <div className="ad-page">
                <div className="ad-header">
                    <div>
                        <h1>Genel Bakış</h1>
                        <p>Hastanenin kullanıcı ve poliklinik durumu.</p>
                    </div>
                </div>

                <div className="ad-kpis">
                    {kpis.map(k => (
                        <div key={k.label} className="ad-kpi">
                            <div className={`ad-kpi-icon ${k.tone}`}><Icon name={k.icon} size={20} /></div>
                            <div>
                                <div className="ad-kpi-label">{k.label}</div>
                                <div className="ad-kpi-value">{loading ? '–' : k.value}</div>
                                <div className="ad-kpi-sub">{k.sub}</div>
                            </div>
                        </div>
                    ))}
                </div>

                <div className="ad-two">
                    <section className="ad-panel">
                        <h2>Polikliniklere göre doktor sayısı</h2>
                        <div className="ad-bars">
                            {clinics.slice(0, 8).map(c => (
                                <div key={c.name} className="ad-bar-row">
                                    <span className="ad-bar-name" title={c.name}>{c.name}</span>
                                    <div className="ad-bar-track"><div className="ad-bar-fill" style={{ width: `${(c.doctorCount / max) * 100}%` }} /></div>
                                    <span className="ad-bar-num">{c.doctorCount}</span>
                                </div>
                            ))}
                            {clinics.length > 8 && (
                                <button className="ad-btn ad-btn-sm" style={{ alignSelf: 'flex-start' }} onClick={() => setActiveSection('clinics')}>
                                    Tüm poliklinikler ({clinics.length})
                                </button>
                            )}
                        </div>
                    </section>

                    <section className="ad-panel">
                        <h2>Hızlı işlemler</h2>
                        <div className="ad-actions-list">
                            <button className="ad-btn ad-btn-primary" onClick={() => { setActiveSection('add'); setRegisterForm({ ...registerForm, role: 'doctor' }); }}>
                                <Icon name="plus" /> Yeni doktor ekle
                            </button>
                            <button className="ad-btn" onClick={() => { setActiveSection('leaves'); fetchLeaveRequests(); }}>
                                <Icon name="calendar" /> İzin taleplerini incele
                            </button>
                            <button className="ad-btn" onClick={() => setActiveSection('performance')}>
                                <Icon name="chart" /> Doktor performansları
                            </button>
                        </div>
                    </section>
                </div>
            </div>
        );
    }

    // --- SADECE DOKTOR LİSTESİ (Ünvan Kolonu Eklendi) ---
    function renderDoctorsList() {
        const total = allUsers.filter(u => u.role === 'doctor').length;

        return (
            <div className="ad-page">
                <div className="ad-header">
                    <div>
                        <h1>Doktorlar</h1>
                        <p>{doctorSearch ? `${doctorsList.length} / ${total} doktor` : `${total} doktor`}</p>
                    </div>
                    <button className="ad-btn ad-btn-primary" onClick={() => { setActiveSection('add'); setRegisterForm({ ...registerForm, role: 'doctor' }); }}>
                        <Icon name="plus" /> Yeni doktor
                    </button>
                </div>

                <div className="ad-toolbar">
                    <label className="ad-search">
                        <Icon name="search" />
                        <input
                            type="search"
                            placeholder="Ad, soyad, branş veya e-posta ara…"
                            aria-label="Doktor ara"
                            value={doctorSearch}
                            onChange={(e) => setDoctorSearch(e.target.value)}
                        />
                    </label>
                </div>

                {loading ? (
                    <div className="ad-empty">Doktorlar yükleniyor…</div>
                ) : (
                    <div className="ad-grid">
                        {doctorsList.length === 0 && (
                            <div className="ad-empty">
                                <strong>Sonuç bulunamadı</strong>
                                “{doctorSearch}” ile eşleşen doktor yok.
                            </div>
                        )}
                        {doctorsList.map((d) => (
                            <article key={d.id} className="ad-card">
                                <div className="ad-card-top">
                                    <div className="ad-avatar" aria-hidden="true">{initialsOf(d.first_name, d.last_name)}</div>
                                    <div style={{ minWidth: 0 }}>
                                        <h3 className="ad-card-name">{d.title || 'Dr.'} {d.first_name} {d.last_name}</h3>
                                        <span className="ad-chip">{d.specialization || 'Genel'}</span>
                                    </div>
                                </div>
                                <div className="ad-card-meta"><Icon name="mail" size={15} /> {d.email}</div>
                                <div className="ad-card-actions">
                                    <button className="ad-btn ad-btn-sm" onClick={() => setSelectedDoctorDetails(d)}>Detay</button>
                                    <button className="ad-btn ad-btn-sm" onClick={() => handleEditClick(d)}>Düzenle</button>
                                    <button className="ad-btn ad-btn-sm ad-btn-danger" onClick={() => handleDelete(d.id, 'Doktor')}>Sil</button>
                                </div>
                            </article>
                        ))}
                    </div>
                )}
            </div>
        );
    }

    // --- SADECE HASTA LİSTESİ ---
    function renderPatientsList() {
        const total = allUsers.filter(u => u.role === 'patient').length;
        const isIncomplete = (p) => !p.tc_masked || !p.date_of_birth || !p.has_phone;
        const FILTERS = [
            { id: 'all', label: 'Tümü', test: () => true },
            { id: 'upcoming', label: 'Yaklaşan randevusu olan', test: (p) => Boolean(p.next_appointment) },
            { id: 'incomplete', label: 'Profili eksik', test: isIncomplete },
        ];
        const active = FILTERS.find(f => f.id === patientFilter);
        const rows = patientsList.filter(active.test);
        const fmt = (d) => d ? new Date(d).toLocaleDateString('tr-TR', { day: 'numeric', month: 'short', year: 'numeric' }) : '–';
        const age = (d) => {
            if (!d) return null;
            const b = new Date(d), n = new Date();
            return n.getFullYear() - b.getFullYear() - (n < new Date(n.getFullYear(), b.getMonth(), b.getDate()) ? 1 : 0);
        };
        const genderLabel = (g) => ({ male: 'Erkek', female: 'Kadın', erkek: 'Erkek', kadın: 'Kadın', kadin: 'Kadın' })[(g || '').toLocaleLowerCase('tr-TR')] || g;

        return (
            <div className="ad-page">
                <div className="ad-header">
                    <div>
                        <h1>Hastalar</h1>
                        <p>{rows.length === total ? `${total} hasta` : `${rows.length} / ${total} hasta`}</p>
                    </div>
                    <button className="ad-btn ad-btn-primary" onClick={() => { setActiveSection('add'); setRegisterForm({ ...registerForm, role: 'patient' }); }}>
                        <Icon name="plus" /> Yeni hasta
                    </button>
                </div>
                {error && <p style={{ color: 'var(--danger)' }}>{error}</p>}

                <div className="ad-toolbar">
                    <label className="ad-search">
                        <Icon name="search" />
                        <input type="search" placeholder="Ad, soyad veya e-posta ara…" aria-label="Hasta ara"
                            value={patientSearch} onChange={(e) => setPatientSearch(e.target.value)} />
                    </label>
                    <div className="ad-filters" role="group" aria-label="Filtre">
                        {FILTERS.map(f => (
                            <button key={f.id} className="ad-filter" aria-pressed={patientFilter === f.id} onClick={() => setPatientFilter(f.id)}>
                                {f.label}<span className="n">{patientsList.filter(f.test).length}</span>
                            </button>
                        ))}
                    </div>
                </div>

                <section className="ad-panel" style={{ padding: 0 }}>
                    <div className="ad-table-wrap">
                        <table className="ad-table">
                            <thead>
                                <tr>
                                    <th>Hasta</th>
                                    <th>TC Kimlik</th>
                                    <th>Yaş / Cinsiyet</th>
                                    <th>Kan</th>
                                    <th>Randevu</th>
                                    <th>Kayıt</th>
                                    <th><span className="visually-hidden">İşlemler</span></th>
                                </tr>
                            </thead>
                            <tbody>
                                {loading && <tr><td colSpan="7" className="ad-muted" style={{ textAlign: 'center', padding: 32 }}>Hastalar yükleniyor…</td></tr>}
                                {!loading && rows.length === 0 && (
                                    <tr><td colSpan="7" className="ad-muted" style={{ textAlign: 'center', padding: 32 }}>Bu ölçütlere uyan hasta yok.</td></tr>
                                )}
                                {!loading && rows.map((p) => (
                                    <tr key={p.id}>
                                        <td>
                                            <div className="ad-person">
                                                <div className="ad-avatar" aria-hidden="true">{initialsOf(p.first_name, p.last_name)}</div>
                                                <div style={{ minWidth: 0 }}>
                                                    <div style={{ fontWeight: 600 }}>{p.first_name} {p.last_name}</div>
                                                    <div className="ad-muted">{p.email}</div>
                                                </div>
                                            </div>
                                        </td>
                                        <td>{p.tc_masked ? <span className="ad-mono">{p.tc_masked}</span> : <span className="ad-tag-warn">Girilmemiş</span>}</td>
                                        <td>{[age(p.date_of_birth), genderLabel(p.gender)].filter(Boolean).join(' · ') || <span className="ad-muted">–</span>}</td>
                                        <td>{p.blood_type ? <span className="ad-blood">{p.blood_type}</span> : <span className="ad-muted">–</span>}</td>
                                        <td>
                                            <div>{p.total_appointments} randevu</div>
                                            {p.next_appointment && <div className="ad-muted">Sıradaki: {fmt(p.next_appointment)}</div>}
                                        </td>
                                        <td className="ad-muted">{fmt(p.created_at)}</td>
                                        <td style={{ textAlign: 'right' }}>
                                            <button className="ad-btn ad-btn-sm ad-btn-danger" onClick={() => handleDelete(p.id, 'Hasta')}
                                                aria-label={`${p.first_name} ${p.last_name} hastasını sil`}>Sil</button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </section>
                <p className="ad-legend">TC kimlik numaraları gizlilik için maskeli gösterilir. “Profili eksik”: TC, doğum tarihi veya telefonu girilmemiş hastalar.</p>
            </div>
        );
    }

    // --- YENİ KULLANICI EKLEME BÖLÜMÜ ---
    function renderAddUser() {

        return (
            <div className="card">
                <h2>Yeni Kullanıcı Kaydet ({registerForm.role === 'doctor' ? 'Doktor' : registerForm.role === 'patient' ? 'Hasta' : 'Admin'})</h2>
                {registerMessage && (
                    <p style={{ color: registerMessage.type === 'error' ? 'red' : 'green', fontWeight: 'bold' }}>
                        {registerMessage.text}
                    </p>
                )}
                <form onSubmit={handleRegisterSubmit} className="appointment-form">
                    <div className="form-field">
                        <label>E-posta (Kullanıcı Adı)</label>
                        <input type="email" name="email" value={registerForm.email} onChange={handleRegisterFormChange} className="form-input" required />
                    </div>
                    <div className="form-field">
                        <label>Şifre</label>
                        <input type="password" name="password" value={registerForm.password} onChange={handleRegisterFormChange} className="form-input" required />
                    </div>
                    <div className="form-row">
                        <div className="form-field">
                            <label>Ad</label>
                            <input type="text" name="first_name" value={registerForm.first_name} onChange={handleRegisterFormChange} className="form-input" required />
                        </div>
                        <div className="form-field">
                            <label>Soyad</label>
                            <input type="text" name="last_name" value={registerForm.last_name} onChange={handleRegisterFormChange} className="form-input" required />
                        </div>
                    </div>
                    <div className="form-field">
                        <label>Rol</label>
                        <select name="role" value={registerForm.role} onChange={handleRegisterFormChange} className="form-input">
                            <option value="doctor">Doktor</option>
                            <option value="patient">Hasta</option>
                            <option value="admin">Admin</option>
                        </select>
                    </div>
                    {registerForm.role === 'doctor' && (
                        <>
                            <div className="form-field">
                                <label>Ünvan</label>
                                <select name="title" value={registerForm.title} onChange={handleRegisterFormChange} className="form-input" required>
                                    {titleOptions.map(title => (
                                        <option key={title} value={title}>{title}</option>
                                    ))}
                                </select>
                            </div>

                            <div className="form-field">
                                        <label>Uzmanlık Alanı (Poliklinik)</label>
                                        <input
                                            type="text"
                                            name="specialization"
                                            value={registerForm.specialization || ''}
                                            onChange={handleRegisterFormChange}
                                            className="form-input"
                                            placeholder="Örn: Kardiyoloji"
                                            required
                                        />
                                    </div>


                            <div className="form-field">
                                <label>Akademik Geçmiş</label>
                                <textarea
                                    name="academic_background"
                                    className="form-input"
                                    placeholder="Eğitim bilgilerini alt alta yazınız..."
                                    /* value ve onChange aynı alan ismini (academic_background) kullanmalı */
                                    value={registerForm.academic_background || ''}
                                    onChange={(e) => {
                                        setRegisterForm(prev => ({
                                            ...prev,
                                            academic_background: e.target.value
                                        }));
                                    }}
                                />
                            </div>


                        </>
                    )}
                    <button type="submit" className="appointment-submit" style={{ marginTop: '15px' }}>
                        Kullanıcıyı Kaydet
                    </button>
                </form>
            </div>
        );
    }

    // --- DÜZENLEME MODALI ---
    function renderEditDoctorModal() {
        if (!showEditModal || !editingDoctor) return null;

        return (
            <div className="modal-backdrop">
                <div className="modal">
                    <h2>Doktor Düzenle: {editingDoctor.title} {editingDoctor.first_name} {editingDoctor.last_name}</h2>

                    {editMessage && (
                        <p style={{ color: editMessage.type === 'error' ? 'red' : 'green', fontWeight: 'bold', marginBottom: '15px' }}>
                            {editMessage.text}
                        </p>
                    )}

                    <form onSubmit={handleEditSubmit} className="appointment-form">

                        <div className="form-field">
                            <label>E-posta</label>
                            <input type="email" name="email" value={editingDoctor.email} onChange={handleEditChange} className="form-input" required />
                        </div>

                        <div className="form-row">
                            <div className="form-field">
                                <label>Ad</label>
                                <input type="text" name="first_name" value={editingDoctor.first_name} onChange={handleEditChange} className="form-input" required />
                            </div>
                            <div className="form-field">
                                <label>Soyad</label>
                                <input type="text" name="last_name" value={editingDoctor.last_name} onChange={handleEditChange} className="form-input" required />
                            </div>
                        </div>

                        <div className="form-field">
                            <label>Ünvan</label>
                            <select name="title" value={editingDoctor.title} onChange={handleEditChange} className="form-input" required>
                                {titleOptions.map(title => (
                                    <option key={title} value={title}>{title}</option>
                                ))}
                            </select>
                        </div>

                        <div className="form-field">
                           <label>Uzmanlık Alanı (Poliklinik)</label>
                           <input
                               type="text"
                               name="specialization"
                               value={registerForm.specialization || ''} // registerForm state'ine bağlı olmalı
                               onChange={handleRegisterFormChange} // Yeni kayıt fonksiyonunu kullanmalı
                               className="form-input"
                               placeholder="Örn: Kardiyoloji"
                               required
                           />
                       </div>

                        <div className="form-field">
                            <label>Akademik Geçmiş (Her satıra bir eğitim bilgisi giriniz)</label>
                            <textarea
                                // 1. Backend'in beklediği isim
                                name="academic_background"
                                className="form-input"
                                style={{ minHeight: '100px', resize: 'vertical' }}
                                placeholder="Örn: Hacettepe Üniversitesi Tıp Fakültesi - 2010"
                                // 2. Senin çalışan mantığın (academic_background üzerinden)
                                value={Array.isArray(editingDoctor.academic_background)
                                       ? editingDoctor.academic_background.join('\n')
                                       : (editingDoctor.academic_background || '')}
                                // 3. Yazmanı sağlayan onChange mantığı
                                onChange={(e) => {
                                    const lines = e.target.value.split('\n');
                                    setEditingDoctor(prev => ({
                                        ...prev,
                                        academic_background: lines // State'e dizi olarak atıyoruz
                                    }));
                                }}
                            />
                        </div>

                        <div className="modal-actions">
                             <button type="submit" className="modal-button modal-save" style={{ marginRight: '10px' }}>
                                Kaydet
                            </button>
                            <button
                                type="button"
                                onClick={() => setShowEditModal(false)}
                                className="modal-button modal-cancel">
                                İptal
                            </button>
                        </div>
                    </form>
                </div>
            </div>
        );
    }

// State ekle


    // --- POLİKLİNİK DETAY MODALI ---
    function renderClinicDetailModal() {
        if (!showClinicDetailModal || !selectedClinicDetail) return null;

        const clinic = selectedClinicDetail;

        return (
            <div className="modal-backdrop">
                <div className="modal" style={{ width: '450px' }}>
                    <h2>{clinic.name} Doktorları</h2>
                    <p style={{ color: '#007bff', fontWeight: 'bold', borderBottom: '1px solid #ddd', paddingBottom: '10px' }}>
                        Toplam {clinic.doctorCount} Aktif Doktor
                    </p>

                    <ul style={{ listStyle: 'none', padding: 0, maxHeight: '300px', overflowY: 'auto' }}>
                        {clinic.doctors.length > 0 ? (
                            clinic.doctors.map((doctor) => (
                                <li key={doctor.id} style={{ marginBottom: '10px', padding: '5px 0' }}>
                                    <span style={{ fontWeight: 'bold' }}>
                                        {doctor.title || 'Dr.'} {doctor.first_name} {doctor.last_name}
                                    </span>
                                    <br />
                                    <span style={{ fontSize: '12px', color: '#666' }}>
                                        {doctor.email}
                                    </span>
                                </li>
                            ))
                        ) : (
                            <p>Bu poliklinikte kayıtlı doktor bulunmamaktadır.</p>
                        )}
                    </ul>

                    <div className="modal-actions" style={{ marginTop: '20px' }}>
                        <button
                            type="button"
                            onClick={() => setShowClinicDetailModal(false)}
                            className="modal-button modal-cancel">
                            Kapat
                        </button>
                    </div>
                </div>
            </div>
        );
    }


    // --- POLİKLİNİKLER RENDER ---
    function renderClinics() {
        const handleDetailClick = (clinic) => {
            setSelectedClinicDetail(clinic);
            setShowClinicDetailModal(true);
        };
        // "Kulak Burun Boğaz" ve "Kulak Burun Boğaz Hastalıkları" gibi biri diğerini içeren adlar: muhtemelen aynı poliklinik
        const norm = (x) => x.toLocaleLowerCase('tr-TR').trim();
        const similarTo = (name) => clinicData.find(o => o.name !== name && (norm(o.name).startsWith(norm(name)) || norm(name).startsWith(norm(o.name))))?.name;

        return (
            <div className="ad-page">
                <div className="ad-header">
                    <div>
                        <h1>Poliklinikler</h1>
                        <p>{clinicData.length} poliklinik · {clinicData.reduce((n, c) => n + c.doctorCount, 0)} doktor</p>
                    </div>
                </div>

                {loading ? (
                    <div className="ad-empty">Poliklinikler yükleniyor…</div>
                ) : clinicData.length === 0 ? (
                    <div className="ad-empty"><strong>Henüz poliklinik yok</strong>Poliklinikler doktor eklerken seçilen branşlardan oluşur.</div>
                ) : (
                    <div className="ad-grid">
                        {[...clinicData].sort((a, b) => a.name.localeCompare(b.name, 'tr')).map((clinic) => {
                            const similar = similarTo(clinic.name);
                            return (
                                <article key={clinic.name} className="ad-card">
                                    <div className="ad-card-top">
                                        <div className="ad-kpi-icon tone-violet"><Icon name="clinic" size={20} /></div>
                                        <h3 className="ad-card-name" style={{ flex: 1 }}>{clinic.name}</h3>
                                    </div>
                                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                                        <div>
                                            <div className="ad-clinic-count">{clinic.doctorCount}</div>
                                            <div className="ad-muted">doktor</div>
                                        </div>
                                        <div className="ad-stack">
                                            {clinic.doctors.slice(0, 4).map(d => (
                                                <div key={d.id} className="ad-avatar ad-avatar-sm" title={`${d.title || 'Dr.'} ${d.first_name} ${d.last_name}`}>{initialsOf(d.first_name, d.last_name)}</div>
                                            ))}
                                        </div>
                                    </div>
                                    {similar && <div className="ad-warning">“{similar}” ile aynı poliklinik olabilir</div>}
                                    <div className="ad-card-actions">
                                        <button className="ad-btn ad-btn-sm" onClick={() => handleDetailClick(clinic)} disabled={clinic.doctorCount === 0}>Doktorları gör</button>
                                    </div>
                                </article>
                            );
                        })}
                    </div>
                )}
            </div>
        );
    }



    // src/pages/AdminPage.jsx içindeki renderReports ve return kısmının EN GÜNCEL HALİ:

        function renderReports() {
            return (
                <>
                    <h1 className="admin-title">Raporlar ve İstatistikler</h1>

                    {/* 1. GRAFİK: SARI (Bölüm Bazlı Analiz) */}
                    <div className="card">
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
                            <h2>Bölüm Bazlı Randevu Analizi</h2>
                            <select
                                value={period}
                                onChange={(e) => setPeriod(e.target.value)}
                                className="form-input"
                                style={{ width: '150px' }}
                            >
                                <option value="day">Günlük</option>
                                <option value="week">Haftalık</option>
                                <option value="month">Aylık</option>
                            </select>
                        </div>

                        <div style={{ width: '100%', height: '350px' }}>
                            {statsData && statsData.length > 0 ? (
                                <ResponsiveContainer width="100%" height="100%">
                                    <BarChart
                                        data={statsData}
                                        onClick={(e) => {
                                            if (e && e.activeLabel) {
                                                handleSpecializationClick({ department: e.activeLabel });
                                            }
                                        }}
                                    >
                                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#eee" />
                                        <XAxis dataKey="department" stroke="#333" fontSize={12} />
                                        <YAxis stroke="#333" fontSize={12} />
                                        <Tooltip contentStyle={{ backgroundColor: '#2b2b2b', color: '#fff', borderRadius: '8px' }} />
                                        <Bar
                                            dataKey="count"
                                            name="Randevu Sayısı"
                                            fill="#ffc107"
                                            cursor="pointer"
                                            radius={[4, 4, 0, 0]}
                                            barSize={40}
                                        />
                                    </BarChart>

                                </ResponsiveContainer>
                            ) : (
                                <p style={{ textAlign: 'center', padding: '20px' }}>{loading ? "Yükleniyor..." : "Veri bulunamadı."}</p>
                            )}
                        </div>
                    </div>

                    {/* 2. GRAFİK: YEŞİL (Doktor Bazlı Detay) */}
                    {selectedSpec && (
                        <div className="card" style={{ marginTop: "20px", borderLeft: "5px solid #52c41a" }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '15px' }}>
                                <h3>{selectedSpec} - Doktor Dağılımı</h3>
                                <button
                                    className="chip-button"
                                    onClick={() => setSelectedSpec(null)}
                                    style={{ fontSize: '12px' }}
                                >
                                    Kapat
                                </button>
                            </div>

                            <div style={{ width: '100%', height: '300px' }}>
                                {doctorData && doctorData.length > 0 ? (
                                    <ResponsiveContainer width="100%" height="100%">
                                        <BarChart data={doctorData}>
                                            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#eee" />
                                            <XAxis dataKey="doctor" stroke="#333" fontSize={11} />
                                            <YAxis stroke="#333" />
                                            <Tooltip />
                                            <Bar
                                                dataKey="count"
                                                name="Randevu Sayısı"
                                                fill="#52c41a" // YEŞİL RENK
                                                radius={[4, 4, 0, 0]}
                                                barSize={35}
                                            />
                                        </BarChart>
                                    </ResponsiveContainer>
                                ) : (
                                    <p style={{ textAlign: 'center', padding: '20px' }}>Bu branşta randevu kaydı yok.</p>
                                )}
                            </div>
                        </div>
                    )}

                    {/* SİSTEM ÖZET KARTLARI */}
                    <div className="card" style={{ marginTop: '20px' }}>
                        <h2>Sistem Özet İstatistikleri</h2>
                        {reports ? (
                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '20px', marginTop: '15px' }}>
                                <div className="stat-card" style={{ borderLeft: '5px solid #ff4d4f' }}>
                                    <small>Toplam Hasta</small>
                                    <div className="stat-value">{reports.patients}</div>
                                </div>
                                <div className="stat-card" style={{ borderLeft: '5px solid #ffc107' }}>
                                    <small>Toplam Doktor</small>
                                    <div className="stat-value">{reports.doctors}</div>
                                </div>
                                <div className="stat-card" style={{ borderLeft: '5px solid #52c41a' }}>
                                    <small>Toplam Randevu</small>
                                    <div className="stat-value">{reports.appointments}</div>
                                </div>
                            </div>
                        ) : <p>Özet veriler yüklenemedi.</p>}
                    </div>
                </>
            );
}
function renderPerformance() {
    const STATUS = {
        high: { label: 'Yüksek', cls: 'high' },
        normal: { label: 'Normal', cls: 'normal' },
        risk: { label: 'Riskli', cls: 'risk' },
    };
    const rows = [...performanceData].sort((a, b) => {
        const k = perfSort.key;
        const va = k === 'doctor' ? (a.doctor || '') : a[k];
        const vb = k === 'doctor' ? (b.doctor || '') : b[k];
        const cmp = typeof va === 'string' ? va.localeCompare(vb, 'tr') : va - vb;
        return perfSort.dir === 'asc' ? cmp : -cmp;
    });
    const riskCount = performanceData.filter(d => d.totalAppointments > 0 && d.status === 'risk').length;
    const sortBy = (key) => setPerfSort(s => ({ key, dir: s.key === key && s.dir === 'desc' ? 'asc' : 'desc' }));
    const Th = ({ k, children }) => (
        <th aria-sort={perfSort.key === k ? (perfSort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}>
            <button onClick={() => sortBy(k)}>{children}{perfSort.key === k ? (perfSort.dir === 'asc' ? ' ↑' : ' ↓') : ''}</button>
        </th>
    );
    const Rate = ({ value, fill }) => (
        <div className="ad-rate">
            <div className="ad-bar-track"><div className={`ad-bar-fill ${fill}`} style={{ width: `${value}%` }} /></div>
            <span>%{value}</span>
        </div>
    );

    return (
        <div className="ad-page">
            <div className="ad-header">
                <div>
                    <h1>Doktor Performansları</h1>
                    <p>{performanceData.length} doktor{riskCount > 0 && ` · ${riskCount} doktor riskli`}</p>
                </div>
            </div>

            <section className="ad-panel">
                <div className="ad-table-wrap">
                    <table className="ad-table">
                        <thead>
                            <tr>
                                <Th k="doctor">Doktor</Th>
                                <Th k="totalAppointments">Randevu</Th>
                                <Th k="completionRate">Tamamlanan</Th>
                                <Th k="cancelRate">İptal</Th>
                                <Th k="score">Skor</Th>
                                <th>Durum</th>
                            </tr>
                        </thead>
                        <tbody>
                            {rows.length === 0 && (
                                <tr><td colSpan="6" className="ad-muted" style={{ textAlign: 'center', padding: 32 }}>Performans verisi bulunamadı</td></tr>
                            )}
                            {rows.map(d => {
                                const st = d.totalAppointments === 0 ? { label: 'Veri yok', cls: 'none' } : STATUS[d.status];
                                return (
                                    <tr key={d.id}>
                                        <td>
                                            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                                                <div className="ad-avatar" style={{ width: 34, height: 34, fontSize: '.75rem' }} aria-hidden="true">
                                                    {(d.doctor || '').split(' ').filter(w => !/\.$/.test(w)).slice(0, 2).map(w => w[0]).join('').toLocaleUpperCase('tr-TR') || 'Dr'}
                                                </div>
                                                <div>
                                                    <div style={{ fontWeight: 600 }}>{d.doctor || 'İsimsiz doktor'}</div>
                                                    <div className="ad-muted">{d.specialization}</div>
                                                </div>
                                            </div>
                                        </td>
                                        <td>{d.totalAppointments}</td>
                                        <td><Rate value={d.completionRate} fill="fill-success" /></td>
                                        <td><Rate value={d.cancelRate} fill="fill-danger" /></td>
                                        <td style={{ fontWeight: 600 }}>{d.totalAppointments === 0 ? '–' : d.score}</td>
                                        <td><span className={`ad-badge ${st.cls}`}>{st.label}</span></td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
                <p className="ad-legend">
                    Skor = tamamlanma oranı − iptal oranı × 0,5. <strong>Riskli</strong>: iptal oranı %30'un üstünde.
                    <strong> Yüksek</strong>: skor 80 ve üstü. Sütun başlıklarına tıklayarak sıralayabilirsin.
                </p>
            </section>
        </div>
    );
}

function renderDoctorDetailsModal() {
    if (!selectedDoctorDetails) return null;
    const d = selectedDoctorDetails;

    // İzin tarihlerini güvenli bir şekilde ayrıştırma
    let leaveDates = [];
    try {
        if (d.leave_dates) {
            leaveDates = typeof d.leave_dates === 'string' ? JSON.parse(d.leave_dates) : d.leave_dates;
        }
    } catch (e) {
        console.error("İzin tarihleri ayrıştırma hatası:", e);
    }

    return (
        <div style={{
            position: 'fixed', top: 0, left: 0, width: '100%', height: '100%',
            backgroundColor: 'rgba(0,0,0,0.7)', display: 'flex',
            justifyContent: 'center', alignItems: 'center', zIndex: 9999
        }} onClick={() => setSelectedDoctorDetails(null)}>

            <div style={{
                background: 'white', padding: '30px', borderRadius: '25px',
                width: '90%', maxWidth: '500px', color: '#2c3e50', position: 'relative',
                boxShadow: '0 15px 35px rgba(0,0,0,0.2)'
            }} onClick={e => e.stopPropagation()}>

                {/* Profil Başlığı */}
                <div style={{ textAlign: 'center', marginBottom: '25px' }}>
                    <div style={{
                        width: '70px', height: '70px', background: '#ffc107', borderRadius: '50%',
                        margin: '0 auto 15px', display: 'flex', alignItems: 'center',
                        justifyContent: 'center', color: 'white', fontSize: '1.6rem', fontWeight: 'bold'
                    }}>
                        {d.first_name ? d.first_name[0].toUpperCase() : 'D'}
                        {d.last_name ? d.last_name[0].toUpperCase() : ''}
                    </div>
                    {/* Backend'den gelen Ceyhun Karagöz verisini kullanıyoruz */}
                    <h2 style={{ margin: 0, fontSize: '1.7rem' }}>{d.title} {d.first_name} {d.last_name}</h2>
                    <p style={{ color: '#ffc107', fontWeight: 'bold', margin: '5px 0' }}>{d.specialization}</p>
                    <small style={{ color: '#95a5a6' }}>{d.email}</small>
                </div>

                {/* Akademik Geçmiş */}
                <div style={{ background: '#f8f9fa', padding: '15px', borderRadius: '15px', borderLeft: '6px solid #ffc107', marginBottom: '15px' }}>
                    <h4 style={{ marginTop: 0, color: '#2c3e50', fontSize: '0.9rem', marginBottom: '8px' }}>📚 Akademik Geçmiş</h4>
                    <div style={{ fontSize: '0.9rem', lineHeight: '1.5', color: '#34495e', whiteSpace: 'pre-wrap' }}>
                        {d.academic_background || "Kayıtlı akademik geçmiş bilgisi bulunamadı."}
                    </div>
                </div>

                {/* Yaklaşan İzinler */}
                <div style={{ padding: '15px', background: '#fff', borderRadius: '15px', border: '1px solid #f1f1f1', marginBottom: '20px' }}>
                    <h4 style={{ marginTop: 0, color: '#2c3e50', fontSize: '0.9rem', marginBottom: '10px' }}>📅 Yaklaşan İzinler</h4>
                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                        {leaveDates && leaveDates.length > 0 ? (
                            leaveDates.map((date, index) => (
                                <span key={index} style={{
                                    backgroundColor: '#fff3cd', color: '#856404',
                                    padding: '5px 12px', borderRadius: '15px', fontSize: '0.75rem',
                                    border: '1px solid #ffeeba', fontWeight: '600'
                                }}>
                                    {new Date(date).toLocaleDateString('tr-TR')}
                                </span>
                            ))
                        ) : (
                            <span style={{ color: '#95a5a6', fontSize: '0.8rem', fontStyle: 'italic' }}>Kayıtlı izin bulunmuyor.</span>
                        )}
                    </div>
                </div>

                {/* Butonlar Grubu */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    {/* E-Posta Butonu - Hover Efektli */}
                    <button
                        style={{
                            width: '100%', padding: '12px', borderRadius: '12px',
                            border: '2px solid #ffc107', background: 'white',
                            color: '#ffc107', fontWeight: 'bold', cursor: 'pointer',
                            fontSize: '0.95rem', transition: 'all 0.3s ease'
                        }}
                        onMouseEnter={(e) => {
                            e.target.style.background = '#fff9e6';
                            e.target.style.transform = 'scale(1.02)';
                        }}
                        onMouseLeave={(e) => {
                            e.target.style.background = 'white';
                            e.target.style.transform = 'scale(1)';
                        }}
                        onClick={() => window.location.href = `mailto:${d.email}`}
                    >
                        ✉️ Doktora E-Posta Gönder
                    </button>

                    {/* Kapat Butonu - Hover Efektli */}
                    <button
                        onClick={() => setSelectedDoctorDetails(null)}
                        style={{
                            width: '100%', padding: '15px',
                            backgroundColor: '#ffc107', border: 'none', borderRadius: '12px',
                            fontWeight: 'bold', cursor: 'pointer', color: 'white',
                            fontSize: '1rem', transition: 'all 0.3s ease',
                            boxShadow: '0 4px 10px rgba(255, 193, 7, 0.3)'
                        }}
                        onMouseEnter={(e) => {
                            e.target.style.backgroundColor = '#e5ac00';
                            e.target.style.transform = 'scale(1.02)';
                        }}
                        onMouseLeave={(e) => {
                            e.target.style.backgroundColor = '#ffc107';
                            e.target.style.transform = 'scale(1)';
                        }}
                    >
                        Kapat
                    </button>
                </div>
            </div>
        </div>
    );
}

// Admin > İzin Talepleri
function renderLeaveManagement() {
    const TABS = [
        { id: 'pending', label: 'Bekleyen', badge: 'Onay bekliyor', empty: 'Onay bekleyen izin talebi yok', hint: 'Doktorlar yeni bir izin talep ettiğinde burada görünür.' },
        { id: 'approved', label: 'Onaylanan', badge: 'Onaylandı', empty: 'Henüz onaylanmış izin yok', hint: 'Onayladığın talepler burada listelenir.' },
        { id: 'rejected', label: 'Reddedilen', badge: 'Reddedildi', empty: 'Reddedilmiş izin yok', hint: 'Reddettiğin talepler burada listelenir.' },
    ];
    const counts = Object.fromEntries(TABS.map(t => [t.id, leaveRequests.filter(r => r.status === t.id).length]));
    const tab = TABS.find(t => t.id === leaveTab);
    const filteredData = leaveRequests.filter(req => req.status === leaveTab);

    const fmt = (d) => new Date(d).toLocaleDateString('tr-TR', { day: 'numeric', month: 'short', year: 'numeric' });
    const startOfDay = (d) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
    const dayCount = (a, b) => Math.round((startOfDay(b) - startOfDay(a)) / 86400000) + 1;
    const ago = (d) => {
        const days = Math.round((startOfDay(new Date()) - startOfDay(d)) / 86400000);
        return days <= 0 ? 'bugün' : days === 1 ? 'dün' : `${days} gün önce`;
    };
    const initials = (r) => `${r.first_name?.[0] ?? ''}${r.last_name?.[0] ?? ''}`.toUpperCase() || 'Dr';

    return (
        <div className="leave-page">
            <div className="leave-header">
                <div>
                    <h1>İzin Talepleri</h1>
                    <p>Doktorların izin taleplerini incele, onayla veya reddet.</p>
                </div>
                <button className="leave-refresh" onClick={fetchLeaveRequests}>
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M21 12a9 9 0 1 1-3-6.7L21 8" /><path d="M21 3v5h-5" /></svg>
                    Yenile
                </button>
            </div>

            <div className="leave-stats" role="tablist" aria-label="İzin durumu">
                {TABS.map(t => (
                    <button key={t.id} role="tab" aria-selected={leaveTab === t.id}
                        className={`leave-stat ${t.id}`} onClick={() => setLeaveTab(t.id)}>
                        <span className="leave-stat-label"><span className="dot" />{t.label}</span>
                        <span className="leave-stat-count">{counts[t.id]}</span>
                    </button>
                ))}
            </div>

            <div className="leave-grid" role="tabpanel">
                {filteredData.length > 0 ? filteredData.map((req) => {
                    const end = req.end_date || req.start_date;
                    const isPast = leaveTab === 'pending' && startOfDay(req.start_date) < startOfDay(new Date());
                    return (
                        <article key={req.id} className="leave-card">
                            <div className="leave-card-top">
                                <div className="leave-avatar" aria-hidden="true">{initials(req)}</div>
                                <div>
                                    <h3 className="leave-name">{req.title} {req.first_name} {req.last_name}</h3>
                                    <p className="leave-sub">{req.specialization}</p>
                                </div>
                                <span className={`leave-badge ${leaveTab}`}>{tab.badge}</span>
                            </div>

                            <dl className="leave-dates">
                                <dt>Tarih</dt>
                                <dd>{fmt(req.start_date) === fmt(end) ? fmt(req.start_date) : `${fmt(req.start_date)} – ${fmt(end)}`}</dd>
                                <dt>Süre</dt>
                                <dd>{dayCount(req.start_date, end)} gün</dd>
                            </dl>

                            {req.request_date && <span className="leave-meta">Talep: {ago(req.request_date)}</span>}
                            {isPast && <span className="leave-warning">İzin başlangıç tarihi geçti</span>}

                            {leaveTab === 'pending' && (
                                <div className="leave-actions">
                                    <button className="btn-reject" onClick={() => handleRejectLeave(req.id)}>Reddet</button>
                                    <button className="btn-approve" onClick={() => handleApproveLeave(req.id, req.doctor_id, req.start_date)}>Onayla</button>
                                </div>
                            )}
                        </article>
                    );
                }) : (
                    <div className="leave-empty">
                        <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2" /><path d="M16 2v4M8 2v4M3 10h18" /><path d="m9 16 2 2 4-4" /></svg>
                        <strong>{tab.empty}</strong>
                        <p>{tab.hint}</p>
                    </div>
                )}
            </div>
        </div>
    );
}

// --- CSS-in-JS STİL OBJELERİ ---

const requestCardStyle = (type) => ({
    background: 'white', borderRadius: '22px', padding: '25px',
    boxShadow: '0 12px 30px rgba(0,0,0,0.06)', border: '1px solid #f0f0f0',
    position: 'relative', overflow: 'hidden', transition: 'all 0.3s ease'
});

const avatarCircleStyle = {
    width: '45px', height: '45px', background: '#f0f2f5', borderRadius: '12px',
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    fontWeight: 'bold', color: '#57606f', fontSize: '0.9rem'
};

const infoBoxStyle = {
    background: '#fbfbfb', padding: '15px', borderRadius: '15px',
    marginBottom: '20px', border: '1px solid #f1f1f1'
};

const primaryBtnStyle = (color) => ({
    flex: 2, padding: '12px', borderRadius: '12px', border: 'none',
    backgroundColor: color, color: 'white', fontWeight: 'bold',
    cursor: 'pointer', transition: 'transform 0.2s ease'
});

const secondaryBtnStyle = (color) => ({
    flex: 1, padding: '12px', borderRadius: '12px', border: `1.5px solid ${color}`,
    backgroundColor: 'transparent', color: color, fontWeight: 'bold',
    cursor: 'pointer'
});

function renderEmptyState(text, icon) {
    return (
        <div style={{ gridColumn: '1/-1', textAlign: 'center', padding: '60px', color: '#bdc3c7' }}>
            <div style={{ fontSize: '3.5rem', marginBottom: '15px' }}>{icon}</div>
            <p style={{ fontSize: '1.1rem' }}>{text}</p>
        </div>
    );
}
//ANA RETURN BLOĞU
        return (
            <div className="app-layout">
                {/* MODALLAR */}
                {renderEditDoctorModal()}
                {renderClinicDetailModal()}
                {renderDoctorDetailsModal()}

                {/* SOL MENÜ (Sidebar) */}
               <aside className="app-sidebar">
                   <div>
                     <h2 className="app-sidebar-title">Cankaya Hospital</h2>
                     <p className="app-sidebar-subtitle">@{user?.username || "admin"} · yönetici</p>

                     <div className="sidebar-buttons">
                           <button className={"sidebar-button " + (activeSection === "overview" ? "sidebar-button-active" : "")} onClick={() => setActiveSection("overview")}>Genel Bakış</button>
                           <button className={"sidebar-button " + (activeSection === "doctors" ? "sidebar-button-active" : "")} onClick={() => setActiveSection("doctors")}>Doktorlar</button>
                           <button className={"sidebar-button " + (activeSection === "patients" ? "sidebar-button-active" : "")} onClick={() => setActiveSection("patients")}>Hastalar</button>
                           <button className={"sidebar-button " + (activeSection === "clinics" ? "sidebar-button-active" : "")} onClick={() => setActiveSection("clinics")}>Poliklinikler</button>
                           <button className={"sidebar-button " + (activeSection === "reports" ? "sidebar-button-active" : "")} onClick={() => setActiveSection("reports")}>Raporlar</button>
                           <button className={"sidebar-button " + (activeSection === "performance" ? "sidebar-button-active" : "")} onClick={() => setActiveSection("performance")}> Performanslar</button>
                          <button className={"sidebar-button " + (activeSection === "leaves" ? "sidebar-button-active" : "")} onClick={() => { setActiveSection("leaves"); fetchLeaveRequests(); }}  >
                              İzin Talepleri
                          </button>
                           {/* Sistem Hareketleri Butonu */}
                           <button
                               className={"sidebar-button " + (activeSection === "logs" ? "sidebar-button-active" : "")}
                               onClick={() => { setActiveSection("logs"); fetchLogs(); }}>
                               Sistem Hareketleri
                           </button>
                       </div>
                   </div>
                  <button className="logout-button" onClick={onLogout}>Çıkış</button>
               </aside>

                {/* SAĞ İÇERİK (Main Content) */}
                <main className="app-main">
                    {activeSection === "overview" && renderOverview()}
                    {activeSection === "doctors" && renderDoctorsList()}
                    {activeSection === "patients" && renderPatientsList()}
                    {activeSection === "clinics" && renderClinics()}
                    {activeSection === "reports" && renderReports()}
                    {activeSection === "performance" && renderPerformance()}
                    {activeSection === "logs" && renderLogs()}
                    {activeSection === "add" && renderAddUser()}
                    {activeSection === "leaves" && renderLeaveManagement()}
                </main>

            </div>

        );    }