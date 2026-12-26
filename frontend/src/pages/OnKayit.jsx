import React, { useState, useEffect, useRef } from 'react';
import { 
 UserPlus, 
 Search, 
 Phone, 
 User, 
 BookOpen, 
 Clock, 
 CheckCircle2, 
 PhoneOff, 
 GraduationCap, 
 Trash2, 
 RefreshCw,
 Sparkles,
 Users,
 UserCheck,
 Heart,
 X,
 Eye,
 MessageCircle,
 ChevronDown
} from 'lucide-react';
import ConfirmModal from '../components/ConfirmModal';
import SearchableSelect from '../components/SearchableSelect';
import CustomDatePicker from '../components/CustomDatePicker';
import { capitalizeTurkishWords } from '../utils/formatters';

const ONKAYIT_NAME_FIELDS = new Set(['ogrenci_adi', 'ogrenci_soyadi', 'veli_adi', 'veli_soyadi', 'isim', 'soyisim', 'anne_isim', 'baba_isim', 'diger_isim', 'diger_yakinlik']);
import { 
 getOnKayitlar, 
 createOnKayit,
 updateOnKayit,
 updateOnKayitDurum, 
 deleteOnKayit,
 createOgrenci,
 getSiniflar,
 kaydetOgrenciSinif
} from '../services/api';

const DURUM_OPTIONS = [
  { value: 'Aranacak', label: 'Aranacak', color: 'bg-gradient-to-r from-amber-400 to-amber-500 shadow-sm border-none' },
  { value: 'Arandı', label: 'Arandı', color: 'bg-gradient-to-r from-sky-400 to-sky-500 shadow-sm border-none' },
  { value: 'Ulaşılamadı', label: 'Ulaşılamadı', color: 'bg-gradient-to-r from-orange-400 to-orange-500 shadow-sm border-none' },
  { value: 'Olumsuz', label: 'Olumsuz', color: 'bg-gradient-to-r from-rose-500 to-rose-600 shadow-sm border-none' },
  { value: 'Kesin Kayıt', label: 'Kesin Kayıt', color: 'bg-gradient-to-r from-emerald-500 to-emerald-600 shadow-sm border-none' },
];

const OnKayit = () => {
 const [kayitlar, setKayitlar] = useState([]);
 const [siniflar, setSiniflar] = useState([]);
 const [loading, setLoading] = useState(true);
 const [submitting, setSubmitting] = useState(false);
 const [searchQuery, setSearchQuery] = useState('');
 const [selectedDurumFilter, setSelectedDurumFilter] = useState('Tümü');
 const [sortOption, setSortOption] = useState('tarih_desc');
 const [toastMessage, setToastMessage] = useState(null);
 const [openDropdownId, setOpenDropdownId] = useState(null);
 const tableRef = useRef(null);

 const handleCardClick = (durum) => {
   setSelectedDurumFilter(durum);
   if (tableRef.current) {
     const targetPosition = tableRef.current.getBoundingClientRect().top + window.scrollY - 30; // 30px üstten boşluk
     const startPosition = window.scrollY;
     const distance = targetPosition - startPosition;
     const duration = 1200; // 1.2 saniye kayma süresi
     let startTime = null;

     // Çok daha yumuşak bir ivmelenme (EaseInOutQuart)
     const easeInOutQuart = (t) => t < 0.5 ? 8 * t * t * t * t : 1 - Math.pow(-2 * t + 2, 4) / 2;

     const animation = (currentTime) => {
       if (startTime === null) startTime = currentTime;
       const timeElapsed = currentTime - startTime;
       const progress = Math.min(timeElapsed / duration, 1);
       
       window.scrollTo(0, startPosition + distance * easeInOutQuart(progress));
       
       if (timeElapsed < duration) {
         requestAnimationFrame(animation);
       }
     };

     requestAnimationFrame(animation);
   }
 };

 // Form State (Yeni Ön Kayıt)
 const [formData, setFormData] = useState({
 ogrenci_adi: '',
 ogrenci_soyadi: '',
 ogrenci_meslek: '',
 veli_adi: '',
 veli_soyadi: '',
 veli_meslek: '',
 telefon: '',
 ilgilenilen_brans: '',
 notlar: '',
 dogum_tarihi: '',
 durum: 'Aranacak',
 });

 const [isCustomBrans, setIsCustomBrans] = useState(false);
 const [customBransText, setCustomBransText] = useState('');

 const handleBransSelectChange = (val) => {
 if (val === 'DIGER_MANUEL') {
 setIsCustomBrans(true);
 setFormData((prev) => ({ ...prev, ilgilenilen_brans: customBransText }));
 } else {
 setIsCustomBrans(false);
 setFormData((prev) => ({ ...prev, ilgilenilen_brans: val }));
 }
 };

 const handleCustomBransTextChange = (e) => {
 const text = e.target.value;
 setCustomBransText(text);
 setFormData((prev) => ({ ...prev, ilgilenilen_brans: text }));
 };

 // Confirm Modal State
 const [confirmModal, setConfirmModal] = useState({
 isOpen: false,
 title: '',
 message: '',
 type: 'danger',
 confirmText: 'Evet',
 onConfirm: () => {}
 });

 const openConfirm = ({ title, message, type = 'danger', confirmText = 'Evet, Onayla', onConfirm }) => {
 setConfirmModal({
 isOpen: true,
 title,
 message,
 type,
 confirmText,
 onConfirm: async () => {
 setConfirmModal(prev => ({ ...prev, isOpen: false }));
 await onConfirm();
 }
 });
 };

 // Düzenleme Modalı State
 const [showEditModal, setShowEditModal] = useState(false);
 const [editFormData, setEditFormData] = useState(null);
 const [isEditCustomBrans, setIsEditCustomBrans] = useState(false);
 const [editCustomBransText, setEditCustomBransText] = useState('');

 // Aktif akademiye ait sınıflar + aktif akademideki önceki ön kayıtlarda girilmiş branşlar
 const bransSelectOptions = React.useMemo(() => {
   const sinifNameSet = new Set(siniflar.map(s => (s.sinif_adi || '').trim().toLowerCase()));
   const customBransMap = new Map();
   kayitlar.forEach(k => {
     const b = (k.ilgilenilen_brans || '').trim();
     if (b && !sinifNameSet.has(b.toLowerCase()) && !customBransMap.has(b.toLowerCase())) {
       customBransMap.set(b.toLowerCase(), b);
     }
   });
   return [
     ...siniflar.map(s => ({ value: s.sinif_adi, label: `${s.sinif_adi} (Kapasite: ${s.kapasite})` })),
     ...Array.from(customBransMap.values()).map(b => ({ value: b, label: b })),
     { value: 'DIGER_MANUEL', label: '➕ DİĞER (Manuel Gir)' }
   ];
 }, [siniflar, kayitlar]);

 const openEditModal = (item) => {
 const rawBrans = (item.ilgilenilen_brans || '').trim();
 const matchedOpt = bransSelectOptions.find(
   opt => opt.value !== 'DIGER_MANUEL' && String(opt.value).trim().toLowerCase() === rawBrans.toLowerCase()
 );
 const currentBrans = matchedOpt ? matchedOpt.value : rawBrans;
 setIsEditCustomBrans(false);
 setEditCustomBransText('');
 setEditFormData({ ...item, ilgilenilen_brans: currentBrans });
 setShowEditModal(true);
 };

 const handleEditBransSelectChange = (val) => {
 if (val === 'DIGER_MANUEL') {
 setIsEditCustomBrans(true);
 setEditFormData((prev) => ({ ...prev, ilgilenilen_brans: editCustomBransText }));
 } else {
 setIsEditCustomBrans(false);
 setEditFormData((prev) => ({ ...prev, ilgilenilen_brans: val }));
 }
 };

 const handleEditCustomBransTextChange = (e) => {
 const text = e.target.value;
 setEditCustomBransText(text);
 setEditFormData((prev) => ({ ...prev, ilgilenilen_brans: text }));
 };

 const handleEditInputChange = (e) => {
 const { name, value } = e.target;
 const finalVal = ONKAYIT_NAME_FIELDS.has(name) ? capitalizeTurkishWords(value) : value;
 setEditFormData((prev) => ({ ...prev, [name]: finalVal }));
 };

 const handleEditSubmit = async (e) => {
 e.preventDefault();
 if (!editFormData.ogrenci_adi.trim() || !editFormData.ogrenci_soyadi.trim()) {
 showToast('Öğrenci adı ve soyadı zorunludur.', 'error');
 return;
 }
 try {
 setSubmitting(true);
 const targetId = editFormData.id;
 const snapshot = { ...editFormData };
 setKayitlar(prev => prev.map(k => k.id === targetId ? { ...k, ...snapshot } : k));
 setShowEditModal(false);
 showToast('Kayıt başarıyla güncellendi.');
 await updateOnKayit(targetId, snapshot);
 } catch (err) {
 console.error('Kayıt güncellenemedi:', err);
 showToast('Kayıt güncellenirken hata oluştu.', 'error');
 } finally {
 setSubmitting(false);
 }
 };

 // Modal State (Öğrenciye Dönüştürme / Kesin Kayıt Modalı)
 const [showConvertModal, setShowConvertModal] = useState(false);
 const [selectedKayit, setSelectedKayit] = useState(null);
 const [veliTuru, setVeliTuru] = useState('anne'); // 'anne' veya 'baba'
 const [convertFormData, setConvertFormData] = useState({
 isim: '',
 soyisim: '',
 tc: '',
 meslek: '',
 telefon: '',
 eposta: '',
 adres: '',
 notlar: '',
 sinif_adi: '',
 bakiye: 0.0,
 dogum_tarihi: '',
 birincil_veli: 'Kendisi',
 anne_isim: '',
 anne_tc: '',
 anne_telefon: '',
 anne_eposta: '',
 anne_meslek: '',
 baba_isim: '',
 baba_tc: '',
 baba_telefon: '',
 baba_eposta: '',
 baba_meslek: '',
 diger_isim: '',
 diger_yakinlik: '',
 diger_tc: '',
 diger_telefon: '',
 diger_eposta: '',
 diger_meslek: '',
 });

 useEffect(() => {
 fetchKayitlar();
 fetchSiniflar();
 }, []);

 const fetchSiniflar = async () => {
 try {
 const res = await getSiniflar();
 setSiniflar(res.data || []);
 } catch (err) {
 console.error('Sınıflar getirilemedi:', err);
 }
 };


 const fetchKayitlar = async (silent = false) => {
 try {
 if (!silent && kayitlar.length === 0) setLoading(true);
 const res = await getOnKayitlar();
 setKayitlar(res.data || []);
 } catch (err) {
 console.error('Ön kayıtlar yüklenirken hata oluştu:', err);
 showToast('Kayıtlar çekilirken bir hata oluştu.', 'error');
 } finally {
 setLoading(false);
 }
 };

 const showToast = (message, type = 'success') => {
 setToastMessage({ message, type });
 setTimeout(() => {
 setToastMessage(null);
 }, 3500);
 };

 const handleInputChange = (e) => {
 const { name, value } = e.target;
 const finalVal = ONKAYIT_NAME_FIELDS.has(name) ? capitalizeTurkishWords(value) : value;
 setFormData((prev) => ({ ...prev, [name]: finalVal }));
 };

 const handleSubmit = async (e) => {
 e.preventDefault();
 if (!formData.ogrenci_adi.trim() || !formData.ogrenci_soyadi.trim()) {
 showToast('Öğrenci adı ve soyadı zorunludur.', 'error');
 return;
 }

 try {
 setSubmitting(true);
 const res = await createOnKayit(formData);
 if (res?.data) {
   setKayitlar(prev => [res.data, ...prev]);
 }
 showToast(`${res.data.ogrenci_adi} ${res.data.ogrenci_soyadi} ön kaydı başarıyla oluşturuldu!`);
 
 setIsCustomBrans(false);
 setCustomBransText('');
 setFormData({
 ogrenci_adi: '',
 ogrenci_soyadi: '',
 ogrenci_meslek: '',
 veli_adi: '',
 veli_soyadi: '',
 veli_meslek: '',
 telefon: '',
 ilgilenilen_brans: '',
 notlar: '',
 dogum_tarihi: '',
 durum: 'Aranacak',
 });
 } catch (err) {
 console.error('Ön kayıt oluşturulamadı:', err);
 showToast('Ön kayıt eklenirken bir hata oluştu.', 'error');
 } finally {
 setSubmitting(false);
 }
 };

 const handleDurumChange = async (id, newDurum) => {
 try {
 // Eğer kullanıcı "Kesin Kayıt" seçtiyse otomatik olarak Kesin Öğrenci Kaydı modalını açalım
 if (newDurum === 'Kesin Kayıt') {
 const item = kayitlar.find((k) => k.id === id);
 if (item) {
 openConvertModal(item);
 return;
 }
 }

 // Optimistic Update
 setKayitlar((prev) =>
 prev.map((k) => (k.id === id ? { ...k, durum: newDurum } : k))
 );
 await updateOnKayitDurum(id, newDurum);
 showToast(`Durum "${newDurum}" olarak güncellendi.`);
 } catch (err) {
 console.error('Durum güncellenemedi:', err);
 showToast('Durum güncellenirken bir hata oluştu.', 'error');
 fetchKayitlar();
 }
 };

 const handleDelete = (id, ogrenciIsmi) => {
 openConfirm({
 title: 'Ön Kayıt Silme Onayı',
 message: `"${ogrenciIsmi}" isimli ön kaydı silmek istediğinize emin misiniz?`,
 type: 'danger',
 confirmText: 'Ön Kaydı Sil',
 onConfirm: async () => {
 try {
 await deleteOnKayit(id);
 setKayitlar((prev) => prev.filter((k) => k.id !== id));
 showToast('Kayıt başarıyla silindi.');
 } catch (err) {
 console.error('Kayıt silinemedi:', err);
 showToast('Silme işlemi sırasında hata oluştu.', 'error');
 }
 }
 });
 };

 // ==================== ÖĞRENCİYE DÖNÜŞTÜRME / KESİN KAYIT MODAL MANTIĞI ====================
 const openConvertModal = (item) => {
 setSelectedKayit(item);
 const veliTamIsim = `${item.veli_adi || ''} ${item.veli_soyadi || ''}`.trim();
 const defaultVeliTuru = 'anne'; // Varsayılan olarak anne seçili gelsin
 setVeliTuru(defaultVeliTuru);
 const rawBrans = (item.ilgilenilen_brans || '').trim();
 const matchedSinif = siniflar.find(
   s => (s.sinif_adi || '').trim().toLowerCase() === rawBrans.toLowerCase()
 );

 setConvertFormData({
 isim: item.ogrenci_adi || '',
 soyisim: item.ogrenci_soyadi || '',
 tc: '',
 meslek: item.ogrenci_meslek || '',
 telefon: item.telefon || '',
 eposta: '',
 adres: '',
 notlar: item.notlar || '',
 sinif_adi: matchedSinif ? matchedSinif.sinif_adi : '',
 bakiye: 0.0,
 dogum_tarihi: item.dogum_tarihi || '',
 birincil_veli: veliTamIsim ? 'Anne' : 'Kendisi',
 // Veli türü Anne ise anneye işleyelim
 anne_isim: veliTamIsim,
 anne_tc: '',
 anne_telefon: item.telefon || '',
 anne_eposta: '',
 anne_meslek: item.veli_meslek || '',
 // Baba boş kalsın
 baba_isim: '',
 baba_tc: '',
 baba_telefon: '',
 baba_eposta: '',
 baba_meslek: '',
 diger_isim: '',
 diger_yakinlik: '',
 diger_tc: '',
 diger_telefon: '',
 diger_eposta: '',
 diger_meslek: '',
 });

 setShowConvertModal(true);
 };

 // Veli Türü Değiştirildiğinde (Anne <-> Baba) Bilgileri Dinamik Aktar
 const handleVeliTuruChange = (yeniTuru) => {
 setVeliTuru(yeniTuru);
 const veliTamIsim = `${selectedKayit?.veli_adi || ''} ${selectedKayit?.veli_soyadi || ''}`.trim();
 const tel = selectedKayit?.telefon || '';
 const meslek = selectedKayit?.veli_meslek || '';

 if (yeniTuru === 'anne') {
 setConvertFormData((prev) => ({
 ...prev,
 birincil_veli: 'Anne',
 anne_isim: prev.anne_isim || veliTamIsim,
 anne_telefon: prev.anne_telefon || tel,
 anne_meslek: prev.anne_meslek || meslek,
 // Babayı sıfırla veya mevcut bırak
 baba_isim: prev.baba_isim === veliTamIsim ? '' : prev.baba_isim,
 baba_telefon: prev.baba_telefon === tel ? '' : prev.baba_telefon,
 baba_meslek: prev.baba_meslek === meslek ? '' : prev.baba_meslek,
 }));
 } else {
 setConvertFormData((prev) => ({
 ...prev,
 birincil_veli: 'Baba',
 baba_isim: prev.baba_isim || veliTamIsim,
 baba_telefon: prev.baba_telefon || tel,
 baba_meslek: prev.baba_meslek || meslek,
 // Anneyi sıfırla veya mevcut bırak
 anne_isim: prev.anne_isim === veliTamIsim ? '' : prev.anne_isim,
 anne_telefon: prev.anne_telefon === tel ? '' : prev.anne_telefon,
 anne_meslek: prev.anne_meslek === meslek ? '' : prev.anne_meslek,
 }));
 }
 };

 const handleConvertInputChange = (e) => {
 const { name, value } = e.target;
 const finalVal = ONKAYIT_NAME_FIELDS.has(name) ? capitalizeTurkishWords(value) : value;
 setConvertFormData((prev) => ({ ...prev, [name]: finalVal }));
 };

 const handleConvertSubmit = async (e) => {
 e.preventDefault();
 if (!convertFormData.isim.trim() || !convertFormData.soyisim.trim()) {
 showToast('Öğrenci adı ve soyadı zorunludur.', 'error');
 return;
 }

 try {
 setSubmitting(true);
 // 1. Resmi Öğrenci Kaydını Oluştur (FastAPI /ogrenciler/ POST)
 await createOgrenci(convertFormData);

 // 2. Ön Kayıt Durumunu "Kesin Kayıt" olarak güncelle
 if (selectedKayit) {
 await updateOnKayitDurum(selectedKayit.id, 'Kesin Kayıt');
 }

 showToast(`🎉 ${convertFormData.isim} ${convertFormData.soyisim} başarıyla resmi öğrenci olarak kaydedildi!`, 'success');
 setShowConvertModal(false);
 fetchKayitlar();
 } catch (err) {
 console.error('Öğrenci kaydı oluşturulurken hata:', err);
 const detail = err.response?.data?.detail || 'Öğrenci kaydı oluşturulurken bir hata oluştu.';
 showToast(detail, 'error');
 } finally {
 setSubmitting(false);
 }
 };

 // Filtered & Sorted List
 const filteredKayitlar = kayitlar
 .filter((k) => {
 const search = searchQuery.toLowerCase().trim();
 const matchesSearch =
 !search ||
 k.ogrenci_adi?.toLowerCase().includes(search) ||
 k.ogrenci_soyadi?.toLowerCase().includes(search) ||
 k.ogrenci_meslek?.toLowerCase().includes(search) ||
 k.veli_adi?.toLowerCase().includes(search) ||
 k.veli_soyadi?.toLowerCase().includes(search) ||
 k.veli_meslek?.toLowerCase().includes(search) ||
 k.telefon?.toLowerCase().includes(search) ||
 k.ilgilenilen_brans?.toLowerCase().includes(search);

 const matchesDurum = selectedDurumFilter === 'Tümü' || k.durum === selectedDurumFilter;

 return matchesSearch && matchesDurum;
 })
 .sort((a, b) => {
 if (sortOption === 'isim_asc') {
 return `${a.ogrenci_adi} ${a.ogrenci_soyadi}`.localeCompare(`${b.ogrenci_adi} ${b.ogrenci_soyadi}`, 'tr');
 }
 if (sortOption === 'isim_desc') {
 return `${b.ogrenci_adi} ${b.ogrenci_soyadi}`.localeCompare(`${a.ogrenci_adi} ${a.ogrenci_soyadi}`, 'tr');
 }
 if (sortOption === 'tarih_desc') {
 return (new Date(b.eklenme_tarihi || b.id)) - (new Date(a.eklenme_tarihi || a.id));
 }
 if (sortOption === 'tarih_asc') {
 return (new Date(a.eklenme_tarihi || a.id)) - (new Date(b.eklenme_tarihi || b.id));
 }
 return 0;
 });

 // Summary Stats
 const totalCount = kayitlar.length;
 const aranacakCount = kayitlar.filter((k) => k.durum === 'Aranacak').length;
 const arandiCount = kayitlar.filter((k) => k.durum === 'Arandı').length;
 const ulasilamadiCount = kayitlar.filter((k) => k.durum === 'Ulaşılamadı').length;
 const kesinKayitCount = kayitlar.filter((k) => k.durum === 'Kesin Kayıt').length;

 return (
 <div className="space-y-8 pb-12">
 {/* Toast Notification */}
 {toastMessage && (
 <div
 className={`fixed bottom-6 right-6 z-50 px-5 py-3.5 rounded-2xl border backdrop-blur-md transition-all duration-300 flex items-center gap-3 text-sm font-semibold ${
 toastMessage.type === 'error'
 ? 'bg-rose-950/90 text-rose-200 border-rose-700/60'
 : 'bg-emerald-950/90 text-emerald-200 border-emerald-700/60'
 }`}
 >
 <Sparkles className="w-5 h-5 text-[#2eb82e]" />
 <span>{toastMessage.message}</span>
 </div>
 )}

 {/* Header Banner */}
 <div className="neo-card flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-6 rounded-3xl">
 <div>
 <div className="flex items-center gap-3">
 <div className="neo-card w-10 h-10 rounded-2xl bg-gradient-to-tr from-[#2eb82e] to-[#0284c7] flex items-center justify-center text-white -emerald-900/20">
 <UserPlus className="w-6 h-6" />
 </div>
 <div>
 <h1 className="text-2xl font-bold text-slate-800 dark:text-slate-100 tracking-tight">Ön Kayıt Takip Modülü</h1>
 <p className="text-xs text-slate-500 dark:text-slate-400 font-medium mt-0.5">
 Ofis personeli için potansiyel öğrenci görüşmeleri ve tek tıkla resmi öğrenci kaydı
 </p>
 </div>
 </div>
 </div>
 
 <button
 onClick={fetchKayitlar}
 className="self-start sm:self-auto flex items-center gap-2 px-4 py-2 rounded-full hover: dark:hover: text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white text-xs font-semibold transition-all duration-200 active:scale-95 cursor-pointer neo-button"
 >
 <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
 <span>Listeyi Yenile</span>
 </button>
 </div>

 {/* Stats Cards */}
 <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
 <div 
   onClick={() => handleCardClick('Tümü')}
   className="neo-card rounded-2xl p-4 flex flex-col justify-between cursor-pointer hover:scale-[1.02] transition-transform"
 >
 <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">Toplam Ön Kayıt</span>
 <div className="flex items-baseline justify-between mt-2">
 <span className="text-2xl font-black text-slate-800 dark:text-slate-100">{totalCount}</span>
 <Users className="w-5 h-5 text-slate-400 dark:text-slate-500" />
 </div>
 </div>

 <div 
   onClick={() => handleCardClick('Aranacak')}
   className="neo-card -amber-200 dark:-amber-500/30 rounded-2xl p-4 flex flex-col justify-between dark:bg-amber-500/5 bg-amber-500 text-white border-transparent shadow-sm cursor-pointer hover:scale-[1.02] transition-transform"
 >
 <span className="text-xs text-amber-600 dark:text-amber-400/90 font-medium">Aranacak</span>
 <div className="flex items-baseline justify-between mt-2">
 <span className="text-2xl font-black text-amber-600 dark:text-amber-300">{aranacakCount}</span>
 <Clock className="w-5 h-5 text-amber-500 dark:text-amber-400" />
 </div>
 </div>

 <div 
   onClick={() => handleCardClick('Arandı')}
   className="neo-card -sky-200 dark:-sky-500/30 rounded-2xl p-4 flex flex-col justify-between dark:bg-sky-500/5 bg-[#0284c7] hover:bg-[#026aa3] transition-all text-white border-transparent shadow-sm cursor-pointer hover:scale-[1.02]"
 >
 <span className="text-xs text-sky-600 /90 font-medium">Arandı</span>
 <div className="flex items-baseline justify-between mt-2">
 <span className="text-2xl font-black text-sky-600">{arandiCount}</span>
 <Phone className="w-5 h-5 text-sky-500" />
 </div>
 </div>

 <div 
   onClick={() => handleCardClick('Ulaşılamadı')}
   className="neo-card -orange-200 dark:-orange-500/30 rounded-2xl p-4 flex flex-col justify-between bg-orange-50/50 dark:bg-orange-500/5 cursor-pointer hover:scale-[1.02] transition-transform"
 >
 <span className="text-xs text-orange-600 dark:text-orange-400/90 font-medium">Ulaşılamadı</span>
 <div className="flex items-baseline justify-between mt-2">
 <span className="text-2xl font-black text-orange-600 dark:text-orange-300">{ulasilamadiCount}</span>
 <PhoneOff className="w-5 h-5 text-orange-500 dark:text-orange-400" />
 </div>
 </div>

 <div 
   onClick={() => handleCardClick('Kesin Kayıt')}
   className="neo-card col-span-2 sm:col-span-1 -emerald-200 dark:-emerald-500/30 rounded-2xl p-4 flex flex-col justify-between dark:bg-emerald-500/5 bg-[#2eb82e] hover:bg-[#269926] transition-all text-white border-transparent shadow-sm cursor-pointer hover:scale-[1.02]"
 >
 <span className="text-xs text-emerald-600 /90 font-medium">Kesin Kayıt</span>
 <div className="flex items-baseline justify-between mt-2">
 <span className="text-2xl font-black text-emerald-600">{kesinKayitCount}</span>
 <CheckCircle2 className="w-5 h-5 text-emerald-500" />
 </div>
 </div>
 </div>

 {/* A. ÖN KAYIT FORMU */}
 <div className="neo-card rounded-3xl p-6 sm:p-8 relative text-slate-800 dark:text-slate-100">
 <div className="flex items-center gap-3 mb-6 pb-4 border-b">
 <div className="w-8 h-8 rounded-full bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-[#2eb82e]">
 <UserPlus className="w-4 h-4" />
 </div>
 <div>
 <h2 className="text-lg font-bold text-slate-800 dark:text-slate-100">Yeni Ön Kayıt Oluştur</h2>
 <p className="text-xs text-slate-500 dark:text-slate-400">Ofis personeli tarafından manuel aday kaydı girilir.</p>
 </div>
 </div>

 <form onSubmit={handleSubmit} className="space-y-6">
 <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
 {/* Öğrenci Adı */}
 <div>
 <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
 Öğrenci Adı <span className="text-rose-400">*</span>
 </label>
 <div className="relative">
 <User className="w-4 h-4 absolute left-3.5 top-3 text-slate-400" />
 <input
 type="text"
 name="ogrenci_adi"
 value={formData.ogrenci_adi}
 onChange={handleInputChange}
 placeholder="Örn: Ahmet"
 required
 className="w-full rounded-full pl-10 pr-4 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:border-[#2eb82e] focus:ring-1 focus:ring-[#2eb82e] transition-all neo-input"
 />
 </div>
 </div>

 {/* Öğrenci Soyadı */}
 <div>
 <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
 Öğrenci Soyadı <span className="text-rose-400">*</span>
 </label>
 <div className="relative">
 <User className="w-4 h-4 absolute left-3.5 top-3 text-slate-400" />
 <input
 type="text"
 name="ogrenci_soyadi"
 value={formData.ogrenci_soyadi}
 onChange={handleInputChange}
 placeholder="Örn: Yılmaz"
 required
 className="w-full rounded-full pl-10 pr-4 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-[#2eb82e] focus:ring-1 focus:ring-[#2eb82e] transition-all neo-input"
 />
 </div>
 </div>

 {/* Doğum Tarihi */}
 <div>
 <CustomDatePicker
   label="Doğum Tarihi"
   value={formData.dogum_tarihi}
   onChange={(val) => handleInputChange({ target: { name: 'dogum_tarihi', value: val } })}
   placeholder="Doğum tarihi seçin"
 />
 </div>

 {/* Öğrenci Mesleği (Yetişkin ise) */}
 <div>
 <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">Öğrenci Mesleği (Yetişkin ise)</label>
 <div className="relative">
 <User className="w-4 h-4 absolute left-3.5 top-3 text-slate-400" />
 <input
 type="text"
 name="ogrenci_meslek"
 value={formData.ogrenci_meslek}
 onChange={handleInputChange}
 placeholder="Örn: Mimar, Üniversite Öğr..."
 className="w-full rounded-full pl-10 pr-4 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-[#2eb82e] focus:ring-1 focus:ring-[#2eb82e] transition-all neo-input"
 />
 </div>
 </div>

 {/* Telefon */}
 <div>
 <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">İletişim Telefonu</label>
 <div className="relative">
 <Phone className="w-4 h-4 absolute left-3.5 top-3 text-slate-400" />
 <input
 type="tel"
 name="telefon"
 value={formData.telefon}
 onChange={handleInputChange}
 placeholder="Örn: 0555 123 4567"
 className="w-full rounded-full pl-10 pr-4 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-[#2eb82e] focus:ring-1 focus:ring-[#2eb82e] transition-all neo-input"
 />
 </div>
 </div>

 {/* Veli Adı */}
 <div>
 <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">Veli Adı</label>
 <div className="relative">
 <User className="w-4 h-4 absolute left-3.5 top-3 text-slate-400" />
 <input
 type="text"
 name="veli_adi"
 value={formData.veli_adi}
 onChange={handleInputChange}
 placeholder="Örn: Mehmet"
 className="w-full rounded-full pl-10 pr-4 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-[#2eb82e] focus:ring-1 focus:ring-[#2eb82e] transition-all neo-input"
 />
 </div>
 </div>

 {/* Veli Soyadı */}
 <div>
 <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">Veli Soyadı</label>
 <div className="relative">
 <User className="w-4 h-4 absolute left-3.5 top-3 text-slate-400" />
 <input
 type="text"
 name="veli_soyadi"
 value={formData.veli_soyadi}
 onChange={handleInputChange}
 placeholder="Örn: Yılmaz"
 className="w-full rounded-full pl-10 pr-4 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-[#2eb82e] focus:ring-1 focus:ring-[#2eb82e] transition-all neo-input"
 />
 </div>
 </div>

 {/* Veli Mesleği */}
 <div>
 <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">Veli Mesleği</label>
 <div className="relative">
 <User className="w-4 h-4 absolute left-3.5 top-3 text-slate-400" />
 <input
 type="text"
 name="veli_meslek"
 value={formData.veli_meslek}
 onChange={handleInputChange}
 placeholder="Örn: Öğretmen / Mühendis"
 className="w-full rounded-full pl-10 pr-4 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-[#2eb82e] focus:ring-1 focus:ring-[#2eb82e] transition-all neo-input"
 />
 </div>
 </div>

 {/* İlgilenilen Branş / Sınıf Seçimi */}
 <div>
 <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5 flex items-center justify-between">
 <span>İlgilenilen Branş / Sınıf</span>
 </label>
 <div className="flex gap-2">
 <div className="relative flex-1">
 <SearchableSelect
 value={isCustomBrans ? 'DIGER_MANUEL' : formData.ilgilenilen_brans}
 onChange={handleBransSelectChange}
 options={bransSelectOptions}
 placeholder="-- Mevcut Sınıf / Branş Seçiniz --"
 searchPlaceholder="Branş ara..."
 icon={BookOpen}
 />
 </div>

 {isCustomBrans && (
 <div className="relative animate-scale-in flex-1">
 <Sparkles className="w-4 h-4 absolute left-3.5 top-3 text-amber-400" />
 <input
 type="text"
 autoComplete="off"
 value={customBransText}
 onChange={handleCustomBransTextChange}
 placeholder="İlgilenilen özel branşı giriniz (Örn: Gitar, Resim...)"
 required
 className="w-full border-amber-500/60 rounded-full pl-10 pr-4 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-amber-400 focus:ring-1 focus:ring-amber-400 transition-all neo-input"
 />
 </div>
 )}
 </div>
 </div>
 
 {/* Notlar */}
 <div className="col-span-1 md:col-span-2 lg:col-span-3">
 <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">Kayıt Notu</label>
 <textarea
 name="notlar"
 value={formData.notlar}
 onChange={handleInputChange}
 placeholder="Örn: Hafta sonu müsait olabiliyorlar..."
 rows="2"
 className="w-full rounded-full px-4 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-[#2eb82e] focus:ring-1 focus:ring-[#2eb82e] transition-all resize-none neo-input"
 />
 </div>

 </div>

 <div className="flex justify-end pt-2">
 <button
 type="submit"
 disabled={submitting}
 className="flex items-center gap-2 bg-gradient-to-r to-emerald-600 hover:from-emerald-500 hover:to-emerald-600 text-white px-6 py-2.5 rounded-full font-bold text-sm -emerald-900/40 hover:-emerald-900/60 transition-all duration-200 disabled:opacity-50 neo-button-primary"
 >
 <UserPlus className="w-4 h-4" />
 <span>{submitting ? 'Kaydediliyor...' : 'Ön Kaydı Sisteme Ekle'}</span>
 </button>
 </div>
 </form>
 </div>

 {/* B. KAYIT TABLOSU & ARAMA/FİLTRE */}
 <div className="neo-card rounded-3xl p-6 sm:p-8 space-y-6" ref={tableRef}>
 <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b">
 <div>
 <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
 <span>Ön Kayıt Aday Listesi</span>
 <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full text-slate-700 dark:text-slate-300">
 {filteredKayitlar.length} kayıt
 </span>
 </h2>
 <p className="text-xs text-slate-400">Tüm potansiyel öğrenciler ve iletişim durumları</p>
 </div>

 {/* Search & Durum Filter */}
 <div className="flex flex-wrap items-center gap-3">
 {/* Search Input */}
 <div className="relative min-w-[220px]">
 <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
 <input
 type="text"
 value={searchQuery}
 onChange={(e) => setSearchQuery(e.target.value)}
 placeholder="İsim, telefon veya branş ara..."
 className="w-full rounded-full pl-9 pr-3 py-1.5 text-xs text-slate-200 placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-[#2eb82e] neo-input"
 />
 </div>

 {/* Durum Filter Pills */}
 <SearchableSelect
 value={selectedDurumFilter}
 onChange={(val) => setSelectedDurumFilter(val)}
 options={[
   { value: 'Tümü', label: 'Tüm Durumlar' },
   ...DURUM_OPTIONS.map(opt => ({ value: opt.value, label: opt.label, color: opt.color }))
 ]}
 placeholder="-- Durum Filtresi --"
 searchPlaceholder="Durum ara..."
 />

 {/* Sıralama Menüsü */}
 <SearchableSelect
 value={sortOption}
 onChange={(val) => setSortOption(val)}
 options={[
   { value: 'tarih_desc', label: 'Sırala: Kayıt Tarihi (Yeniden Eskiden)' },
   { value: 'tarih_asc', label: 'Sırala: Kayıt Tarihi (Eskiden Yeniye)' },
   { value: 'isim_asc', label: 'Sırala: İsme Göre (A - Z)' },
   { value: 'isim_desc', label: 'Sırala: İsme Göre (Z - A)' }
 ]}
 placeholder="-- Sıralama Seçin --"
 searchPlaceholder="Sıralama ara..."
 />
 </div>
 </div>

 {/* Table */}
 <div className="w-full">
 {loading ? (
 <div className="text-center py-12 text-slate-400 flex flex-col items-center gap-3">
 <RefreshCw className="w-7 h-7 animate-spin text-[#2eb82e]" />
 <span className="text-sm font-medium">Kayıtlar yükleniyor...</span>
 </div>
 ) : filteredKayitlar.length === 0 ? (
                  <div className="py-16">
                    <div className="flex flex-col items-center justify-center text-center">
                      <div className="w-16 h-16 bg-slate-100 dark:bg-white/5 rounded-full flex items-center justify-center mb-4">
                        <GraduationCap className="w-8 h-8 text-slate-400" />
                      </div>
                      <h3 className="text-sm font-bold text-slate-700 dark:text-slate-300 mb-1">Ön Kayıt Bulunamadı</h3>
                      <p className="text-xs text-slate-500 max-w-sm mt-1">
                        Arama kriterlerinizi değiştirebilir veya yeni bir ön kayıt ekleyebilirsiniz.
                      </p>
                    </div>
                  </div>
                ) : (
  <div className="hidden md:block">
  <table className="w-full text-left border-collapse">
 <thead>
 <tr className="border-b text-[11px] font-bold text-slate-400 tracking-wider">
 <th className="py-3 px-4 rounded-l-xl">ÖĞRENCİ BİLGİSİ</th>
 <th className="py-3 px-4">VELİ BİLGİSİ</th>
 <th className="py-3 px-4">MESLEK (ÖĞRENCİ / VELİ)</th>
 <th className="py-3 px-4">İLETİŞİM</th>
 <th className="py-3 px-4">İLGİLENİLEN BRANŞ</th>
 <th className="py-3 px-4">NOTLAR</th>
 <th className="py-3 px-4">TARİH</th>
 <th className="py-3 px-4 text-center">DURUM (ANLIK GÜNCELLEME)</th>
 <th className="py-3 px-4 text-right rounded-r-xl">İŞLEMLER</th>
 </tr>
 </thead>
 <tbody className="divide-y divide-slate-700/60 text-sm">
 {filteredKayitlar.map((item) => {
 const currentDurumOpt = DURUM_OPTIONS.find((d) => d.value === item.durum) || DURUM_OPTIONS[0];

 return (
 <tr key={item.id} className="hover: dark:hover:">
 {/* Öğrenci */}
 <td className="py-3.5 px-4">
 <div className="flex items-center gap-3">
 <div className="w-8 h-8 rounded-full border flex items-center justify-center font-bold text-xs text-emerald-400">
 {item.ogrenci_adi?.[0]?.toUpperCase()}
 </div>
 <div>
 <div className="font-bold text-slate-900 dark:text-slate-100">
 {item.ogrenci_adi} {item.ogrenci_soyadi}
 </div>
 {item.dogum_tarihi && (
 <div className="text-[10px] text-slate-500 font-medium mt-0.5">
 Doğum: {new Date(item.dogum_tarihi).toLocaleDateString('tr-TR')}
 </div>
 )}
 {item.ogrenci_meslek && (
 <div className="text-[10px] text-emerald-600 dark:text-emerald-400 font-semibold mt-0.5">
 Meslek: {item.ogrenci_meslek}
 </div>
 )}
 </div>
 </div>
 </td>

 {/* Veli */}
 <td className="py-3.5 px-4 text-slate-700 dark:text-slate-300">
 {item.veli_adi || item.veli_soyadi ? (
 <div>{`${item.veli_adi || ''} ${item.veli_soyadi || ''}`.trim()}</div>
 ) : (
 <span className="text-slate-500 italic text-xs">-</span>
 )}
 </td>

 {/* Meslek (Öğrenci / Veli) */}
 <td className="py-3.5 px-4 text-xs text-slate-700 dark:text-slate-300">
 {item.ogrenci_meslek || item.veli_meslek ? (
 <div className="space-y-0.5">
 {item.ogrenci_meslek && (
 <div><span className="font-semibold text-emerald-600 dark:text-emerald-400">Öğrenci:</span> {item.ogrenci_meslek}</div>
 )}
 {item.veli_meslek && (
 <div><span className="font-semibold text-sky-600 dark:text-sky-400">Veli:</span> {item.veli_meslek}</div>
 )}
 </div>
 ) : (
 <span className="text-slate-500 italic text-xs">-</span>
 )}
 </td>

 {/* Telefon */}
 <td className="py-3.5 px-4 text-slate-700 dark:text-slate-300 font-mono text-xs">
 {item.telefon ? (
 <div className="flex items-center gap-1.5">
 <Phone className="w-3.5 h-3.5 text-slate-400" />
 <span>{item.telefon}</span>
 </div>
 ) : (
 <span className="text-slate-500 italic text-xs">-</span>
 )}
 </td>

 {/* Branş (Manuel Text) */}
 <td className="py-3.5 px-4">
 {item.ilgilenilen_brans ? (
 <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-bold bg-gradient-to-r from-[#0284c7] to-sky-500 text-white border-none text-xs text-center shadow-sm">
 <BookOpen className="w-3.5 h-3.5" />
 {item.ilgilenilen_brans}
 </span>
 ) : (
 <span className="text-slate-500 italic text-xs">Belirtilmedi</span>
 )}
 </td>

 {/* Notlar */}
 <td className="py-3.5 px-4 text-xs text-slate-600 dark:text-slate-400 max-w-[150px] truncate" title={item.notlar}>
 {item.notlar || <span className="text-slate-500 italic">-</span>}
 </td>

 {/* Tarih */}
 <td className="py-3.5 px-4 text-xs text-slate-400">
 {item.eklenme_tarihi
 ? new Date(item.eklenme_tarihi).toLocaleDateString('tr-TR', {
 day: '2-digit',
 month: '2-digit',
 year: 'numeric',
 hour: '2-digit',
 minute: '2-digit'
 })
 : '-'}
 </td>

  {/* Durum Dropdown (Desktop) */}
  <td className="py-3.5 px-4 text-center">
    <div className="w-full max-w-[150px] mx-auto">
      <SearchableSelect
        value={item.durum || 'Aranacak'}
        onChange={(val) => handleDurumChange(item.id, val)}
        options={DURUM_OPTIONS.map(opt => ({ value: opt.value, label: opt.label, color: opt.color }))}
        placeholder="Durum Seçin"
        searchPlaceholder="Durum ara..."
      />
    </div>
  </td>

 {/* İşlemler (Öğrenci Kaydı Yap & Sil) */}
 <td className="py-3.5 px-4 text-right whitespace-nowrap">
 <div className="flex items-center justify-end gap-2">
 <button
 onClick={() => openConvertModal(item)}
 className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-gradient-to-r from-[#2eb82e] to-emerald-600 hover:from-emerald-500 hover:to-emerald-600 text-white text-xs font-bold -emerald-900/30 hover:-emerald-900/50 transition-all duration-200 active:scale-95"
 title="Adayı Resmi Öğrenci Olarak Kaydet"
 >
 <UserCheck className="w-3.5 h-3.5" />
 <span>Öğrenci Kaydı Yap</span>
 </button>

 <button
 onClick={() => openEditModal(item)}
 className="p-1.5 rounded-full text-slate-400 hover:text-blue-400 hover:bg-blue-500/10"
 title="Görüntüle"
 >
 <Eye className="w-4 h-4" />
 </button>

 <button
 onClick={() => handleDelete(item.id, `${item.ogrenci_adi} ${item.ogrenci_soyadi}`)}
 className="p-1.5 rounded-full text-slate-400 hover:text-rose-400 hover:bg-rose-500/10"
 title="Ön Kaydı Sil"
 >
 <Trash2 className="w-4 h-4" />
 </button>
 </div>
 </td>
 </tr>
 );
 })}
 </tbody>
  </table>
  </div>
  )}

  {/* Mobil Kart Görünümü */}
  <div className="md:hidden space-y-4">
    {filteredKayitlar.map((item) => {
      const currentDurumOpt = DURUM_OPTIONS.find((d) => d.value === item.durum) || DURUM_OPTIONS[0];

      return (
        <div key={item.id} className="neo-card p-4 rounded-xl border border-slate-100 dark:border-slate-800 space-y-3 shadow-sm bg-white dark:bg-[#15181e]">
          <div className="flex justify-between items-center border-b pb-2 border-slate-100 dark:border-slate-800/60">
            <div className="flex items-center gap-2">
              <span className="font-bold text-slate-800 dark:text-slate-100 text-sm">{item.ogrenci_adi} {item.ogrenci_soyadi}</span>
            </div>
          </div>

          <div className="text-xs text-slate-600 dark:text-slate-300 space-y-2">
 {item.dogum_tarihi && (
 <div className="flex justify-between items-center">
 <span className="font-semibold">Doğum Tarihi:</span>
 <span>{new Date(item.dogum_tarihi).toLocaleDateString('tr-TR')}</span>
 </div>
 )}
             {item.ogrenci_meslek && (
               <div className="flex justify-between items-center">
                 <span className="font-semibold">Öğrenci Mesleği:</span>
                 <span>{item.ogrenci_meslek}</span>
               </div>
             )}
             <div className="flex justify-between items-center">
                <span className="font-semibold">Veli:</span>
                <span>{item.veli_adi || item.veli_soyadi ? `${item.veli_adi} ${item.veli_soyadi}` : '-'}</span>
             </div>
             {item.veli_meslek && (
               <div className="flex justify-between items-center">
                 <span className="font-semibold">Veli Mesleği:</span>
                 <span>{item.veli_meslek}</span>
               </div>
             )}
             <div className="flex justify-between items-center">
                <span className="font-semibold">Telefon:</span>
                <div className="flex items-center gap-2">
                   <span className="font-bold text-slate-700 dark:text-slate-200">{item.telefon || '-'}</span>
                   {item.telefon && (
                     <a href={`https://wa.me/${item.telefon.replace(/\D/g, '').startsWith('90') ? item.telefon.replace(/\D/g, '') : (item.telefon.replace(/\D/g, '').startsWith('0') ? '9' + item.telefon.replace(/\D/g, '') : '90' + item.telefon.replace(/\D/g, ''))}`} target="_blank" rel="noopener noreferrer" className="p-1.5 bg-[#25D366]/10 text-[#25D366] rounded-full flex items-center justify-center">
                       <MessageCircle className="w-3.5 h-3.5" />
                     </a>
                   )}
                </div>
             </div>
             {item.ilgilenilen_brans && (
               <div className="flex justify-between items-center">
                  <span className="font-semibold">Branş:</span>
                  <span className="inline-flex px-3 py-1.5 rounded-xl font-bold bg-gradient-to-r from-[#0284c7] to-sky-500 text-white border-none shadow-sm text-xs text-center">{item.ilgilenilen_brans}</span>
               </div>
             )}
             {item.notlar && (
               <div className="flex flex-col gap-1 pt-1">
                  <span className="font-semibold">Notlar:</span>
                  <p className="bg-slate-50 dark:bg-slate-800/50 p-3 rounded-xl italic text-slate-500 border border-slate-100 dark:border-slate-800/50">{item.notlar}</p>
               </div>
             )}
          </div>

          <div className="pt-3 border-t border-slate-100 dark:border-slate-800/60 space-y-3">
             <div className="flex flex-col gap-1.5">
               <SearchableSelect
                  value={item.durum || 'Aranacak'}
                  onChange={(val) => handleDurumChange(item.id, val)}
                  options={DURUM_OPTIONS.map(opt => ({ value: opt.value, label: opt.label, color: opt.color }))}
                  placeholder="Durum Seçin"
                  searchPlaceholder="Durum ara..."
                />
             </div>

             <div className="grid grid-cols-[1fr_auto_auto] gap-2 pt-1">
               <button onClick={() => openConvertModal(item)} className="py-2.5 rounded-full bg-gradient-to-r from-[#2eb82e] to-emerald-600 text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-sm -emerald-900/30">
                 <UserCheck className="w-4 h-4" /> Öğrenci Yap
               </button>
               <button onClick={() => openEditModal(item)} className="p-2.5 -slate-200 dark:-slate-700 rounded-full text-slate-500 dark: flex items-center justify-center transition bg-[#0284c7] hover:bg-[#026aa3] transition-colors text-white border-transparent shadow-sm">
                 <Eye className="w-4 h-4" />
               </button>
               <button onClick={() => handleDelete(item.id, `${item.ogrenci_adi} ${item.ogrenci_soyadi}`)} className="p-2.5 -slate-200 dark:-slate-700 rounded-full text-slate-500 dark: flex items-center justify-center transition bg-rose-600 hover:bg-rose-700 transition-colors text-white border-transparent shadow-sm">
                 <Trash2 className="w-4 h-4" />
               </button>
             </div>
          </div>
        </div>
      );
    })}
  </div>
 </div>
 </div>

 {/* ==================== KESİN ÖĞRENCİ KAYDI MODALI (ÖN KAYIT -> RESMİ ÖĞRENCİ) ==================== */}
 {showConvertModal && selectedKayit && (
 <div className="fixed inset-0 backdrop-blur-md z-50 flex items-center justify-center p-4">
 <div className="neo-card rounded-3xl max-w-2xl w-full max-h-[92vh] overflow-y-auto p-6 sm:p-8 space-y-6 relative">
 
 {/* Modal Header */}
 <div className="flex justify-between items-start border-b pb-4">
 <div className="flex items-center gap-3">
 <div className="neo-card w-10 h-10 rounded-2xl bg-gradient-to-tr from-[#2eb82e] to-emerald-600 flex items-center justify-center text-white -emerald-900/40">
 <UserCheck className="w-6 h-6" />
 </div>
 <div>
 <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
 <span>Ön Kayıttan Öğrenci Oluştur</span>
 <span className="text-xs px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 font-medium">Auto-Fill</span>
 </h3>
 <p className="text-xs text-slate-400 mt-0.5">
 Ön kayıt bilgileri otomatik aktarıldı. Eksik alanları tamamlayıp kesin kaydı bitirebilirsiniz.
 </p>
 </div>
 </div>
 <button
 onClick={() => setShowConvertModal(false)}
 className="text-slate-400 hover:text-slate-200 p-1 rounded-full hover: transition"
 >
 <X className="w-5 h-5" />
 </button>
 </div>

 <form onSubmit={handleConvertSubmit} className="space-y-5">
 
 {/* 1. Öğrenci Bilgileri */}
 <div className="neo-card p-4 rounded-2xl space-y-4">
 <div className="text-xs font-bold text-[#2eb82e] uppercase tracking-wider flex items-center gap-1.5">
 <User className="w-4 h-4" />
 <span>1. Öğrenci Bilgileri</span>
 </div>

 <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
 <div>
 <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Öğrenci Adı *</label>
 <input
 type="text"
 name="isim"
 required
 value={convertFormData.isim}
 onChange={handleConvertInputChange}
 className="w-full px-3 py-2 neo-input w-full rounded-full text-sm text-slate-900 dark:text-slate-100 focus:border-[#2eb82e] outline-none"
 />
 </div>
 <div>
 <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Öğrenci Soyadı *</label>
 <input
 type="text"
 name="soyisim"
 required
 value={convertFormData.soyisim}
 onChange={handleConvertInputChange}
 className="w-full px-3 py-2 neo-input w-full rounded-full text-sm text-slate-900 dark:text-slate-100 focus:border-[#2eb82e] outline-none"
 />
 </div>
 <div>
 <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Öğrenci TC Kimlik No</label>
 <input
 type="text"
 name="tc"
 value={convertFormData.tc}
 onChange={handleConvertInputChange}
 maxLength="11"
 placeholder="11122233344"
 className="w-full px-3 py-2 neo-input w-full rounded-full text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-600 focus:border-[#2eb82e] outline-none"
 />
 </div>
 <div>
 <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Kayıt Yapılacak Sınıf / Branş Seçin</label>
 <SearchableSelect
 value={convertFormData.sinif_adi}
 onChange={(val) => handleConvertInputChange({ target: { name: 'sinif_adi', value: val } })}
 options={siniflar.map(s => ({ value: s.sinif_adi, label: `${s.sinif_adi} (Kapasite: ${s.kapasite})` }))}
 placeholder="-- Mevcut Sınıflardan Seçiniz --"
 searchPlaceholder="Sınıf ara..."
 />
 </div>
 
 <div>
 <CustomDatePicker
   label="Doğum Tarihi"
   value={convertFormData.dogum_tarihi}
   onChange={(val) => handleConvertInputChange({ target: { name: 'dogum_tarihi', value: val } })}
   placeholder="Doğum tarihi seçin"
 />
 </div>
 <div>
 <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Öğrenci Mesleği (Yetişkin ise)</label>
 <input
 type="text"
 name="meslek"
 value={convertFormData.meslek || ''}
 onChange={handleConvertInputChange}
 placeholder="Örn: Mimar, Üniversite Öğr..."
 className="w-full px-3 py-2 neo-input w-full rounded-full text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-600 focus:border-[#2eb82e] outline-none"
 />
 </div>

 <div>
 <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Öğrenci Telefon</label>
 <input
 type="text"
 name="telefon"
 value={convertFormData.telefon}
 onChange={handleConvertInputChange}
 placeholder="05551112233"
 className="w-full px-3 py-2 neo-input w-full rounded-full text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-600 focus:border-[#2eb82e] outline-none"
 />
 </div>
 <div>
 <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Öğrenci E-Posta</label>
 <input
 type="email"
 name="eposta"
 value={convertFormData.eposta}
 onChange={handleConvertInputChange}
 placeholder="ogrenci@gmail.com"
 className="w-full px-3 py-2 neo-input w-full rounded-full text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-600 focus:border-[#2eb82e] outline-none"
 />
 </div>
 <div className="sm:col-span-2">
 <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Açık Adres</label>
 <textarea
 name="adres"
 rows="2"
 value={convertFormData.adres}
 onChange={handleConvertInputChange}
 placeholder="Ev adresi..."
 className="w-full px-3 py-2 neo-input w-full rounded-full text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-600 focus:border-[#2eb82e] outline-none"
 ></textarea>
 </div>
 </div>
 </div>

 {/* 2. Veli Bilgileri & Veli Türü Seçimi (Anne mi Baba mı?) */}
 <div className="neo-card p-4 rounded-2xl space-y-4">
 <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b">
 <div className="text-xs font-bold text-[#0284c7] uppercase tracking-wider flex items-center gap-1.5">
 <Heart className="w-4 h-4 text-[#0284c7]" />
 <span>2. Veli Bilgileri Entegrasyonu</span>
 </div>

 {/* Veli Türü Seçim Butonları (Annesi mi, Babası mı?) */}
 <div className="flex items-center gap-1 p-1 rounded-full border">
 <span className="text-[11px] font-semibold text-slate-400 px-2">Kayıtlı Veli:</span>
 <button
 type="button"
 onClick={() => handleVeliTuruChange('anne')}
 className={`px-3 py-1 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
 veliTuru === 'anne'
 ? 'bg-[#0284c7] hover:bg-[#026aa3] transition-colors text-white -sky-950/40'
 : 'text-slate-400 hover:text-slate-200'
 }`}
 >
 👩 Annesi
 </button>
 <button
 type="button"
 onClick={() => handleVeliTuruChange('baba')}
 className={`px-3 py-1 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
 veliTuru === 'baba'
 ? 'bg-[#0284c7] hover:bg-[#026aa3] transition-colors text-white -sky-950/40'
 : 'text-slate-400 hover:text-slate-200'
 }`}
 >
 👨 Babası
 </button>
 </div>
 </div>

 {/* Anne Bilgileri Girişi */}
 <div className="space-y-2">
 <div className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center justify-between">
 <span>👩 Anne Bilgileri</span>
 {veliTuru === 'anne' && (
 <span className="text-[10px] bg-sky-500/20 text-sky-300 px-2 py-0.5 rounded-full font-semibold">
 Ön Kayıt Velisi Anne Olarak İşlendi
 </span>
 )}
 </div>
 <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
 <div>
 <label className="block text-[11px] font-medium text-slate-400 mb-1">Anne Adı Soyadı</label>
 <input
 type="text"
 name="anne_isim"
 value={convertFormData.anne_isim}
 onChange={handleConvertInputChange}
 placeholder="Ayşe Yılmaz"
 className="w-full px-3 py-2 neo-input w-full rounded-full text-sm text-slate-900 dark:text-slate-100 focus:border-[#0284c7] outline-none"
 />
 </div>
 <div>
 <label className="block text-[11px] font-medium text-slate-400 mb-1">Anne Mesleği</label>
 <input
 type="text"
 name="anne_meslek"
 value={convertFormData.anne_meslek}
 onChange={handleConvertInputChange}
 placeholder="Örn: Öğretmen"
 className="w-full px-3 py-2 neo-input w-full rounded-full text-sm text-slate-900 dark:text-slate-100 focus:border-[#0284c7] outline-none"
 />
 </div>
 <div>
 <label className="block text-[11px] font-medium text-slate-400 mb-1">Anne Telefon</label>
 <input
 type="text"
 name="anne_telefon"
 value={convertFormData.anne_telefon}
 onChange={handleConvertInputChange}
 placeholder="05552223344"
 className="w-full px-3 py-2 neo-input w-full rounded-full text-sm text-slate-900 dark:text-slate-100 focus:border-[#0284c7] outline-none"
 />
 </div>
 <div>
 <label className="block text-[11px] font-medium text-slate-400 mb-1">Anne TC Kimlik No</label>
 <input
 type="text"
 name="anne_tc"
 value={convertFormData.anne_tc}
 onChange={handleConvertInputChange}
 maxLength="11"
 placeholder="11122233355"
 className="w-full px-3 py-2 neo-input w-full rounded-full text-sm text-slate-900 dark:text-slate-100 focus:border-[#0284c7] outline-none"
 />
 </div>
 <div className="sm:col-span-2">
 <label className="block text-[11px] font-medium text-slate-400 mb-1">Anne E-Posta</label>
 <input
 type="email"
 name="anne_eposta"
 value={convertFormData.anne_eposta}
 onChange={handleConvertInputChange}
 placeholder="anne@gmail.com"
 className="w-full px-3 py-2 neo-input w-full rounded-full text-sm text-slate-900 dark:text-slate-100 focus:border-[#0284c7] outline-none"
 />
 </div>
 </div>
 </div>

 {/* Baba Bilgileri Girişi */}
 <div className="space-y-2 pt-2 border-t">
 <div className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center justify-between">
 <span>👨 Baba Bilgileri</span>
 {veliTuru === 'baba' && (
 <span className="text-[10px] bg-sky-500/20 text-sky-300 px-2 py-0.5 rounded-full font-semibold">
 Ön Kayıt Velisi Baba Olarak İşlendi
 </span>
 )}
 </div>
 <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
 <div>
 <label className="block text-[11px] font-medium text-slate-400 mb-1">Baba Adı Soyadı</label>
 <input
 type="text"
 name="baba_isim"
 value={convertFormData.baba_isim}
 onChange={handleConvertInputChange}
 placeholder="Mehmet Yılmaz"
 className="w-full px-3 py-2 neo-input w-full rounded-full text-sm text-slate-900 dark:text-slate-100 focus:border-[#0284c7] outline-none"
 />
 </div>
 <div>
 <label className="block text-[11px] font-medium text-slate-400 mb-1">Baba Mesleği</label>
 <input
 type="text"
 name="baba_meslek"
 value={convertFormData.baba_meslek}
 onChange={handleConvertInputChange}
 placeholder="Örn: Mühendis"
 className="w-full px-3 py-2 neo-input w-full rounded-full text-sm text-slate-900 dark:text-slate-100 focus:border-[#0284c7] outline-none"
 />
 </div>
 <div>
 <label className="block text-[11px] font-medium text-slate-400 mb-1">Baba Telefon</label>
 <input
 type="text"
 name="baba_telefon"
 value={convertFormData.baba_telefon}
 onChange={handleConvertInputChange}
 placeholder="05553334455"
 className="w-full px-3 py-2 neo-input w-full rounded-full text-sm text-slate-900 dark:text-slate-100 focus:border-[#0284c7] outline-none"
 />
 </div>
 <div>
 <label className="block text-[11px] font-medium text-slate-400 mb-1">Baba TC Kimlik No</label>
 <input
 type="text"
 name="baba_tc"
 value={convertFormData.baba_tc}
 onChange={handleConvertInputChange}
 maxLength="11"
 placeholder="11122233366"
 className="w-full px-3 py-2 neo-input w-full rounded-full text-sm text-slate-900 dark:text-slate-100 focus:border-[#0284c7] outline-none"
 />
 </div>
 <div className="sm:col-span-2">
 <label className="block text-[11px] font-medium text-slate-400 mb-1">Baba E-Posta</label>
 <input
 type="email"
 name="baba_eposta"
 value={convertFormData.baba_eposta}
 onChange={handleConvertInputChange}
 placeholder="baba@gmail.com"
 className="w-full px-3 py-2 neo-input w-full rounded-full text-sm text-slate-900 dark:text-slate-100 focus:border-[#0284c7] outline-none"
 />
 </div>
 </div>
 </div>

 </div>

 {/* 3. İletişim Kurulacak Kişi / Birincil Veli & Kayıt Notu */}
 <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
 <div className="p-4 neo-card rounded-2xl bg-white/50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-700/50 space-y-3">
 <h3 className="text-[13px] font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
 <MessageCircle className="w-3.5 h-3.5 text-[#2eb82e]" />
 <span>3. İletişim Kurulacak Kişi (Birincil Veli)</span>
 </h3>
 <div className="flex flex-wrap bg-slate-100/80 dark:bg-slate-900/40 p-1 rounded-2xl w-fit gap-0.5">
 {['Kendisi', 'Anne', 'Baba', 'Diğer'].map(option => (
 <button
 key={option}
 type="button"
 onClick={() => handleConvertInputChange({ target: { name: 'birincil_veli', value: option } })}
 className={`px-4 py-1.5 rounded-xl text-[13px] font-bold transition-all duration-200 cursor-pointer ${
 (convertFormData.birincil_veli || 'Kendisi') === option 
 ? 'bg-white dark:bg-slate-800 text-[#2eb82e] shadow-sm ring-1 ring-slate-200/50 dark:ring-slate-700/50' 
 : 'text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200 hover:bg-slate-200/50 dark:hover:bg-slate-800/30'
 }`}
 >
 {option}
 </button>
 ))}
 </div>
 {(convertFormData.birincil_veli === 'Diğer' || convertFormData.diger_isim || convertFormData.diger_telefon) && (
 <div className="pt-2 border-t border-slate-200/60 dark:border-slate-700/60 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
 <input type="text" name="diger_isim" value={convertFormData.diger_isim || ''} onChange={handleConvertInputChange} placeholder="Diğer Kişi Adı Soyadı" className="w-full px-3 py-1.5 neo-input rounded-full text-xs text-slate-900 dark:text-slate-100 outline-none" />
 <input type="text" name="diger_yakinlik" value={convertFormData.diger_yakinlik || ''} onChange={handleConvertInputChange} placeholder="Yakınlık (Teyze, Dayı vb.)" className="w-full px-3 py-1.5 neo-input rounded-full text-xs text-slate-900 dark:text-slate-100 outline-none" />
 <input type="text" name="diger_telefon" value={convertFormData.diger_telefon || ''} onChange={handleConvertInputChange} placeholder="Telefon" className="w-full px-3 py-1.5 neo-input rounded-full text-xs text-slate-900 dark:text-slate-100 outline-none" />
 <input type="text" name="diger_meslek" value={convertFormData.diger_meslek || ''} onChange={handleConvertInputChange} placeholder="Meslek (Opsiyonel)" className="w-full px-3 py-1.5 neo-input rounded-full text-xs text-slate-900 dark:text-slate-100 outline-none" />
 <input type="text" name="diger_tc" value={convertFormData.diger_tc || ''} onChange={handleConvertInputChange} maxLength="11" placeholder="TC Kimlik No (Opsiyonel)" className="w-full px-3 py-1.5 neo-input rounded-full text-xs text-slate-900 dark:text-slate-100 outline-none" />
 <input type="email" name="diger_eposta" value={convertFormData.diger_eposta || ''} onChange={handleConvertInputChange} placeholder="E-Posta (Opsiyonel)" className="w-full px-3 py-1.5 neo-input rounded-full text-xs text-slate-900 dark:text-slate-100 outline-none" />
 </div>
 )}
 </div>

 <div className="p-4 neo-card rounded-2xl bg-white/50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-700/50">
 <label className="block text-[13px] font-bold text-slate-700 dark:text-slate-300 mb-2">Kayıt Notu (Ön Kayıttan Aktarılır)</label>
 <textarea
 name="notlar"
 rows="2"
 value={convertFormData.notlar || ''}
 onChange={handleConvertInputChange}
 placeholder="Öğrenci ile ilgili özel notlar..."
 className="w-full px-3.5 py-2 rounded-2xl text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:border-[#2eb82e] outline-none resize-none neo-input"
 />
 </div>
 </div>

 {/* Modal Buttons */}
 <div className="flex items-center justify-end gap-3 border-t pt-4">
 <button
 type="button"
 onClick={() => setShowConvertModal(false)}
 className="px-4 py-2.5 rounded-full hover: text-slate-200 font-semibold text-xs transition"
 >
 İptal
 </button>
 <button
 type="submit"
 disabled={submitting}
 className="flex items-center gap-2 bg-gradient-to-r to-emerald-600 hover:from-emerald-500 hover:to-emerald-600 text-white px-6 py-2.5 rounded-full font-bold text-xs -emerald-900/40 hover:-emerald-900/60 transition disabled:opacity-50 neo-button-primary"
 >
 <UserCheck className="w-4 h-4" />
 <span>{submitting ? 'Öğrenci Kaydediliyor...' : 'Kesin Kaydı Tamamla'}</span>
 </button>
 </div>

 </form>
 </div>
 </div>
 )}

 {/* Confirm Modal */}
 <ConfirmModal
 isOpen={confirmModal.isOpen}
 title={confirmModal.title}
 message={confirmModal.message}
 type={confirmModal.type}
 confirmText={confirmModal.confirmText}
 onConfirm={confirmModal.onConfirm}
 onCancel={() => setConfirmModal(prev => ({ ...prev, isOpen: false }))}
 />

 {/* ==================== DÜZENLEME MODALI ==================== */}
 {showEditModal && editFormData && (
 <div className="fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
 <div className="neo-card rounded-3xl w-full max-w-2xl max-h-[90vh] overflow-y-auto animate-scale-in">
 <div className="sticky top-0 z-10 border-b p-6 flex justify-between items-center">
 <div>
 <h3 className="text-xl font-bold text-slate-900 dark:text-slate-100">Ön Kayıt Detayları</h3>
 <p className="text-xs text-slate-500 mt-1">
 Aday bilgilerini görüntüleyip güncelleyebilirsiniz.
 </p>
 </div>
 <button
 onClick={() => setShowEditModal(false)}
 className="w-8 h-8 rounded-full text-slate-500 dark:text-slate-400 dark:hover:bg-rose-500/20 dark: flex items-center justify-center bg-rose-600 hover:bg-rose-700 transition-colors text-white border-transparent shadow-sm"
 >
 <X className="w-4 h-4" />
 </button>
 </div>

 <form onSubmit={handleEditSubmit} className="p-6 space-y-5">
 <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
 <div>
 <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">Öğrenci Adı</label>
 <input type="text" name="ogrenci_adi" value={editFormData.ogrenci_adi} onChange={handleEditInputChange} required className="w-full rounded-full px-3 py-2 text-sm text-slate-900 dark:text-slate-100 neo-input" />
 </div>
 <div>
 <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">Öğrenci Soyadı</label>
 <input type="text" name="ogrenci_soyadi" value={editFormData.ogrenci_soyadi} onChange={handleEditInputChange} required className="w-full rounded-full px-3 py-2 text-sm text-slate-900 dark:text-slate-100 neo-input" />
 </div>
 <div>
 <CustomDatePicker
   label="Doğum Tarihi"
   value={editFormData.dogum_tarihi}
   onChange={(val) => handleEditInputChange({ target: { name: 'dogum_tarihi', value: val } })}
   placeholder="Doğum tarihi seçin"
 />
 </div>
 <div>
 <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">Öğrenci Mesleği (Yetişkin ise)</label>
 <input type="text" name="ogrenci_meslek" value={editFormData.ogrenci_meslek || ''} onChange={handleEditInputChange} placeholder="Örn: Mimar, Üniversite Öğr..." className="w-full rounded-full px-3 py-2 text-sm text-slate-900 dark:text-slate-100 neo-input" />
 </div>
 <div>
 <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">Veli Adı</label>
 <input type="text" name="veli_adi" value={editFormData.veli_adi || ''} onChange={handleEditInputChange} className="w-full rounded-full px-3 py-2 text-sm text-slate-900 dark:text-slate-100 neo-input" />
 </div>
 <div>
 <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">Veli Soyadı</label>
 <input type="text" name="veli_soyadi" value={editFormData.veli_soyadi || ''} onChange={handleEditInputChange} className="w-full rounded-full px-3 py-2 text-sm text-slate-900 dark:text-slate-100 neo-input" />
 </div>
 <div>
 <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">Veli Mesleği</label>
 <input type="text" name="veli_meslek" value={editFormData.veli_meslek || ''} onChange={handleEditInputChange} placeholder="Örn: Öğretmen / Mühendis" className="w-full rounded-full px-3 py-2 text-sm text-slate-900 dark:text-slate-100 neo-input" />
 </div>
 <div>
 <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">İletişim Telefonu</label>
 <input type="text" name="telefon" value={editFormData.telefon || ''} onChange={handleEditInputChange} className="w-full rounded-full px-3 py-2 text-sm text-slate-900 dark:text-slate-100 neo-input" />
 </div>
 <div className={isEditCustomBrans ? "md:col-span-2" : ""}>
 <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">İlgilenilen Branş</label>
 <div className="flex flex-col sm:flex-row gap-2">
   <div className="relative flex-1">
     <SearchableSelect
       value={isEditCustomBrans ? 'DIGER_MANUEL' : (editFormData.ilgilenilen_brans || '')}
       onChange={handleEditBransSelectChange}
       options={bransSelectOptions}
       placeholder="-- Mevcut Sınıf / Branş Seçiniz --"
       searchPlaceholder="Branş ara..."
       icon={BookOpen}
     />
   </div>
   {isEditCustomBrans && (
     <div className="relative animate-scale-in flex-1">
       <Sparkles className="w-4 h-4 absolute left-3.5 top-3 text-amber-400" />
       <input
         type="text"
         autoComplete="off"
         value={editCustomBransText}
         onChange={handleEditCustomBransTextChange}
         placeholder="Yeni branş adını yazınız..."
         required
         className="w-full border-amber-500/60 rounded-full pl-10 pr-4 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:border-amber-400 neo-input"
       />
     </div>
   )}
 </div>
 </div>
 <div className="md:col-span-2">
 <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">Kayıt Notu</label>
 <textarea name="notlar" value={editFormData.notlar || ''} onChange={handleEditInputChange} rows="3" className="w-full rounded-full px-3 py-2 text-sm text-slate-900 dark:text-slate-100 neo-input" />
 </div>
 </div>

 <div className="flex justify-end pt-4 border-t gap-3">
 <button type="button" onClick={() => setShowEditModal(false)} className="px-5 py-2.5 rounded-full font-bold text-sm text-slate-700 dark:text-slate-300 hover: dark:hover:">
 İptal
 </button>
 <button type="submit" disabled={submitting} className="px-5 py-2.5 rounded-full font-bold text-sm text-white hover:bg-[#259925] disabled:opacity-50 neo-button-primary">
 {submitting ? 'Kaydediliyor...' : 'Değişiklikleri Kaydet'}
 </button>
 </div>
 </form>
 </div>
 </div>
 )}
 </div>
 );
};

export default OnKayit;
