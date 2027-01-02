import React, { useEffect, useState } from 'react';
import { Users, User, Search, BookOpen, Wallet, ArrowUpRight, TrendingUp, Plus, Trash2, X, Eye, UserPlus, Calendar, Clock, Check, FolderKanban, ArrowLeft, Edit, Award } from 'lucide-react';
import { getOgrenciler, getSiniflar, getSiniflarBasic, createSinif, updateSinif, deleteSinif, getSinifOgrencileri, getOnKayitlar, createDersProgrami, updateDersProgrami, deleteDersProgrami, getDerslikler, createDerslik, deleteDerslik, getOgretmenler, getSinifKategorileri, createSinifKategori, updateSinifKategori, deleteSinifKategori, kaydetOgrenciSinif, deleteOgrenciSinif } from '../services/api';
import { Link } from 'react-router-dom';
import ConfirmModal from '../components/ConfirmModal';
import SearchableSelect from '../components/SearchableSelect';
import TimePicker from '../components/TimePicker';
import { formatTL } from '../utils/formatters';

const GUNLER = ['Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi', 'Pazar'];
const RENK_OPTIONS = [
 { label: 'Kırmızı', value: 'red', bg: 'bg-red-100/90 border-red-300 text-red-950 dark:bg-red-950/80 dark:border-red-700/80 dark:text-red-200', dotClass: 'bg-red-500' },
 { label: 'Turuncu', value: 'orange', bg: 'bg-orange-100/90 border-orange-300 text-orange-950 dark:bg-orange-950/80 dark:border-orange-700/80 dark:text-orange-200', dotClass: 'bg-orange-500' },
 { label: 'Kehribar', value: 'amber', bg: 'bg-amber-100/90 border-amber-300 text-amber-950 dark:bg-amber-950/80 dark:border-amber-700/80 dark:text-amber-200', dotClass: 'bg-amber-500' },
 { label: 'Sarı', value: 'yellow', bg: 'bg-yellow-100/90 border-yellow-300 text-yellow-950 dark:bg-yellow-950/80 dark:border-yellow-700/80 dark:text-yellow-200', dotClass: 'bg-yellow-500' },
 { label: 'Açık Yeşil', value: 'lime', bg: 'bg-lime-100/90 border-lime-300 text-lime-950 dark:bg-lime-950/80 dark:border-lime-700/80 dark:text-lime-200', dotClass: 'bg-lime-500' },
 { label: 'Yeşil', value: 'green', bg: 'bg-green-100/90 border-green-300 text-green-950 dark:bg-green-950/80 dark:border-green-700/80 dark:text-green-200', dotClass: 'bg-green-500' },
 { label: 'Zümrüt', value: 'emerald', bg: 'bg-emerald-100/90 border-emerald-300 text-emerald-950 dark:bg-emerald-950/80 dark:border-emerald-700/80 dark:text-emerald-200', dotClass: 'bg-emerald-500' },
 { label: 'Turkuaz', value: 'teal', bg: 'bg-teal-100/90 border-teal-300 text-teal-950 dark:bg-teal-950/80 dark:border-teal-700/80 dark:text-teal-200', dotClass: 'bg-teal-500' },
 { label: 'Camgöbeği', value: 'cyan', bg: 'bg-cyan-100/90 border-cyan-300 text-cyan-950 dark:bg-cyan-950/80 dark:border-cyan-700/80 dark:text-cyan-200', dotClass: 'bg-cyan-500' },
 { label: 'Açık Mavi', value: 'sky', bg: 'bg-sky-100/90 border-sky-300 text-sky-950 dark:bg-sky-950/80 dark:border-sky-700/80 dark:text-sky-200', dotClass: 'bg-sky-500' },
 { label: 'Mavi', value: 'blue', bg: 'bg-blue-100/90 border-blue-300 text-blue-950 dark:bg-blue-950/80 dark:border-blue-700/80 dark:text-blue-200', dotClass: 'bg-blue-500' },
 { label: 'İndigo', value: 'indigo', bg: 'bg-indigo-100/90 border-indigo-300 text-indigo-950 dark:bg-indigo-950/80 dark:border-indigo-700/80 dark:text-indigo-200', dotClass: 'bg-indigo-500' },
 { label: 'Menekşe', value: 'violet', bg: 'bg-violet-100/90 border-violet-300 text-violet-950 dark:bg-violet-950/80 dark:border-violet-700/80 dark:text-violet-200', dotClass: 'bg-violet-500' },
 { label: 'Mor', value: 'purple', bg: 'bg-purple-100/90 border-purple-300 text-purple-950 dark:bg-purple-950/80 dark:border-purple-700/80 dark:text-purple-200', dotClass: 'bg-purple-500' },
 { label: 'Fuşya', value: 'fuchsia', bg: 'bg-fuchsia-100/90 border-fuchsia-300 text-fuchsia-950 dark:bg-fuchsia-950/80 dark:border-fuchsia-700/80 dark:text-fuchsia-200', dotClass: 'bg-fuchsia-500' },
 { label: 'Pembe', value: 'pink', bg: 'bg-pink-100/90 border-pink-300 text-pink-950 dark:bg-pink-950/80 dark:border-pink-700/80 dark:text-pink-200', dotClass: 'bg-pink-500' },
 { label: 'Gül', value: 'rose', bg: 'bg-rose-100/90 border-rose-300 text-rose-950 dark:bg-rose-950/80 dark:border-rose-700/80 dark:text-rose-200', dotClass: 'bg-rose-500' },
 { label: 'Antrasit', value: 'slate', bg: 'bg-slate-100/90 border-slate-300 text-slate-950 dark:bg-slate-800/80 dark:border-slate-600/80 dark:text-slate-200', dotClass: 'bg-slate-500' }
];

const RENK_BLINK_MAP = {
 red: { hex: '#ef4444', glow: 'rgba(239, 68, 68, 0.55)', bg: 'rgba(239, 68, 68, 0.12)' },
 orange: { hex: '#f97316', glow: 'rgba(249, 115, 22, 0.55)', bg: 'rgba(249, 115, 22, 0.12)' },
 amber: { hex: '#f59e0b', glow: 'rgba(245, 158, 11, 0.55)', bg: 'rgba(245, 158, 11, 0.12)' },
 yellow: { hex: '#eab308', glow: 'rgba(234, 179, 8, 0.55)', bg: 'rgba(234, 179, 8, 0.12)' },
 lime: { hex: '#84cc16', glow: 'rgba(132, 204, 22, 0.55)', bg: 'rgba(132, 204, 22, 0.12)' },
 green: { hex: '#22c55e', glow: 'rgba(34, 197, 94, 0.55)', bg: 'rgba(34, 197, 94, 0.12)' },
 emerald: { hex: '#10b981', glow: 'rgba(16, 185, 129, 0.55)', bg: 'rgba(16, 185, 129, 0.12)' },
 teal: { hex: '#14b8a6', glow: 'rgba(20, 184, 166, 0.55)', bg: 'rgba(20, 184, 166, 0.12)' },
 cyan: { hex: '#06b6d4', glow: 'rgba(6, 182, 212, 0.55)', bg: 'rgba(6, 182, 212, 0.12)' },
 sky: { hex: '#0284c7', glow: 'rgba(2, 132, 199, 0.55)', bg: 'rgba(2, 132, 199, 0.12)' },
 blue: { hex: '#3b82f6', glow: 'rgba(59, 130, 246, 0.55)', bg: 'rgba(59, 130, 246, 0.12)' },
 indigo: { hex: '#6366f1', glow: 'rgba(99, 102, 241, 0.55)', bg: 'rgba(99, 102, 241, 0.12)' },
 violet: { hex: '#8b5cf6', glow: 'rgba(139, 92, 246, 0.55)', bg: 'rgba(139, 92, 246, 0.12)' },
 purple: { hex: '#9333ea', glow: 'rgba(147, 51, 234, 0.55)', bg: 'rgba(147, 51, 234, 0.12)' },
 fuchsia: { hex: '#d946ef', glow: 'rgba(217, 70, 239, 0.55)', bg: 'rgba(217, 70, 239, 0.12)' },
 pink: { hex: '#ec4899', glow: 'rgba(236, 72, 153, 0.55)', bg: 'rgba(236, 72, 153, 0.12)' },
 rose: { hex: '#f43f5e', glow: 'rgba(244, 63, 94, 0.55)', bg: 'rgba(244, 63, 94, 0.12)' },
 slate: { hex: '#64748b', glow: 'rgba(100, 116, 139, 0.55)', bg: 'rgba(100, 116, 139, 0.12)' }
};

const Siniflar = () => {
 const currentUser = (() => {
 try {
 return JSON.parse(localStorage.getItem('user') || '{}');
 } catch {
 return {};
 }
 })();
 const roleLower = (currentUser?.rol || '').toLowerCase();
 const isAdmin = roleLower.includes('yönetici') || roleLower.includes('yonetici') || roleLower.includes('admin') || roleLower.includes('super') || roleLower.includes('süper');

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

 const [ogrenciCount, setOgrenciCount] = useState(0);
 const [sinifCount, setSinifCount] = useState(0);
 const [onKayitCount, setOnKayitCount] = useState(0);
 const [recentOgrenciler, setRecentOgrenciler] = useState([]);
 const [loading, setLoading] = useState(true);

 // Toast Notification State
 const [toastMessage, setToastMessage] = useState(null);

 const showToast = (message, type = 'success') => {
 setToastMessage({ message, type });
 setTimeout(() => {
 setToastMessage(null);
 }, 4000);
 };

 // Sınıflar Modal State
 const [showSiniflarModal, setShowSiniflarModal] = useState(false);
 const [siniflarList, setSiniflarList] = useState([]);
 const [siniflarLoading, setSiniflarLoading] = useState(false);

 // Derslikler Modal State
 const [showDerslikModal, setShowDerslikModal] = useState(false);
 const [dersliklerList, setDersliklerList] = useState([]);
 const [yeniDerslik, setYeniDerslik] = useState({ ad: '' });

 // Dallar / Kategoriler State
 const [kategorilerList, setKategorilerList] = useState([]);
 const [selectedKategori, setSelectedKategori] = useState(null); // null = Kategori Seçim Ekranı, '__TUMU__' = Tümü, '__KATEGORISIZ__' = Kategorisiz, veya kategori adı ('Dans', 'Müzik' vb.)
 const [showKategoriModal, setShowKategoriModal] = useState(false);
 const [yeniKategoriAdi, setYeniKategoriAdi] = useState('');
 const [yeniKategoriTipi, setYeniKategoriTipi] = useState('Grup'); // 'Grup' | 'Özel'
 const [editingSinifKategori, setEditingSinifKategori] = useState(null); // { id, sinif_adi, kategori }
 const [isEditDalMode, setIsEditDalMode] = useState(false);
 const [editingDal, setEditingDal] = useState(null); // { id, oldAd, ad, ders_tipi }
 const [savingDalEdit, setSavingDalEdit] = useState(false);

 // Sınıf Ekleme Sub-Modal State
 const [showEkleModal, setShowEkleModal] = useState(false);
 const [yeniSinifAdi, setYeniSinifAdi] = useState('');
 const [sinifAdiManuallyEdited, setSinifAdiManuallyEdited] = useState(false);
 const [yeniSinifKategori, setYeniSinifKategori] = useState('');
 const [ogrencilerList, setOgrencilerList] = useState([]);
 const [selectedOgrenciIds, setSelectedOgrenciIds] = useState([]);
 const [ogrenciSearch, setOgrenciSearch] = useState('');
 const [addSchedule, setAddSchedule] = useState(false);
 const [scheduleData, setScheduleData] = useState({
 ogretmen_adi: '',
 renk: 'indigo'
 });
 const [createScheduleSlots, setCreateScheduleSlots] = useState([
 { gun: 'Pazartesi', baslangic_saati: '10:00', ders_suresi: '60', derslik_id: '' }
 ]);

 // Sınıf Ders Saati Ata/Düzenle Modal State
 const [isEditClassMode, setIsEditClassMode] = useState(false);
 const [selectedSinifSchedule, setSelectedSinifSchedule] = useState(null);
 const [editingSlotId, setEditingSlotId] = useState(null);
 const [editSinifOgrencileri, setEditSinifOgrencileri] = useState([]);
 const [editSinifOgrencileriLoading, setEditSinifOgrencileriLoading] = useState(false);
 const [editOgrenciSearch, setEditOgrenciSearch] = useState('');
 const [togglingStudentId, setTogglingStudentId] = useState(null);
 const [editSinifInfoForm, setEditSinifInfoForm] = useState({ sinif_adi: '', kategori: '', ogretmen_adi: '' });
 const [newScheduleForm, setNewScheduleForm] = useState({
 gun: 'Pazartesi',
 baslangic_saati: '10:00',
 ders_suresi: '60',
 ders_adi: '',
 ogretmen_adi: '',
 renk: 'indigo',
 derslik_id: ''
 });

 // Sınıf Öğrencileri Detay Modal State
 const [selectedSinifDetay, setSelectedSinifDetay] = useState(null);
 const [sinifOgrencileriList, setSinifOgrencileriList] = useState([]);
 const [detayLoading, setDetayLoading] = useState(false);

 const fetchDerslikler = async () => {
   try {
     const res = await getDerslikler();
     setDersliklerList(res.data || []);
   } catch (err) {
     console.error("Derslikler yüklenemedi", err);
   }
 };

 const [teachersList, setTeachersList] = useState([]);
 const fetchTeachers = async () => {
   try {
     const res = await getOgretmenler();
     setTeachersList(res.data || []);
   } catch (err) {
     console.error('Öğretmenler yüklenirken hata:', err);
   }
 };

 const fetchKategoriler = async () => {
   try {
     const res = await getSinifKategorileri(true);
     setKategorilerList(res.data || []);
   } catch (err) {
     console.error('Kategoriler yüklenirken hata:', err);
   }
 };

 const fetchOgrencilerList = async () => {
   try {
     const res = await getOgrenciler('Aktif');
     setOgrencilerList(res.data || []);
   } catch (err) {
     console.error('Öğrenciler yüklenirken hata:', err);
   }
 };

 useEffect(() => {
 fetchSiniflarModal();
 fetchDerslikler();
 fetchTeachers();
 fetchKategoriler();
 fetchOgrencilerList();
 }, []);

 const getKategoriTipi = (katName) => {
   if (!katName) return 'Grup';
   const found = kategorilerList.find(k => (k.ad || '').trim().toLowerCase() === katName.trim().toLowerCase());
   return found?.ders_tipi === 'Özel' ? 'Özel' : 'Grup';
 };

 const formatOzelDersLabel = (names, katName, fallback = '') => {
   if (!names || names.length === 0) return fallback;
   const isimStr = names.join(', ');
   const katLabel = (katName || '').trim();
   if (!katLabel) return `${isimStr} Özel Ders`;
   const katLower = katLabel.toLowerCase();
   if (katLower.endsWith('özel ders') || katLower.endsWith('ozel ders')) {
     return `${isimStr} ${katLabel}`;
   }
   if (katLower.endsWith('özel') || katLower.endsWith('ozel')) {
     return `${isimStr} ${katLabel} Ders`;
   }
   return `${isimStr} ${katLabel} Özel Ders`;
 };

 const handleCreateKategori = async (e) => {
   e.preventDefault();
   const cleanAd = yeniKategoriAdi.trim();
   if (!cleanAd) return;
   const tip = yeniKategoriTipi === 'Özel' ? 'Özel' : 'Grup';
   setYeniKategoriAdi('');
   setYeniKategoriTipi('Grup');
   const tempId = Date.now();
   setKategorilerList(prev => [...prev, { id: tempId, ad: cleanAd, ders_tipi: tip }]);
   try {
     const res = await createSinifKategori({ ad: cleanAd, ders_tipi: tip });
     if (res?.data) {
       setKategorilerList(prev => prev.map(k => k.id === tempId ? res.data : k));
     }
     showToast(`"${cleanAd}" (${tip === 'Özel' ? 'Özel Ders' : 'Grup Dersi'}) dalı oluşturuldu.`);
   } catch (err) {
     fetchKategoriler();
     showToast(err.response?.data?.detail || 'Kategori oluşturulamadı.', 'error');
   }
 };

 const handleOpenEditDalModal = (katName) => {
   const found = kategorilerList.find(k => (k.ad || '').trim().toLowerCase() === (katName || '').trim().toLowerCase());
   setEditingDal({
     id: found ? found.id : null,
     oldAd: found ? found.ad : katName,
     ad: found ? found.ad : katName,
     ders_tipi: found ? (found.ders_tipi || 'Grup') : getKategoriTipi(katName)
   });
 };

 const handleUpdateDalSubmit = async (e) => {
   e.preventDefault();
   if (!editingDal) return;
   const newAd = (editingDal.ad || '').trim();
   if (!newAd) {
     showToast('Dal / kategori adı boş olamaz.', 'error');
     return;
   }
   setSavingDalEdit(true);
   try {
     if (editingDal.id) {
       const res = await updateSinifKategori(editingDal.id, {
         ad: newAd,
         ders_tipi: editingDal.ders_tipi
       });
       const updatedKat = res?.data;
       setKategorilerList(prev => prev.map(k => k.id === editingDal.id ? (updatedKat || { ...k, ad: newAd, ders_tipi: editingDal.ders_tipi }) : k));
       setSiniflarList(prev => prev.map(s =>
         (s.kategori || '').toLowerCase() === (editingDal.oldAd || '').toLowerCase()
           ? { ...s, kategori: newAd, ders_tipi: editingDal.ders_tipi }
           : s
       ));
       if (selectedKategori && selectedKategori.toLowerCase() === (editingDal.oldAd || '').toLowerCase()) {
         setSelectedKategori(newAd);
       }
     } else {
       const created = await createSinifKategori({ ad: newAd, ders_tipi: editingDal.ders_tipi });
       if (created?.data) {
         setKategorilerList(prev => [...prev, created.data]);
       }
       const matching = siniflarList.filter(s => (s.kategori || '').toLowerCase() === (editingDal.oldAd || '').toLowerCase());
       await Promise.all(matching.map(s => updateSinif(s.id, { kategori: newAd })));
       setSiniflarList(prev => prev.map(s =>
         (s.kategori || '').toLowerCase() === (editingDal.oldAd || '').toLowerCase()
           ? { ...s, kategori: newAd, ders_tipi: editingDal.ders_tipi }
           : s
       ));
     }
     showToast(`"${newAd}" dal / kategori bilgileri güncellendi.`);
     setEditingDal(null);
     fetchSiniflarModal(true);
   } catch (err) {
     showToast(err.response?.data?.detail || 'Dal / kategori güncellenemedi.', 'error');
   } finally {
     setSavingDalEdit(false);
   }
 };

 const handleToggleKategoriTipi = async (kat) => {
   const nextTip = kat.ders_tipi === 'Özel' ? 'Grup' : 'Özel';
   setKategorilerList(prev => prev.map(k => k.id === kat.id ? { ...k, ders_tipi: nextTip } : k));
   setSiniflarList(prev => prev.map(s => (s.kategori || '').toLowerCase() === (kat.ad || '').toLowerCase() ? { ...s, ders_tipi: nextTip } : s));
   try {
     await updateSinifKategori(kat.id, { ders_tipi: nextTip });
     fetchSiniflarModal(true);
     showToast(`"${kat.ad}" dalı "${nextTip === 'Özel' ? 'Özel Ders' : 'Grup Dersi'}" olarak güncellendi.`);
   } catch (err) {
     fetchKategoriler();
     fetchSiniflarModal(true);
     showToast('Dal tipi güncellenemedi.', 'error');
   }
 };

 const handleDeleteKategori = (id, ad) => {
   openConfirm({
     title: 'Dal / Kategori Sil',
     message: `"${ad}" kategorisini silmek istediğinize emin misiniz? Bu kategorideki sınıflar silinmez, kategorisiz olarak kalır.`,
     type: 'danger',
     confirmText: 'Kategoriyi Sil',
     onConfirm: async () => {
       setKategorilerList(prev => prev.filter(k => k.id !== id));
       setSiniflarList(prev => prev.map(s => s.kategori === ad ? { ...s, kategori: null } : s));
       if (selectedKategori === ad) setSelectedKategori(null);
       try {
         await deleteSinifKategori(id);
         showToast(`"${ad}" kategorisi silindi.`);
       } catch (err) {
         fetchKategoriler();
         fetchSiniflarModal(true);
         showToast('Kategori silinemedi.', 'error');
       }
     }
   });
 };

 const handleUpdateSinifKategoriSubmit = async (e) => {
   e.preventDefault();
   if (!editingSinifKategori) return;
   const targetId = editingSinifKategori.id;
   const targetName = editingSinifKategori.sinif_adi;
   const newKat = editingSinifKategori.kategori || null;

   // Optimistic anında güncelleme (bekleme ve tablo yenileme olmadan)
   setSiniflarList(prev => prev.map(s => s.id === targetId ? { ...s, kategori: newKat } : s));
   setEditingSinifKategori(null);
   showToast(`"${targetName}" sınıfının kategorisi güncellendi.`);

   try {
     await updateSinif(targetId, { kategori: newKat });
   } catch (err) {
     fetchSiniflarModal(true);
     showToast('Sınıf kategorisi güncellenemedi.', 'error');
   }
 };

 const loadDashboardData = async () => {
 try {
 setLoading(true);
 const [ogrenciRes, sinifRes, onKayitRes] = await Promise.all([
 getOgrenciler(),
 getSiniflar(),
 getOnKayitlar()
 ]);
 
 const ogrenciler = ogrenciRes.data || [];
 const siniflar = sinifRes.data || [];
 const onKayitlar = onKayitRes.data || [];

 setOgrenciCount(ogrenciler.length);
 setSinifCount(siniflar.length);
 setOnKayitCount(onKayitlar.length);
 setSiniflarList(siniflar);

 setRecentOgrenciler(ogrenciler.slice(-5).reverse());
 } catch (err) {
 console.error('Dashboard veri yükleme hatası:', err);
 } finally {
 setLoading(false);
 }
 };

 const fetchSiniflarModal = async (silent = false) => {
 try {
 if (!silent && siniflarList.length === 0) {
   setSiniflarLoading(true);
 }
 const fullRes = await getSiniflar(true);
 const data = fullRes.data || [];
 setSiniflarList(data);
 setSinifCount(data.length);
 } catch (err) {
 console.error('Sınıflar yüklenemedi:', err);
 } finally {
 setSiniflarLoading(false);
 }
 };

 const openSiniflarModal = () => {
 setShowSiniflarModal(true);
 fetchSiniflarModal();
 };

 const getRegisteredTeachers = () => {
 return teachersList.map(t => ({ isim: t.isim, soyisim: '' }));
 };

 const calculateEndTime = (startTime, durationMinutes) => {
   if (!startTime) return '00:00';
   const [hours, minutes] = startTime.split(':').map(Number);
   const date = new Date();
   date.setHours(hours, minutes + Number(durationMinutes), 0, 0);
   return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
 };

 const calculateDurationMinutes = (startTime, endTime) => {
   if (!startTime || !endTime) return '60';
   try {
     const [sh, sm] = startTime.substring(0, 5).split(':').map(Number);
     const [eh, em] = endTime.substring(0, 5).split(':').map(Number);
     const diff = (eh * 60 + em) - (sh * 60 + sm);
     return diff > 0 ? String(diff) : '60';
   } catch {
     return '60';
   }
 };

 const fetchEditSinifOgrencileri = async (sinifId) => {
   if (!sinifId) {
     setEditSinifOgrencileri([]);
     return;
   }
   try {
     setEditSinifOgrencileriLoading(true);
     const res = await getSinifOgrencileri(sinifId, true);
     setEditSinifOgrencileri(res.data?.ogrenciler || []);
   } catch (err) {
     console.error('Sınıf öğrencileri yüklenemedi:', err);
     setEditSinifOgrencileri([]);
   } finally {
     setEditSinifOgrencileriLoading(false);
   }
 };

 const handleToggleEditSinifOgrenci = async (ogrenci) => {
   if (!selectedSinifSchedule || togglingStudentId) return;
   const sinifId = selectedSinifSchedule.id;
   const existing = editSinifOgrencileri.find(item => Number(item.ogrenci_id) === Number(ogrenci.id));

   if (existing) {
     openConfirm({
       title: 'Öğrenciyi Sınıftan Çıkar',
       message: `"${ogrenci.isim} ${ogrenci.soyisim}" öğrencisini "${selectedSinifSchedule.sinif_adi}" sınıfından çıkarmak istediğinize emin misiniz?`,
       type: 'danger',
       confirmText: 'Sınıftan Çıkar',
       onConfirm: async () => {
         if (!existing.ogrenci_sinif_id) {
           showToast('Kayıt ID bulunamadı, lütfen sayfayı yenileyin.', 'error');
           return;
         }
         setTogglingStudentId(ogrenci.id);
         try {
           await deleteOgrenciSinif(existing.ogrenci_sinif_id);
           setEditSinifOgrencileri(prev => prev.filter(item => Number(item.ogrenci_id) !== Number(ogrenci.id)));
           setSiniflarList(prev => prev.map(s => s.id === sinifId ? { ...s, ogrenci_sayisi: Math.max(0, (s.ogrenci_sayisi || 1) - 1) } : s));
           showToast(`"${ogrenci.isim} ${ogrenci.soyisim}" bu derste pasife alındı ve yoklama listesinden çıkarıldı.`);
           fetchSiniflarModal(true);
         } catch (err) {
           showToast(err.response?.data?.detail || 'Öğrenci sınıftan çıkarılamadı.', 'error');
         } finally {
           setTogglingStudentId(null);
         }
       }
     });
     return;
   }

   setTogglingStudentId(ogrenci.id);
   try {
     const res = await kaydetOgrenciSinif({
       ogrenci_id: ogrenci.id,
       sinif_id: sinifId,
       kalan_ders_hakki: 0
     });
     const newEntry = {
       ogrenci_sinif_id: res?.data?.id,
       ogrenci_id: ogrenci.id,
       isim: ogrenci.isim,
       soyisim: ogrenci.soyisim,
       kalan_ders_hakki: res?.data?.kalan_ders_hakki ?? 0,
       burslu: !!res?.data?.burslu
     };
     setEditSinifOgrencileri(prev => [...prev, newEntry]);
     setSiniflarList(prev => prev.map(s => s.id === sinifId ? { ...s, ogrenci_sayisi: (s.ogrenci_sayisi || 0) + 1 } : s));
     showToast(`"${ogrenci.isim} ${ogrenci.soyisim}" sınıfa eklendi.`);
     fetchSiniflarModal(true);
   } catch (err) {
     showToast(err.response?.data?.detail || 'Öğrenci sınıfa eklenemedi.', 'error');
   } finally {
     setTogglingStudentId(null);
   }
 };

 const handleOpenScheduleModal = (s) => {
   setSelectedSinifSchedule(s);
   setEditingSlotId(null);
   setEditOgrenciSearch('');
   fetchEditSinifOgrencileri(s.id);
   const existingTeacher = s.ogretmen_adi || (s.ders_programi && s.ders_programi.length > 0 ? s.ders_programi[0].ogretmen_adi : '');
   const existingRenk = (s.ders_programi && s.ders_programi.length > 0 && s.ders_programi[0].renk) ? s.ders_programi[0].renk : 'indigo';
   setEditSinifInfoForm({
     sinif_adi: s.sinif_adi || '',
     kategori: s.kategori || '',
     ogretmen_adi: existingTeacher || ''
   });
   setNewScheduleForm({
     gun: 'Pazartesi',
     baslangic_saati: '10:00',
     ders_suresi: '60',
     ders_adi: '',
     ogretmen_adi: existingTeacher || '',
     renk: existingRenk,
     derslik_id: ''
   });
 };

 const handleUpdateSinifInfoSubmit = async (e) => {
   e.preventDefault();
   if (!selectedSinifSchedule || !editSinifInfoForm.sinif_adi.trim()) return;
   const targetId = selectedSinifSchedule.id;
   const payload = {
     sinif_adi: editSinifInfoForm.sinif_adi.trim(),
     kategori: editSinifInfoForm.kategori ? editSinifInfoForm.kategori.trim() : null,
     ogretmen_adi: editSinifInfoForm.ogretmen_adi ? editSinifInfoForm.ogretmen_adi.trim() : null
   };
   try {
     const res = await updateSinif(targetId, payload);
     const updated = res?.data;
     setSelectedSinifSchedule(prev => prev ? {
       ...prev,
       ...payload,
       ...(updated ? { ders_tipi: updated.ders_tipi, gorunen_ad: updated.gorunen_ad } : {})
     } : prev);
     setSiniflarList(prev => prev.map(s => s.id === targetId ? {
       ...s,
       ...payload,
       ...(updated ? { ders_tipi: updated.ders_tipi, gorunen_ad: updated.gorunen_ad } : {})
     } : s));
     showToast(`"${payload.sinif_adi}" sınıf bilgileri güncellendi.`);
   } catch (err) {
     showToast(err.response?.data?.detail || 'Sınıf bilgileri güncellenemedi.', 'error');
   }
 };

 const handleStartEditScheduleSlot = (dp) => {
   setEditingSlotId(dp.id);
   setNewScheduleForm({
     gun: dp.gun || 'Pazartesi',
     baslangic_saati: (dp.baslangic_saati || '10:00').substring(0, 5),
     ders_suresi: calculateDurationMinutes(dp.baslangic_saati, dp.bitis_saati),
     ders_adi: dp.ders_adi || '',
     ogretmen_adi: dp.ogretmen_adi || selectedSinifSchedule?.ogretmen_adi || '',
     renk: dp.renk || 'indigo',
     derslik_id: dp.derslik_id || ''
   });
 };

 const handleCancelEditScheduleSlot = () => {
   setEditingSlotId(null);
   const existingTeacher = selectedSinifSchedule?.ogretmen_adi || '';
   const existingRenk = (selectedSinifSchedule?.ders_programi && selectedSinifSchedule.ders_programi.length > 0 && selectedSinifSchedule.ders_programi[0].renk) ? selectedSinifSchedule.ders_programi[0].renk : 'indigo';
   setNewScheduleForm({
     gun: 'Pazartesi',
     baslangic_saati: '10:00',
     ders_suresi: '60',
     ders_adi: '',
     ogretmen_adi: existingTeacher,
     renk: existingRenk,
     derslik_id: ''
   });
 };

 const handleCreateDerslik = async (e) => {
   e.preventDefault();
   const cleanAd = yeniDerslik.ad.trim();
   if(!cleanAd) return;
   setYeniDerslik({ ad: '' });
   const tempId = Date.now();
   setDersliklerList(prev => [...prev, { id: tempId, ad: cleanAd }]);
   try {
     const res = await createDerslik({ ad: cleanAd });
     if (res?.data) {
       setDersliklerList(prev => prev.map(d => d.id === tempId ? res.data : d));
     }
     showToast('Derslik başarıyla oluşturuldu.');
   } catch(err) {
     fetchDerslikler();
     showToast('Derslik oluşturulurken hata!', 'error');
   }
 };

 const handleDeleteDerslik = (id) => {
   openConfirm({
     title: 'Derslik Sil',
     message: 'Bu dersliği silmek istediğinize emin misiniz?',
     type: 'danger',
     confirmText: 'Sil',
     onConfirm: async () => {
       setDersliklerList(prev => prev.filter(d => d.id !== id));
       try {
         await deleteDerslik(id);
         showToast('Derslik silindi.');
       } catch(err) {
         fetchDerslikler();
         showToast('Derslik silinemedi.', 'error');
       }
     }
   });
 };

 const handleCreateSinif = async (e) => {
 e.preventDefault();
 if (!yeniSinifAdi.trim()) return;
 try {
 const teacherName = scheduleData.ogretmen_adi ? scheduleData.ogretmen_adi.trim() : null;
 const katVal = yeniSinifKategori && yeniSinifKategori.trim() ? yeniSinifKategori.trim() : null;
 const isOzelKat = getKategoriTipi(katVal) === 'Özel';
 const payload = {
   sinif_adi: yeniSinifAdi.trim(),
   kategori: katVal,
   ogretmen_adi: teacherName,
   ...(selectedOgrenciIds.length > 0 ? { ogrenci_ids: selectedOgrenciIds } : {})
 };

 if (addSchedule && createScheduleSlots.length > 0) {
   const validSlots = createScheduleSlots
     .filter(sl => sl.gun && sl.baslangic_saati && sl.ders_suresi)
     .map(sl => ({
       gun: sl.gun,
       baslangic_saati: sl.baslangic_saati,
       bitis_saati: calculateEndTime(sl.baslangic_saati, sl.ders_suresi),
       ogretmen_adi: teacherName,
       derslik_id: sl.derslik_id ? parseInt(sl.derslik_id) : null,
       renk: scheduleData.renk || 'indigo'
     }));
   if (validSlots.length > 0) {
     payload.ders_programi_slots = validSlots;
   }
 }

 if (katVal && !kategorilerList.some(k => k.ad.toLowerCase() === katVal.toLowerCase())) {
   try { await createSinifKategori({ ad: katVal }); } catch (_) {}
 }
 const createdRes = await createSinif(payload);
 if (createdRes?.data) {
   setSiniflarList(prev => [...prev, createdRes.data]);
   setSinifCount(prev => prev + 1);
 }
 const createdName = yeniSinifAdi.trim();
 setYeniSinifAdi('');
 setSinifAdiManuallyEdited(false);
 setYeniSinifKategori('');
 setSelectedOgrenciIds([]);
 setOgrenciSearch('');
 setAddSchedule(false);
 setScheduleData({
 ogretmen_adi: '',
 renk: 'indigo'
 });
 setCreateScheduleSlots([
 { gun: 'Pazartesi', baslangic_saati: '10:00', ders_suresi: '60', derslik_id: '' }
 ]);
 setShowEkleModal(false);
 showToast(`"${createdName}" ${isOzelKat ? 'özel dersi' : 'sınıfı'} ${teacherName ? `(${teacherName} öğretmen ataması ile) ` : ''}başarıyla oluşturuldu!`);
 fetchKategoriler();
 fetchSiniflarModal(true);
 } catch (err) {
 showToast(err.response?.data?.detail || 'Hata: Sınıf oluşturulamadı.', 'error');
 }
 };

 const handleDeleteSinif = (id, name) => {
 openConfirm({
 title: 'Sınıf Silme Onayı',
 message: `"${name}" sınıfı listeden ve ders programından kaldırılacak; bu dersteki öğrenciler yoklama listesinden çıkarılıp Kayıtlar ekranında 'Pasif' olarak görünecektir (geçmiş yoklamalar korunur). Devam etmek istiyor musunuz?`,
 type: 'danger',
 confirmText: 'Sınıfı Sil',
 onConfirm: async () => {
 setSiniflarList(prev => prev.filter(s => s.id !== id));
 setSinifCount(prev => Math.max(0, prev - 1));
 try {
 await deleteSinif(id);
 showToast(`"${name}" sınıfı kaldırıldı ve ilgili öğrenciler bu derste pasife alındı.`);
 } catch (err) {
 console.error('Sınıf silinemedi:', err);
 fetchSiniflarModal(true);
 showToast('Sınıf silinirken bir hata oluştu.', 'error');
 }
 }
 });
 };

 const handleAddScheduleSlot = async (e) => {
 e.preventDefault();
 if (!selectedSinifSchedule) return;
 try {
 const slotPayload = {
 sinif_id: selectedSinifSchedule.id,
 gun: newScheduleForm.gun,
 baslangic_saati: newScheduleForm.baslangic_saati,
 bitis_saati: calculateEndTime(newScheduleForm.baslangic_saati, newScheduleForm.ders_suresi),
 ders_adi: newScheduleForm.ders_adi || selectedSinifSchedule.sinif_adi,
 ogretmen_adi: newScheduleForm.ogretmen_adi,
 renk: newScheduleForm.renk,
 derslik_id: newScheduleForm.derslik_id ? parseInt(newScheduleForm.derslik_id) : null
 };

 if (editingSlotId) {
   const dpRes = await updateDersProgrami(editingSlotId, slotPayload);
   const updatedSlot = dpRes.data;
   if (updatedSlot) {
     setSelectedSinifSchedule(prev => prev ? {
       ...prev,
       ders_programi: (prev.ders_programi || []).map(dp => dp.id === editingSlotId ? updatedSlot : dp)
     } : prev);
     setSiniflarList(prev => prev.map(s => s.id === selectedSinifSchedule.id ? {
       ...s,
       ders_programi: (s.ders_programi || []).map(dp => dp.id === editingSlotId ? updatedSlot : dp)
     } : s));
   }
   setEditingSlotId(null);
   setNewScheduleForm(prev => ({
     gun: 'Pazartesi',
     baslangic_saati: '10:00',
     ders_suresi: '60',
     ders_adi: '',
     ogretmen_adi: prev.ogretmen_adi || '',
     renk: prev.renk || 'indigo',
     derslik_id: ''
   }));
   showToast('Ders saati ve derslik bilgisi güncellendi.', 'success');
 } else {
   const dpRes = await createDersProgrami(slotPayload);
   const createdSlot = dpRes.data;
   if (createdSlot) {
     setSelectedSinifSchedule(prev => prev ? {
       ...prev,
       ogretmen_adi: prev.ogretmen_adi || createdSlot.ogretmen_adi,
       ders_programi: [...(prev.ders_programi || []), createdSlot]
     } : prev);
     setSiniflarList(prev => prev.map(s => s.id === selectedSinifSchedule.id ? {
       ...s,
       ogretmen_adi: s.ogretmen_adi || createdSlot.ogretmen_adi,
       ders_programi: [...(s.ders_programi || []), createdSlot]
     } : s));
   }
   setNewScheduleForm(prev => ({
     gun: 'Pazartesi',
     baslangic_saati: '10:00',
     ders_suresi: '60',
     ders_adi: '',
     ogretmen_adi: prev.ogretmen_adi || '',
     renk: prev.renk || 'indigo',
     derslik_id: ''
   }));
   showToast('Ders saati başarıyla eklendi.', 'success');
 }
 } catch (err) {
 if (err.response?.status === 400) {
   showToast(err.response.data.detail || 'Çakışma veya geçersiz saat.', 'error');
 } else {
   console.error('Ders saati kaydedilemedi:', err);
   showToast('Ders saati kaydedilemedi.', 'error');
 }
 }
 };

 const handleDeleteScheduleSlot = (slotId) => {
 openConfirm({
 title: 'Ders Saati Silme Onayı',
 message: 'Bu ders saatini silmek istediğinize emin misiniz?',
 type: 'danger',
 confirmText: 'Ders Saatini Sil',
 onConfirm: async () => {
 if (editingSlotId === slotId) {
   setEditingSlotId(null);
 }
 setSelectedSinifSchedule(prev => prev ? {
   ...prev,
   ders_programi: (prev.ders_programi || []).filter(dp => dp.id !== slotId)
 } : prev);
 setSiniflarList(prev => prev.map(s => s.id === selectedSinifSchedule?.id ? {
   ...s,
   ders_programi: (s.ders_programi || []).filter(dp => dp.id !== slotId)
 } : s));
 try {
 await deleteDersProgrami(slotId);
 showToast('Ders saati silindi.');
 } catch (err) {
 console.error('Ders saati silinemedi:', err);
 fetchSiniflarModal(true);
 }
 }
 });
 };

 const openSinifDetayModal = async (sinif) => {
 setSelectedSinifDetay(sinif);
 setSinifOgrencileriList([]);
 setDetayLoading(true);
 try {
 const res = await getSinifOgrencileri(sinif.id);
 setSinifOgrencileriList(res.data?.ogrenciler || []);
 } catch (err) {
 console.error('Sınıf öğrencileri yüklenemedi:', err);
 } finally {
 setDetayLoading(false);
 }
 };

 // Birleştirilmiş benzersiz kategori isimleri
 const allKategoriNames = Array.from(new Set([
   ...kategorilerList.map(k => k.ad),
   ...siniflarList.map(s => s.kategori).filter(Boolean)
 ]));
 const kategorisizSiniflar = siniflarList.filter(s => !s.kategori || !s.kategori.trim());
 const filteredSiniflarList = selectedKategori === '__TUMU__'
   ? siniflarList
   : selectedKategori === '__KATEGORISIZ__'
   ? kategorisizSiniflar
   : selectedKategori
   ? siniflarList.filter(s => (s.kategori || '').toLowerCase() === selectedKategori.toLowerCase())
   : [];

 const getSinifDerslikLabels = (s) => {
   const slotRooms = (s.ders_programi || [])
     .map(dp => {
       const roomName = dp.derslik_adi || (dp.derslik_id ? dersliklerList.find(d => Number(d.id) === Number(dp.derslik_id))?.ad : null);
       return roomName ? { gun: dp.gun, ad: roomName } : null;
     })
     .filter(Boolean);

   if (slotRooms.length > 0) {
     const uniqueRoomNames = Array.from(new Set(slotRooms.map(r => r.ad)));
     if (uniqueRoomNames.length > 1) {
       return Array.from(new Set(slotRooms.map(r => `${r.gun}: ${r.ad}`)));
     }
     return uniqueRoomNames;
   }

   const fallbackDerslikName = s.derslik_adi || (s.derslik_id ? dersliklerList.find(d => Number(d.id) === Number(s.derslik_id))?.ad : null);
   return fallbackDerslikName ? [fallbackDerslikName] : [];
 };

 const openYeniSinifModal = () => {
   const defaultKat = (selectedKategori && selectedKategori !== '__TUMU__' && selectedKategori !== '__KATEGORISIZ__')
     ? selectedKategori
     : '';
   setYeniSinifKategori(defaultKat);
   setYeniSinifAdi('');
   setSinifAdiManuallyEdited(false);
   setSelectedOgrenciIds([]);
   setOgrenciSearch('');
   setAddSchedule(false);
   setCreateScheduleSlots([
     { gun: 'Pazartesi', baslangic_saati: '10:00', ders_suresi: '60', derslik_id: '' }
   ]);
   setShowEkleModal(true);
 };

 const isSelectedYeniKatOzel = getKategoriTipi(yeniSinifKategori) === 'Özel';

 const handleToggleOzelOgrenci = (ogrenci) => {
   const nextIds = selectedOgrenciIds.includes(ogrenci.id)
     ? selectedOgrenciIds.filter(id => id !== ogrenci.id)
     : [...selectedOgrenciIds, ogrenci.id];
   setSelectedOgrenciIds(nextIds);
   if (isSelectedYeniKatOzel && !sinifAdiManuallyEdited) {
     const names = nextIds
       .map(id => ogrencilerList.find(o => o.id === id))
       .filter(Boolean)
       .map(o => `${o.isim} ${o.soyisim}`.trim());
     setYeniSinifAdi(formatOzelDersLabel(names, yeniSinifKategori, ''));
   }
 };

 const handleYeniSinifKategoriChange = (val) => {
   setYeniSinifKategori(val);
   const isNowOzel = getKategoriTipi(val) === 'Özel';
   if (isNowOzel && !sinifAdiManuallyEdited && selectedOgrenciIds.length > 0) {
     const names = selectedOgrenciIds
       .map(id => ogrencilerList.find(o => o.id === id))
       .filter(Boolean)
       .map(o => `${o.isim} ${o.soyisim}`.trim());
     setYeniSinifAdi(formatOzelDersLabel(names, val, ''));
   } else if (!isNowOzel && !sinifAdiManuallyEdited) {
     setYeniSinifAdi('');
   }
 };

 const getSinifBlinkStyle = (s, isOzel) => {
   const slotRenk = s.ders_programi && s.ders_programi.length > 0 ? s.ders_programi[0].renk : null;
   const key = (slotRenk && RENK_BLINK_MAP[slotRenk]) ? slotRenk : (isOzel ? 'purple' : 'sky');
   const cfg = RENK_BLINK_MAP[key] || RENK_BLINK_MAP.sky;
   return {
     '--sinif-blink-color': cfg.hex,
     '--sinif-blink-glow': cfg.glow,
     '--sinif-blink-bg': cfg.bg
   };
 };

 return (
 <div className="space-y-6 pb-24">
 <style>{`
   @keyframes sinifOwnColorBlink {
     0%, 100% {
       box-shadow: inset 0 0 0 1.5px var(--sinif-blink-color), 0 0 14px var(--sinif-blink-glow);
       background-color: var(--sinif-blink-bg);
     }
     50% {
       box-shadow: inset 0 0 0 1.5px transparent, 0 0 2px transparent;
       background-color: transparent;
     }
   }
   @keyframes sinifOwnPillBlink {
     0%, 100% {
       box-shadow: 0 0 0 2px var(--sinif-blink-color), 0 0 14px var(--sinif-blink-glow);
     }
     50% {
       box-shadow: 0 0 0 1px transparent, 0 0 2px transparent;
     }
   }
   .sinif-edit-row-blink {
     animation: sinifOwnColorBlink 1.25s infinite ease-in-out !important;
   }
   .sinif-edit-pill-blink {
     animation: sinifOwnPillBlink 1.25s infinite ease-in-out !important;
   }
 `}</style>
 <div className="neo-card p-6 rounded-2xl flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
 <div>
 <h1 className="text-2xl font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
 <BookOpen className="w-6 h-6 text-sky-500" />
 Mevcut Sınıflar & Branşlar
 </h1>
 <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
 Dallara (Dans, Müzik vb.) göre sınıflarınızı, öğretmen atamalarını ve ders programlarını yönetin.
 </p>
 </div>
         <div className="flex flex-col sm:flex-row gap-3 w-full sm:w-auto mt-4 md:mt-0 flex-wrap">
          <button
            onClick={() => setShowKategoriModal(true)}
            className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-sm rounded-full transition flex items-center justify-center gap-2 cursor-pointer w-full sm:w-auto shadow-sm"
          >
            <FolderKanban className="w-4 h-4" />
            <span>Dallar / Kategoriler</span>
          </button>
          <button
            onClick={() => setShowDerslikModal(true)}
            className="px-4 py-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold text-sm rounded-full transition flex items-center justify-center gap-2 cursor-pointer w-full sm:w-auto"
          >
            <BookOpen className="w-5 h-5" />
            <span>Derslikler</span>
          </button>
          <button
            onClick={openYeniSinifModal}
            className="px-4 py-2 bg-[#2eb82e] hover:bg-[#269926] transition-colors text-white font-bold text-sm rounded-full transition flex items-center justify-center gap-2 -emerald-900/30 cursor-pointer w-full sm:w-auto"
          >
            <Plus className="w-5 h-5" />
            <span>Yeni Sınıf Ekle</span>
          </button>
          <button
            type="button"
            onClick={() => {
              if (!isEditDalMode) {
                setIsEditClassMode(false);
                setSelectedKategori(null);
              }
              setIsEditDalMode(prev => !prev);
            }}
            className={`px-4 py-2 font-bold text-sm rounded-full transition transform hover:-translate-y-0.5 flex items-center justify-center gap-2 cursor-pointer w-full sm:w-auto ${
              isEditDalMode
                ? 'bg-indigo-600 text-white ring-2 ring-indigo-500/50 shadow-lg shadow-indigo-500/25'
                : 'neo-button text-slate-700 dark:text-slate-200 hover:text-indigo-500'
            }`}
            title="Dalların / kategorilerin adını ve ders tipini düzenle"
          >
            <Edit className="w-4 h-4" />
            <span>{isEditDalMode ? 'Dal Düzenlemeyi Bitir' : 'Dalları Düzenle'}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              if (!isEditClassMode) {
                setIsEditDalMode(false);
                if (selectedKategori === null) {
                  setSelectedKategori('__TUMU__');
                }
              }
              setIsEditClassMode(prev => !prev);
            }}
            className={`px-4 py-2 font-bold text-sm rounded-full transition transform hover:-translate-y-0.5 flex items-center justify-center gap-2 cursor-pointer w-full sm:w-auto ${
              isEditClassMode
                ? 'bg-[#2eb82e] text-white ring-2 ring-[#2eb82e]/50 shadow-lg shadow-[#2eb82e]/25'
                : 'neo-button text-slate-700 dark:text-slate-200 hover:text-[#2eb82e]'
            }`}
            title="Sınıfları seçerek düzenle ve ders saati / derslik ata"
          >
            <Edit className="w-4 h-4" />
            <span>{isEditClassMode ? 'Düzenlemeyi Bitir' : 'Sınıfları Düzenle'}</span>
          </button>
        </div>
 </div>

 {/* EĞER HENÜZ KATEGORİ SEÇİLMEDİYSE: DAL / KATEGORİ SEÇİM EKRANI */}
 {selectedKategori === null ? (
   <div className="neo-card rounded-2xl p-6 space-y-5">
     <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 border-b border-slate-200 dark:border-slate-700/60 pb-3">
       <div>
         <h2 className="text-base font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
           <FolderKanban className="w-5 h-5 text-indigo-500" />
           <span>Dal / Kategori Seçin</span>
         </h2>
         <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
           Görüntülemek istediğiniz dalın (örn. Dans, Müzik) üzerine tıklayarak o dalın altındaki sınıfları listeleyin.
         </p>
       </div>
       <div className="flex flex-wrap items-center gap-2">
         <button
           type="button"
           onClick={() => setIsEditDalMode(prev => !prev)}
           className={`px-3.5 py-1.5 text-xs font-bold rounded-full transition flex items-center gap-1.5 cursor-pointer ${
             isEditDalMode
               ? 'bg-indigo-600 text-white shadow-sm ring-2 ring-indigo-500/40'
               : 'bg-slate-100 dark:bg-slate-800 hover:bg-indigo-500/15 text-slate-700 dark:text-slate-200 hover:text-indigo-500'
           }`}
         >
           <Edit className="w-3.5 h-3.5" />
           <span>{isEditDalMode ? 'Düzenlemeyi Bitir' : 'Dalları Düzenle'}</span>
         </button>
         <button
           type="button"
           onClick={() => setShowKategoriModal(true)}
           className="px-3.5 py-1.5 bg-indigo-500/15 hover:bg-indigo-500/25 text-indigo-600 dark:text-indigo-400 text-xs font-bold rounded-full transition flex items-center gap-1.5 cursor-pointer"
         >
           <Plus className="w-3.5 h-3.5" />
           <span>Yeni Dal / Kategori Oluştur</span>
         </button>
       </div>
     </div>

     {isEditDalMode && (
       <div className="p-3 rounded-xl bg-indigo-500/10 border border-indigo-500/30 text-indigo-600 dark:text-indigo-300 text-xs font-bold flex items-center justify-between gap-3">
         <span className="flex items-center gap-2">
           <Edit className="w-4 h-4 shrink-0 animate-pulse" />
           Dal düzenleme modu aktif: Adını, ders tipini (Grup / Özel) değiştirmek veya silmek istediğiniz dal kartına tıklayın.
         </span>
         <button
           type="button"
           onClick={() => setIsEditDalMode(false)}
           className="px-2.5 py-1 rounded-full bg-indigo-600 text-white text-[11px] font-bold shrink-0 cursor-pointer"
         >
           Bitir
         </button>
       </div>
     )}

     <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
       {allKategoriNames.map((katName) => {
         const katSiniflar = siniflarList.filter(s => (s.kategori || '').toLowerCase() === katName.toLowerCase());
         const katOgrenciSayisi = katSiniflar.reduce((acc, s) => acc + (s.ogrenci_sayisi || 0), 0);
         const isOzel = getKategoriTipi(katName) === 'Özel';
         const dalBlinkCfg = isOzel ? RENK_BLINK_MAP.purple : RENK_BLINK_MAP.indigo;
         const dalBlinkStyle = isEditDalMode ? {
           '--sinif-blink-color': dalBlinkCfg.hex,
           '--sinif-blink-glow': dalBlinkCfg.glow,
           '--sinif-blink-bg': dalBlinkCfg.bg
         } : undefined;
         return (
           <div
             key={katName}
             style={dalBlinkStyle}
             onClick={() => {
               if (isEditDalMode) {
                 handleOpenEditDalModal(katName);
               } else {
                 setSelectedKategori(katName);
               }
             }}
             className={`neo-card p-6 rounded-2xl border hover:scale-[1.01] transition cursor-pointer group flex flex-col justify-between gap-4 ${
               isEditDalMode
                 ? 'sinif-edit-row-blink border-transparent'
                 : isOzel
                 ? 'border-purple-400/40 dark:border-purple-500/40 hover:border-purple-500'
                 : 'border-slate-200/70 dark:border-slate-700/60 hover:border-indigo-500 dark:hover:border-indigo-500'
             }`}
           >
             <div className="flex items-start justify-between gap-3">
               <div>
                 <div className="flex items-center gap-2 flex-wrap">
                   <span className={`text-[10px] font-extrabold uppercase tracking-wider ${isOzel ? 'text-purple-500' : 'text-indigo-500'}`}>
                     DAL / KATEGORİ
                   </span>
                   <span className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-full ${
                     isOzel
                       ? 'bg-purple-600 text-white shadow-sm'
                       : 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-300'
                   }`}>
                     {isOzel ? 'Özel Ders' : 'Grup Dersi'}
                   </span>
                   {isEditDalMode && (
                     <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-[#2eb82e] text-white inline-flex items-center gap-1 shadow-sm">
                       <Edit className="w-2.5 h-2.5" /> Düzenle
                     </span>
                   )}
                 </div>
                 <h3 className={`text-xl font-extrabold text-slate-800 dark:text-slate-100 mt-1 transition ${
                   isOzel ? 'group-hover:text-purple-500' : 'group-hover:text-indigo-500'
                 }`}>
                   {katName}
                 </h3>
               </div>
               <div className={`w-11 h-11 rounded-full text-white flex items-center justify-center shrink-0 shadow-sm ${
                 isOzel ? 'bg-purple-600' : 'bg-indigo-600'
               }`}>
                 {isOzel ? <User className="w-5 h-5" /> : <FolderKanban className="w-5 h-5" />}
               </div>
             </div>
             <div className="flex items-center justify-between pt-3 border-t border-slate-200/70 dark:border-slate-700/60 text-xs font-bold">
               <span className="text-slate-600 dark:text-slate-300">{katSiniflar.length} {isOzel ? 'Özel Ders' : 'Sınıf / Branş'}</span>
               <span className="text-[#2eb82e]">{katOgrenciSayisi} Kayıtlı Öğrenci →</span>
             </div>
           </div>
         );
       })}

       {kategorisizSiniflar.length > 0 && (
         <div
           onClick={() => setSelectedKategori('__KATEGORISIZ__')}
           className="neo-card p-6 rounded-2xl border border-amber-500/30 hover:border-amber-500 hover:scale-[1.01] transition cursor-pointer group flex flex-col justify-between gap-4"
         >
           <div className="flex items-start justify-between gap-3">
             <div>
               <span className="text-[10px] font-extrabold uppercase tracking-wider text-amber-500">DALA ATANMAMIŞ</span>
               <h3 className="text-xl font-extrabold text-slate-800 dark:text-slate-100 mt-1 group-hover:text-amber-500 transition">
                 Kategorisiz Sınıflar
               </h3>
             </div>
             <div className="w-11 h-11 rounded-full bg-amber-500 text-white flex items-center justify-center shrink-0 shadow-sm">
               <BookOpen className="w-5 h-5" />
             </div>
           </div>
           <div className="flex items-center justify-between pt-3 border-t border-slate-200/70 dark:border-slate-700/60 text-xs font-bold">
             <span className="text-slate-600 dark:text-slate-300">{kategorisizSiniflar.length} Sınıf / Branş</span>
             <span className="text-amber-500">Görüntüle & Dal Ata →</span>
           </div>
         </div>
       )}

       <div
         onClick={() => setSelectedKategori('__TUMU__')}
         className="neo-card p-6 rounded-2xl border border-sky-500/30 hover:border-sky-500 hover:scale-[1.01] transition cursor-pointer group flex flex-col justify-between gap-4"
       >
         <div className="flex items-start justify-between gap-3">
           <div>
             <span className="text-[10px] font-extrabold uppercase tracking-wider text-sky-500">GENEL LİSTE</span>
             <h3 className="text-xl font-extrabold text-slate-800 dark:text-slate-100 mt-1 group-hover:text-sky-500 transition">
               Tüm Sınıflar
             </h3>
           </div>
           <div className="w-11 h-11 rounded-full bg-[#0284c7] text-white flex items-center justify-center shrink-0 shadow-sm">
             <BookOpen className="w-5 h-5" />
           </div>
         </div>
         <div className="flex items-center justify-between pt-3 border-t border-slate-200/70 dark:border-slate-700/60 text-xs font-bold">
           <span className="text-slate-600 dark:text-slate-300">Toplam {siniflarList.length} Sınıf</span>
           <span className="text-sky-500">Tümünü Gör →</span>
         </div>
       </div>

       <div
         onClick={() => setShowKategoriModal(true)}
         className="neo-card p-6 rounded-2xl border-2 border-dashed border-slate-300 dark:border-slate-700 hover:border-[#2eb82e] dark:hover:border-[#2eb82e] transition cursor-pointer group flex flex-col items-center justify-center text-center gap-2 min-h-[148px]"
       >
         <div className="w-11 h-11 rounded-full bg-[#2eb82e]/15 text-[#2eb82e] flex items-center justify-center group-hover:bg-[#2eb82e] group-hover:text-white transition">
           <Plus className="w-6 h-6" />
         </div>
         <span className="text-sm font-bold text-slate-700 dark:text-slate-200 group-hover:text-[#2eb82e] transition">
           + Yeni Dal / Kategori Ekle
         </span>
         <span className="text-xs text-slate-400">Örn: Dans, Müzik, Resim, Tiyatro</span>
       </div>
     </div>
   </div>
 ) : (
 <div className="neo-card rounded-2xl p-6 space-y-5">
   {/* Üst Kategori Navigasyon Çubuğu */}
   <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 border-b border-slate-200 dark:border-slate-700/60 pb-4">
     <div className="flex items-center gap-2.5 flex-wrap">
       <button
         type="button"
         onClick={() => setSelectedKategori(null)}
         className="px-3.5 py-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold rounded-full transition flex items-center gap-1.5 cursor-pointer"
       >
         <ArrowLeft className="w-3.5 h-3.5" />
         <span>Dallara Dön</span>
       </button>
       <div className="h-4 w-[1px] bg-slate-300 dark:bg-slate-700 hidden sm:block"></div>
       {allKategoriNames.map((katName) => {
         const isOzel = getKategoriTipi(katName) === 'Özel';
         return (
         <button
           key={katName}
           type="button"
           onClick={() => setSelectedKategori(katName)}
           className={`px-3.5 py-1.5 text-xs font-bold rounded-full transition cursor-pointer inline-flex items-center gap-1.5 ${
             selectedKategori === katName
               ? (isOzel ? 'bg-purple-600 text-white shadow-sm' : 'bg-indigo-600 text-white shadow-sm')
               : 'bg-slate-100/70 dark:bg-slate-800/60 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
           }`}
         >
           <span>{katName} ({siniflarList.filter(s => (s.kategori || '').toLowerCase() === katName.toLowerCase()).length})</span>
           {isOzel && (
             <span className={`text-[9px] font-black uppercase px-1.5 py-0.5 rounded-full ${
               selectedKategori === katName ? 'bg-white/20 text-white' : 'bg-purple-500/15 text-purple-600 dark:text-purple-300'
             }`}>
               Özel
             </span>
           )}
         </button>
         );
       })}
       {kategorisizSiniflar.length > 0 && (
         <button
           type="button"
           onClick={() => setSelectedKategori('__KATEGORISIZ__')}
           className={`px-3.5 py-1.5 text-xs font-bold rounded-full transition cursor-pointer ${
             selectedKategori === '__KATEGORISIZ__'
               ? 'bg-amber-500 text-white shadow-sm'
               : 'bg-amber-500/10 text-amber-600 dark:text-amber-400 hover:bg-amber-500/20'
           }`}
         >
           Kategorisiz ({kategorisizSiniflar.length})
         </button>
       )}
       <button
         type="button"
         onClick={() => setSelectedKategori('__TUMU__')}
         className={`px-3.5 py-1.5 text-xs font-bold rounded-full transition cursor-pointer ${
           selectedKategori === '__TUMU__'
             ? 'bg-[#0284c7] text-white shadow-sm'
             : 'bg-slate-100/70 dark:bg-slate-800/60 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
         }`}
       >
         Tümü ({siniflarList.length})
       </button>
     </div>
     {isEditClassMode && (
       <span className="text-xs font-bold text-[#2eb82e] animate-pulse flex items-center gap-1.5 shrink-0">
         <span className="w-2 h-2 rounded-full bg-[#2eb82e] inline-block"></span>
         Düzenleme modu aktif: Düzenlemek istediğiniz sınıfın üzerine tıklayın.
       </span>
     )}
   </div>
{/* Modal Table */}
 <div className="hidden md:block overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-700/50">
 <table className="w-full text-left border-collapse">
 <thead>
 <tr className="border-b text-xs font-bold text-slate-500 dark:text-slate-400 tracking-wider">
 <th className="py-3 px-4">SINIF / BRANŞ ADI</th>
 <th className="py-3 px-4">DAL / KATEGORİ</th>
 <th className="py-3 px-4">ÖĞRETMEN</th>
 <th className="py-3 px-4">DERSLİK</th>
 <th className="py-3 px-4">TÜM ATANAN DERS SAATLERİ</th>
 <th className="py-3 px-4">KAYITLI ÖĞRENCİ</th>
 <th className="py-3 px-4 text-right">İŞLEMLER</th>
 </tr>
 </thead>
 <tbody className="divide-y divide-slate-200 dark:divide-slate-700/60 text-sm">
 {siniflarLoading ? (
 <tr>
 <td colSpan="7" className="text-center py-6 text-slate-400">Sınıflar yükleniyor...</td>
 </tr>
 ) : filteredSiniflarList.length === 0 ? (
 <tr>
 <td colSpan="7" className="text-center py-6 text-slate-400">Bu kategoride henüz kayıtlı sınıf yok.</td>
 </tr>
 ) : (
 filteredSiniflarList.map((s) => {
 const uniqueTeachers = Array.from(new Set([
   s.ogretmen_adi,
   ...(s.ders_programi || []).map(dp => dp.ogretmen_adi)
 ].filter(Boolean)));
 const uniqueDerslikler = getSinifDerslikLabels(s);
 const isOzel = s.ders_tipi === 'Özel' || getKategoriTipi(s.kategori) === 'Özel';
 const displayTitle = isOzel && s.gorunen_ad ? s.gorunen_ad : s.sinif_adi;
 const blinkStyle = isEditClassMode ? getSinifBlinkStyle(s, isOzel) : undefined;
 return (
 <tr
   key={s.id}
   onClick={() => { if (isEditClassMode) handleOpenScheduleModal(s); }}
   style={blinkStyle}
   className={`transition ${
     isEditClassMode ? 'sinif-edit-row-blink cursor-pointer' : 'hover: dark:hover:'
   }`}
 >
 <td className="py-3.5 px-4 font-bold text-slate-800 dark:text-slate-100">
   <div className="flex flex-wrap items-center gap-1.5">
     <span
       style={blinkStyle}
       className={`px-2.5 py-1 rounded-full text-xs font-semibold inline-block text-white border-transparent shadow-sm transition-colors ${
         isOzel ? 'bg-purple-600 hover:bg-purple-700' : 'bg-[#0284c7] hover:bg-[#026aa3]'
       } ${isEditClassMode ? 'sinif-edit-pill-blink' : ''}`}
     >
       {displayTitle}
     </span>
     {isOzel && (
       <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-purple-500/15 text-purple-600 dark:text-purple-300">
         Özel
       </span>
     )}
   </div>
 </td>
 <td className="py-3.5 px-4">
 <button
   type="button"
   onClick={(e) => { e.stopPropagation(); setEditingSinifKategori({ id: s.id, sinif_adi: s.sinif_adi, kategori: s.kategori || '' }); }}
   className={`px-2.5 py-1 rounded-full text-xs font-bold inline-flex items-center gap-1.5 transition cursor-pointer ${
     s.kategori
       ? 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-300 hover:bg-indigo-500/25'
       : 'bg-amber-500/15 text-amber-600 dark:text-amber-400 hover:bg-amber-500/25'
   }`}
   title="Sınıfın dalını / kategorisini değiştirmek için tıklayın"
 >
   <span>{s.kategori || 'Dal Ata'}</span>
   <Edit className="w-3 h-3 opacity-75" />
 </button>
 </td>
 <td className="py-3.5 px-4">
 {uniqueTeachers.length === 0 ? (
   <span className="text-xs text-slate-400 dark:text-slate-500 italic">Atanmadı</span>
 ) : (
   <div className="flex flex-wrap gap-1">
     {uniqueTeachers.map((t, i) => (
       <span key={i} className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 whitespace-nowrap">
         {t}
       </span>
     ))}
   </div>
 )}
 </td>
 <td className="py-3.5 px-4">
 {uniqueDerslikler.length === 0 ? (
   <span className="text-xs text-slate-400 dark:text-slate-500 italic">Atanmadı</span>
 ) : (
   <div className="flex flex-wrap gap-1">
     {uniqueDerslikler.map((d, i) => (
       <span key={i} className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200/60 dark:border-emerald-800/50 whitespace-nowrap">
         {d}
       </span>
     ))}
   </div>
 )}
 </td>
 <td className="py-3.5 px-4">
 {!s.ders_programi || s.ders_programi.length === 0 ? (
 <span className="text-xs text-slate-400 dark:text-slate-500 italic">Henüz saat atanmadı</span>
 ) : (
 <div className="flex flex-wrap gap-1.5">
 {s.ders_programi.map(dp => (
 <span key={dp.id} className="bg-[#2eb82e] hover:bg-[#269926] transition-colors text-white border-transparent border-transparent text-[11px] px-2 py-0.5 rounded font-bold flex items-center gap-1">
 <Calendar className="w-3 h-3" />
 <span>{dp.gun} ({dp.baslangic_saati}-{dp.bitis_saati}){dp.derslik_adi ? ` - ${dp.derslik_adi}` : ''}</span>
 </span>
 ))}
 </div>
 )}
 </td>
 <td className="py-3.5 px-4 font-bold text-slate-700 dark:text-slate-200">
 {s.ogrenci_sayisi || 0} Öğrenci
 </td>
 <td className="py-3.5 px-4 text-right space-x-2 whitespace-nowrap">
 <button
 onClick={(e) => { e.stopPropagation(); openSinifDetayModal(s); }}
 className="px-2.5 py-1.5 hover: dark:hover: text-slate-800 dark:text-slate-100 text-xs font-bold rounded-full transition inline-flex items-center gap-1 border cursor-pointer"
 title="Sınıftaki Öğrencileri Gör"
 >
 <Eye className="w-3.5 h-3.5 text-sky-500" />
 <span>Öğrenciler</span>
 </button>
 <button
 onClick={(e) => { e.stopPropagation(); handleDeleteSinif(s.id, s.sinif_adi); }}
 className="px-2.5 py-1.5 bg-rose-600 hover:bg-rose-700 transition-colors text-white border-transparent shadow-sm text-xs font-bold rounded-full transition inline-flex items-center gap-1 cursor-pointer"
 title="Sınıfı Sil"
 >
 <Trash2 className="w-3.5 h-3.5" />
 <span>Sil</span>
 </button>
 </td>
 </tr>
 );
 })
 )}
 </tbody>
 </table>
 </div>

  {/* Mobil Kart Görünümü */}
  <div className="md:hidden space-y-4">
  {siniflarLoading ? (
  <div className="text-center py-6 text-slate-400">Sınıflar yükleniyor...</div>
  ) : filteredSiniflarList.length === 0 ? (
  <div className="text-center py-6 text-slate-400">Bu kategoride henüz kayıtlı sınıf yok.</div>
  ) : (
  filteredSiniflarList.map((s) => {
  const uniqueTeachers = Array.from(new Set([
    s.ogretmen_adi,
    ...(s.ders_programi || []).map(dp => dp.ogretmen_adi)
  ].filter(Boolean)));
  const uniqueDerslikler = getSinifDerslikLabels(s);
  const isOzel = s.ders_tipi === 'Özel' || getKategoriTipi(s.kategori) === 'Özel';
  const displayTitle = isOzel && s.gorunen_ad ? s.gorunen_ad : s.sinif_adi;
  const blinkStyle = isEditClassMode ? getSinifBlinkStyle(s, isOzel) : undefined;
  return (
  <div
    key={s.id}
    onClick={() => { if (isEditClassMode) handleOpenScheduleModal(s); }}
    style={blinkStyle}
    className={`neo-card p-4 rounded-xl border border-slate-100 dark:border-slate-800 space-y-3 bg-white dark:bg-[#15181e] shadow-sm transition ${
      isEditClassMode ? 'sinif-edit-row-blink cursor-pointer' : ''
    }`}
  >
      <div className="flex flex-wrap items-center justify-between gap-1.5 border-b pb-2 border-slate-100 dark:border-slate-800/60">
        <div className="flex flex-wrap items-center gap-1.5">
          <span
            style={blinkStyle}
            className={`px-2.5 py-1 rounded-full text-xs font-semibold inline-block text-white border-transparent shadow-sm transition-colors ${
              isOzel ? 'bg-purple-600 hover:bg-purple-700' : 'bg-[#0284c7] hover:bg-[#026aa3]'
            } ${isEditClassMode ? 'sinif-edit-pill-blink' : ''}`}
          >
            {displayTitle}
          </span>
          {isOzel && (
            <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-purple-500/15 text-purple-600 dark:text-purple-300">
              Özel
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={(e) => { e.stopPropagation(); setEditingSinifKategori({ id: s.id, sinif_adi: s.sinif_adi, kategori: s.kategori || '' }); }}
          className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-indigo-500/15 text-indigo-600 dark:text-indigo-300 inline-flex items-center gap-1"
        >
          <span>{s.kategori || 'Dal Ata'}</span>
          <Edit className="w-3 h-3" />
        </button>
      </div>
      
      <div className="flex flex-col gap-2 text-xs text-slate-600 dark:text-slate-300 mt-1">
         <div className="flex items-center justify-between">
           <span className="font-semibold text-slate-500">Öğretmen:</span>
           <span className="font-bold text-slate-800 dark:text-slate-200">{uniqueTeachers.length > 0 ? uniqueTeachers.join(', ') : 'Atanmadı'}</span>
         </div>
         <div className="flex items-center justify-between">
           <span className="font-semibold text-slate-500">Derslik:</span>
           <span className="font-bold text-emerald-600 dark:text-emerald-400">{uniqueDerslikler.length > 0 ? uniqueDerslikler.join(', ') : 'Atanmadı'}</span>
         </div>
         <div className="flex items-center gap-2 font-bold text-slate-700 dark:text-slate-200">
           <Users className="w-4 h-4 text-[#2eb82e]" /> {s.ogrenci_sayisi || 0} Kayıtlı Öğrenci
         </div>
         <div>
           <span className="font-semibold block mb-1">Atanan Ders Saatleri:</span>
           {!s.ders_programi || s.ders_programi.length === 0 ? (
           <span className="text-slate-400 dark:text-slate-500 italic">Henüz saat atanmadı</span>
           ) : (
           <div className="flex flex-wrap gap-1.5">
           {s.ders_programi.map(dp => (
           <span key={dp.id} className="bg-[#2eb82e] hover:bg-[#269926] transition-colors text-white border-transparent border-transparent text-[10px] px-1.5 py-0.5 rounded font-bold flex items-center gap-1">
           <Calendar className="w-3 h-3" />
           <span>{dp.gun} ({dp.baslangic_saati}-{dp.bitis_saati}){dp.derslik_adi ? ` - ${dp.derslik_adi}` : ''}</span>
           </span>
           ))}
           </div>
           )}
         </div>
      </div>

      <div className="pt-3 mt-1 border-t border-slate-100 dark:border-slate-800/60 grid grid-cols-2 gap-2">
         <button
         onClick={(e) => { e.stopPropagation(); openSinifDetayModal(s); }}
         className="px-2.5 py-2 flex items-center justify-center bg-slate-50 dark:bg-[#15181e] hover:bg-slate-100 dark:hover:bg-slate-800/60 text-slate-800 dark:text-slate-100 text-xs font-bold rounded-full transition gap-1.5 border border-slate-200 dark:border-slate-700/50 shadow-sm"
         >
         <Eye className="w-4 h-4 text-sky-500" /> Öğrenciler
         </button>
         <button
         onClick={(e) => { e.stopPropagation(); handleDeleteSinif(s.id, s.sinif_adi); }}
         className="px-2.5 py-2 flex items-center justify-center dark: -transparent text-xs font-bold rounded-full transition gap-1 cursor-pointer bg-rose-600 hover:bg-rose-700 transition-colors text-white border-transparent shadow-sm"
         >
         <Trash2 className="w-3.5 h-3.5" /> Sınıfı Sil
         </button>
      </div>
  </div>
  );
  })
  )}
  </div>
 </div>
 )}
 
      {/* ================= MODAL: Dallar / Kategoriler Yönetimi ================= */}
      {showKategoriModal && (
        <div className="fixed inset-0 backdrop-blur-md z-[60] flex items-center justify-center p-4">
          <div className="neo-card max-w-lg w-full p-6 rounded-2xl space-y-4">
            <div className="flex justify-between items-center border-b border-slate-200 dark:border-slate-700/50 pb-4 mb-2">
              <h3 className="text-base font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
                <FolderKanban className="w-5 h-5 text-indigo-500" />
                <span>Dal / Kategori Yönetimi</span>
              </h3>
              <button onClick={() => setShowKategoriModal(false)} className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 font-bold text-xl cursor-pointer">&times;</button>
            </div>

            <form onSubmit={handleCreateKategori} className="space-y-3 pb-4 border-b border-slate-100 dark:border-slate-700/50">
              <div className="flex gap-2 items-end">
                <div className="flex-1">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Yeni Dal / Kategori Adı</label>
                  <input
                    required
                    type="text"
                    value={yeniKategoriAdi}
                    onChange={e => setYeniKategoriAdi(e.target.value)}
                    className="neo-input w-full px-3.5 py-2 rounded-full text-sm"
                    placeholder="Örn: Dans, Piyano, Keman, Tiyatro"
                  />
                </div>
                <button type="submit" className="px-4 py-2 bg-[#2eb82e] hover:bg-[#269926] transition-colors text-white font-bold text-sm rounded-full transition cursor-pointer">
                  Ekle
                </button>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">Ders Tipi</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setYeniKategoriTipi('Grup')}
                    className={`px-3 py-2 rounded-full text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                      yeniKategoriTipi === 'Grup'
                        ? 'bg-indigo-600 text-white shadow-sm'
                        : 'neo-input text-slate-600 dark:text-slate-300 hover:text-indigo-500'
                    }`}
                  >
                    <Users className="w-3.5 h-3.5" />
                    <span>Grup Dersi</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setYeniKategoriTipi('Özel')}
                    className={`px-3 py-2 rounded-full text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                      yeniKategoriTipi === 'Özel'
                        ? 'bg-purple-600 text-white shadow-sm'
                        : 'neo-input text-slate-600 dark:text-slate-300 hover:text-purple-500'
                    }`}
                  >
                    <User className="w-3.5 h-3.5" />
                    <span>Özel Ders</span>
                  </button>
                </div>
                <p className="text-[11px] text-slate-400 mt-1.5">
                  Özel ders kategorilerinde dersler yoklamada <strong>(Öğrenci İsimleri) (Dal Adı) Özel Ders</strong> şeklinde görünür.
                </p>
              </div>
            </form>

            <div className="max-h-60 overflow-y-auto space-y-2 pr-2">
              {kategorilerList.length === 0 ? (
                <p className="text-sm text-slate-500 text-center py-4">Henüz tanımlı bir dal / kategori bulunmuyor.</p>
              ) : (
                kategorilerList.map(k => {
                  const isOzel = k.ders_tipi === 'Özel';
                  return (
                    <div key={k.id} className="flex justify-between items-center gap-2 p-3 neo-input rounded-full">
                      <div className="flex items-center gap-2 min-w-0">
                        {isOzel ? (
                          <User className="w-4 h-4 text-purple-500 shrink-0" />
                        ) : (
                          <FolderKanban className="w-4 h-4 text-indigo-500 shrink-0" />
                        )}
                        <strong className="text-slate-800 dark:text-slate-100 text-sm truncate">{k.ad}</strong>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleToggleKategoriTipi(k)}
                          className={`px-2.5 py-1 rounded-full text-[11px] font-bold transition cursor-pointer ${
                            isOzel
                              ? 'bg-purple-600 hover:bg-purple-700 text-white'
                              : 'bg-indigo-500/15 hover:bg-indigo-500/25 text-indigo-600 dark:text-indigo-300'
                          }`}
                          title="Ders tipini Grup / Özel olarak değiştirmek için tıklayın"
                        >
                          {isOzel ? 'Özel Ders' : 'Grup Dersi'}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleOpenEditDalModal(k.ad)}
                          className="text-sky-500 hover:text-sky-700 p-1 cursor-pointer"
                          title="Dal Adını / Tipini Düzenle"
                        >
                          <Edit className="w-4 h-4" />
                        </button>
                        <button onClick={() => handleDeleteKategori(k.id, k.ad)} className="text-red-500 hover:text-red-700 p-1 cursor-pointer" title="Kategoriyi Sil">
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
            <div className="flex justify-end pt-2 border-t border-slate-200 dark:border-slate-700/50">
               <button onClick={() => setShowKategoriModal(false)} className="px-4 py-1.5 bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200 text-sm font-semibold rounded-full cursor-pointer">Kapat</button>
            </div>
          </div>
        </div>
      )}

      {/* ================= MODAL: Dal / Kategori Düzenle ================= */}
      {editingDal && (
        <div className="fixed inset-0 backdrop-blur-md z-[70] flex items-center justify-center p-4">
          <div className="neo-card max-w-md w-full p-6 rounded-2xl space-y-4">
            <div className="flex justify-between items-center border-b border-slate-200 dark:border-slate-700/50 pb-3">
              <h3 className="text-base font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
                <Edit className="w-4 h-4 text-indigo-500" />
                <span>Dalı / Kategoriyi Düzenle</span>
              </h3>
              <button
                type="button"
                onClick={() => setEditingDal(null)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 font-bold text-xl cursor-pointer"
              >
                &times;
              </button>
            </div>

            <form onSubmit={handleUpdateDalSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Dal / Kategori Adı *
                </label>
                <input
                  type="text"
                  required
                  value={editingDal.ad}
                  onChange={(e) => setEditingDal(prev => ({ ...prev, ad: e.target.value }))}
                  placeholder="Örn: Dans, Piyano, Müzik"
                  className="neo-input w-full px-3.5 py-2.5 rounded-xl text-sm font-semibold"
                />
                <p className="text-[11px] text-slate-400 mt-1">
                  İsim değiştirildiğinde bu dal altındaki tüm sınıfların kategori adı otomatik güncellenir.
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Ders Tipi
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingDal(prev => ({ ...prev, ders_tipi: 'Grup' }))}
                    className={`px-3 py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                      editingDal.ders_tipi !== 'Özel'
                        ? 'bg-indigo-600 text-white shadow-sm'
                        : 'neo-input text-slate-600 dark:text-slate-300 hover:text-indigo-500'
                    }`}
                  >
                    <Users className="w-3.5 h-3.5" />
                    <span>Grup Dersi</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingDal(prev => ({ ...prev, ders_tipi: 'Özel' }))}
                    className={`px-3 py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                      editingDal.ders_tipi === 'Özel'
                        ? 'bg-purple-600 text-white shadow-sm'
                        : 'neo-input text-slate-600 dark:text-slate-300 hover:text-purple-500'
                    }`}
                  >
                    <User className="w-3.5 h-3.5" />
                    <span>Özel Ders</span>
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-200 dark:border-slate-700/60">
                {editingDal.id ? (
                  <button
                    type="button"
                    onClick={() => {
                      const targetId = editingDal.id;
                      const targetAd = editingDal.oldAd;
                      setEditingDal(null);
                      handleDeleteKategori(targetId, targetAd);
                    }}
                    className="px-3 py-1.5 bg-rose-600/10 hover:bg-rose-600 text-rose-600 dark:text-rose-400 hover:text-white text-xs font-bold rounded-full inline-flex items-center gap-1 transition cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Dalı Sil</span>
                  </button>
                ) : <div />}

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingDal(null)}
                    className="px-4 py-1.5 bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold rounded-full cursor-pointer"
                  >
                    İptal
                  </button>
                  <button
                    type="submit"
                    disabled={savingDalEdit}
                    className="px-4 py-1.5 bg-[#2eb82e] hover:bg-[#269926] text-white text-xs font-bold rounded-full shadow-sm transition cursor-pointer disabled:opacity-50"
                  >
                    {savingDalEdit ? 'Kaydediliyor...' : 'Kaydet'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ================= MODAL: Sınıfın Kategorisini Değiştir ================= */}
      {editingSinifKategori && (
        <div className="fixed inset-0 backdrop-blur-md z-[65] flex items-center justify-center p-4">
          <div className="neo-card max-w-sm w-full p-6 rounded-2xl space-y-4">
            <div className="flex justify-between items-center border-b border-slate-200 dark:border-slate-700/50 pb-3">
              <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
                <FolderKanban className="w-4 h-4 text-indigo-500" />
                <span>"{editingSinifKategori.sinif_adi}" Dalı / Kategorisi</span>
              </h3>
              <button onClick={() => setEditingSinifKategori(null)} className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 font-bold text-xl cursor-pointer">&times;</button>
            </div>
            <form onSubmit={handleUpdateSinifKategoriSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">Dal / Kategori Seçin</label>
                <SearchableSelect
                  value={editingSinifKategori.kategori}
                  onChange={(val) => setEditingSinifKategori({ ...editingSinifKategori, kategori: val })}
                  options={[
                    { value: '', label: '-- Kategorisiz --' },
                    ...allKategoriNames.map(k => ({ value: k, label: k }))
                  ]}
                  placeholder="-- Dal / Kategori Seçin --"
                  searchPlaceholder="Kategori ara..."
                />
              </div>
              <div className="flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-700/50">
                <button type="button" onClick={() => setEditingSinifKategori(null)} className="px-3.5 py-1.5 bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold rounded-full cursor-pointer">
                  İptal
                </button>
                <button type="submit" className="px-4 py-1.5 bg-[#2eb82e] hover:bg-[#269926] text-white text-xs font-bold rounded-full cursor-pointer">
                  Kaydet
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ================= MODAL: Derslikler ================= */}
      {showDerslikModal && (
        <div className="fixed inset-0 backdrop-blur-md z-[60] flex items-center justify-center p-4">
          <div className="neo-card max-w-lg w-full p-6 rounded-2xl space-y-4">
            <div className="flex justify-between items-center border-b border-slate-200 dark:border-slate-700/50 pb-4 mb-2">
              <h3 className="text-base font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
                <BookOpen className="w-5 h-5 text-sky-500" />
                <span>Derslik Yönetimi</span>
              </h3>
              <button onClick={() => setShowDerslikModal(false)} className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 font-bold text-xl cursor-pointer">&times;</button>
            </div>

            <form onSubmit={handleCreateDerslik} className="flex gap-2 items-end pb-4 border-b border-slate-100 dark:border-slate-700/50">
              <div className="flex-1">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Derslik Adı</label>
                <input required type="text" value={yeniDerslik.ad} onChange={e => setYeniDerslik({...yeniDerslik, ad: e.target.value})} className="neo-input w-full px-3 py-2 rounded-full text-sm" placeholder="Örn: 1A, Müzik Odası" />
              </div>
              <button type="submit" className="px-4 py-2 bg-[#2eb82e] hover:bg-[#269926] transition-colors text-white font-bold text-sm rounded-full transition cursor-pointer">Ekle</button>
            </form>

            <div className="max-h-60 overflow-y-auto space-y-2 pr-2">
              {dersliklerList.length === 0 ? (
                <p className="text-sm text-slate-500 text-center py-4">Kayıtlı derslik bulunmuyor.</p>
              ) : (
                dersliklerList.map(d => (
                  <div key={d.id} className="flex justify-between items-center p-3 neo-input rounded-full">
                    <div>
                      <strong className="text-slate-800 dark:text-slate-100 text-sm">{d.ad}</strong>
                    </div>
                    <button onClick={() => handleDeleteDerslik(d.id)} className="text-red-500 hover:text-red-700 p-1 cursor-pointer">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))
              )}
            </div>
            <div className="flex justify-end pt-2 border-t border-slate-200 dark:border-slate-700/50">
               <button onClick={() => setShowDerslikModal(false)} className="px-4 py-1.5 bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200 text-sm font-semibold rounded-full cursor-pointer">Kapat</button>
            </div>
          </div>
        </div>
      )}

      {/* ================= MODAL: Yeni Sınıf Ekle Sub-Modal ================= */}
      {showEkleModal && (
        <div className="fixed inset-0 backdrop-blur-md z-[60] flex items-center justify-center p-3 sm:p-4">
          <div className={`neo-card w-full max-h-[92vh] flex flex-col overflow-hidden rounded-2xl transition-all duration-300 ${
            addSchedule ? 'max-w-7xl' : 'max-w-4xl'
          }`}>
            {/* SABİT BAŞLIK */}
            <div className="flex justify-between items-center border-b border-slate-200 dark:border-slate-700/50 px-6 py-4 shrink-0">
              <h3 className="text-base font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
                {isSelectedYeniKatOzel ? (
                  <User className="w-5 h-5 text-purple-500" />
                ) : (
                  <Plus className="w-5 h-5 text-[#2eb82e]" />
                )}
                <span>{isSelectedYeniKatOzel ? 'Yeni Özel Ders Oluştur' : 'Yeni Sınıf / Branş Oluştur'}</span>
              </h3>
              <button onClick={() => setShowEkleModal(false)} className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 font-bold text-xl cursor-pointer">&times;</button>
            </div>

            <form onSubmit={handleCreateSinif} className="flex flex-col flex-1 min-h-0">
              <div className="p-5 overflow-y-auto flex-1">
              <div className={`grid grid-cols-1 gap-5 items-stretch ${
                addSchedule ? 'lg:grid-cols-3' : 'md:grid-cols-2'
              }`}>
                {/* SÜTUN 1: Temel Sınıf Bilgileri */}
                <div className="p-4 rounded-2xl border border-slate-200/80 dark:border-slate-700/60 bg-slate-50/40 dark:bg-slate-800/20 flex flex-col gap-3.5">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Dal / Kategori</label>
                    <SearchableSelect
                      value={yeniSinifKategori}
                      onChange={handleYeniSinifKategoriChange}
                      options={[
                        { value: '', label: '-- Kategorisiz / Genel --' },
                        ...allKategoriNames.map(k => ({
                          value: k,
                          label: getKategoriTipi(k) === 'Özel' ? `${k} (Özel Ders)` : `${k} (Grup)`
                        }))
                      ]}
                      placeholder="-- Dal / Kategori Seçin --"
                      searchPlaceholder="Dal / Kategori ara..."
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      {isSelectedYeniKatOzel ? 'Özel Ders / Sınıf Adı *' : 'Sınıf / Branş Adı *'}
                    </label>
                    <input
                      type="text"
                      required
                      placeholder={isSelectedYeniKatOzel ? 'Öğrenci seçince otomatik dolar...' : 'Örn: Piyano 101, Dans A Grubu'}
                      value={yeniSinifAdi}
                      onChange={(e) => {
                        setYeniSinifAdi(e.target.value);
                        setSinifAdiManuallyEdited(e.target.value.trim().length > 0);
                      }}
                      className="neo-input w-full px-3.5 py-2.5 rounded-xl text-sm"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Sınıfa Atanacak Öğretmen
                    </label>
                    <SearchableSelect
                      value={scheduleData.ogretmen_adi}
                      onChange={(val) => setScheduleData({ ...scheduleData, ogretmen_adi: val })}
                      options={getRegisteredTeachers().map(t => ({ value: `${t.isim} ${t.soyisim || ""}`.trim(), label: `${t.isim} ${t.soyisim || ""}`.trim() }))}
                      placeholder="-- Öğretmen Seçin (Opsiyonel) --"
                      searchPlaceholder="Öğretmen ara..."
                    />
                  </div>

                  {/* İsteğe bağlı Ders Programı Atama Toggle */}
                  <div>
                    <div 
                        onClick={() => setAddSchedule(!addSchedule)}
                        className="flex items-center justify-between gap-3 p-3 neo-input rounded-xl cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/30"
                      >
                        <span className="text-xs font-bold text-sky-600 dark:text-sky-400">Ders Programına Gün, Saat & Derslik Atansın mı?</span>
                        <div className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full duration-300 ${addSchedule ? 'bg-emerald-500 shadow-[0_0_10px_rgba(16,185,129,0.4)]' : 'bg-slate-300 dark:bg-slate-700'}`}>
                          <span className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform duration-300 ${addSchedule ? 'translate-x-4.5' : 'translate-x-1'}`} />
                        </div>
                      </div>
                  </div>

                  {addSchedule && (
                    <div className="p-3 rounded-xl border border-slate-200/80 dark:border-slate-700/60 bg-white/40 dark:bg-slate-900/30 space-y-2 mt-auto">
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">Kart Rengi</label>
                      <div className="grid grid-cols-9 gap-2 place-items-center">
                        {RENK_OPTIONS.map(r => {
                          const isSelected = scheduleData.renk === r.value;
                          return (
                            <button
                              key={r.value}
                              type="button"
                              title={r.label}
                              onClick={() => setScheduleData({ ...scheduleData, renk: r.value })}
                              className={`w-7 h-7 rounded-full flex items-center justify-center transition-all duration-200 ease-in-out cursor-pointer text-white shadow-sm hover:shadow-md ${r.dotClass} ${
                                isSelected ? 'ring-2 ring-offset-2 ring-slate-400 dark:ring-slate-500 scale-110' : 'opacity-80 hover:opacity-100 hover:scale-105'
                              }`}
                            >
                              {isSelected && <Check className="w-3.5 h-3.5" strokeWidth={3} />}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>

                {/* SÜTUN 2: Sınıf / Özel Ders Öğrencileri */}
                <div className={`p-4 rounded-2xl border flex flex-col gap-2.5 ${
                  isSelectedYeniKatOzel
                    ? 'border-purple-500/30 bg-purple-500/5'
                    : 'border-sky-500/30 bg-sky-500/5'
                }`}>
                  <div className="flex items-center justify-between">
                    <label className={`text-xs font-bold flex items-center gap-1.5 ${
                      isSelectedYeniKatOzel
                        ? 'text-purple-600 dark:text-purple-300'
                        : 'text-sky-600 dark:text-sky-300'
                    }`}>
                      <UserPlus className="w-3.5 h-3.5" />
                      <span>{isSelectedYeniKatOzel ? 'Özel Ders Öğrencileri (Opsiyonel)' : 'Sınıf Öğrencileri (Opsiyonel)'}</span>
                    </label>
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                      isSelectedYeniKatOzel ? 'bg-purple-500/15 text-purple-400' : 'bg-sky-500/15 text-sky-400'
                    }`}>
                      {selectedOgrenciIds.length} seçili
                    </span>
                  </div>

                  {selectedOgrenciIds.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 max-h-20 overflow-y-auto pr-1 custom-scrollbar">
                      {selectedOgrenciIds.map(id => {
                        const ogr = ogrencilerList.find(o => o.id === id);
                        if (!ogr) return null;
                        return (
                          <span
                            key={id}
                            className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold text-white ${
                              isSelectedYeniKatOzel ? 'bg-purple-600' : 'bg-[#0284c7]'
                            }`}
                          >
                            <span>{ogr.isim} {ogr.soyisim}</span>
                            <button
                              type="button"
                              onClick={() => handleToggleOzelOgrenci(ogr)}
                              className="hover:opacity-75 cursor-pointer"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </span>
                        );
                      })}
                    </div>
                  )}

                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                    <input
                      type="text"
                      value={ogrenciSearch}
                      onChange={e => setOgrenciSearch(e.target.value)}
                      placeholder="Öğrenci ara (birden fazla seçebilirsiniz)..."
                      className="neo-input w-full pl-8 pr-3 py-2 rounded-xl text-xs"
                    />
                  </div>

                  <div className="flex-1 min-h-[210px] max-h-[270px] overflow-y-auto space-y-1 pr-1 custom-scrollbar">
                    {ogrencilerList
                      .filter(o => `${o.isim} ${o.soyisim}`.toLowerCase().includes(ogrenciSearch.trim().toLowerCase()))
                      .map(o => {
                        const isChecked = selectedOgrenciIds.includes(o.id);
                        return (
                          <button
                            key={o.id}
                            type="button"
                            onClick={() => handleToggleOzelOgrenci(o)}
                            className={`w-full flex items-center justify-between px-3 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
                              isChecked
                                ? (isSelectedYeniKatOzel
                                  ? 'bg-purple-600/15 text-purple-700 dark:text-purple-200 border border-purple-500/40'
                                  : 'bg-sky-500/15 text-sky-700 dark:text-sky-200 border border-sky-500/40')
                                : 'hover:bg-slate-100 dark:hover:bg-slate-800/60 text-slate-700 dark:text-slate-300'
                            }`}
                          >
                            <span>{o.isim} {o.soyisim}</span>
                            <span className={`w-4 h-4 rounded-full flex items-center justify-center shrink-0 ${
                              isChecked
                                ? (isSelectedYeniKatOzel ? 'bg-purple-600 text-white' : 'bg-[#0284c7] text-white')
                                : 'border border-slate-300 dark:border-slate-600'
                            }`}>
                              {isChecked && <Check className="w-3 h-3" strokeWidth={3} />}
                            </span>
                          </button>
                        );
                      })}
                  </div>

                  <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-auto pt-1">
                    {isSelectedYeniKatOzel
                      ? 'Özel dersler birebir olmak zorunda değildir, birden fazla öğrenci seçebilirsiniz. Öğrenciyi daha sonra da ekleyebilirsiniz.'
                      : 'Sınıfı oluştururken mevcut aktif öğrencileri seçip doğrudan sınıfa ekleyebilirsiniz. Öğrenciyi daha sonra da ekleyebilirsiniz.'}
                  </p>
                </div>

                {/* SÜTUN 3: Ders Saatleri & Derslikler (yalnızca toggle açıksa) */}
                {addSchedule && (
                  <div className="p-4 rounded-2xl border border-sky-500/30 bg-sky-500/5 flex flex-col gap-3 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-sky-600 dark:text-sky-400 flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5" />
                        <span>Ders Saatleri & Derslikler</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => setCreateScheduleSlots(prev => [...prev, { gun: 'Çarşamba', baslangic_saati: '10:00', ders_suresi: '60', derslik_id: '' }])}
                        className="px-2.5 py-1 rounded-full bg-sky-600 hover:bg-sky-700 text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer transition shrink-0"
                      >
                        <Plus className="w-3 h-3" />
                        <span>Gün / Saat Ekle</span>
                      </button>
                    </div>

                    <div className="space-y-3 flex-1 max-h-[380px] overflow-y-auto pr-1 custom-scrollbar">
                      {createScheduleSlots.map((slot, idx) => (
                        <div key={idx} className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-700/70 bg-white/60 dark:bg-slate-900/40 space-y-3">
                          <div className="flex items-center justify-between border-b border-slate-200/70 dark:border-slate-700/60 pb-2">
                            <span className="text-[11px] font-extrabold text-sky-600 dark:text-sky-400 uppercase tracking-wider">
                              {idx + 1}. Ders Saati
                            </span>
                            {createScheduleSlots.length > 1 && (
                              <button
                                type="button"
                                onClick={() => setCreateScheduleSlots(prev => prev.filter((_, i) => i !== idx))}
                                className="text-rose-500 hover:text-rose-700 p-1 rounded cursor-pointer"
                                title="Bu ders saatini kaldır"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>

                          <div>
                            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Gün Seçiniz</label>
                            <SearchableSelect
                              value={slot.gun}
                              onChange={(val) => setCreateScheduleSlots(prev => prev.map((item, i) => i === idx ? { ...item, gun: val } : item))}
                              options={GUNLER.map(g => ({ value: g, label: g }))}
                              placeholder="-- Gün Seçiniz --"
                              searchPlaceholder="Gün ara..."
                            />
                          </div>

                          <div className="grid grid-cols-2 gap-2.5">
                            <div>
                              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Başlangıç Saati</label>
                              <TimePicker 
                                  value={slot.baslangic_saati}
                                  onChange={(val) => setCreateScheduleSlots(prev => prev.map((item, i) => i === idx ? { ...item, baslangic_saati: val } : item))}
                                />
                            </div>
                            <div>
                              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Ders Süresi (dk)</label>
                              <SearchableSelect
                                value={String(slot.ders_suresi)}
                                onChange={(val) => setCreateScheduleSlots(prev => prev.map((item, i) => i === idx ? { ...item, ders_suresi: val } : item))}
                                options={[
                                  { value: '30', label: '30 Dakika' },
                                  { value: '40', label: '40 Dakika' },
                                  { value: '45', label: '45 Dakika' },
                                  { value: '50', label: '50 Dakika' },
                                  { value: '60', label: '60 Dakika' },
                                  { value: '90', label: '90 Dakika' },
                                  { value: '120', label: '120 Dakika' }
                                ]}
                                placeholder="Süre"
                                searchPlaceholder="Süre ara..."
                                icon={Clock}
                              />
                            </div>
                          </div>

                          <div>
                            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Bu Ders Saatinin Dersliği</label>
                            <SearchableSelect
                              value={slot.derslik_id}
                              onChange={(val) => setCreateScheduleSlots(prev => prev.map((item, i) => i === idx ? { ...item, derslik_id: val } : item))}
                              options={dersliklerList.map(d => ({ value: d.id, label: d.ad }))}
                              placeholder="-- Derslik Seçin (Opsiyonel) --"
                              searchPlaceholder="Derslik ara..."
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
              </div>

              {/* SABİT ALT BUTONLAR */}
              <div className="flex justify-end gap-2.5 border-t border-slate-200 dark:border-slate-700 px-6 py-3.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setShowEkleModal(false)}
                  className="px-4 py-2 bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold rounded-full cursor-pointer"
                >
                  İptal
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-[#2eb82e] hover:bg-[#269926] transition-colors text-white text-xs font-bold rounded-full shadow-md cursor-pointer"
                >
                  Oluştur
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      
      {/* ================= MODAL: Sınıf Düzenle & Ders Saati / Derslik Yönet ================= */}
      {selectedSinifSchedule && (
        <div className="fixed inset-0 backdrop-blur-md z-[70] flex items-center justify-center p-3 sm:p-4">
          <div className="neo-card max-w-7xl w-full max-h-[92vh] flex flex-col overflow-hidden rounded-2xl">
            {/* SABİT BAŞLIK */}
            <div className="flex justify-between items-center border-b border-slate-200 dark:border-slate-700/50 px-6 py-4 shrink-0">
              <h3 className="text-base font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
                <Edit className="w-5 h-5 text-sky-500 shrink-0" />
                <span>"{selectedSinifSchedule.sinif_adi}" — Sınıfı Düzenle & Ders Saatleri</span>
              </h3>
              <button onClick={() => { setSelectedSinifSchedule(null); setEditingSlotId(null); }} className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 font-bold text-xl cursor-pointer">&times;</button>
            </div>

            {/* KAYDIRILABİLİR 3 KOLONLU GÖVDE */}
            <div className="p-5 overflow-y-auto flex-1">
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-stretch">
              {/* SÜTUN 1: Sınıf Bilgileri + Mevcut Ders Saatleri */}
              <div className="flex flex-col gap-4">
                <form onSubmit={handleUpdateSinifInfoSubmit} className="p-4 rounded-2xl border border-slate-200/80 dark:border-slate-700/60 bg-slate-50/40 dark:bg-slate-800/20 space-y-3">
                  <h4 className="text-xs font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider">Sınıf Bilgileri</h4>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">Sınıf / Branş Adı</label>
                    <input
                      type="text"
                      required
                      value={editSinifInfoForm.sinif_adi}
                      onChange={(e) => setEditSinifInfoForm(prev => ({ ...prev, sinif_adi: e.target.value }))}
                      className="neo-input w-full px-3.5 py-2 rounded-xl text-xs font-semibold"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">Dal / Kategori</label>
                      <SearchableSelect
                        value={editSinifInfoForm.kategori}
                        onChange={(val) => setEditSinifInfoForm(prev => ({ ...prev, kategori: val }))}
                        options={[
                          { value: '', label: '-- Kategorisiz --' },
                          ...allKategoriNames.map(k => ({ value: k, label: k }))
                        ]}
                        placeholder="-- Dal Seçin --"
                        searchPlaceholder="Dal ara..."
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">Öğretmen</label>
                      <SearchableSelect
                        value={editSinifInfoForm.ogretmen_adi}
                        onChange={(val) => setEditSinifInfoForm(prev => ({ ...prev, ogretmen_adi: val }))}
                        options={getRegisteredTeachers().map(t => ({ value: `${t.isim} ${t.soyisim || ""}`.trim(), label: `${t.isim} ${t.soyisim || ""}`.trim() }))}
                        placeholder="-- Öğretmen --"
                        searchPlaceholder="Öğretmen ara..."
                      />
                    </div>
                  </div>
                  <div className="flex justify-end pt-1">
                    <button
                      type="submit"
                      className="px-4 py-1.5 bg-[#2eb82e] hover:bg-[#269926] text-white text-xs font-bold rounded-full shadow-sm cursor-pointer transition"
                    >
                      Bilgileri Kaydet
                    </button>
                  </div>
                </form>

                <div className="p-4 rounded-2xl border border-slate-200/80 dark:border-slate-700/60 bg-slate-50/40 dark:bg-slate-800/20 space-y-2.5 flex-1">
                <h4 className="text-xs font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider">Mevcut Atanmış Saatler</h4>
                {!selectedSinifSchedule.ders_programi || selectedSinifSchedule.ders_programi.length === 0 ? (
                  <p className="text-xs text-slate-400 dark:text-slate-500 italic py-4 px-3 rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 text-center">
                    Bu sınıfa henüz bir ders günü/saati atanmadı.
                  </p>
                ) : (
                  <div className="space-y-2 max-h-[220px] overflow-y-auto pr-1 custom-scrollbar">
                    {selectedSinifSchedule.ders_programi.map(dp => {
                      const isEditingThis = editingSlotId === dp.id;
                      const slotRoomName = dp.derslik_adi || (dp.derslik_id ? dersliklerList.find(d => Number(d.id) === Number(dp.derslik_id))?.ad : null);
                      return (
                      <div
                        key={dp.id}
                        className={`flex justify-between items-center gap-2 p-3 neo-input rounded-xl text-xs transition ${
                          isEditingThis ? 'ring-2 ring-sky-500' : ''
                        }`}
                      >
                        <div className="flex flex-col gap-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <strong className="text-sky-600 font-extrabold">{dp.gun}</strong>
                            <span className="text-slate-700 dark:text-slate-300 font-semibold">{dp.baslangic_saati} - {dp.bitis_saati}</span>
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            {dp.ogretmen_adi && <span className="text-[11px] text-slate-500 dark:text-slate-400">{dp.ogretmen_adi}</span>}
                            {slotRoomName ? (
                              <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-500/15 text-emerald-600 dark:text-emerald-300">
                                {slotRoomName}
                              </span>
                            ) : (
                              <span className="text-[11px] text-slate-400 italic">Derslik yok</span>
                            )}
                          </div>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleStartEditScheduleSlot(dp)}
                            className="text-sky-500 hover:text-sky-700 dark:hover:text-sky-300 p-1 rounded transition cursor-pointer"
                            title="Ders saatini / dersliğini düzenle"
                          >
                            <Edit className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteScheduleSlot(dp.id)}
                            className="text-red-500 dark:text-red-400 hover:text-red-700 dark:hover:text-red-200 p-1 rounded transition cursor-pointer"
                            title="Sil"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                    })}
                  </div>
                )}
                </div>
              </div>

              {/* SÜTUN 2: Sınıf Öğrencileri (Ekle / Çıkar) */}
              <div className={`p-4 rounded-2xl border flex flex-col gap-2.5 ${
                selectedSinifSchedule.ders_tipi === 'Özel'
                  ? 'border-purple-500/30 bg-purple-500/5'
                  : 'border-sky-500/30 bg-sky-500/5'
              }`}>
                <div className="flex items-center justify-between">
                  <label className={`text-xs font-bold flex items-center gap-1.5 ${
                    selectedSinifSchedule.ders_tipi === 'Özel'
                      ? 'text-purple-600 dark:text-purple-300'
                      : 'text-sky-600 dark:text-sky-300'
                  }`}>
                    <UserPlus className="w-3.5 h-3.5" />
                    <span>Sınıf Öğrencileri (Ekle / Çıkar)</span>
                  </label>
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                    selectedSinifSchedule.ders_tipi === 'Özel' ? 'bg-purple-500/15 text-purple-400' : 'bg-sky-500/15 text-sky-400'
                  }`}>
                    {editSinifOgrencileri.length} kayıtlı
                  </span>
                </div>

                {editSinifOgrencileri.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto pr-1 custom-scrollbar">
                    {editSinifOgrencileri.map(item => (
                      <span
                        key={item.ogrenci_id}
                        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold text-white ${
                          selectedSinifSchedule.ders_tipi === 'Özel' ? 'bg-purple-600' : 'bg-[#0284c7]'
                        }`}
                      >
                        <span>{item.isim} {item.soyisim}</span>
                        {item.burslu && <Award className="w-3 h-3 text-amber-300" title="Burslu" />}
                        <button
                          type="button"
                          onClick={() => handleToggleEditSinifOgrenci({ id: item.ogrenci_id, isim: item.isim, soyisim: item.soyisim })}
                          disabled={togglingStudentId === item.ogrenci_id}
                          className="hover:opacity-75 cursor-pointer"
                          title="Sınıftan çıkar"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}

                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    value={editOgrenciSearch}
                    onChange={e => setEditOgrenciSearch(e.target.value)}
                    placeholder="Öğrenci ara (tıklayarak ekleyin)..."
                    className="neo-input w-full pl-8 pr-3 py-2 rounded-xl text-xs"
                  />
                </div>

                <div className="flex-1 min-h-[220px] max-h-[300px] overflow-y-auto space-y-1 pr-1 custom-scrollbar">
                  {editSinifOgrencileriLoading ? (
                    <div className="py-8 text-center text-xs text-slate-400">Öğrenciler yükleniyor...</div>
                  ) : (
                    ogrencilerList
                      .filter(o => `${o.isim} ${o.soyisim}`.toLowerCase().includes(editOgrenciSearch.trim().toLowerCase()))
                      .map(o => {
                        const enrolledItem = editSinifOgrencileri.find(item => Number(item.ogrenci_id) === Number(o.id));
                        const isChecked = !!enrolledItem;
                        const isBusy = togglingStudentId === o.id;
                        return (
                          <button
                            key={o.id}
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleToggleEditSinifOgrenci(o)}
                            className={`w-full flex items-center justify-between px-3 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer disabled:opacity-50 ${
                              isChecked
                                ? (selectedSinifSchedule.ders_tipi === 'Özel'
                                  ? 'bg-purple-600/15 text-purple-700 dark:text-purple-200 border border-purple-500/40'
                                  : 'bg-sky-500/15 text-sky-700 dark:text-sky-200 border border-sky-500/40')
                                : 'hover:bg-slate-100 dark:hover:bg-slate-800/60 text-slate-700 dark:text-slate-300'
                            }`}
                          >
                            <span className="flex items-center gap-1.5 truncate">
                              <span className="truncate">{o.isim} {o.soyisim}</span>
                              {enrolledItem?.burslu && (
                                <span className="text-[9px] font-extrabold px-1.5 py-0.2 rounded-full bg-violet-600 text-white shrink-0">Burslu</span>
                              )}
                            </span>
                            <span className={`w-4 h-4 rounded-full flex items-center justify-center shrink-0 ${
                              isChecked
                                ? (selectedSinifSchedule.ders_tipi === 'Özel' ? 'bg-purple-600 text-white' : 'bg-[#0284c7] text-white')
                                : 'border border-slate-300 dark:border-slate-600'
                            }`}>
                              {isChecked && <Check className="w-3 h-3" strokeWidth={3} />}
                            </span>
                          </button>
                        );
                      })
                  )}
                </div>

                <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-auto pt-1">
                  Öğrenciye tıklayarak doğrudan sınıfa ekleyebilir, kayıtlı öğrencinin üzerine tıklayarak sınıftan çıkarabilirsiniz.
                </p>
              </div>

              {/* SÜTUN 3: Yeni Ders Saati Ekleme / Düzenleme Formu */}
              <form onSubmit={handleAddScheduleSlot} className="p-4 rounded-2xl border border-sky-500/30 bg-sky-500/5 flex flex-col gap-3.5">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold text-sky-600 dark:text-sky-400 uppercase tracking-wider">
                    {editingSlotId ? 'Seçili Ders Saatini Düzenle' : '+ Yeni Ders Saati & Derslik Ekle'}
                  </h4>
                  {editingSlotId && (
                    <button
                      type="button"
                      onClick={handleCancelEditScheduleSlot}
                      className="text-[11px] font-bold text-slate-500 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                    >
                      İptal
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Gün</label>
                    <SearchableSelect
                      value={newScheduleForm.gun}
                      onChange={(val) => setNewScheduleForm({ ...newScheduleForm, gun: val })}
                      options={GUNLER.map(g => ({ value: g, label: g }))}
                      placeholder="-- Gün Seçin --"
                      searchPlaceholder="Gün ara..."
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Bu Ders Saatinin Dersliği</label>
                    <SearchableSelect
                      value={newScheduleForm.derslik_id}
                      onChange={(val) => setNewScheduleForm({ ...newScheduleForm, derslik_id: val })}
                      options={dersliklerList.map(d => ({ value: d.id, label: d.ad }))}
                      placeholder="-- Derslik --"
                      searchPlaceholder="Derslik ara..."
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Başlangıç Saati</label>
                    <TimePicker 
                        value={newScheduleForm.baslangic_saati}
                        onChange={(val) => setNewScheduleForm({ ...newScheduleForm, baslangic_saati: val })}
                      />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Ders Süresi (dk)</label>
                    <SearchableSelect
                      value={String(newScheduleForm.ders_suresi)}
                      onChange={(val) => setNewScheduleForm({ ...newScheduleForm, ders_suresi: val })}
                      options={[
                        { value: '30', label: '30 Dakika' },
                        { value: '40', label: '40 Dakika' },
                        { value: '45', label: '45 Dakika' },
                        { value: '50', label: '50 Dakika' },
                        { value: '60', label: '60 Dakika' },
                        { value: '90', label: '90 Dakika' },
                        { value: '120', label: '120 Dakika' }
                      ]}
                      placeholder="Süre"
                      searchPlaceholder="Süre ara..."
                      icon={Clock}
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Eğitmen / Öğretmen (Opsiyonel)</label>
                  <SearchableSelect
                    value={newScheduleForm.ogretmen_adi}
                    onChange={(val) => setNewScheduleForm({ ...newScheduleForm, ogretmen_adi: val })}
                    options={getRegisteredTeachers().map(t => ({ value: `${t.isim} ${t.soyisim || ""}`.trim(), label: `${t.isim} ${t.soyisim || ""}`.trim() }))}
                    placeholder="-- Öğretmen Seçin (Opsiyonel) --"
                    searchPlaceholder="Öğretmen ara..."
                  />
                </div>

                <div className="p-3 rounded-xl border border-slate-200/80 dark:border-slate-700/60 bg-white/40 dark:bg-slate-900/30 space-y-2">
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">Kart Rengi</label>
                  <div className="grid grid-cols-9 gap-2 place-items-center">
                    {RENK_OPTIONS.map(r => {
                      const isSelected = newScheduleForm.renk === r.value;
                      return (
                        <button
                          key={r.value}
                          type="button"
                          title={r.label}
                          onClick={() => setNewScheduleForm({ ...newScheduleForm, renk: r.value })}
                          className={`w-7 h-7 rounded-full flex items-center justify-center transition-all duration-200 ease-in-out cursor-pointer text-white shadow-sm hover:shadow-md ${r.dotClass} ${
                            isSelected ? 'ring-2 ring-offset-2 ring-slate-400 dark:ring-slate-500 scale-110' : 'opacity-80 hover:opacity-100 hover:scale-105'
                          }`}
                        >
                          {isSelected && <Check className="w-3.5 h-3.5" strokeWidth={3} />}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="flex justify-end gap-2 pt-2 mt-auto border-t border-slate-200/70 dark:border-slate-700/60">
                  <button
                    type="button"
                    onClick={() => { setSelectedSinifSchedule(null); setEditingSlotId(null); }}
                    className="px-4 py-2 bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold rounded-full cursor-pointer"
                  >
                    Kapat
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold rounded-full shadow-md cursor-pointer"
                  >
                    {editingSlotId ? 'Değişiklikleri Kaydet' : 'Saat Ekle'}
                  </button>
                </div>
              </form>
            </div>
            </div>
          </div>
        </div>
      )}

      
      {/* ================= MODAL: Sınıf Öğrencileri Detay Listesi ================= */}
      {selectedSinifDetay && (
        <div className="fixed inset-0 backdrop-blur-md z-[60] flex items-center justify-center p-4">
          <div className="neo-card max-w-5xl w-full max-h-[85vh] overflow-y-auto p-6 rounded-2xl space-y-4 relative">
            <div className="flex justify-between items-center border-b border-slate-200 dark:border-slate-700/50 pb-4 mb-2">
              <h3 className="text-base font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
                <BookOpen className="w-5 h-5 text-sky-500" />
                <span>"{selectedSinifDetay.sinif_adi}" Sınıfındaki Öğrenciler</span>
              </h3>
              <button onClick={() => setSelectedSinifDetay(null)} className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 font-bold text-xl cursor-pointer">&times;</button>
            </div>

            <div className="hidden md:block overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-700/50">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-500 dark:text-slate-400 tracking-wider bg-slate-50/50 dark:bg-slate-800/30">
                    <th className="py-3 px-4">ADI SOYADI</th>
                    <th className="py-3 px-4">İLETİŞİM</th>
                    <th className="py-3 px-4">VELİ BİLGİSİ</th>
                    <th className="py-3 px-4">DERS HAKKI</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-700/60 text-sm">
                  {detayLoading ? (
                    <tr>
                      <td colSpan="4" className="text-center py-6 text-slate-400">Öğrenciler yükleniyor...</td>
                    </tr>
                  ) : sinifOgrencileriList.length === 0 ? (
                    <tr>
                      <td colSpan="4" className="text-center py-6 text-slate-400">Bu sınıfa henüz kayıtlı öğrenci yok.</td>
                    </tr>
                  ) : (
                    sinifOgrencileriList.map((o) => (
                      <tr key={o.ogrenci_id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/50 transition">
                        <td className="py-3.5 px-4 font-bold text-slate-800 dark:text-slate-100">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span>{o.isim} {o.soyisim}</span>
                            {o.burslu && (
                              <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full inline-flex items-center gap-1 bg-violet-600 text-white shadow-sm">
                                <Award className="w-3 h-3" />
                                <span>Burslu</span>
                              </span>
                            )}
                          </div>
                          {o.tc && <div className="text-[11px] text-slate-400 font-mono">TC: {o.tc}</div>}
                        </td>
                        <td className="py-3.5 px-4 text-xs text-slate-600 dark:text-slate-300">
                          <div>{o.telefon || '-'}</div>
                          <div className="text-slate-400">{o.eposta || '-'}</div>
                        </td>
                        <td className="py-3.5 px-4 text-xs text-slate-500 dark:text-slate-400 space-y-0.5">
                          <div><strong className="text-slate-700 dark:text-slate-300">Anne:</strong> {o.anne_isim || '-'} ({o.anne_telefon || '-'})</div>
                          <div><strong className="text-slate-700 dark:text-slate-300">Baba:</strong> {o.baba_isim || '-'} ({o.baba_telefon || '-'})</div>
                        </td>
                        <td className="py-3.5 px-4">
                          <span className={`text-xs px-2.5 py-1 rounded-full font-bold border-transparent ${
                            Number(o.kalan_ders_hakki) < 0 
                              ? 'bg-rose-600 hover:bg-rose-700 transition-colors text-white border-transparent shadow-sm' 
                              : 'bg-[#2eb82e] hover:bg-[#269926] transition-colors text-white border-transparent shadow-sm'
                          }`}>
                            {o.kalan_ders_hakki} Kalan Hak
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {/* Mobil Kart Görünümü */}
            <div className="md:hidden space-y-3">
              {detayLoading ? (
                <div className="text-center py-6 text-slate-400">Öğrenciler yükleniyor...</div>
              ) : sinifOgrencileriList.length === 0 ? (
                <div className="text-center py-6 text-slate-400">Bu sınıfa henüz kayıtlı öğrenci yok.</div>
              ) : (
                sinifOgrencileriList.map((o) => (
                  <div key={o.ogrenci_id} className="neo-card p-4 rounded-xl border border-slate-100 dark:border-slate-800 space-y-3 bg-white dark:bg-[#15181e] shadow-sm">
                    <div className="flex justify-between items-center border-b pb-2 border-slate-100 dark:border-slate-800/60">
                      <div className="flex flex-col">
                        <span className="font-bold text-slate-800 dark:text-slate-100 text-sm flex items-center gap-1.5 flex-wrap">
                          <span>{o.isim} {o.soyisim}</span>
                          {o.burslu && (
                            <span className="text-[10px] font-extrabold px-1.5 py-0.5 rounded-full inline-flex items-center gap-0.5 bg-violet-600 text-white shadow-sm">
                              <Award className="w-2.5 h-2.5" />
                              <span>Burslu</span>
                            </span>
                          )}
                        </span>
                        {o.tc && <span className="text-[10px] text-slate-400 font-mono">TC: {o.tc}</span>}
                      </div>
                    </div>

                    <div className="text-xs text-slate-600 dark:text-slate-300 space-y-2.5">
                       <div className="flex justify-between items-start">
                          <span className="font-semibold text-slate-500">İletişim:</span>
                          <div className="text-right">
                            <span className="font-semibold block">{o.telefon || '-'}</span>
                            {o.eposta && <span className="text-[10px] text-slate-400">{o.eposta}</span>}
                          </div>
                       </div>
                       
                       <div className="pt-2 border-t border-slate-100 dark:border-slate-800/60">
                         <span className="font-semibold text-slate-500 block mb-1">Veli Bilgisi:</span>
                         <div className="grid grid-cols-1 gap-1.5 pl-1">
                           <div className="flex justify-between"><strong className="text-slate-700 dark:text-slate-300">Anne:</strong> <span>{o.anne_isim || '-'} <span className="text-[10px] text-slate-400">({o.anne_telefon || '-'})</span></span></div>
                           <div className="flex justify-between"><strong className="text-slate-700 dark:text-slate-300">Baba:</strong> <span>{o.baba_isim || '-'} <span className="text-[10px] text-slate-400">({o.baba_telefon || '-'})</span></span></div>
                         </div>
                       </div>

                       <div className="pt-2 border-t border-slate-100 dark:border-slate-800/60 flex justify-between items-center">
                          <span className="font-semibold text-slate-500">Kalan Ders Hakkı:</span>
                          <span className={`text-xs px-2.5 py-1 rounded-full font-bold border-transparent ${
                            Number(o.kalan_ders_hakki) < 0 
                              ? 'bg-rose-600 hover:bg-rose-700 transition-colors text-white border-transparent shadow-sm' 
                              : 'bg-[#2eb82e] hover:bg-[#269926] transition-colors text-white border-transparent shadow-sm'
                          }`}>
                            {o.kalan_ders_hakki} Hak
                          </span>
                       </div>
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="flex justify-end border-t border-slate-200 dark:border-slate-700 pt-3">
              <button
                onClick={() => setSelectedSinifDetay(null)}
                className="px-4 py-1.5 bg-slate-100 dark:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-semibold rounded-full cursor-pointer"
              >
                Kapat
              </button>
            </div>
          </div>
        </div>
      )}

      
      {/* Toast Notification */}
      {toastMessage && (
        <div
          className={`fixed bottom-6 right-6 z-[100] px-5 py-3.5 rounded-2xl shadow-2xl border backdrop-blur-md transition-all duration-300 flex items-center gap-3 text-sm font-semibold animate-scale-in ${
            toastMessage.type === 'error'
              ? 'bg-rose-950/90 text-rose-200 border-rose-700/60 shadow-rose-950/40'
              : 'bg-emerald-950/90 text-emerald-200 border-emerald-700/60 shadow-emerald-950/40'
          }`}
        >
          <BookOpen className="w-5 h-5 text-[#2eb82e]" />
          <span>{toastMessage.message}</span>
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

 </div>
 );
}

export default Siniflar;
