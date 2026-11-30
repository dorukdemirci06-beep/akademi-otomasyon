import React, { useEffect, useState } from 'react';
import { Users, BookOpen, Wallet, ArrowUpRight, TrendingUp, Plus, Trash2, X, Eye, UserPlus, Calendar, Clock, Check, FolderKanban, ArrowLeft, Edit } from 'lucide-react';
import { getOgrenciler, getSiniflar, getSiniflarBasic, createSinif, updateSinif, deleteSinif, getSinifOgrencileri, getOnKayitlar, createDersProgrami, deleteDersProgrami, getDerslikler, createDerslik, deleteDerslik, getOgretmenler, getSinifKategorileri, createSinifKategori, deleteSinifKategori } from '../services/api';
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
 const [editingSinifKategori, setEditingSinifKategori] = useState(null); // { id, sinif_adi, kategori }

 // Sınıf Ekleme Sub-Modal State
 const [showEkleModal, setShowEkleModal] = useState(false);
 const [yeniSinifAdi, setYeniSinifAdi] = useState('');
 const [yeniSinifKategori, setYeniSinifKategori] = useState('');
 const [addSchedule, setAddSchedule] = useState(false);
 const [scheduleData, setScheduleData] = useState({
 gun: 'Pazartesi',
 baslangic_saati: '10:00',
 ders_suresi: '60',
 ogretmen_adi: '',
 derslik_id: '',
 renk: 'indigo'
 });

 // Sınıf Ders Saati Ata/Düzenle Modal State
 const [selectedSinifSchedule, setSelectedSinifSchedule] = useState(null);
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

 useEffect(() => {
 fetchSiniflarModal();
 fetchDerslikler();
 fetchTeachers();
 fetchKategoriler();
 }, []);

 const handleCreateKategori = async (e) => {
   e.preventDefault();
   const cleanAd = yeniKategoriAdi.trim();
   if (!cleanAd) return;
   setYeniKategoriAdi('');
   const tempId = Date.now();
   setKategorilerList(prev => [...prev, { id: tempId, ad: cleanAd }]);
   try {
     const res = await createSinifKategori({ ad: cleanAd });
     if (res?.data) {
       setKategorilerList(prev => prev.map(k => k.id === tempId ? res.data : k));
     }
     showToast(`"${cleanAd}" dalı / kategorisi oluşturuldu.`);
   } catch (err) {
     fetchKategoriler();
     showToast(err.response?.data?.detail || 'Kategori oluşturulamadı.', 'error');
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

 const handleOpenScheduleModal = (s) => {
   setSelectedSinifSchedule(s);
   const existingTeacher = s.ogretmen_adi || (s.ders_programi && s.ders_programi.length > 0 ? s.ders_programi[0].ogretmen_adi : '');
   const existingDerslik = s.derslik_id || (s.ders_programi && s.ders_programi.length > 0 ? s.ders_programi[0].derslik_id : '');
   setNewScheduleForm(prev => ({
     ...prev,
     ogretmen_adi: existingTeacher || '',
     derslik_id: existingDerslik || ''
   }));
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
 const derslikId = scheduleData.derslik_id ? parseInt(scheduleData.derslik_id) : null;
 const katVal = yeniSinifKategori && yeniSinifKategori.trim() ? yeniSinifKategori.trim() : null;
 const payload = {
   sinif_adi: yeniSinifAdi.trim(),
   kategori: katVal,
   ogretmen_adi: teacherName,
   derslik_id: derslikId
 };

 if (addSchedule && scheduleData.gun && scheduleData.baslangic_saati && scheduleData.ders_suresi) {
   payload.gun = scheduleData.gun;
   payload.baslangic_saati = scheduleData.baslangic_saati;
   payload.bitis_saati = calculateEndTime(scheduleData.baslangic_saati, scheduleData.ders_suresi);
   payload.renk = scheduleData.renk;
 }

 if (katVal && !kategorilerList.some(k => k.ad.toLowerCase() === katVal.toLowerCase())) {
   try { await createSinifKategori({ ad: katVal }); } catch (_) {}
 }
 const createdRes = await createSinif(payload);
 if (createdRes?.data) {
   setSiniflarList(prev => [...prev, createdRes.data]);
   setSinifCount(prev => prev + 1);
 }
 setYeniSinifAdi('');
 setYeniSinifKategori('');
 setAddSchedule(false);
 setScheduleData({
 gun: 'Pazartesi',
 baslangic_saati: '10:00',
 ders_suresi: '60',
 ogretmen_adi: '',
 derslik_id: '',
 renk: 'indigo'
 });
 setShowEkleModal(false);
 showToast(`"${yeniSinifAdi.trim()}" sınıfı ${teacherName ? `(${teacherName} öğretmen ataması ile) ` : ''}başarıyla oluşturuldu!`);
 fetchKategoriler();
 fetchSiniflarModal(true);
 } catch (err) {
 showToast(err.response?.data?.detail || 'Hata: Sınıf oluşturulamadı.', 'error');
 }
 };

 const handleDeleteSinif = (id, name) => {
 openConfirm({
 title: 'Sınıf Silme Onayı',
 message: `"${name}" sınıfını ve tüm ilişkili kayıtları silmek istediğinize emin misiniz?`,
 type: 'danger',
 confirmText: 'Sınıfı Sil',
 onConfirm: async () => {
 setSiniflarList(prev => prev.filter(s => s.id !== id));
 setSinifCount(prev => Math.max(0, prev - 1));
 try {
 await deleteSinif(id);
 showToast(`"${name}" sınıfı başarıyla silindi.`);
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
 const dpRes = await createDersProgrami({
 sinif_id: selectedSinifSchedule.id,
 gun: newScheduleForm.gun,
 baslangic_saati: newScheduleForm.baslangic_saati,
 bitis_saati: calculateEndTime(newScheduleForm.baslangic_saati, newScheduleForm.ders_suresi),
 ders_adi: newScheduleForm.ders_adi || selectedSinifSchedule.sinif_adi,
 ogretmen_adi: newScheduleForm.ogretmen_adi,
 renk: newScheduleForm.renk,
 derslik_id: newScheduleForm.derslik_id ? parseInt(newScheduleForm.derslik_id) : null
 });
 const createdSlot = dpRes.data;
 if (createdSlot) {
   setSelectedSinifSchedule(prev => prev ? {
     ...prev,
     ogretmen_adi: prev.ogretmen_adi || createdSlot.ogretmen_adi,
     derslik_id: prev.derslik_id || createdSlot.derslik_id,
     ders_programi: [...(prev.ders_programi || []), createdSlot]
   } : prev);
   setSiniflarList(prev => prev.map(s => s.id === selectedSinifSchedule.id ? {
     ...s,
     ogretmen_adi: s.ogretmen_adi || createdSlot.ogretmen_adi,
     derslik_id: s.derslik_id || createdSlot.derslik_id,
     derslik_adi: s.derslik_adi || createdSlot.derslik_adi,
     ders_programi: [...(s.ders_programi || []), createdSlot]
   } : s));
 }
 setNewScheduleForm(prev => ({
 gun: 'Pazartesi',
 baslangic_saati: '10:00',
 ders_suresi: '60',
 ders_adi: '',
 ogretmen_adi: prev.ogretmen_adi || '',
 renk: 'indigo',
 derslik_id: prev.derslik_id || ''
 }));
 showToast('Ders saati başarıyla eklendi.', 'success');
 } catch (err) {
 if (err.response?.status === 400) {
   showToast(err.response.data.detail || 'Çakışma veya geçersiz saat.', 'error');
 } else {
   console.error('Ders saati atanamadı:', err);
   showToast('Ders saati atanamadı.', 'error');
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

 const openYeniSinifModal = () => {
   const defaultKat = (selectedKategori && selectedKategori !== '__TUMU__' && selectedKategori !== '__KATEGORISIZ__')
     ? selectedKategori
     : '';
   setYeniSinifKategori(defaultKat);
   setShowEkleModal(true);
 };

 return (
 <div className="space-y-6 pb-24">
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
       <button
         type="button"
         onClick={() => setShowKategoriModal(true)}
         className="px-3.5 py-1.5 bg-indigo-500/15 hover:bg-indigo-500/25 text-indigo-600 dark:text-indigo-400 text-xs font-bold rounded-full transition flex items-center gap-1.5 cursor-pointer"
       >
         <Plus className="w-3.5 h-3.5" />
         <span>Yeni Dal / Kategori Oluştur</span>
       </button>
     </div>

     <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
       {allKategoriNames.map((katName) => {
         const katSiniflar = siniflarList.filter(s => (s.kategori || '').toLowerCase() === katName.toLowerCase());
         const katOgrenciSayisi = katSiniflar.reduce((acc, s) => acc + (s.ogrenci_sayisi || 0), 0);
         return (
           <div
             key={katName}
             onClick={() => setSelectedKategori(katName)}
             className="neo-card p-6 rounded-2xl border border-slate-200/70 dark:border-slate-700/60 hover:border-indigo-500 dark:hover:border-indigo-500 hover:scale-[1.01] transition cursor-pointer group flex flex-col justify-between gap-4"
           >
             <div className="flex items-start justify-between gap-3">
               <div>
                 <span className="text-[10px] font-extrabold uppercase tracking-wider text-indigo-500">DAL / KATEGORİ</span>
                 <h3 className="text-xl font-extrabold text-slate-800 dark:text-slate-100 mt-1 group-hover:text-indigo-500 transition">
                   {katName}
                 </h3>
               </div>
               <div className="w-11 h-11 rounded-full bg-indigo-600 text-white flex items-center justify-center shrink-0 shadow-sm">
                 <FolderKanban className="w-5 h-5" />
               </div>
             </div>
             <div className="flex items-center justify-between pt-3 border-t border-slate-200/70 dark:border-slate-700/60 text-xs font-bold">
               <span className="text-slate-600 dark:text-slate-300">{katSiniflar.length} Sınıf / Branş</span>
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
       {allKategoriNames.map((katName) => (
         <button
           key={katName}
           type="button"
           onClick={() => setSelectedKategori(katName)}
           className={`px-3.5 py-1.5 text-xs font-bold rounded-full transition cursor-pointer ${
             selectedKategori === katName
               ? 'bg-indigo-600 text-white shadow-sm'
               : 'bg-slate-100/70 dark:bg-slate-800/60 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
           }`}
         >
           {katName} ({siniflarList.filter(s => (s.kategori || '').toLowerCase() === katName.toLowerCase()).length})
         </button>
       ))}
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
 const fallbackDerslikName = s.derslik_adi || (s.derslik_id ? dersliklerList.find(d => Number(d.id) === Number(s.derslik_id))?.ad : null);
 const uniqueDerslikler = Array.from(new Set([
   fallbackDerslikName,
   ...(s.ders_programi || []).map(dp => dp.derslik_adi || (dp.derslik_id ? dersliklerList.find(d => Number(d.id) === Number(dp.derslik_id))?.ad : null))
 ].filter(Boolean)));
 return (
 <tr key={s.id} className="hover: dark:hover: transition">
 <td className="py-3.5 px-4 font-bold text-slate-800 dark:text-slate-100">
 <span className="-transparent px-2.5 py-1 rounded-full text-xs font-semibold whitespace-nowrap inline-block bg-[#0284c7] hover:bg-[#026aa3] transition-colors text-white border-transparent shadow-sm">
 {s.sinif_adi}
 </span>
 </td>
 <td className="py-3.5 px-4">
 <button
   type="button"
   onClick={() => setEditingSinifKategori({ id: s.id, sinif_adi: s.sinif_adi, kategori: s.kategori || '' })}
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
 onClick={() => handleOpenScheduleModal(s)}
 className="px-2.5 py-1.5 dark: text-xs font-bold rounded-full transition inline-flex items-center gap-1 -transparent cursor-pointer bg-[#0284c7] hover:bg-[#026aa3] transition-colors text-white border-transparent shadow-sm"
 title="Ders Gün/Saat Ata & Yönet"
 >
 <Clock className="w-3.5 h-3.5" />
 <span>Ders Saati Ata</span>
 </button>
 <button
 onClick={() => openSinifDetayModal(s)}
 className="px-2.5 py-1.5 hover: dark:hover: text-slate-800 dark:text-slate-100 text-xs font-bold rounded-full transition inline-flex items-center gap-1 border cursor-pointer"
 title="Sınıftaki Öğrencileri Gör"
 >
 <Eye className="w-3.5 h-3.5 text-sky-500" />
 <span>Öğrenciler</span>
 </button>
 <button
 onClick={() => handleDeleteSinif(s.id, s.sinif_adi)}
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
  const fallbackDerslikName = s.derslik_adi || (s.derslik_id ? dersliklerList.find(d => Number(d.id) === Number(s.derslik_id))?.ad : null);
  const uniqueDerslikler = Array.from(new Set([
    fallbackDerslikName,
    ...(s.ders_programi || []).map(dp => dp.derslik_adi || (dp.derslik_id ? dersliklerList.find(d => Number(d.id) === Number(dp.derslik_id))?.ad : null))
  ].filter(Boolean)));
  return (
  <div key={s.id} className="neo-card p-4 rounded-xl border border-slate-100 dark:border-slate-800 space-y-3 bg-white dark:bg-[#15181e] shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-1.5 border-b pb-2 border-slate-100 dark:border-slate-800/60">
        <span className="-transparent px-2.5 py-1 rounded-full text-xs font-semibold whitespace-nowrap inline-block bg-[#0284c7] hover:bg-[#026aa3] transition-colors text-white border-transparent shadow-sm">
        {s.sinif_adi}
        </span>
        <button
          type="button"
          onClick={() => setEditingSinifKategori({ id: s.id, sinif_adi: s.sinif_adi, kategori: s.kategori || '' })}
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
         onClick={() => openSinifDetayModal(s)}
         className="col-span-2 px-2.5 py-2 flex items-center justify-center bg-slate-50 dark:bg-[#15181e] hover:bg-slate-100 dark:hover:bg-slate-800/60 text-slate-800 dark:text-slate-100 text-xs font-bold rounded-full transition gap-1.5 border border-slate-200 dark:border-slate-700/50 shadow-sm"
         >
         <Eye className="w-4 h-4 text-sky-500" /> Öğrenciler
         </button>
         <button
         onClick={() => handleOpenScheduleModal(s)}
         className="px-2.5 py-2 flex items-center justify-center dark: text-xs font-bold rounded-full transition gap-1 -transparent bg-[#0284c7] hover:bg-[#026aa3] transition-colors text-white border-transparent shadow-sm"
         >
         <Clock className="w-3.5 h-3.5 text-sky-500" /> Ders Ata
         </button>
         <button
         onClick={() => handleDeleteSinif(s.id, s.sinif_adi)}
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

            <form onSubmit={handleCreateKategori} className="flex gap-2 items-end pb-4 border-b border-slate-100 dark:border-slate-700/50">
              <div className="flex-1">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Yeni Dal / Kategori Adı</label>
                <input
                  required
                  type="text"
                  value={yeniKategoriAdi}
                  onChange={e => setYeniKategoriAdi(e.target.value)}
                  className="neo-input w-full px-3.5 py-2 rounded-full text-sm"
                  placeholder="Örn: Dans, Müzik, Tiyatro, Resim"
                />
              </div>
              <button type="submit" className="px-4 py-2 bg-[#2eb82e] hover:bg-[#269926] transition-colors text-white font-bold text-sm rounded-full transition cursor-pointer">
                Ekle
              </button>
            </form>

            <div className="max-h-60 overflow-y-auto space-y-2 pr-2">
              {kategorilerList.length === 0 ? (
                <p className="text-sm text-slate-500 text-center py-4">Henüz tanımlı bir dal / kategori bulunmuyor.</p>
              ) : (
                kategorilerList.map(k => (
                  <div key={k.id} className="flex justify-between items-center p-3 neo-input rounded-full">
                    <div className="flex items-center gap-2">
                      <FolderKanban className="w-4 h-4 text-indigo-500" />
                      <strong className="text-slate-800 dark:text-slate-100 text-sm">{k.ad}</strong>
                    </div>
                    <button onClick={() => handleDeleteKategori(k.id, k.ad)} className="text-red-500 hover:text-red-700 p-1 cursor-pointer" title="Kategoriyi Sil">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))
              )}
            </div>
            <div className="flex justify-end pt-2 border-t border-slate-200 dark:border-slate-700/50">
               <button onClick={() => setShowKategoriModal(false)} className="px-4 py-1.5 bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200 text-sm font-semibold rounded-full cursor-pointer">Kapat</button>
            </div>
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
        <div className="fixed inset-0 backdrop-blur-md z-[60] flex items-center justify-center p-4">
          <div className="neo-card max-w-md w-full p-6 rounded-2xl space-y-4">
            <div className="flex justify-between items-center border-b border-slate-200 dark:border-slate-700/50 pb-4 mb-2">
              <h3 className="text-base font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
                <Plus className="w-5 h-5 text-[#2eb82e]" />
                <span>Yeni Sınıf / Branş Oluştur</span>
              </h3>
              <button onClick={() => setShowEkleModal(false)} className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 font-bold text-xl cursor-pointer">&times;</button>
            </div>

            <form onSubmit={handleCreateSinif} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Dal / Kategori</label>
                <SearchableSelect
                  value={yeniSinifKategori}
                  onChange={(val) => setYeniSinifKategori(val)}
                  options={[
                    { value: '', label: '-- Kategorisiz / Genel --' },
                    ...allKategoriNames.map(k => ({ value: k, label: k }))
                  ]}
                  placeholder="-- Dal / Kategori Seçin (Örn: Dans, Müzik) --"
                  searchPlaceholder="Dal / Kategori ara..."
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Sınıf / Branş Adı *</label>
                <input
                  type="text"
                  required
                  placeholder="Örn: Piyano 101, Dans A Grubu"
                  value={yeniSinifAdi}
                  onChange={(e) => setYeniSinifAdi(e.target.value)}
                  className="neo-input w-full px-4 py-2.5 rounded-full text-sm"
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

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Sınıfa Atanacak Derslik
                </label>
                <SearchableSelect
                  value={scheduleData.derslik_id}
                  onChange={(val) => setScheduleData({ ...scheduleData, derslik_id: val })}
                  options={dersliklerList.map(d => ({ value: d.id, label: d.ad }))}
                  placeholder="-- Derslik Seçin (Opsiyonel) --"
                  searchPlaceholder="Derslik ara..."
                />
              </div>

              {/* İsteğe bağlı Ders Programı Atama Checkbox */}
              <div className="pt-2 border-t border-slate-200 dark:border-slate-700">
                <div 
                    onClick={() => setAddSchedule(!addSchedule)}
                    className="flex items-center justify-between p-3 neo-input rounded-full cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/30"
                  >
                    <span className="text-xs font-bold text-sky-600">Ders Programına Gün & Saat Atansın mı?</span>
                    <div className={`relative inline-flex h-5 w-9 items-center rounded-full duration-300 ${addSchedule ? 'bg-emerald-500 shadow-[0_0_10px_rgba(16,185,129,0.4)]' : 'bg-slate-300 dark:bg-slate-700'}`}>
                      <span className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform duration-300 ${addSchedule ? 'translate-x-4.5' : 'translate-x-1'}`} />
                    </div>
                  </div>
              </div>

              {addSchedule && (
                <div className="space-y-3 p-3 neo-input !rounded-2xl border border-sky-500/30 text-xs">
                  <div>
                    <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Gün Seçiniz</label>
                    <SearchableSelect
                      value={scheduleData.gun}
                      onChange={(val) => setScheduleData({ ...scheduleData, gun: val })}
                      options={GUNLER.map(g => ({ value: g, label: g }))}
                      placeholder="-- Gün Seçiniz --"
                      searchPlaceholder="Gün ara..."
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Başlangıç Saati</label>
                      <TimePicker 
                          value={scheduleData.baslangic_saati}
                          onChange={(val) => setScheduleData({ ...scheduleData, baslangic_saati: val })}
                        />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Ders Süresi (dk)</label>
                      <select
                        value={scheduleData.ders_suresi}
                        onChange={(e) => setScheduleData({ ...scheduleData, ders_suresi: e.target.value })}
                        className="neo-input w-full px-3 py-2 rounded-full text-sm outline-none"
                      >
                        <option value="30">30 Dakika</option>
                        <option value="40">40 Dakika</option>
                        <option value="45">45 Dakika</option>
                        <option value="50">50 Dakika</option>
                        <option value="60">60 Dakika</option>
                        <option value="90">90 Dakika</option>
                        <option value="120">120 Dakika</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 dark:text-slate-300 mb-2">Kart Rengi</label>
                    <div className="flex flex-wrap justify-center gap-2.5 max-w-[370px] mx-auto">
                      {RENK_OPTIONS.map(r => {
                        const isSelected = scheduleData.renk === r.value;
                        return (
                          <button
                            key={r.value}
                            type="button"
                            title={r.label}
                            onClick={() => setScheduleData({ ...scheduleData, renk: r.value })}
                            className={`w-8 h-8 rounded-full flex items-center justify-center transition-all duration-200 ease-in-out cursor-pointer text-white shadow-sm hover:shadow-md ${r.dotClass} ${
                              isSelected ? 'ring-2 ring-offset-2 ring-slate-400 dark:ring-slate-500 scale-110' : 'opacity-80 hover:opacity-100 hover:scale-105'
                            }`}
                          >
                            {isSelected && <Check className="w-4 h-4" strokeWidth={3} />}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              <div className="flex justify-end gap-2 border-t border-slate-200 dark:border-slate-700 pt-3">
                <button
                  type="button"
                  onClick={() => setShowEkleModal(false)}
                  className="px-3.5 py-1.5 bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold rounded-full cursor-pointer"
                >
                  İptal
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 bg-[#2eb82e] hover:bg-[#269926] transition-colors text-white text-xs font-bold rounded-full shadow-md cursor-pointer"
                >
                  Oluştur
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      
      {/* ================= MODAL: Sınıf Ders Saati Ata & Yönet ================= */}
      {selectedSinifSchedule && (
        <div className="fixed inset-0 backdrop-blur-md z-[70] flex items-center justify-center p-4">
          <div className="neo-card max-w-lg w-full p-6 rounded-2xl space-y-5">
            <div className="flex justify-between items-center border-b border-slate-200 dark:border-slate-700/50 pb-4 mb-2">
              <h3 className="text-base font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
                <Clock className="w-5 h-5 text-sky-500" />
                <span>"{selectedSinifSchedule.sinif_adi}" İçin Ders Saati Ata</span>
              </h3>
              <button onClick={() => setSelectedSinifSchedule(null)} className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 font-bold text-xl cursor-pointer">&times;</button>
            </div>

            {/* Mevcut Ders Saatleri */}
            <div className="space-y-2">
              <h4 className="text-xs font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider">Mevcut Atanmış Saatler</h4>
              {!selectedSinifSchedule.ders_programi || selectedSinifSchedule.ders_programi.length === 0 ? (
                <p className="text-xs text-slate-400 dark:text-slate-500 italic py-2">Bu sınıfa henüz bir ders günü/saati atanmadı.</p>
              ) : (
                <div className="space-y-2 max-h-40 overflow-y-auto pr-1">
                  {selectedSinifSchedule.ders_programi.map(dp => (
                    <div key={dp.id} className="flex justify-between items-center p-2.5 neo-input rounded-full text-xs">
                      <div>
                        <strong className="text-sky-600 font-extrabold">{dp.gun}</strong>
                        <span className="text-slate-700 dark:text-slate-300 ml-2">{dp.baslangic_saati} - {dp.bitis_saati}</span>
                        {dp.ogretmen_adi && <span className="text-slate-500 dark:text-slate-400 ml-2">({dp.ogretmen_adi})</span>}
                        {dp.derslik_adi && <span className="text-emerald-600 font-semibold ml-2">[{dp.derslik_adi}]</span>}
                      </div>
                      <button
                        onClick={() => handleDeleteScheduleSlot(dp.id)}
                        className="text-red-500 dark:text-red-400 hover:text-red-700 dark:hover:text-red-200 p-1 rounded transition cursor-pointer"
                        title="Sil"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Yeni Ders Saati Ekleme Formu */}
            <form onSubmit={handleAddScheduleSlot} className="space-y-3 pt-3 border-t border-slate-200 dark:border-slate-700">
              <h4 className="text-xs font-bold text-sky-600 uppercase tracking-wider">+ Yeni Ders Saati Ekle</h4>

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

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Başlangıç Saati</label>
                  <TimePicker 
                      value={newScheduleForm.baslangic_saati}
                      onChange={(val) => setNewScheduleForm({ ...newScheduleForm, baslangic_saati: val })}
                    />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Ders Süresi (dk)</label>
                  <select
                    value={newScheduleForm.ders_suresi}
                    onChange={(e) => setNewScheduleForm({ ...newScheduleForm, ders_suresi: e.target.value })}
                    className="neo-input w-full px-3 py-2 rounded-full text-sm outline-none"
                  >
                    <option value="30">30 Dakika</option>
                    <option value="40">40 Dakika</option>
                    <option value="45">45 Dakika</option>
                    <option value="50">50 Dakika</option>
                    <option value="60">60 Dakika</option>
                    <option value="90">90 Dakika</option>
                    <option value="120">120 Dakika</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Derslik (Opsiyonel)</label>
                <SearchableSelect
                  value={newScheduleForm.derslik_id}
                  onChange={(val) => setNewScheduleForm({ ...newScheduleForm, derslik_id: val })}
                  options={dersliklerList.map(d => ({ value: d.id, label: d.ad }))}
                  placeholder="-- Derslik Seçin --"
                  searchPlaceholder="Derslik ara..."
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Eğitmen / Öğretmen (Opsiyonel)</label>                <SearchableSelect
  value={newScheduleForm.ogretmen_adi}
  onChange={(val) => setNewScheduleForm({ ...newScheduleForm, ogretmen_adi: val })}
  options={getRegisteredTeachers().map(t => ({ value: `${t.isim} ${t.soyisim || ""}`.trim(), label: `${t.isim} ${t.soyisim || ""}`.trim() }))}
  placeholder="-- Öğretmen Seçin (Opsiyonel) --"
  searchPlaceholder="Öğretmen ara..."
/>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">Kart Rengi</label>
                <div className="flex flex-wrap justify-center gap-2.5 max-w-[370px] mx-auto">
                  {RENK_OPTIONS.map(r => {
                    const isSelected = newScheduleForm.renk === r.value;
                    return (
                      <button
                        key={r.value}
                        type="button"
                        title={r.label}
                        onClick={() => setNewScheduleForm({ ...newScheduleForm, renk: r.value })}
                        className={`w-8 h-8 rounded-full flex items-center justify-center transition-all duration-200 ease-in-out cursor-pointer text-white shadow-sm hover:shadow-md ${r.dotClass} ${
                          isSelected ? 'ring-2 ring-offset-2 ring-slate-400 dark:ring-slate-500 scale-110' : 'opacity-80 hover:opacity-100 hover:scale-105'
                        }`}
                      >
                        {isSelected && <Check className="w-4 h-4" strokeWidth={3} />}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-700">
                <button
                  type="button"
                  onClick={() => setSelectedSinifSchedule(null)}
                  className="px-3.5 py-1.5 bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold rounded-full cursor-pointer"
                >
                  Kapat
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold rounded-full shadow-md cursor-pointer"
                >
                  Saat Ekle
                </button>
              </div>
            </form>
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
                          {o.isim} {o.soyisim}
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
                        <span className="font-bold text-slate-800 dark:text-slate-100 text-sm">{o.isim} {o.soyisim}</span>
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
