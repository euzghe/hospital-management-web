// DoctorPage.jsx en üst kısım
import { useEffect, useState } from "react";
import "../styles/layout.css";
import "../styles/admin.css";
import "../styles/leave.css";
import "../styles/doctor.css";
import React from 'react';

// 'api' kelimesini süslü parantezin başına, virgülle ayırarak ekle
import api, {
    getPatientById,
    getPatientHistoryById,
    getDoctorAppointments,
    getPatientByTc,
    updateAppointmentStatus,
    updateDoctorProfile,
    getDoctorProfile,
    getDoctorLeaveDates,
    updateDoctorLeaveDates,
    getPatientAppointmentsByTc,
    initializeAuthToken,
    getPatientHistory,
} from "../services/api"; //
// src/pages/DoctorPage.jsx

import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable"; // autoTable'ı bu şekilde import edin


// --- PDF ÜRETME FONKSİYONU
const fixTurkishChars = (text) => {
    if (!text) return "";
    return text
        .replace(/ğ/g, "g").replace(/Ğ/g, "G")
        .replace(/ü/g, "u").replace(/Ü/g, "U")
        .replace(/ş/g, "s").replace(/Ş/g, "S")
        .replace(/ı/g, "i").replace(/İ/g, "I")
        .replace(/ö/g, "o").replace(/Ö/g, "O")
        .replace(/ç/g, "c").replace(/Ç/g, "C");
};
const downloadPrescriptionPDF = (p) => {
    const doc = new jsPDF();

    // Rapor Başlığı
    doc.setFontSize(20);
    doc.setTextColor(242, 201, 76); // Çankaya Hospital Sarısı
    doc.text("CANKAYA HOSPITAL", 20, 20);

    doc.setFontSize(12);
    doc.setTextColor(0, 0, 0);
    doc.text("Tıbbi E-Reçete Belgesi", 20, 30);
    doc.text(`Tarih: ${new Date(p.appointment_date).toLocaleDateString()}`, 150, 30);
    doc.line(20, 35, 190, 35); // Çizgi

    // Doktor ve Hasta Bilgileri
    doc.text(`Doktor: ${p.doctor_title} ${p.doctor_first_name} ${p.doctor_last_name}`, 20, 45);
    doc.text(`Poliklinik: ${p.specialization || "Genel"}`, 20, 52);
    doc.text(`E-Reçete No: #REC-${p.id + 5000}`, 20, 59);

    // İlaçlar
    doc.setFontSize(14);
    doc.text("Yazılan İlaçlar:", 20, 75);

    doc.setFontSize(11);
    const medicines = p.prescription.split(", ");
    medicines.forEach((med, index) => {
        doc.text(`- ${med}`, 25, 85 + (index * 7));
    });

    // Alt Not
    doc.setFontSize(9);
    doc.setTextColor(150, 150, 150);
    doc.text("Bu belge elektronik ortamda oluşturulmuştur.", 20, 280);

    // Dosyayı İndir
    doc.save(`Recete_${p.id}.pdf`);
};
// --- PDF ÜRETME FONKSİYONU (Reçete Desteği Eklendi)
const generatePDFReport = (appointment, patientDetails, doctorProfile, prescriptionList) => {
    const doc = new jsPDF();

    // Başlık
    doc.setFont("helvetica", "bold");
    doc.setFontSize(22);
    doc.text("CANKAYA HOSPITAL", 105, 20, { align: "center" });

    doc.setFontSize(14);
    doc.text(fixTurkishChars("MUAYENE VE TANI RAPORU"), 105, 30, { align: "center" });
    doc.line(20, 35, 190, 35);

    autoTable(doc, {
        startY: 40,
        head: [[fixTurkishChars('BILGI TURU'), fixTurkishChars('DETAYLAR')]],
        body: [
            [fixTurkishChars('Rapor Tarihi'), new Date().toLocaleDateString('tr-TR')],
            [fixTurkishChars('Randevu Tarihi'), formatDate(appointment.appointment_date)],
            [fixTurkishChars('Hasta Ad Soyad'), fixTurkishChars(appointment.patientName)],
            [fixTurkishChars('Hasta TC No'), patientDetails?.tc_no || '---'],
            [fixTurkishChars('Doktor'), fixTurkishChars(`${doctorProfile.title} ${doctorProfile.firstName} ${doctorProfile.lastName}`)],
            [fixTurkishChars('Brans'), fixTurkishChars(doctorProfile.specialization)],
        ],
        theme: 'striped',
        headStyles: { fillColor: [0, 123, 255] },
        styles: { font: "helvetica", fontSize: 10 },
    });

    let finalY = doc.lastAutoTable.finalY + 15;

    // MUAYENE NOTLARI
    doc.setFontSize(14);
    doc.setTextColor(0, 123, 255);
    doc.text(fixTurkishChars("MUAYENE BULGULARI VE NOTLAR:"), 20, finalY);

    doc.setFontSize(11);
    doc.setTextColor(50);
    const rawNote = appointment.doctor_note || "Bu muayene icin doktor notu girilmemistir.";
    const splitNote = doc.splitTextToSize(fixTurkishChars(rawNote), 170);
    doc.text(splitNote, 20, finalY + 10);

    // --- YENİ: REÇETE / İLAÇLAR BÖLÜMÜ ---
    finalY = finalY + 20 + (splitNote.length * 5);
    doc.setFontSize(14);
    doc.setTextColor(0, 123, 255);
    doc.text(fixTurkishChars("RECETE / ILACLAR:"), 20, finalY);

    doc.setFontSize(11);
    doc.setTextColor(50);
    if (prescriptionList && prescriptionList.length > 0) {
        prescriptionList.forEach((med, index) => {
            doc.text(`${index + 1}. ${fixTurkishChars(med)}`, 25, finalY + 10 + (index * 7));
        });
    } else {
        doc.text(fixTurkishChars("Recete yazilmamistir."), 25, finalY + 10);
    }

    // İMZA
    const signatureY = Math.max(finalY + 40, 250); // Sayfa sonuna yakın ayarla
    doc.setFontSize(10);
    doc.text(fixTurkishChars("Doktor Imzasi:"), 150, signatureY);
    doc.text("_________________", 150, signatureY + 10);

    doc.save(`Rapor_Recete_${appointment.patientName.replace(/\s+/g, "_")}.pdf`);
};
// --- SABİT TANIMLAMALAR ---
const DAYS_OF_WEEK = ["Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi", "Pazar"];
const LEAVE_STORAGE_KEY = 'doctor_leave_dates';

// Sabit çalışma saatleri
const FIXED_SCHEDULE = {
    "Pazartesi": { start: "09:00", end: "17:00" },
    "Salı": { start: "09:00", end: "17:00" },
    "Çarşamba": { start: "09:00", end: "17:00" },
    "Perşembe": { start: "09:00", end: "17:00" },
    "Cuma": { start: "09:00", end: "17:00" },
    "Cumartesi": null,
    "Pazar": null,
};


// --- TARİH YARDIMCI FONKSİYONLARI ---
const formatDate = (dateInput) => {
    if (!dateInput) return '';
    let date;
    if (dateInput instanceof Date) { date = dateInput; } else if (typeof dateInput === 'string') { date = new Date(dateInput.split(' ')[0]); } else { return ''; }
    if (isNaN(date.getTime())) { return ''; }
    try {
        return date.toLocaleDateString('tr-TR', { year: 'numeric', month: '2-digit', day: '2-digit' });
    } catch { return ''; }
};
// Yerel tarihe göre YYYY-MM-DD. Önceden toISOString (UTC) kullanılıyordu: Türkiye'de (UTC+3)
// gece yarısı oluşturulan tarihler bir önceki güne kayıyor, takvimde "bugün" yanlış güne düşüyordu.
const getShortDate = (date) => {
    if (!(date instanceof Date)) { date = new Date(date); }
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
};
const DR_PATHS = {
    left: <path d="m15 18-6-6 6-6" />,
    right: <path d="m9 18 6-6-6-6" />,
    search: <><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></>,
    edit: <><path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" /></>,
    calendar: <><rect x="3" y="4" width="18" height="18" rx="2" /><path d="M16 2v4M8 2v4M3 10h18" /></>,
    user: <><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></>,
};
const DrIcon = ({ name, size = 18 }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{DR_PATHS[name]}</svg>
);
const drInitials = (a, b) => `${a?.[0] ?? ''}${b?.[0] ?? ''}`.toLocaleUpperCase('tr-TR') || '?';
const addDays = (date, days) => {
    const d = new Date(date);
    d.setDate(d.getDate() + days);
    return d;
};
const getStartOfWeek = (date) => {
    const d = new Date(date);
    const day = d.getDay();
    const diff = d.getDate() - (day === 0 ? 6 : day - 1);
    d.setDate(diff);
    d.setHours(0, 0, 0, 0);
    return d;
};


// --- COMPONENT BAŞLANGICI ---
export default function DoctorPage({ user, onLogout }) {

    // --- Randevu, Yükleme ve Genel State'ler ---
    const [appointments, setAppointments] = useState([]);
    const [loading, setLoading] = useState(false);
    const doctorUserId = user.id;
    const [activeSection, setActiveSection] = useState("panel");
    const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
    // --- TAKVİM VE İZİN YÖNETİMİ STATE'LERİ ---
    const [currentWeekStart, setCurrentWeekStart] = useState(getStartOfWeek(new Date()));
    const [expandedDay, setExpandedDay] = useState(null); // takvimde tüm randevuları açılan gün
    const [leaveDates, setLeaveDates] = useState([]); // İzinli günler (YYYY-MM-DD formatında)
    const [leaveDateInput, setLeaveDateInput] = useState(''); // İzin ekleme inputu
    const [leaveLoading, setLeaveLoading] = useState(false);
    // --- PROFİL YÖNETİMİ STATE'LERİ (YENİ EKLENDİ) ---
    const [isEditingProfile, setIsEditingProfile] = useState(false); // YENİ STATE: Görüntüleme/Düzenleme geçişi
    const [profileData, setProfileData] = useState({
        // user objesinden gelen olası alan isimlerini kullan
        firstName: user.firstName || user.first_name || '',
        lastName: user.lastName || user.last_name || '',
        email: user.email || '',
        specialization: user.specialization || 'Yükleniyor...', // Admin tarafından atanan branş
        title: user.title || 'Dr.', // Unvan bilgisini ekledik
        newPassword: '',
        confirmNewPassword: ''
    });
    const [profileLoading, setProfileLoading] = useState(false);
    const [profileMessage, setProfileMessage] = useState({ type: '', text: '' });

    // --- FİLTRE VE DİĞER STATE'LER ---
    const [dateFilter, setDateFilter] = useState('today');
    const [statusFilter, setStatusFilter] = useState('all');
    const [searchTc, setSearchTc] = useState('');
    const [patientInfo, setPatientInfo] = useState(null);
    const [patientError, setPatientError] = useState("");
    const [selectedAppointment, setSelectedAppointment] = useState(null);
    const [patientDetails, setPatientDetails] = useState(null);
    const [patientDetailsError, setPatientDetailsError] = useState(null);
    const [doctorNote, setDoctorNote] = useState('');
    const [quickPatientInfo, setQuickPatientInfo] = useState(null);
    const [queriedPatientAppointments, setQueriedPatientAppointments] = useState([]);
    const [prescriptionList, setPrescriptionList] = useState([]); // Reçetedeki ilaçlar
    const [medicineInput, setMedicineInput] = useState('');      // İlaç arama inputu
    const [currentDrug, setCurrentDrug] = useState("");
    const [dosage, setDosage] = useState("1x1");
    const [timing, setTiming] = useState("Tok");
    const [duration, setDuration] = useState("1 Hafta");
    const [leaveTab, setLeaveTab] = useState("pending");

const handleAddMedicine = () => {
    if (medicineInput.trim()) {
        // İlacı tüm detaylarıyla (Dozaj - Zamanlama - Süre) birleştiriyoruz
        const fullMed = `${medicineInput.trim()} (${dosage} - ${timing} - ${duration})`;
        setPrescriptionList([...prescriptionList, fullMed]);
        setMedicineInput("");
    }
};

const handleAddDrug = () => {
    if (currentDrug.trim()) {
        setPrescriptionList([...prescriptionList, currentDrug.trim()]);
        setCurrentDrug(""); // Inputu temizle
    }
};

const handleSaveAll = async () => {
    // İlaçları virgülle birleştirerek tek bir metin haline getiriyoruz
    const prescriptionString = prescriptionList.join(", ");

    try {
        await updateAppointment(selectedAppointment.id, {
            status: 'completed',
            note: doctorNote, // textarea'daki not
            prescription: prescriptionString // Yeni eklediğimiz alan
        });
        alert("Randevu ve Reçete başarıyla kaydedildi!");
    } catch (error) {
        console.error("Kaydetme hatası:", error);
    }
};


const handleRemoveMedicine = (index) => {
    setPrescriptionList(prescriptionList.filter((_, i) => i !== index));
};

// Modal kapandığında veya açıldığında reçeteyi temizlemek için
// closeModal fonksiyonunuzun içine şunu ekleyin:
const closeModal = () => {
    setSelectedAppointment(null);
    setPrescriptionList([]); // Reçeteyi sıfırla
    setMedicineInput('');
};
const handleDetailsClick = async (appointment) => {
    setSelectedAppointment(appointment);
    setDoctorNote(appointment.doctor_note || '');
    setPrescriptionList(appointment.prescription || []);
    setPatientDetails(null);
    setPatientHistory([]); // Önceki hastanın geçmişini temizle

    setPatientDetailsError(null);

    // Hasta, randevudaki patient_id ile getirilir (TC'si girilmemiş hastalarda TC ile arama çalışmıyordu)
    try {
        const [detail, history] = await Promise.all([
            getPatientById(appointment.patient_id),
            getPatientHistoryById(appointment.patient_id),
        ]);
        setPatientDetails(detail.data);
        setPatientHistory((history.data || []).filter(h => h.id !== appointment.id));
    } catch (error) {
        console.error("Hasta detayları çekilemedi:", error);
        setPatientDetailsError("Hasta bilgileri alınamadı. Lütfen tekrar deneyin.");
    }
};

const handleLeaveSubmit = async (e) => {
    e.preventDefault();
    try {
        await createLeaveRequest(leaveFormData); // Talebi gönder
        alert("İzin talebi başarıyla iletildi.");

        // KRİTİK NOKTA: Listeyi hemen tekrar çek ki "Bekleyenler"e düşsün
        fetchLeaveDates();

        setLeaveFormData({ startDate: '', endDate: '', reason: '' }); // Formu temizle
    } catch (error) {
        console.error("Talep gönderilemedi:", error);
    }
};
const fetchAppointments = async () => {
    if (!doctorUserId) return;

    try {
        setLoading(true);

        const response = await getDoctorAppointments();
        const now = new Date();

        const processedAppointments = (response.data || []).map(app => {
            const now = new Date();
            const appointmentDateTime = new Date(`${app.appointment_date}T${app.time}:00`);
            const isPast = appointmentDateTime.getTime() < now.getTime() || app.status !== 'scheduled';

            return {
                    ...app,
                    patientName: `${app.patient_first_name || ''} ${app.patient_last_name || ''}`.trim() || 'Bilinmiyor',
                    // Backend'den gelen veriyi güvenli bir şekilde al
                    appointmentType: app.appointmentType || "Muayene",
                    isPast
                };
        });

        setAppointments(processedAppointments);

    } catch (error) {
        console.error("Randevular çekilemedi:", error);
        alert("Randevular yüklenirken bir hata oluştu.");
        setAppointments([]);
    } finally {
        setLoading(false);
    }
};

// DoctorPage.jsx içinde, diğer fonksiyonların (handleSaveNote vb.) yanına ekle:
const fetchDoctorProfile = async () => {
    try {
        setProfileLoading(true);
        const response = await getDoctorProfile();
        const data = response.data;

        setProfileData(prev => ({
            ...prev,
            firstName: data.firstName || '',
            lastName: data.lastName || '',
            email: data.email || '',
            specialization: data.specialization || 'Belirtilmedi',
            title: data.title || 'Dr.',
            education: data.education || [],
            newPassword: '',
            confirmNewPassword: ''
        }));
    } catch (error) {
        console.error("Doktor profili alınamadı:", error);
    } finally {
        setProfileLoading(false);
    }
};

useEffect(() => {
    if (doctorUserId) {
        fetchAppointments();
        fetchLeaveDates();
        fetchDoctorProfile(); // Artık dışarıda tanımlı olduğu için burada çalışır
    }
}, [doctorUserId]);
// 1. Fonksiyonu useEffect dışına, bileşen seviyesine taşıyoruz
const fetchLeaveDates = async () => {
    try {
        setLeaveLoading(true);
        const response = await getDoctorLeaveDates();
        // Gelen verinin dizi olduğundan emin olalım
        const data = response.data.leaveDates || [];
        console.log("Backend'den gelen ham veri:", data);
        setLeaveDates(data);
    } catch (error) {
        console.error("Veri çekme hatası:", error);
    } finally {
        setLeaveLoading(false);
    }
};

useEffect(() => {
    if (doctorUserId) {
        fetchLeaveDates();
        fetchDoctorProfile(); // Profil bilgilerini de burada çağırabilirsin
    }
}, [doctorUserId]);


    // --- PROFİL YÖNETİMİ FONKSİYONLARI (YENİ EKLENDİ) ---
    const handleProfileChange = (e) => {
        setProfileData({ ...profileData, [e.target.name]: e.target.value });
    };

    const handleProfileSubmit = async (e) => {
        e.preventDefault();
        setProfileLoading(true);
        setProfileMessage({ type: '', text: '' });

        const { firstName, lastName, email, newPassword, confirmNewPassword } = profileData;

        // Validasyonlar
        if (newPassword && newPassword !== confirmNewPassword) {
            setProfileMessage({ type: 'error', text: 'Yeni şifreler uyuşmuyor.' });
            setProfileLoading(false);
            return;
        }

        const updates = {
            firstName,
            lastName,
            email
        };

        if (newPassword) {
            updates.password = newPassword;
        }

        try {
            await updateDoctorProfile(updates);

            setProfileMessage({ type: 'success', text: 'Profil bilgileri başarıyla güncellendi. Yeni şifre kullandıysanız, bir sonraki girişte geçerli olacaktır.' });

            setProfileData(prev => ({
                ...prev,
                firstName: updates.firstName,
                lastName: updates.lastName,
                email: updates.email,
                newPassword: '',
                confirmNewPassword: ''
            }));

            // Başarılı güncelleme sonrası GÖRÜNTÜLEME moduna geç
            setIsEditingProfile(false); // <--- ÖNEMLİ GEÇİŞ

            if (updates.email !== user.email) {
                 alert("E-posta güncellendi. Değişikliğin tam olarak uygulanması için lütfen çıkış yapıp tekrar giriş yapın.");
            }

        } catch (error) {
            const msg = error.response?.data || "Güncelleme sırasında bir hata oluştu.";
            setProfileMessage({ type: 'error', text: msg });
        } finally {
            setProfileLoading(false);
        }
    };


    const handleAddLeave = async (dateString) => {
        if (!dateString) return;
        const today = getShortDate(new Date());
        if (dateString < today) { return alert("Geçmiş bir tarih için izin ekleyemezsiniz."); }

        // Daha önce eklenmiş veya bekleyen bir talep olup olmadığını kontrol et
        const alreadyExists = leaveDates.some(l => (l.date || l) === dateString);
        if (alreadyExists) { return alert("Bu tarih için zaten bir talebiniz veya onaylanmış izniniz bulunuyor."); }

        try {
                setLeaveLoading(true);
                // Backend'in doktor_id'yi bulması için isteği gönderiyoruz
                await api.post('/doctor/leave-request', {
                    startDate: dateString,
                    endDate: dateString
                });

                alert("Talebiniz iletildi.");
                fetchLeaveDates(); // Listeyi yenile
            } catch (error) {
                console.error("Talep hatası:", error);
            } finally {
                setLeaveLoading(false);
            }
        };

// İzinleri takvim formatına dönüştüren yardımcı fonksiyon
const formattedLeaveEvents = leaveDates
    .filter(leave => leave.status === 'approved') // Sadece onaylıları göster
    .map(leave => ({
        title: 'İzinli',
        start: leave.date, // Veritabanındaki start_date
        allDay: true,
        backgroundColor: '#ef4444', // İzinli olduğu belli olsun (Kırmızı/Turuncu)
        display: 'background' // Takvim kutucuğunu boyar
    }));


    // --- İZİN KALDIRMA FONKSİYONU GÜNCELLENDİ ---
  const handleRemoveLeave = async (dateInput) => {
      // 1. Silinecek tarihin YYYY-MM-DD formatını hazırlayalım
      const d = new Date(dateInput);
      const dateKeyToDelete = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

      if (!window.confirm("Bu talebi iptal etmek istediğinize emin misiniz?")) return;

      try {
          setLeaveLoading(true);

          // 2. Backend'den siliyoruz
          await api.delete(`/doctor/leave-request/${dateKeyToDelete}`);

          // 3. ANLIK GÜNCELLEME: Ekrandaki listeyi filtreleyerek güncelle
          setLeaveDates(prevDates => prevDates.filter(leave => {
              // Mevcut izin objesinin tarihini de aynı formata çevirip karşılaştır
              const currentItemDate = new Date(leave.date || leave);
              const currentItemKey = `${currentItemDate.getFullYear()}-${String(currentItemDate.getMonth() + 1).padStart(2, '0')}-${String(currentItemDate.getDate()).padStart(2, '0')}`;

              return currentItemKey !== dateKeyToDelete; // Eşleşmeyeni tut, eşleşeni (silineni) at
          }));

          alert("İptal edildi.");
      } catch (error) {
          console.error("Silme hatası:", error);
          alert("Silerken bir hata oluştu.");
          // Hata durumunda veriyi tekrar çekip listeyi garantiye alabilirsin
          fetchLeaveDates();
      } finally {
          setLeaveLoading(false);
      }
  };


    useEffect(() => {
        fetchAppointments();
    }, [doctorUserId]);

const [patientHistory, setPatientHistory] = useState([]);

// --- HASTA GEÇMİŞİNİ ÇEKME ---
const fetchPatientHistory = async (tcNo) => {
    try {
        const response = await api.get(`/appointments/patient/tc/${tcNo}`);
        const allApps = response.data || [];

        // İstersen şu anki randevuyu hariç tutabilirsin
        const history = allApps
            .filter(app => app.id !== selectedAppointment?.id)
            .sort(
                (a, b) =>
                    new Date(b.appointment_date) - new Date(a.appointment_date)
            );

        setPatientHistory(history);
    } catch (error) {
        console.error("Geçmiş randevular çekilemedi:", error);
    }
};

// handleAddMedicine ve handleRemoveMedicine zaten görselde var varsayıyorum.
// Asıl önemli olan kaydetme fonksiyonun:

const handleSaveDoctorReport = async () => {
    // 1. İlaç listesini virgülle ayrılmış bir metne dönüştür
    const prescriptionString = prescriptionList.join(", ");

    try {
        // Backend'deki updateAppointment fonksiyonuna gönderiyoruz
        await updateAppointment(app.id, {
            status: 'completed',
            note: doctorNote,           // textarea'daki içerik
            prescription: prescriptionString // Eklenen ilaçların birleşmiş hali
        });

        alert("Randevu başarıyla tamamlandı ve reçete kaydedildi.");
        // Listeyi yenilemek veya modalı kapatmak için gerekli kodlar...
    } catch (error) {
        console.error("Kayıt hatası:", error);
        alert("Kaydedilemedi, lütfen tekrar deneyin.");
    }
};

    // --- HIZLI HASTA BİLGİSİ İŞLEMLERİ ---
    const handleQuickPatientInfoClick = async (tcNo, patientName) => {
        setQuickPatientInfo({ name: patientName, loading: true, data: null, error: null });

        try {
            const response = await getPatientByTc(tcNo);

            const dob = response.data.date_of_birth ? new Date(response.data.date_of_birth) : null;
            const age = dob ? new Date().getFullYear() - dob.getFullYear() : 'Bilinmiyor';
            const phone = response.data.phone_number || response.data.phone || 'N/A';
            const email = response.data.email || 'N/A';

            setQuickPatientInfo({
                name: patientName,
                loading: false,
                data: {
                    ...response.data,
                    age: age,
                    phone_number: phone,
                    email: email,
                },
                error: null
            });
        } catch (error) {
            setQuickPatientInfo({
                name: patientName,
                loading: false,
                data: null,
                error: "Hasta detayları bulunamadı veya TC numarası eksik."
            });
        }
    };

    const closeQuickPatientInfo = () => {
        setQuickPatientInfo(null);
    };






   // src/pages/DoctorPage.jsx (handleSaveNote fonksiyonunun GÜNCELLENMİŞ HALİ)

      const handleSaveNote = async () => {
          if (!selectedAppointment || !selectedAppointment.id) {
              alert("Hata: Randevu bulunamadı.");
              return;
          }

          if (!doctorNote || doctorNote.trim() === "") {
              alert("Kaydetmek için doktor notu alanı boş bırakılamaz.");
              return;
          }

          initializeAuthToken();
              const prescriptionText = prescriptionList.join(", "); // Metne çevirdik

         try {

                 await updateAppointmentStatus(
                     selectedAppointment.id,
                     'completed',
                     doctorNote.trim(),
                     prescriptionText
                 );

             const updatedData = {
                         status: 'completed',
                         doctor_note: doctorNote.trim(),
                         prescription: prescriptionText // Array değil, String!
                     };

              setAppointments(prev =>
                          prev.map(app => app.id === selectedAppointment.id ? { ...app, ...updatedData } : app)
                      );

                      setSelectedAppointment(prev => ({ ...prev, ...updatedData }));

                      alert("Başarıyla veritabanına kaydedildi.");
                  } catch (error) {
                      console.error("Hata:", error);
                  }
              };


    const handleUpdateAppointment = async (appointmentId, newStatus, currentNote = '') => {

        const noteToUse = selectedAppointment ? doctorNote : currentNote;

        const actionText = newStatus === 'completed' ? "tamamlandı" : "iptal edildi";
        const confirm = window.confirm(`Bu randevuyu ${actionText} olarak işaretlediğinizden emin misiniz?`);
        if (!confirm) return;

        try {
            await updateAppointmentStatus(appointmentId, newStatus, noteToUse);

            fetchAppointments();
            closeModal();
            alert(`Randevu ${actionText} olarak işaretlendi.`);
        } catch (error) {
            alert("Randevu durumu güncellenirken hata oluştu.");
        }
    };

//hasta sorgup
 // DoctorPage.jsx içindeki fonksiyon
async function handleSearchTc(e) {
    if (e && e.preventDefault) e.preventDefault();

    // 1. Girdi kontrolü
    if (!searchTc || !searchTc.trim()) {
        setPatientError("Lütfen bir TC numarası giriniz.");
        setPatientInfo(null);
        setQueriedPatientAppointments([]);
        return;
    }

    const trimmed = searchTc.trim();

    try {
        setPatientError(null);
        setPatientInfo(null); // Yeni arama için eski veriyi temizle
        setQueriedPatientAppointments([]);

        // 2. Hasta temel bilgilerini getir
        // api.js içindeki getPatientByTc kullanılıyor
        const response = await getPatientByTc(trimmed);

        if (response.data) {
            setPatientInfo(response.data);

            // 3. Hasta bulunduysa geçmiş randevularını getir
            // api.js içindeki getPatientHistory kullanılıyor
            const historyRes = await getPatientHistory(trimmed);
            setQueriedPatientAppointments(historyRes.data || []);
        }

    } catch (error) {
        console.error("Veri çekme hatası:", error);

        // Backend'den dönen 404 hatasını yakala
        if (error.response && error.response.status === 404) {
            setPatientError("Sistemde bu TC numarasına kayıtlı bir hasta bulunamadı.");
        } else {
            setPatientError("Bilgiler çekilemedi. Lütfen bağlantınızı veya oturumunuzu kontrol edin.");
        }

        setPatientInfo(null);
        setQueriedPatientAppointments([]);
    }
}
    // --- YARDIMCI GÖRÜNÜM FONKSİYONLARI ---

    function getStatusText(status) {
         if (status === 'scheduled') return 'Bekliyor';
         if (status === 'completed') return 'Tamamlandı';
         if (status === 'canceled') return 'İptal Edildi';
         return 'Bilinmiyor';
    }

    function getStatusClass(status) {
        switch (status) {
            case "scheduled":
                return "status-badge status-bekliyor";
            case "completed":
                return "status-badge status-muayene";
            case "canceled":
                return "status-badge status-gelmedi";
            default:
                return "status-badge";
        }
    }

    // --- FİLTRELEME MANTIĞI ---
    const filterAppointments = () => {
        // Tarih filtrelemesi için yardımcı fonksiyonlar
        const getStartOfDay = (daysOffset = 0) => {
            const date = new Date();
            date.setDate(date.getDate() + daysOffset);
            date.setHours(0, 0, 0, 0);
            return date;
        };

        const todayShort = getShortDate(new Date());
        const tomorrowShort = getShortDate(getStartOfDay(1));
        const next7DaysEnd = getStartOfDay(7);

        return appointments.filter(app => {
            const appointmentDate = new Date(app.appointment_date);
            const appDateShort = getShortDate(appointmentDate);

            const statusMatch = statusFilter === 'all' || app.status === statusFilter;
            let dateMatch = false;

            // Tarih filtrelemesi
            if (dateFilter === 'all') {
                dateMatch = true;
            } else if (dateFilter === 'today') {
                dateMatch = appDateShort === todayShort;
            } else if (dateFilter === 'tomorrow') {
                 dateMatch = appDateShort === tomorrowShort;
            } else if (dateFilter === 'next_7_days') {
                const today = getStartOfDay(0);
                dateMatch = appointmentDate >= today && appointmentDate < next7DaysEnd;
            }

            return statusMatch && dateMatch;
        });
    };

    const filteredAppointments = filterAppointments();


    // --- TAKVİM NAVİGASYON HANDLERS ---
    const handlePreviousWeek = () => {
        setCurrentWeekStart(prev => addDays(prev, -7));
    };

    const handleNextWeek = () => {
        setCurrentWeekStart(prev => addDays(prev, 7));
    };



    // --- İSTATİSTİK HESAPLAMALARI (GÜVENLİ VE DOĞRU YER) ---
        const getStats = () => {
            if (!appointments || !Array.isArray(appointments)) {
                return { todayAppointments: 0, weeklyTotal: 0, completedTotal: 0 };
            }
            const todayStr = getShortDate(new Date());
            const weekStart = getStartOfWeek(new Date());
            const weekEnd = addDays(weekStart, 6);

            const todayAppointments = appointments.filter(a =>
                getShortDate(a.appointment_date) === todayStr && a.status === 'scheduled'
            ).length;

            const weeklyTotal = appointments.filter(a => {
                const d = new Date(a.appointment_date);
                return d >= weekStart && d <= weekEnd;
            }).length;

            const completedTotal = appointments.filter(a => a.status === 'completed').length;

            return { todayAppointments, weeklyTotal, completedTotal };
        };

        // Değişkeni burada tanımlıyoruz ki aşağıdaki return bloğu buna erişebilsin
        const stats = getStats();

    // --- RENDER HIZLI HASTA BİLGİ MODALI ---
        function renderQuickPatientInfoModal() {
            if (!quickPatientInfo) return null;

            const { name, loading, data, error } = quickPatientInfo;

const handleDetailsClick = async (appointment) => {
                        setSelectedAppointment(appointment);
                        setDoctorNote(appointment.doctor_note || '');
                        setPrescriptionList(appointment.prescription || []);
                        setPatientDetails(null);
                        setPatientHistory([]); // Önceki hastanın geçmişini temizle

                        // Geçmişi çek
                        fetchPatientHistory(appointment.tc_no);

                        try {
                            const response = await getPatientByTc(appointment.tc_no);
                            setPatientDetails(response.data);
                        } catch (error) {
                            console.error("Hasta detayları çekilemedi:", error);
                        }
                    };

        return (
            <div className="modal-backdrop">
                <div className="modal" style={{ maxWidth: '400px' }}>
                    <h3>👤 {name} - Temel Bilgiler</h3>

                    {loading && <p>Hasta bilgileri yükleniyor...</p>}
                    {error && <p style={{ color: 'red' }}>{error}</p>}

                    {data && (
                        <div className="detail-grid" style={{ marginTop: '15px' }}>
                            <div className="profile-label">TC Kimlik No</div>
                            <div className="profile-value">{data.tc_no || 'N/A'}</div>

                            <div className="profile-label">Yaş</div>
                            <div className="profile-value">{data.age}</div>

                            <div className="profile-label">Doğum Tarihi</div>
                            <div className="profile-value">{formatDate(data.date_of_birth) || 'N/A'}</div>

                            <div className="profile-label">Cinsiyet</div>
                            <div className="profile-value">{data.gender || 'N/A'}</div>

                            <div className="profile-label">Telefon</div>
                            <div className="profile-value">{data.phone_number || 'N/A'}</div>

                            <div className="profile-label">E-posta</div>
                            <div className="profile-value">{data.email || 'N/A'}</div>
                        </div>
                    )}

                    <div className="modal-actions" style={{ marginTop: '20px' }}>
                         <button onClick={closeQuickPatientInfo} className="modal-button modal-cancel">
                            Kapat
                        </button>
                    </div>
                </div>
            </div>
        );
    }
function renderDoctorActionArea() {
    if (!selectedAppointment) return null;

    const isResultAppointment = selectedAppointment.appointmentType === "Sonuç";

    return (
        <div className="doctor-action-card">
            {/* HER İKİ DURUMDA DA GÖRÜNEN: Klinik Not Girişi */}
            <div className="form-field">
                <label>Klinik Notlar / Bulgular</label>
                <textarea
                    className="form-input"
                    value={doctorNote}
                    onChange={(e) => setDoctorNote(e.target.value)}
                    placeholder="Hastanın şikayetleri ve fiziksel muayene bulguları..."
                />
            </div>

            {/* --- DURUM A: MUAYENE RANDEVUSU --- */}
            {!isResultAppointment ? (
                <div style={{ marginTop: '20px', padding: '15px', border: '1px solid #f2c94c', borderRadius: '10px' }}>
                    <h4 style={{ color: '#f39c12' }}>🩺 Muayene İstek Paneli</h4>
                    <p style={{ fontSize: '0.85rem', color: '#666' }}>Lütfen hastadan istediğiniz tetkikleri seçin:</p>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginTop: '10px' }}>
                        <label><input type="checkbox" /> Kan Sayımı (Hemogram)</label>
                        <label><input type="checkbox" /> Biyokimya Paneli</label>
                        <label><input type="checkbox" /> Akciğer Grafisi (Röntgen)</label>
                        <label><input type="checkbox" /> Lomber MR</label>
                    </div>
                </div>
            ) : (
                /* --- DURUM B: SONUÇ RANDEVUSU --- */
                <div style={{ marginTop: '20px' }}>
                    <h4 style={{ color: '#27ae60' }}>💊 Reçete ve Rapor Paneli</h4>

                    {/* Reçete Girişi */}
                    <div className="form-field">
                        <label>Reçete Yaz (İlaçlar ve Kullanım)</label>
                        <textarea
                            className="form-input"
                            value={prescription}
                            onChange={(e) => setPrescription(e.target.value)}
                            placeholder="Örn: Parol 500mg 2x1, Tok karnına..."
                        />
                    </div>

                    {/* Radyolojik Rapor Girişi (Daha önce yazdığımız modül) */}
                    {renderRadiologyReporting()}
                </div>
            )}

            <button className="appointment-submit" style={{ marginTop: '20px' }}>
                {isResultAppointment ? "Süreci Tamamla ve Kaydet" : "Tetkikleri İste ve Notu Kaydet"}
            </button>
        </div>
    );
}
    // --- RENDER APPOINTMENT DETAY MODALI ---
    function renderAppointmentDetailModal() {
        if (!selectedAppointment) return null;

        const app = selectedAppointment;

        const isResultAppointment =
            (app.appointmentType && app.appointmentType.toString().toLowerCase() === "sonuç") ||
            (app.reason && app.reason.toLowerCase().includes("sonuç"));

        console.log("Seçilen Randevu Tipi (İşlenmiş):", isResultAppointment ? "Sonuç" : "Muayene");
        return (
            <div className="modal-backdrop">
                <div className="modal appointment-detail-modal" style={{ maxWidth: '800px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '15px' }}>
                        <h3 style={{ margin: 0 }}>{app.patientName} Randevu Detayları</h3>
                        <span style={{
                            padding: '4px 12px',
                            borderRadius: '20px',
                            fontSize: '0.85rem',
                            fontWeight: 'bold',
                            backgroundColor: isResultAppointment ? '#e8f4fd' : '#fff9db',
                            color: isResultAppointment ? '#2980b9' : '#f39c12',
                            border: `1px solid ${isResultAppointment ? '#3498db' : '#f2c94c'}`
                        }}>
                            {isResultAppointment ? "📋 SONUÇ RANDEVUSU" : "🩺 MUAYENE RANDEVUSU"}
                        </span>
                    </div>

                    {patientDetailsError ? (
                        <div className="dr-alert" role="alert">{patientDetailsError}</div>
                    ) : !patientDetails ? (
                        <p className="ad-muted" style={{ textAlign: 'center', margin: '20px 0' }}>Hasta bilgileri yükleniyor…</p>
                    ) : (() => {
                        const p = patientDetails;
                        const age = p.date_of_birth ? (() => {
                            const b = new Date(p.date_of_birth), n = new Date();
                            return n.getFullYear() - b.getFullYear() - (n < new Date(n.getFullYear(), b.getMonth(), b.getDate()) ? 1 : 0);
                        })() : null;
                        const missing = [!p.tc_no && 'TC', !p.date_of_birth && 'doğum tarihi', !p.blood_type && 'kan grubu', !p.phone_number && 'telefon'].filter(Boolean);
                        return (
                            <div>
                                <div className="dr-patient">
                                    <div className="ad-avatar" aria-hidden="true">{drInitials(p.first_name, p.last_name)}</div>
                                    <div>
                                        <div style={{ fontWeight: 700, fontSize: '1.1rem' }}>{p.first_name} {p.last_name}</div>
                                        <div className="ad-muted">
                                            {p.tc_no ? `TC ${p.tc_no}` : 'TC girilmemiş'}
                                            {p.phone_number && ` · ${p.phone_number}`}
                                            {p.email && ` · ${p.email}`}
                                        </div>
                                    </div>
                                </div>
                                <dl className="dr-facts">
                                    <div className={`dr-fact ${p.tc_no ? '' : 'alert'}`}><dt>TC kimlik</dt><dd>{p.tc_no || 'Girilmemiş'}</dd></div>
                                    <div className="dr-fact"><dt>Randevu</dt><dd>{new Date(app.appointment_date).toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' })} · {app.time}</dd></div>
                                    <div className="dr-fact"><dt>Yaş / Cinsiyet</dt><dd>{[age !== null && `${age}`, p.gender].filter(Boolean).join(' · ') || '–'}</dd></div>
                                    <div className="dr-fact"><dt>Kan grubu</dt><dd>{p.blood_type || '–'}</dd></div>
                                    <div className="dr-fact"><dt>Boy / Kilo</dt><dd>{p.height ? `${p.height} cm` : '–'} / {p.weight ? `${p.weight} kg` : '–'}</dd></div>
                                    <div className={`dr-fact ${p.allergies ? 'alert' : ''}`}><dt>Alerjiler</dt><dd>{p.allergies || 'Bilinen yok'}</dd></div>
                                    <div className="dr-fact"><dt>Kronik hastalıklar</dt><dd>{p.diseases || 'Bilinen yok'}</dd></div>
                                    <div className="dr-fact"><dt>Şikâyet</dt><dd>{app.reason || '–'}</dd></div>
                                    <div className="dr-fact"><dt>Önceki ziyaret</dt><dd>{patientHistory.length} kayıt</dd></div>
                                </dl>
                                {missing.length > 0 && (
                                    <p className="dr-help" style={{ color: 'var(--warning)' }}>
                                        Hasta profilinde eksik bilgi var: {missing.join(', ')}. Hasta bunları kendi Profil sayfasından doldurabilir.
                                    </p>
                                )}
                            </div>
                        );
                    })()}

                    {/* --- ORTAK ALAN: DOKTOR NOTU --- */}
                    <div className="form-field full-width" style={{ marginTop: '20px' }}>
                        <label style={{ fontWeight: 'bold', display: 'block', marginBottom: '8px' }}>✍️ Klinik Bulgular ve Muayene Notu</label>
                        <textarea
                            className="form-input"
                            rows="4"
                            value={doctorNote}
                            onChange={(e) => setDoctorNote(e.target.value)}
                            placeholder="Hastanın şikayetleri ve fiziksel muayene bulgularını giriniz..."
                        />
                    </div>

                    {/* --- KOŞULLU ALANLAR --- */}
                    {!isResultAppointment ? (
                        /* DURUM A: MUAYENE - TETKİK İSTEMİ */
                        <div style={{ marginTop: '20px', padding: '15px', backgroundColor: '#fffdf5', border: '1px dashed #f2c94c', borderRadius: '8px' }}>
                            <h4 style={{ color: '#856404', marginTop: 0 }}>🔬 Tetkik İstemi (Laboratuvar & Radyoloji)</h4>
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                                <label style={{ cursor: 'pointer' }}><input type="checkbox" onChange={(e) => e.target.checked && setDoctorNote(prev => prev + "\n- Tam Kan Sayımı (Hemogram) istendi.")} /> Tam Kan Sayımı</label>
                                <label style={{ cursor: 'pointer' }}><input type="checkbox" onChange={(e) => e.target.checked && setDoctorNote(prev => prev + "\n- Biyokimya Paneli istendi.")} /> Biyokimya</label>
                                <label style={{ cursor: 'pointer' }}><input type="checkbox" onChange={(e) => e.target.checked && setDoctorNote(prev => prev + "\n- Akciğer Grafisi (Röntgen) istendi.")} /> Röntgen</label>
                                <label style={{ cursor: 'pointer' }}><input type="checkbox" onChange={(e) => e.target.checked && setDoctorNote(prev => prev + "\n- Bölgesel MR Görüntüleme istendi.")} /> MR / BT</label>
                            </div>
                        </div>
                    ) : (
                        /* DURUM B: SONUÇ - REÇETE VE RADYOLOJİ RAPORU */
                        <div style={{ marginTop: '20px' }}>
                            <div style={{ padding: '15px', backgroundColor: '#f0f9ff', border: '1px solid #bae6fd', borderRadius: '8px', marginBottom: '20px' }}>
                                <h4 style={{ color: '#0369a1', marginTop: 0 }}>💊 Reçete Düzenleme</h4>
                                <div style={{ display: 'flex', gap: '10px', marginBottom: '10px' }}>
                                    <input
                                        type="text"
                                        className="form-input"
                                        style={{ flex: 2 }}
                                        placeholder="İlaç adı..."
                                        value={medicineInput}
                                        onChange={(e) => setMedicineInput(e.target.value)}
                                    />
                                    <button type="button" onClick={handleAddMedicine} className="action-button action-success">Ekle</button>
                                </div>
                                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                                    {prescriptionList.map((med, index) => (
                                        <span key={index} style={{ backgroundColor: '#e0f2fe', color: '#0369a1', padding: '4px 10px', borderRadius: '15px', fontSize: '13px', display: 'flex', alignItems: 'center', gap: '5px' }}>
                                            {med} <button onClick={() => handleRemoveMedicine(index)} style={{ border: 'none', background: 'none', color: '#ef4444', cursor: 'pointer' }}>×</button>
                                        </span>
                                    ))}
                                </div>
                            </div>

                            {/* Radyoloji Rapor Modülü */}
                            {renderRadiologyReporting()}
                        </div>
                    )}

                    <div className="modal-actions" style={{ marginTop: '25px', borderTop: '1px solid #eee', paddingTop: '15px' }}>
                        <button
                            onClick={() => generatePDFReport(app, patientDetails, profileData, prescriptionList)}
                            className="modal-button"
                            style={{ backgroundColor: '#28a745', color: 'white' }}
                        >
                            📄 Rapor & Reçete PDF
                        </button>
                        <button onClick={handleSaveNote} className="modal-button modal-save">
                            {isResultAppointment ? "Sonucu Kaydet" : "Muayeneyi Kaydet"}
                        </button>
                        <button onClick={closeModal} className="modal-button modal-cancel">Kapat</button>
                    </div>
                </div>
            </div>
        );
    }


    // --- YENİ BİLEŞEN: İZİN YÖNETİMİ ---
   function renderLeaveManagement() {
       const safeLeaves = Array.isArray(leaveDates) ? leaveDates : [];
       const statusOf = (l) => (l.status ? l.status.toLowerCase() : 'pending');
       const TABS = [
           { id: 'pending', label: 'Bekleyen', badge: 'Onay bekliyor', empty: 'Bekleyen izin talebin yok', hint: 'Yukarıdan yeni bir talep oluşturabilirsin.' },
           { id: 'approved', label: 'Onaylanan', badge: 'Onaylandı', empty: 'Onaylanmış iznin yok', hint: 'Yönetici onayladığında burada görünür.' },
           { id: 'rejected', label: 'Reddedilen', badge: 'Reddedildi', empty: 'Reddedilmiş talebin yok', hint: '' },
       ];
       const tab = TABS.find(t => t.id === leaveTab) || TABS[0];
       const filteredLeaves = safeLeaves.filter(l => statusOf(l) === tab.id)
           .sort((a, b) => new Date(a.date || a) - new Date(b.date || b));
       const daysFromToday = (d) => {
           const a = new Date(d); a.setHours(0, 0, 0, 0);
           const t = new Date(); t.setHours(0, 0, 0, 0);
           const n = Math.round((a - t) / 86400000);
           return n === 0 ? 'bugün' : n === 1 ? 'yarın' : n > 0 ? `${n} gün sonra` : `${-n} gün önce`;
       };

       return (
           <div className="ad-page">
               <div className="ad-header">
                   <div>
                       <h1>İzin Yönetimi</h1>
                       <p>İzin talebi oluştur ve taleplerinin durumunu takip et.</p>
                   </div>
               </div>

               <section className="ad-panel" style={{ marginBottom: 24 }}>
                   <h2>Yeni izin talebi</h2>
                   <form className="dr-form" onSubmit={(e) => { e.preventDefault(); if (leaveDateInput) { handleAddLeave(leaveDateInput); setLeaveDateInput(''); } }}>
                       <div className="dr-field">
                           <label htmlFor="leave-date">İzin günü</label>
                           <input id="leave-date" type="date" value={leaveDateInput}
                               onChange={(e) => setLeaveDateInput(e.target.value)} min={getShortDate(new Date())} />
                       </div>
                       <button type="submit" className="ad-btn ad-btn-primary" disabled={!leaveDateInput || leaveLoading}>
                           {leaveLoading ? 'Gönderiliyor…' : 'Talebi gönder'}
                       </button>
                   </form>
                   <p className="dr-help">Talep yöneticiye gider. Onaylanan günlerde hastalar sana randevu alamaz.</p>
               </section>

               <div className="leave-stats" role="tablist" aria-label="İzin durumu">
                   {TABS.map(t => (
                       <button key={t.id} role="tab" aria-selected={tab.id === t.id} className={`leave-stat ${t.id}`} onClick={() => setLeaveTab(t.id)}>
                           <span className="leave-stat-label"><span className="dot" />{t.label}</span>
                           <span className="leave-stat-count">{safeLeaves.filter(l => statusOf(l) === t.id).length}</span>
                       </button>
                   ))}
               </div>

               <div className="leave-grid" role="tabpanel">
                   {filteredLeaves.length > 0 ? filteredLeaves.map((leave, index) => {
                       const d = leave.date || leave;
                       return (
                           <article key={index} className="leave-card">
                               <div className="leave-card-top">
                                   <div className="leave-avatar" aria-hidden="true"><DrIcon name="calendar" /></div>
                                   <div>
                                       <div className="dr-leave-date">{new Date(d).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' })}</div>
                                       <div className="dr-leave-sub" style={{ textTransform: 'capitalize' }}>
                                           {new Date(d).toLocaleDateString('tr-TR', { weekday: 'long' })} · {daysFromToday(d)}
                                       </div>
                                   </div>
                                   <span className={`leave-badge ${tab.id}`}>{tab.badge}</span>
                               </div>
                               {tab.id === 'pending' && (
                                   <div className="leave-actions">
                                       <button className="btn-reject" onClick={() => handleRemoveLeave(d)}>Talebi iptal et</button>
                                   </div>
                               )}
                           </article>
                       );
                   }) : (
                       <div className="leave-empty">
                           <DrIcon name="calendar" size={40} />
                           <strong>{tab.empty}</strong>
                           {tab.hint && <p>{tab.hint}</p>}
                       </div>
                   )}
               </div>
           </div>
       );
   }

    // ---------------------------------------------------------------------
    // --- PROFİL YÖNETİMİ BİLEŞENLERİ (Görüntüleme/Düzenleme Geçişi) ---
    // ---------------------------------------------------------------------
// --- PROFİL BİLGİLERİNİ BACKEND'DEN ÇEK (ZORUNLU) ---
// DoctorPage.jsx içindeki useEffect
// DoctorPage.jsx içindeki useEffect
useEffect(() => {
    async function fetchDoctorProfile() {
        try {
            setProfileLoading(true);
            const response = await getDoctorProfile();
            const data = response.data; // Konsoldaki o obje burası

            setProfileData(prev => ({
                ...prev,
                firstName: data.firstName || '',
                lastName: data.lastName || '',
                email: data.email || '',
                specialization: data.specialization || 'Belirtilmedi',
                title: data.title || 'Dr.',
                education: data.education || [],
                newPassword: '',
                confirmNewPassword: ''
            }));

        } catch (error) {
            console.error("Doktor profili alınamadı:", error);
        } finally {
            setProfileLoading(false);
        }
    }
    fetchDoctorProfile();
}, []);
function renderRadiologyReporting() {
    return (
        <div className="card" style={{ animation: 'fadeIn 0.5s ease-in' }}>
            <h2 style={{ color: '#2c3e50', marginBottom: '20px', display: 'flex', alignItems: 'center', gap: '10px' }}>
                <span style={{ fontSize: '1.6rem' }}>📝</span> Radyoloji Rapor Girişi
            </h2>

            <form style={{ display: 'grid', gap: '20px' }}>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '15px' }}>
                    <div className="form-field">
                        <label>Tetkik Türü</label>
                        <select className="form-input">
                            <option value="MR">MR (Emar)</option>
                            <option value="X-RAY">Röntgen (X-Ray)</option>
                            <option value="CT">Tomografi (BT)</option>
                            <option value="USG">Ultrason (USG)</option>
                        </select>
                    </div>
                    <div className="form-field">
                        <label>Tetkik Bölgesi</label>
                        <input type="text" className="form-input" placeholder="Örn: Lomber Spinal, Akciğer PA vb." />
                    </div>
                </div>

                <div className="form-field">
                    <label>Klinik Bulgular ve Rapor Detayı</label>
                    <textarea
                        className="form-input"
                        rows="6"
                        placeholder="Radyolojik bulguları detaylıca buraya yazınız..."
                        style={{ resize: 'vertical' }}
                    ></textarea>
                </div>

                <div className="form-field">
                    <label>Sonuç / Kanı</label>
                    <input type="text" className="form-input" placeholder="Özet sonuç cümlesini giriniz..." />
                </div>

                <div style={{
                    padding: '15px',
                    backgroundColor: '#fffcf0',
                    border: '1px dashed #f2c94c',
                    borderRadius: '8px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px'
                }}>
                    <span style={{ fontSize: '1.2rem' }}>🖼️</span>
                    <div style={{ fontSize: '0.85rem', color: '#856404' }}>
                        <strong>Görüntü Ekleme:</strong> Görüntü dosyaları (DICOM/JPG) PACS sisteminden otomatik olarak eşleşecektir.
                    </div>
                </div>

                <div style={{ display: 'flex', gap: '10px', marginTop: '10px' }}>
                    <button type="button" className="appointment-submit" style={{ flex: 2, backgroundColor: '#2ecc71', color: '#fff' }}>
                        ✅ Raporu Onayla ve Yayınla
                    </button>
                    <button type="button" className="btn-secondary" style={{ flex: 1 }}>
                        Taslak Olarak Kaydet
                    </button>
                </div>
            </form>
        </div>
    );
}
    // --- 1. RENDER PROFİL GÖRÜNTÜLEME MODU (DÜZELTİLDİ) ---
   function renderProfileView() {
       const edu = (Array.isArray(profileData.education) ? profileData.education : String(profileData.education || '').split('\n'))
           .map(x => String(x).trim()).filter(Boolean);

       return (
           <div className="ad-page" style={{ maxWidth: 900 }}>
               <section className="ad-panel" style={{ marginBottom: 16 }}>
                   <div className="dr-profile-hero">
                       <div className="ad-avatar" aria-hidden="true">{drInitials(profileData.firstName, profileData.lastName)}</div>
                       <div style={{ flex: 1, minWidth: 200 }}>
                           <h2>{profileData.title} {profileData.firstName} {profileData.lastName}</h2>
                           <span className="ad-chip">{profileData.specialization}</span>
                       </div>
                       <button className="ad-btn" onClick={() => { setIsEditingProfile(true); setProfileMessage({ type: '', text: '' }); }}>
                           <DrIcon name="edit" size={16} /> Bilgileri düzenle
                       </button>
                   </div>
               </section>

               <div className="ad-two" style={{ gridTemplateColumns: '1fr 1fr' }}>
                   <section className="ad-panel">
                       <h2>Hesap bilgileri</h2>
                       <dl className="dr-info">
                           <div><dt>Ad soyad</dt><dd>{profileData.firstName} {profileData.lastName}</dd></div>
                           <div><dt>Unvan</dt><dd>{profileData.title}</dd></div>
                           <div><dt>Uzmanlık</dt><dd>{profileData.specialization}</dd></div>
                           <div><dt>E-posta</dt><dd>{profileData.email}</dd></div>
                       </dl>
                   </section>

                   <section className="ad-panel">
                       <h2>Eğitim ve akademik geçmiş</h2>
                       {edu.length > 0 ? (
                           <ul className="dr-timeline">{edu.map((e, i) => <li key={i}>{e}</li>)}</ul>
                       ) : (
                           <p className="ad-muted" style={{ margin: 0 }}>Henüz eklenmemiş. “Bilgileri düzenle” ile ekleyebilirsin.</p>
                       )}
                   </section>
               </div>
           </div>
       );
   }

    function renderProfileEdit() {
        return (
            <div style={{ maxWidth: '800px', margin: '0 auto', animation: 'fadeIn 0.5s ease' }}>
                <h1 style={{ fontSize: "26px", fontWeight: '800', marginBottom: "25px", color: '#2c3e50' }}>
                    ✍️ Hesap Ayarlarını Düzenle
                </h1>

                <div className="card" style={{ padding: '35px', borderRadius: '20px', boxShadow: '0 10px 30px rgba(0,0,0,0.05)' }}>
                    <form onSubmit={handleProfileSubmit}>
                        <h3 style={{ marginTop: 0, marginBottom: '25px', color: '#34495e', borderBottom: '1px solid #eee', paddingBottom: '10px' }}>
                            Kişisel Bilgiler
                        </h3>

                        {profileMessage.text && (
                            <div style={{
                                padding: '12px', borderRadius: '8px', marginBottom: '20px',
                                backgroundColor: profileMessage.type === 'error' ? '#fff5f5' : '#f0fff4',
                                color: profileMessage.type === 'error' ? '#e74c3c' : '#27ae60',
                                border: `1px solid ${profileMessage.type === 'error' ? '#feb2b2' : '#9ae6b4'}`
                            }}>
                                {profileMessage.type === 'error' ? '❌ ' : '✅ '} {profileMessage.text}
                            </div>
                        )}

                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px' }}>
                            <div className="form-group">
                                <label style={fLabelStyle}>Ad</label>
                                <input type="text" name="firstName" style={fInputStyle} value={profileData.firstName} onChange={handleProfileChange} required />
                            </div>
                            <div className="form-group">
                                <label style={fLabelStyle}>Soyad</label>
                                <input type="text" name="lastName" style={fInputStyle} value={profileData.lastName} onChange={handleProfileChange} required />
                            </div>
                            <div className="form-group">
                                <label style={fLabelStyle}>E-posta</label>
                                <input type="email" name="email" style={fInputStyle} value={profileData.email} onChange={handleProfileChange} required />
                            </div>
                            <div className="form-group">
                                <label style={fLabelStyle}>Unvan (Sabit)</label>
                                <input type="text" style={{...fInputStyle, backgroundColor: '#f8f9fa', cursor: 'not-allowed'}} value={profileData.title} disabled />
                            </div>
                        </div>

                        <h3 style={{ marginTop: '40px', marginBottom: '20px', color: '#34495e', borderBottom: '1px solid #eee', paddingBottom: '10px' }}>
                            Güvenlik Ayarları
                        </h3>

                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px' }}>
                             <div className="form-group">
                                <label style={fLabelStyle}>Yeni Şifre</label>
                                <input type="password" name="newPassword" style={fInputStyle} value={profileData.newPassword} onChange={handleProfileChange} placeholder="••••••••" />
                            </div>
                            <div className="form-group">
                                <label style={fLabelStyle}>Yeni Şifre (Tekrar)</label>
                                <input type="password" name="confirmNewPassword" style={fInputStyle} value={profileData.confirmNewPassword} onChange={handleProfileChange} placeholder="••••••••" />
                            </div>
                        </div>

                        <div style={{ display: 'flex', gap: '15px', marginTop: '40px', justifyContent: 'flex-end' }}>
                            <button type="button" onClick={() => setIsEditingProfile(false)} style={cancelButtonStyle}>
                                İptal Et
                            </button>
                            <button type="submit" disabled={profileLoading} style={saveButtonStyle}>
                                {profileLoading ? 'Güncelleniyor...' : 'Değişiklikleri Kaydet'}
                            </button>
                        </div>
                    </form>
                </div>
            </div>
        );
    }
const pLabelStyle = { fontSize: '0.7rem', fontWeight: '800', color: '#bdc3c7', letterSpacing: '1px', marginBottom: '5px', display: 'block' };
const pValueStyle = { fontSize: '1.1rem', fontWeight: '600', color: '#34495e', display: 'flex', alignItems: 'center' };
const pButtonStyle = { marginTop: '30px', padding: '12px 25px', backgroundColor: '#f39c12', color: 'white', border: 'none', borderRadius: '10px', fontWeight: 'bold', cursor: 'pointer', boxShadow: '0 4px 15px rgba(243, 156, 18, 0.2)' };

const fLabelStyle = { display: 'block', marginBottom: '8px', fontWeight: '600', color: '#555', fontSize: '0.85rem' };
const fInputStyle = { width: '100%', padding: '12px', borderRadius: '10px', border: '2px solid #edf2f7', outline: 'none' };

const saveButtonStyle = { padding: '12px 30px', backgroundColor: '#2ecc71', color: 'white', border: 'none', borderRadius: '10px', fontWeight: '700', cursor: 'pointer' };
const cancelButtonStyle = { padding: '12px 30px', backgroundColor: '#ecf0f1', color: '#7f8c8d', border: 'none', borderRadius: '10px', fontWeight: '700', cursor: 'pointer' };
    // --- 3. ANA PROFİL YÖNETİMİ BİLEŞENİ (Geçiş Kontrolü) ---
    function renderProfileManagement() {
        return isEditingProfile ? renderProfileEdit() : renderProfileView();
    }


    // --- GÜNCELLENMİŞ BİLEŞEN: ÇALIŞMA TAKVİMİ (Haftalık Görünüm) ---
    function renderWorkCalendar() {
        const weekStart = currentWeekStart;
        const weekEnd = addDays(currentWeekStart, 6);
        const todayKey = getShortDate(new Date());

        const appsByDate = appointments.reduce((acc, app) => {
            if (app.status === 'canceled') return acc;
            const k = getShortDate(app.appointment_date);
            (acc[k] = acc[k] || []).push(app);
            return acc;
        }, {});

        const weekData = Array.from({ length: 7 }, (_, i) => {
            const date = addDays(weekStart, i);
            const dayName = date.toLocaleDateString('tr-TR', { weekday: 'long' });
            const dateKey = getShortDate(date);
            const apps = (appsByDate[dateKey] || []).sort((a, b) => (a.time || '').localeCompare(b.time || ''));
            const isLeaveDay = leaveDates.some(l => {
                const lDate = l.date ? getShortDate(l.date) : (typeof l === 'string' ? l : null);
                return lDate === dateKey && l.status === 'approved';
            });
            return { date, dayName, dateKey, schedule: FIXED_SCHEDULE[dayName], apps, isLeaveDay, isToday: dateKey === todayKey };
        });
        const total = weekData.reduce((n, d) => n + d.apps.length, 0);
        const busiest = weekData.reduce((b, d) => (d.apps.length > (b?.apps.length || 0) ? d : b), null);
        const isThisWeek = getShortDate(getStartOfWeek(new Date())) === getShortDate(weekStart);
        const fmtShort = (d) => d.toLocaleDateString('tr-TR', { day: 'numeric', month: 'long' });

        return (
            <div className="ad-page">
                <div className="ad-header">
                    <div>
                        <h1>Çalışma Takvimi</h1>
                        <p>
                            {total === 0 ? 'Bu hafta randevu yok' : `Bu hafta ${total} randevu`}
                            {busiest && ` · en yoğun gün: ${busiest.dayName} (${busiest.apps.length})`}
                        </p>
                    </div>
                    <div className="dr-weeknav">
                        {!isThisWeek && <button className="ad-btn ad-btn-sm" onClick={() => setCurrentWeekStart(getStartOfWeek(new Date()))}>Bu hafta</button>}
                        <button className="dr-icon-btn" onClick={handlePreviousWeek} aria-label="Önceki hafta"><DrIcon name="left" /></button>
                        <span className="range">{fmtShort(weekStart)} – {fmtShort(weekEnd)} {weekEnd.getFullYear()}</span>
                        <button className="dr-icon-btn" onClick={handleNextWeek} aria-label="Sonraki hafta"><DrIcon name="right" /></button>
                    </div>
                </div>

                <div className="dr-week">
                    {weekData.map(d => {
                        const cls = d.isLeaveDay ? 'leave' : !d.schedule ? 'closed' : '';
                        return (
                            <section key={d.dateKey} className={`dr-day ${cls} ${d.isToday ? 'today' : ''}`} aria-label={`${d.dayName} ${fmtShort(d.date)}`}>
                                <div className="dr-day-head">
                                    <span className="dr-day-name">{d.date.toLocaleDateString('tr-TR', { weekday: 'short' })}</span>
                                    <span className="dr-day-num">{d.date.getDate()}</span>
                                </div>
                                {d.isToday && <span className="dr-pill today">Bugün</span>}
                                {d.isLeaveDay ? <span className="dr-pill leave">İzinli</span>
                                    : !d.schedule ? <span className="dr-pill closed">Kapalı</span>
                                    : <span className="dr-hours">{d.schedule.start} – {d.schedule.end}</span>}

                                <div className="dr-slots">
                                    {(expandedDay === d.dateKey ? d.apps : d.apps.slice(0, 4)).map(a => (
                                        <button key={a.id} type="button" className={`dr-slot ${a.status === 'completed' ? 'completed' : ''}`}
                                            onClick={() => handleDetailsClick(a)} title={`${a.time} ${a.patientName}: detayları aç`}
                                            aria-label={`${a.time} ${a.patientName} randevusunun detaylarını aç`}>
                                            <b>{a.time}</b> <span className="dr-slot-name">{a.patientName}</span>
                                            {a.reason && <span className="dr-slot-reason">{a.reason}</span>}
                                        </button>
                                    ))}
                                    {d.apps.length > 4 && (
                                        <button className="dr-more" aria-expanded={expandedDay === d.dateKey}
                                            onClick={() => setExpandedDay(expandedDay === d.dateKey ? null : d.dateKey)}>
                                            {expandedDay === d.dateKey ? 'Daha az göster' : `+${d.apps.length - 4} randevu daha`}
                                        </button>
                                    )}
                                    {d.schedule && !d.isLeaveDay && (
                                        <span className="dr-count"><strong>{d.apps.length}</strong> randevu</span>
                                    )}
                                </div>
                            </section>
                        );
                    })}
                </div>
            </div>
        );
    }

    // --- SIDEBAR VE ANA RENDER İŞLEMLERİ ---
    const sectionButtonClass = (section) =>
        "sidebar-button" +
        (activeSection === section ? " sidebar-button-active" : "");


    // --- ANA RENDER ---
    return (
      <div className="app-layout">
        {/* Modal bileşenleri */}
        {renderAppointmentDetailModal && renderAppointmentDetailModal()}
        {renderQuickPatientInfoModal && renderQuickPatientInfoModal()}

        {/* SOL: SIDEBAR */}
        <aside className={`app-sidebar ${isSidebarCollapsed ? "collapsed" : ""}`}>
          <div>
            <h2 className="app-sidebar-title">Cankaya Hospital</h2>

            {/* SIDEBAR DARALT BUTONU */}
            <button
              className="sidebar-toggle"
              onClick={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
              aria-label={isSidebarCollapsed ? "Menüyü genişlet" : "Menüyü daralt"}
            >
              <DrIcon name={isSidebarCollapsed ? "right" : "left"} size={16} />
            </button>

            {/* DOKTOR PROFİL ALANI */}
            <div className="doctor-sidebar-profile">
              <div className="doctor-avatar">
                {profileData ? (
                  profileData.firstName?.charAt(0) + profileData.lastName?.charAt(0)
                ) : null}
              </div>

              {!isSidebarCollapsed && profileData && (
                <div className="doctor-info">
                  <div className="doctor-name">
                    {profileData.title} {profileData.firstName} {profileData.lastName}
                  </div>
                  <div className="doctor-branch">
                    {profileData.specialization}
                  </div>
                </div>
              )}
            </div>

            {/* MENÜ BUTONLARI */}
            <div className="sidebar-buttons">
              <button
                className={sectionButtonClass("panel")}
                onClick={() => setActiveSection("panel")}
              >
                Randevular
              </button>

              <button
                className={sectionButtonClass("calendar")}
                onClick={() => setActiveSection("calendar")}
                style={{ marginTop: "8px" }}
              >
                Çalışma Takvimi
              </button>

              <button
                className={sectionButtonClass("leave")}
                onClick={() => setActiveSection("leave")}
                style={{ marginTop: "8px" }}
              >
                İzin Yönetimi
              </button>

              <button
                className={sectionButtonClass("search")}
                onClick={() => setActiveSection("search")}
                style={{ marginTop: "8px" }}
              >
                Hasta Sorgula
              </button>

              <button
                className={sectionButtonClass("profile")}
                onClick={() => { setActiveSection("profile"); setIsEditingProfile(false); }}
                style={{ marginTop: "8px" }}
              >
                Profil/Hesap Ayarları
              </button>



              <button onClick={onLogout} className="logout-button">
                Çıkış
              </button>
            </div>
          </div>
        </aside>

        {/* SAĞ: BODY */}
        <main className="app-main">
          {/* --- HASTA SORGULA --- */}
          {activeSection === "search" && (
              <div className="ad-page">
                  <div className="ad-header">
                      <div>
                          <h1>Hasta Sorgula</h1>
                          <p>TC kimlik numarasıyla hastanın bilgilerine ve tıbbi geçmişine ulaş.</p>
                      </div>
                  </div>

                  <section className="ad-panel" style={{ marginBottom: 16 }}>
                      <form className="dr-search" onSubmit={handleSearchTc} role="search">
                          <label htmlFor="tc-search" className="visually-hidden">TC kimlik numarası</label>
                          <input id="tc-search" type="text" inputMode="numeric" maxLength={11} autoComplete="off"
                              placeholder="11 haneli TC kimlik no" value={searchTc}
                              onChange={(e) => setSearchTc(e.target.value.replace(/\D/g, ''))} />
                          <button type="submit" className="ad-btn ad-btn-primary" disabled={searchTc.length !== 11}>
                              <DrIcon name="search" size={16} /> Ara
                          </button>
                      </form>
                      {patientError && <div className="dr-alert" role="alert">{patientError}</div>}
                  </section>

                  {!patientInfo && !patientError && (
                      <div className="ad-empty">
                          <strong>Henüz arama yapılmadı</strong>
                          Hastanın TC kimlik numarasını girip “Ara”ya bas.
                      </div>
                  )}

                  {patientInfo && (
                      <div>
                          <section className="ad-panel">
                              <div className="dr-patient">
                                  <div className="ad-avatar" aria-hidden="true">{drInitials(patientInfo.first_name, patientInfo.last_name)}</div>
                                  <div>
                                      <h2 style={{ margin: 0, fontSize: '1.3rem' }}>{patientInfo.first_name} {patientInfo.last_name}</h2>
                                      <div className="ad-muted">TC {patientInfo.tc_no}{patientInfo.email ? ` · ${patientInfo.email}` : ''}</div>
                                  </div>
                              </div>
                              <dl className="dr-facts">
                                  <div className="dr-fact"><dt>Doğum tarihi</dt><dd>{formatDate(patientInfo.date_of_birth) || '–'}</dd></div>
                                  <div className="dr-fact"><dt>Cinsiyet</dt><dd>{patientInfo.gender || '–'}</dd></div>
                                  <div className="dr-fact"><dt>Kan grubu</dt><dd>{patientInfo.blood_type || '–'}</dd></div>
                                  <div className="dr-fact"><dt>Boy / Kilo</dt><dd>{patientInfo.height ? `${patientInfo.height} cm` : '–'} / {patientInfo.weight ? `${patientInfo.weight} kg` : '–'}</dd></div>
                                  <div className={`dr-fact ${patientInfo.allergies ? 'alert' : ''}`}><dt>Alerjiler</dt><dd>{patientInfo.allergies || 'Bilinen yok'}</dd></div>
                                  <div className="dr-fact"><dt>Kronik hastalıklar</dt><dd>{patientInfo.diseases || 'Bilinen yok'}</dd></div>
                              </dl>
                          </section>

                            <section className="ad-panel" style={{ marginTop: 16 }}>
                              <h2>Tıbbi geçmiş <span className="ad-muted" style={{ fontWeight: 400 }}>({queriedPatientAppointments.length} kayıt)</span></h2>

                              {queriedPatientAppointments.length > 0 ? (
                                  <div style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
                                      {queriedPatientAppointments.map((record, idx) => (
                                          <div key={idx} style={{
                                              padding: '15px',
                                              borderRadius: '10px',
                                              border: '1px solid #eef2f3',
                                              background: record.status === 'completed' ? '#fff' : '#fcfcfc',
                                              boxShadow: '0 2px 5px rgba(0,0,0,0.02)'
                                          }}>
                                              {/* 1. Üst Bilgi: Tarih ve Tür */}
                                              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '10px' }}>
                                                  <span style={{ fontWeight: 'bold', color: '#34495e' }}>
                                                      📅 {new Date(record.appointment_date).toLocaleDateString('tr-TR')}
                                                  </span>
                                                  <span style={{
                                                      fontSize: '0.75rem',
                                                      padding: '3px 10px',
                                                      borderRadius: '12px',
                                                      backgroundColor: record.appointmentType === 'Sonuç' ? '#e1f5fe' : '#fff9c4',
                                                      color: record.appointmentType === 'Sonuç' ? '#01579b' : '#f57f17'
                                                  }}>
                                                      {record.appointmentType || 'Muayene'}
                                                  </span>
                                              </div>

                                              {/* 2. Doktor Bilgisi */}
                                              <div style={{ marginBottom: '8px' }}>
                                                  <span style={{ fontSize: '0.9rem', fontWeight: '600', color: '#2980b9' }}>
                                                      👨‍⚕️ {record.doctor_title} {record.doctor_first_name} {record.doctor_last_name}
                                                  </span>
                                                  <small style={{ color: '#95a5a6', marginLeft: '8px' }}>
                                                      ({record.doctor_branch})
                                                  </small>
                                              </div>

                                              {/* 3. Tanı ve Klinik Notlar */}
                                              <div style={{ backgroundColor: '#f8f9fa', padding: '10px', borderRadius: '5px', marginBottom: '10px' }}>
                                                  <strong>🩺 Tanı ve Bulgular:</strong>
                                                  <p style={{ margin: '5px 0', fontStyle: 'italic', color: '#7f8c8d' }}>
                                                      {record.note || "Tanı girişi yapılmamış."}
                                                  </p>
                                              </div>

                                              {/* 4. Reçete (Eğer varsa) */}
                                              {record.prescription && (
                                                  <div style={{ marginBottom: '15px', padding: '10px', borderLeft: '3px solid #27ae60', backgroundColor: '#fafffa' }}>
                                                      <strong style={{ color: '#27ae60' }}>💊 Reçete / İlaçlar:</strong>
                                                      <p style={{ margin: '5px 0', fontSize: '0.9rem' }}>{record.prescription}</p>
                                                  </div>
                                              )}

                                              {/* 5. YENİ: TAHLİL VE RADYOLOJİ BUTONLARI */}
                                              <div style={{ display: 'flex', gap: '10px', marginTop: '10px', borderTop: '1px solid #f1f1f1', paddingTop: '10px' }}>

                                                  {/* Tahlil Butonu - record.lab_report_url gibi bir kolonun olduğunu varsayıyoruz */}
                                                  <button
                                                      onClick={() => record.lab_report_url ? window.open(record.lab_report_url) : alert('Bu randevuya ait tahlil sonucu bulunamadı.')}
                                                      style={{ padding: '6px 12px', fontSize: '0.8rem', cursor: 'pointer', backgroundColor: '#ebf5ff', border: '1px solid #3498db', color: '#3498db', borderRadius: '5px' }}
                                                  >
                                                      🧪 Tahlil Sonuçları
                                                  </button>

                                                  {/* Radyoloji Butonu - record.radiology_url gibi bir kolonun olduğunu varsayıyoruz */}
                                                  <button
                                                      onClick={() => record.radiology_url ? window.open(record.radiology_url) : alert('Görüntüleme kaydı (MR/Röntgen) bulunamadı.')}
                                                      style={{ padding: '6px 12px', fontSize: '0.8rem', cursor: 'pointer', backgroundColor: '#fff5f5', border: '1px solid #e74c3c', color: '#e74c3c', borderRadius: '5px' }}
                                                  >
                                                      🖼 Radyolojik Görüntü
                                                  </button>
                                              </div>
                                          </div>
                                      ))}
                                  </div>
                              ) : (
                                  <p className="ad-muted" style={{ textAlign: 'center', padding: '20px', margin: 0 }}>
                                      Hastaya ait geçmiş tıbbi kayıt bulunamadı.
                                  </p>
                              )}
                          </section>
                      </div> // patientInfo içeriğini kapatan div
                  )}
              </div> // Ana card'ı kapatan div
          )}



          {/* --- DOKTOR PANELİ: RANDEVULAR --- */}
          {activeSection === "panel" && (
            <>
              <h1 style={{ fontSize: "24px", marginBottom: "16px" }}>
                Randevular
              </h1>
{stats && (

                      <div style={{
                          display: 'grid',
                          gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
                          gap: '20px',
                          marginBottom: '25px'
                      }}>
                          <div style={{ background: '#fff', padding: '20px', borderRadius: '12px', borderLeft: '5px solid #007bff', boxShadow: '0 2px 4px rgba(0,0,0,0.05)' }}>
                              <h4 style={{ margin: 0, fontSize: '13px', color: '#6b7280', textTransform: 'uppercase' }}>Bugün Bekleyen</h4>
                              <div style={{ fontSize: '28px', fontWeight: 'bold', marginTop: '10px', color: '#1f2937' }}>{stats.todayAppointments}</div>
                          </div>

                          <div style={{ background: '#fff', padding: '20px', borderRadius: '12px', borderLeft: '5px solid #10b981', boxShadow: '0 2px 4px rgba(0,0,0,0.05)' }}>
                              <h4 style={{ margin: 0, fontSize: '13px', color: '#6b7280', textTransform: 'uppercase' }}>Bu Haftaki Toplam</h4>
                              <div style={{ fontSize: '28px', fontWeight: 'bold', marginTop: '10px', color: '#1f2937' }}>{stats.weeklyTotal}</div>
                          </div>

                          <div style={{ background: '#fff', padding: '20px', borderRadius: '12px', borderLeft: '5px solid #f59e0b', boxShadow: '0 2px 4px rgba(0,0,0,0.05)' }}>
                              <h4 style={{ margin: 0, fontSize: '13px', color: '#6b7280', textTransform: 'uppercase' }}>Tamamlanan Randevular</h4>
                              <div style={{ fontSize: '28px', fontWeight: 'bold', marginTop: '10px', color: '#1f2937' }}>{stats.completedTotal}</div>
                          </div>
                      </div>
                      )}

              <div className="card">
                {/* Filtreleme Arayüzü */}
                <div style={{ display: 'flex', gap: '20px', marginBottom: '20px' }}>
                  <div className="form-group" style={{ flex: 1 }}>
                    <label style={{ display: 'block', marginBottom: '5px', fontWeight: 600 }}>Tarih Aralığı</label>
                    <select
                      value={dateFilter}
                      onChange={(e) => setDateFilter(e.target.value)}
                      className="form-input"
                      style={{ width: '100%' }}
                    >
                      <option value="today">Bugün</option>
                      <option value="tomorrow">Yarın</option>
                      <option value="next_7_days">Gelecek 7 Gün</option>
                      <option value="all">Tüm Randevular</option>
                    </select>
                  </div>

                  <div className="form-group" style={{ flex: 1 }}>
                    <label style={{ display: 'block', marginBottom: '5px', fontWeight: 600 }}>Durum</label>
                    <select
                      value={statusFilter}
                      onChange={(e) => setStatusFilter(e.target.value)}
                      className="form-input"
                      style={{ width: '100%' }}
                    >
                      <option value="all">Tümü</option>
                      <option value="scheduled">Bekliyor</option>
                      <option value="completed">Tamamlandı</option>
                      <option value="canceled">İptal Edildi</option>
                    </select>
                  </div>
                </div>

                {loading ? (
                  <p>Yükleniyor...</p>
                ) : filteredAppointments.length === 0 ? (
                  <p>Seçilen filtreye uygun randevu bulunmamaktadır.</p>
                ) : (
                  <table style={{ width: "100%", borderCollapse: "collapse" }}>
                    <thead>
                      <tr style={{ textAlign: "left", fontSize: "14px", color: "#6b7280" }}>
                        <th>Tarih</th>
                        <th>Saat</th>
                        <th>Hasta Adı</th>
                        <th>Neden</th>
                        <th>Durum</th>
                        <th>İşlem</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredAppointments.map((a) => (
                        <tr key={a.id}>
                          <td>{formatDate(a.appointment_date)}</td>
                          <td>{a.time}</td>
                          <td>
                            <a
                              href="#"
                              onClick={(e) => { e.preventDefault(); handleQuickPatientInfoClick(a.tc_no, a.patientName); }}
                              style={{ color: '#007bff', textDecoration: 'underline', cursor: 'pointer' }}
                              title="Hasta detaylarını hızla gör"
                            >
                              {a.patientName}
                            </a>
                          </td>
                          <td>{a.reason}</td>
                          <td>
                            <span className={getStatusClass(a.status)}>
                              {getStatusText(a.status)}
                            </span>
                          </td>
                          <td>
                            <button
                              type="button"
                              className="action-button details-button"
                              onClick={() => handleDetailsClick(a)}
                              style={{ marginRight: '5px' }}
                            >
                              Detay
                            </button>

                            {a.status === 'scheduled' && (
                              <>
                                <button
                                  type="button"
                                  className="action-button action-success"
                                  onClick={() => handleUpdateAppointment(a.id, 'completed', a.doctor_note)}
                                  style={{ marginRight: '5px' }}
                                >
                                  Tamamla
                                </button>
                                <button
                                  type="button"
                                  className="action-button action-danger"
                                  onClick={() => handleUpdateAppointment(a.id, 'canceled', a.doctor_note)}
                                >
                                  İptal Et
                                </button>
                              </>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </>
          )}

          {/* --- DOKTOR PANELİ: ÇALIŞMA TAKVİMİ --- */}
          {activeSection === "calendar" && renderWorkCalendar && renderWorkCalendar()}

          {/* --- İZİN YÖNETİMİ --- */}
          {activeSection === "leave" && renderLeaveManagement && renderLeaveManagement()}

          {/* --- PROFİL AYARLARI --- */}
          {activeSection === "profile" && renderProfileManagement && renderProfileManagement()}

        </main>
      </div>
    );
}