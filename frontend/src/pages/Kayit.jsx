import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { UserPlus, Search, UserMinus, UserCheck, BookPlus, ArrowUpDown, Users, UserX, X,
 ChevronDown, ChevronUp, BookOpen, User, Phone, Mail, MapPin, Heart, Sparkles, MessageCircle, Trash2, FileText, Award, Edit } from 'lucide-react';
import { getOgrenciler, createOgrenci, deleteOgrenci, updateOgrenciDurum, updateOgrenciInfo, kaydetOgrenciSinif, getOgrenciSiniflar, getSiniflar, deleteOgrenciSinif } from '../services/api';
import ConfirmModal from '../components/ConfirmModal';
import SearchableSelect from '../components/SearchableSelect';
import CustomDatePicker from '../components/CustomDatePicker';
import { formatTL, capitalizeTurkishWords } from '../utils/formatters';

const NAME_CAPITALIZE_FIELDS = new Set(['isim', 'soyisim', 'anne_isim', 'baba_isim', 'diger_isim', 'diger_yakinlik']);

const EMPTY_OGRENCI_FORM = {
 isim: '',
 soyisim: '',
 tc: '',
 dogum_tarihi: '',
 meslek: '',
 telefon: '',
 eposta: '',
 adres: '',
 notlar: '',
 sinif_adi: '',
 bakiye: 0.0,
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
};

const Kayit = () => {
 const navigate = useNavigate();
 const currentUser = (() => {
 try {
 return JSON.parse(localStorage.getItem('user') || '{}');
 } catch {
 return {};
 }
 })();
 const roleLower = (currentUser?.rol || '').toLowerCase();
 const isAdmin = roleLower.includes('yönetici') || roleLower.includes('yonetici') || roleLower.includes('admin') || roleLower.includes('super') || roleLower.includes('süper');

 const [ogrenciler, setOgrenciler] = useState([]);

 // Toast Notification State
 const [toastMessage, setToastMessage] = useState(null);

 const showToast = (message, type = 'success') => {
 setToastMessage({ message, type });
 setTimeout(() => {
 setToastMessage(null);
 }, 4000);
 };
 const [siniflar, setSiniflar] = useState([]);
 const [loading, setLoading] = useState(true);
 const [searchTerm, setSearchTerm] = useState('');
 const [activeTab, setActiveTab] = useState('Aktif'); // 'Aktif' veya 'Pasif'
 const [sortOption, setSortOption] = useState('isim_asc');
 const [showModal, setShowModal] = useState(false);
 const [isEditMode, setIsEditMode] = useState(false);
 const [isEditing, setIsEditing] = useState(false);
 const [editId, setEditId] = useState(null);
 const [showEkDersModal, setShowEkDersModal] = useState(false);
 const [selectedOgrenci, setSelectedOgrenci] = useState(null);
 const [expandedRows, setExpandedRows] = useState({});

 const toggleRowExpand = (id) => {
 setExpandedRows(prev => ({ ...prev, [id]: !prev[id] }));
 };

 const toggleExpandAllRows = () => {
 const allExpanded = filteredOgrenciler.length > 0 && filteredOgrenciler.every(o => expandedRows[o.id]);
 const newMap = {};
 if (!allExpanded) {
 filteredOgrenciler.forEach(o => { newMap[o.id] = true; });
 }
 setExpandedRows(newMap);
 };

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

 // Form State
 const [formData, setFormData] = useState({ ...EMPTY_OGRENCI_FORM });

 const [ekDersData, setEkDersData] = useState({
 sinif_adi: '',
 kalan_ders_hakki: 0,
 });

 useEffect(() => {
 fetchOgrenciler();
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

 const getSortedSiniflar = (siniflarArr) => {
   if (!Array.isArray(siniflarArr)) return [];
   return [...siniflarArr].sort((a, b) => {
     const aPasif = (a?.durum || 'Aktif') === 'Pasif' ? 1 : 0;
     const bPasif = (b?.durum || 'Aktif') === 'Pasif' ? 1 : 0;
     return aPasif - bPasif;
   });
 };

 const fetchOgrenciler = async (silent = false) => {
 try {
 if (!silent && ogrenciler.length === 0) setLoading(true);
 const res = await getOgrenciler(undefined, true);
 const list = (res.data || []).map((o) => ({
   ...o,
   siniflar: getSortedSiniflar(o.siniflar),
 }));
 setOgrenciler(list);
 setLoading(false);
 } catch (err) {
 console.error('Öğrenciler getirilemedi:', err);
 setLoading(false);
 }
 };

 const handleInputChange = (e) => {
 const { name, value } = e.target;
 const finalValue = NAME_CAPITALIZE_FIELDS.has(name) ? capitalizeTurkishWords(value) : value;
 setFormData(prev => ({ ...prev, [name]: finalValue }));
 };

 const handleSubmit = async (e) => {
 e.preventDefault();
 try {
 if (isEditing && editId) {
 const targetEditId = editId;
 const updatedSnapshot = { ...formData };
 setOgrenciler(prev => prev.map(o => o.id === targetEditId ? { ...o, ...updatedSnapshot } : o));
 setShowModal(false);
 setIsEditing(false);
 setEditId(null);
 showToast('Öğrenci bilgileri başarıyla güncellendi!');
 await updateOgrenciInfo(targetEditId, updatedSnapshot);
 setFormData({ ...EMPTY_OGRENCI_FORM });
 } else {
 const response = await createOgrenci(formData);
 showToast('Öğrenci ve veli bilgileri başarıyla kaydedildi!');
 setShowModal(false);
 setIsEditing(false);
 setEditId(null);
 setFormData({ ...EMPTY_OGRENCI_FORM });
 if (response?.data) {
   setOgrenciler(prev => [...prev, response.data]);
 }
 fetchOgrenciler(true);
 }
 } catch (err) {
 const detail = err.response?.data?.detail || 'İşlem başarısız oldu.';
 showToast(`Hata: ${detail}`, 'error');
 }
 };

 const handleEditOgrenci = (ogrenci) => {
 setFormData({
 isim: ogrenci.isim || '', soyisim: ogrenci.soyisim || '', tc: ogrenci.tc || '', dogum_tarihi: ogrenci.dogum_tarihi || '',
 meslek: ogrenci.meslek || '', telefon: ogrenci.telefon || '', eposta: ogrenci.eposta || '', adres: ogrenci.adres || '', notlar: ogrenci.notlar || '',
 sinif_adi: ogrenci.sinif_adi || '',
      birincil_veli: ogrenci.birincil_veli || 'Kendisi', bakiye: ogrenci.bakiye || 0.0, 
 anne_isim: ogrenci.anne_isim || '', anne_tc: ogrenci.anne_tc || '', anne_telefon: ogrenci.anne_telefon || '',
 anne_eposta: ogrenci.anne_eposta || '', anne_meslek: ogrenci.anne_meslek || '', 
 baba_isim: ogrenci.baba_isim || '', baba_tc: ogrenci.baba_tc || '', baba_telefon: ogrenci.baba_telefon || '', 
 baba_eposta: ogrenci.baba_eposta || '', baba_meslek: ogrenci.baba_meslek || '',
 diger_isim: ogrenci.diger_isim || '', diger_yakinlik: ogrenci.diger_yakinlik || '', diger_tc: ogrenci.diger_tc || '',
 diger_telefon: ogrenci.diger_telefon || '', diger_eposta: ogrenci.diger_eposta || '', diger_meslek: ogrenci.diger_meslek || ''
 });
 setEditId(ogrenci.id);
 setIsEditing(true);
 setShowModal(true);
 };

 const handleDeleteOgrenci = (id, name) => {
 openConfirm({
 title: 'Öğrenci Kaydını Kalıcı Olarak Sil',
 message: `"${name}" isimli pasif öğrenciyi ve ilişkili tüm ders, yoklama ve ödeme kayıtlarını kalıcı olarak silmek istediğinize emin misiniz? Bu işlem geri alınamaz.`,
 type: 'danger',
 confirmText: 'Evet, Kalıcı Olarak Sil',
 onConfirm: async () => {
 setOgrenciler(prev => prev.filter(o => o.id !== id));
 showToast(`"${name}" isimli öğrenci kaydı silindi.`);
 try {
 await deleteOgrenci(id);
 } catch (err) {
 console.error('Öğrenci silme hatası:', err);
 fetchOgrenciler(true);
 showToast('Öğrenci silinirken bir hata oluştu.', 'error');
 }
 }
 });
 };

 const handleToggleDurum = (id, name, currentDurum) => {
 const isPasif = currentDurum === 'Pasif';
 const newDurum = isPasif ? 'Aktif' : 'Pasif';
 const msg = isPasif 
 ? `"${name}" isimli öğrenciyi tekrar AKTİF listesine taşımak istediğinize emin misiniz?`
 : `"${name}" isimli öğrenciyi PASİF listesine taşımak istediğinize emin misiniz?`;
 
 openConfirm({
 title: isPasif ? 'Aktife Alma Onayı' : 'Pasife Alma Onayı',
 message: msg,
 type: isPasif ? 'info' : 'warning',
 confirmText: isPasif ? 'Aktife Al' : 'Pasife Al',
 onConfirm: async () => {
 setOgrenciler(prev => prev.map(o => o.id === id ? { ...o, durum: newDurum } : o));
 try {
 await updateOgrenciDurum(id, newDurum);
 } catch (err) {
 console.error('Durum güncelleme hatası:', err);
 fetchOgrenciler(true);
 }
 }
 });
 };

 const handleEkDersEkle = (ogrenci) => {
 setSelectedOgrenci(ogrenci);
 setEkDersData({ sinif_adi: '', kalan_ders_hakki: 0 });
 setShowEkDersModal(true);
 };

 const handleEkDersSubmit = async (e) => {
 e.preventDefault();
 if (!selectedOgrenci) return;
 try {
 await kaydetOgrenciSinif({
 ogrenci_id: selectedOgrenci.id,
 sinif_adi: ekDersData.sinif_adi,
 kalan_ders_hakki: Number(ekDersData.kalan_ders_hakki),
 });
 setShowEkDersModal(false);
 setEkDersData({ sinif_adi: '', kalan_ders_hakki: 0 });
 fetchOgrenciler();
 } catch (err) {
 console.error('Ek ders hatası:', err);
 }
 };

 const handleRemoveFromSinif = (ogrenci, sinifItem) => {
 const isPasif = (sinifItem.durum || 'Aktif') === 'Pasif';
 openConfirm({
 title: isPasif ? 'Pasif Ders Kaydını Kalıcı Sil' : 'Dersi Pasife Al',
 message: isPasif
 ? `"${ogrenci.isim} ${ogrenci.soyisim}" öğrencisinin pasif durumdaki "${sinifItem.sinif_adi}" kaydını listeden tamamen silmek istediğinize emin misiniz?`
 : `"${ogrenci.isim} ${ogrenci.soyisim}" isimli öğrenciyi "${sinifItem.sinif_adi}" dersinde pasife almak istediğinize emin misiniz? Yoklama listesinden çıkarılacak ve bu derste 'Pasif' olarak görünecektir.`,
 type: 'danger',
 confirmText: isPasif ? 'Kalıcı Sil' : 'Pasife Al',
 onConfirm: async () => {
 try {
 await deleteOgrenciSinif(sinifItem.id, isPasif);
 fetchOgrenciler(true);
 showToast(isPasif ? `"${sinifItem.sinif_adi}" kaydı kalıcı olarak silindi.` : `"${sinifItem.sinif_adi}" dersi pasife alındı.`);
 } catch (err) {
 console.error('Dersten çıkarma hatası:', err);
 }
 }
 });
 };

 // Aktif ve Pasif sayıları
 const aktifSayisi = ogrenciler.filter(o => (o.durum || 'Aktif') !== 'Pasif').length;
 const pasifSayisi = ogrenciler.filter(o => o.durum === 'Pasif').length;

 // Filtreleme ve Sıralama
 const filteredOgrenciler = ogrenciler
 .filter((o) => {
 const isOgrenciPasif = o.durum === 'Pasif';
 if (activeTab === 'Aktif' && isOgrenciPasif) return false;
 if (activeTab === 'Pasif' && !isOgrenciPasif) return false;

 const term = searchTerm.toLowerCase();
 const name = `${o.isim} ${o.soyisim}`.toLowerCase();
 const phone = (o.telefon || '').toLowerCase();
 const tc = (o.tc || '').toLowerCase();
 const anne = (o.anne_isim || '').toLowerCase();
 const anneMeslek = (o.anne_meslek || '').toLowerCase();
 const baba = (o.baba_isim || '').toLowerCase();
 const babaMeslek = (o.baba_meslek || '').toLowerCase();
 const diger = (o.diger_isim || '').toLowerCase();
 const digerTel = (o.diger_telefon || '').toLowerCase();
 const digerYakinlik = (o.diger_yakinlik || '').toLowerCase();
 const notlar = (o.notlar || '').toLowerCase();
 const bursMatch = o.burslu_mu && ('burslu'.includes(term) || (o.burslu_siniflar || []).join(' ').toLowerCase().includes(term));
 return name.includes(term) || phone.includes(term) || tc.includes(term) || anne.includes(term) || anneMeslek.includes(term) || baba.includes(term) || babaMeslek.includes(term) || diger.includes(term) || digerTel.includes(term) || digerYakinlik.includes(term) || notlar.includes(term) || bursMatch;
 })
 .sort((a, b) => {
 if (sortOption === 'isim_asc') {
 return `${a.isim} ${a.soyisim}`.localeCompare(`${b.isim} ${b.soyisim}`, 'tr');
 }
 if (sortOption === 'isim_desc') {
 return `${b.isim} ${b.soyisim}`.localeCompare(`${a.isim} ${a.soyisim}`, 'tr');
 }
 if (sortOption === 'tarih_desc') {
 return (new Date(b.kayit_tarihi || b.id)) - (new Date(a.kayit_tarihi || a.id));
 }
 if (sortOption === 'tarih_asc') {
 return (new Date(a.kayit_tarihi || a.id)) - (new Date(b.kayit_tarihi || b.id));
 }
 return 0;
 });

 return (
 <div className="space-y-6">
 {/* Header Bar */}
 <div className="neo-card flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 p-6 rounded-2xl -slate-200">
 <div>
 <h1 className="text-xl font-bold text-slate-800 dark:text-slate-100">Kayıt Modülü & Öğrenci Yönetimi</h1>
 <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">Yeni öğrenci kaydı oluşturun veya aktif / pasif öğrencileri yönetin.</p>
 </div>
 <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto">
 <button
 type="button"
 onClick={() => setIsEditMode(prev => !prev)}
 className={`px-4 py-2.5 font-bold text-sm rounded-full transition transform hover:-translate-y-0.5 flex items-center justify-center gap-2 cursor-pointer ${
   isEditMode
     ? 'bg-[#2eb82e] text-white ring-2 ring-[#2eb82e]/50 shadow-lg shadow-[#2eb82e]/25'
     : 'neo-button text-slate-700 dark:text-slate-200 hover:text-[#2eb82e]'
 }`}
 title="Öğrencileri seçerek bilgilerini düzenleyin"
 >
 <Edit className="w-4 h-4" />
 <span>{isEditMode ? 'Düzenlemeyi Bitir' : 'Düzenle'}</span>
 </button>
 <button
 onClick={() => {
 setIsEditing(false);
 setEditId(null);
 setFormData({ ...EMPTY_OGRENCI_FORM });
 setShowModal(true);
 }}
 className="px-4 py-2.5 bg-[#2eb82e] hover:bg-[#269926] transition-colors text-white font-bold text-sm rounded-full transition -emerald-900/20 flex items-center gap-2 cursor-pointer"
 >
 <UserPlus className="w-4 h-4" />
 <span>Yeni Öğrenci Ekle</span>
 </button>
 </div>
 </div>

 {/* Main Student List Table */}
 <div className="neo-card rounded-2xl -slate-200 p-6 space-y-4">
 
 {/* Tab Selection: Aktif vs Pasif */}
 <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b pb-3">
 <div className="flex items-center gap-2">
 <button
 onClick={() => setActiveTab('Aktif')}
 className={`px-4 py-2 rounded-full text-xs font-bold transition flex items-center gap-2 border cursor-pointer ${
  activeTab === 'Aktif'
  ? 'bg-[#2eb82e] hover:bg-[#269926] transition-colors text-white border-transparent shadow-sm '
  : ' text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
  }`}
  >
 <Users className="w-4 h-4" />
 <span>Aktif Öğrenciler ({aktifSayisi})</span>
 </button>
 <button
 onClick={() => setActiveTab('Pasif')}
 className={`px-4 py-2 rounded-full text-xs font-bold transition flex items-center gap-2 border cursor-pointer ${
  activeTab === 'Pasif'
  ? 'bg-[#0284c7] hover:bg-[#026aa3] transition-colors text-white border-transparent shadow-sm '
  : ' text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
  }`}
  >
 <UserX className="w-4 h-4" />
 <span>Pasif Öğrenci Listesi ({pasifSayisi})</span>
 </button>
 </div>

 {/* Sıralama Menüsü */}
 <div className="flex items-center gap-2 w-full sm:w-auto">
 <ArrowUpDown className="w-4 h-4 text-slate-400" />
 <SearchableSelect
 value={sortOption}
 onChange={(val) => setSortOption(val)}
 options={[
   { value: 'isim_asc', label: 'Sırala: İsme Göre (A - Z)' },
   { value: 'isim_desc', label: 'Sırala: İsme Göre (Z - A)' },
   { value: 'tarih_desc', label: 'Sırala: Kayıt Tarihi (Yeniden Eskiden)' },
   { value: 'tarih_asc', label: 'Sırala: Kayıt Tarihi (Eskiden Yeniye)' }
 ]}
 placeholder="-- Sıralama Seçin --"
 searchPlaceholder="Sıralama ara..."
 />
 </div>
 </div>

 {/* Search Input & Expand All Control */}
 <div className="flex justify-between items-center gap-4 flex-wrap">
 <div className="relative flex-1 min-w-[260px]">
 <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
 <input
 type="text"
 placeholder={`${activeTab} öğrencilerde İsim, TC, Veli veya Telefon ile ara...`}
 value={searchTerm}
 onChange={(e) => setSearchTerm(e.target.value)}
 className="w-full pl-10 pr-4 py-2.5 rounded-full text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:border-[#2eb82e] transition neo-input"
 />
 </div>

 <div className="flex items-center gap-3">
 <button
 type="button"
 onClick={toggleExpandAllRows}
 className="px-3 py-1.5 hover: dark:hover: text-slate-700 dark:text-slate-300 text-xs font-bold rounded-full transition cursor-pointer neo-button"
 >
 {filteredOgrenciler.length > 0 && filteredOgrenciler.every(o => expandedRows[o.id]) ? 'Tümünü Daralt' : 'Tümünü Genişlet'}
 </button>

 <div className="text-xs text-slate-500 dark:text-slate-400 font-semibold hidden sm:block">
 {activeTab} Listesinde <span className="text-[#2eb82e] font-bold">{filteredOgrenciler.length}</span> Öğrenci Var
 </div>
 </div>
 </div>

 {/* Edit Mode Banner */}
 {isEditMode && (
 <div className="flex items-center justify-between gap-3 px-4 py-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs font-bold text-emerald-700 dark:text-emerald-300">
 <span className="flex items-center gap-2">
 <Edit className="w-4 h-4 shrink-0 animate-pulse" />
 <span>Düzenleme modu aktif: Bilgilerini düzenlemek istediğiniz öğrencinin üzerine tıklayın.</span>
 </span>
 <button
 type="button"
 onClick={() => setIsEditMode(false)}
 className="px-3 py-1 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold transition cursor-pointer shrink-0"
 >
 Bitir
 </button>
 </div>
 )}

 {/* COMPACT & EXPANDABLE ACCORDION TABLE */}
 <div className="hidden md:block w-full">
 <table className="w-full text-left border-collapse">
 <thead>
 <tr className="border-b text-xs font-bold text-slate-500 dark:text-slate-400 tracking-wider">
 <th className="py-3 px-3">ÖĞRENCİ ADI SOYADI</th>
 <th className="py-3 px-3">İLETİŞİM TELEFONU</th>
 <th className="py-3 px-3">KAYITLI DERSLER</th>
 {isAdmin && <th className="py-3 px-3 whitespace-nowrap">BAKİYE</th>}
 <th className="py-3 px-3 text-right whitespace-nowrap">İŞLEMLER & DETAY</th>
 </tr>
 </thead>
 <tbody className="divide-y divide-slate-200 dark:divide-slate-700/60 text-sm">
 {loading ? (
 <tr>
 <td colSpan={isAdmin ? 5 : 4} className="text-center py-8 text-slate-400">Öğrenciler Yükleniyor...</td>
 </tr>
 ) : filteredOgrenciler.length === 0 ? (
                      <tr>
                        <td colSpan={isAdmin ? 5 : 4} className="py-16">
                          <div className="flex flex-col items-center justify-center text-center">
                            <div className="w-16 h-16 bg-slate-100 dark:bg-white/5 rounded-full flex items-center justify-center mb-4">
                              <Users className="w-8 h-8 text-slate-400" />
                            </div>
                            <h3 className="text-sm font-bold text-slate-700 dark:text-slate-300 mb-1">
                              {activeTab === 'Pasif' ? 'Pasif Öğrenci Yok' : 'Öğrenci Bulunamadı'}
                            </h3>
                            <p className="text-xs text-slate-500 max-w-sm">
                              {activeTab === 'Pasif' 
                                ? 'Sistemde kayıtlı pasif öğrenci bulunmuyor.' 
                                : 'Arama kriterlerinize uyan bir aktif öğrenci bulunamadı. Yeni bir kayıt eklemeyi deneyebilirsiniz.'}
                            </p>
                          </div>
                        </td>
                      </tr>
 ) : (
 filteredOgrenciler.map((o) => {
 const isExpanded = !!expandedRows[o.id];

 return (
 <React.Fragment key={o.id}>
 {/* COMPACT SINGLE LINE ROW */}
 <tr 
 onClick={() => (isEditMode ? handleEditOgrenci(o) : toggleRowExpand(o.id))}
 className={`group transition cursor-pointer select-none ${
 isEditMode
 ? 'hover:bg-emerald-500/10 dark:hover:bg-emerald-500/15'
 : 'hover:bg-black/5 dark:hover:bg-white/5'
 } ${
 isExpanded && !isEditMode ? ' border-l-4 border-l-[#2eb82e]' : ''
 }`}
 >
 {/* İsim & Durum */}
 <td className="py-3 px-3 font-bold text-slate-800 dark:text-slate-100">
 <div className="flex items-center flex-wrap gap-1.5">
 <span>{o.isim} {o.soyisim}</span>
 {o.durum === 'Pasif' ? (
 <span className="text-[10px] -transparent px-1.5 py-0.5 rounded font-semibold bg-[#0284c7] hover:bg-[#026aa3] transition-colors text-white border-transparent shadow-sm shrink-0">
 Pasif
 </span>
 ) : (
 <span className="text-[10px] -transparent px-1.5 py-0.5 rounded font-semibold bg-[#2eb82e] hover:bg-[#269926] transition-colors text-white border-transparent shadow-sm shrink-0">
 Aktif
 </span>
 )}
 {o.burslu_mu && (
 <span
   title={`Burslu Branşlar: ${(o.burslu_siniflar || []).join(', ')}`}
   className="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full font-extrabold bg-violet-600 text-white shadow-sm shrink-0"
 >
   <Award className="w-3 h-3" />
   <span>{o.tum_siniflar_burslu_mu ? 'Burslu' : `Burslu (${(o.burslu_siniflar || []).length})`}</span>
 </span>
 )}
 {o.notlar && (
 <span
   title={o.notlar}
   className="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full font-bold bg-amber-500/15 text-amber-600 dark:text-amber-300 border border-amber-500/30 shrink-0"
 >
   <FileText className="w-3 h-3" />
   <span>Not</span>
 </span>
 )}
 </div>
 </td>

 
{/* Telefon & WhatsApp */}
<td className="py-3 px-3 text-xs font-mono text-slate-600 dark:text-slate-300 whitespace-nowrap">
  {(() => {
    let phoneToUse = o.telefon;
    let labelToUse = 'Kendisi';
    if (o.birincil_veli === 'Anne' && o.anne_telefon) { phoneToUse = o.anne_telefon; labelToUse = 'Anne'; }
    else if (o.birincil_veli === 'Baba' && o.baba_telefon) { phoneToUse = o.baba_telefon; labelToUse = 'Baba'; }
    else if (o.birincil_veli === 'Diğer' && o.diger_telefon) { phoneToUse = o.diger_telefon; labelToUse = o.diger_yakinlik || 'Diğer'; }
    else if (o.birincil_veli === 'Kendisi' && !o.telefon && o.anne_telefon) { phoneToUse = o.anne_telefon; labelToUse = 'Anne'; }
    else if (!phoneToUse && o.diger_telefon) { phoneToUse = o.diger_telefon; labelToUse = o.diger_yakinlik || 'Diğer'; }
    
    if (phoneToUse) {
      const cleanPhone = phoneToUse.replace(/\D/g, '');
      const waNumber = cleanPhone.startsWith('90') ? cleanPhone : (cleanPhone.startsWith('0') ? '9' + cleanPhone : '90' + cleanPhone);
      
      return (
        <div className="flex items-center gap-2">
          <div className="flex flex-col">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">{labelToUse}</span>
            <div className="flex items-center gap-1.5 font-bold">
              <Phone className="w-3.5 h-3.5 text-slate-400" />
              <span>{phoneToUse}</span>
            </div>
          </div>
          <a href={`https://wa.me/${waNumber}`} target="_blank" rel="noopener noreferrer" className="p-1.5 bg-[#25D366]/10 text-[#25D366] hover:bg-[#25D366] hover:text-white rounded-full cursor-pointer" title="WhatsApp üzerinden mesaj gönder">
            <MessageCircle className="w-4 h-4" />
          </a>
        </div>
      );
    }
    return <span className="text-slate-400 italic">-</span>;
  })()}
</td>


 {/* Ders Özet Pill'i */}
 <td className="py-3 px-3">
 {o.siniflar && o.siniflar.length > 0 ? (
 <div className="flex items-center flex-wrap gap-1.5">
 {getSortedSiniflar(o.siniflar).slice(0, 2).map((s) => {
 const isSinifPasif = (s.durum || 'Aktif') === 'Pasif';
 return (
 <span key={s.id} title={s.sinif_adi} className={`${isSinifPasif ? 'text-slate-500 dark:text-slate-400' : 'text-emerald-700 dark:text-emerald-400'} border-transparent text-xs px-2 py-0.5 rounded-full font-bold inline-flex items-center gap-1 max-w-full`}>
 <span className="truncate max-w-[170px]">{s.sinif_adi}</span>
 {!isSinifPasif && s.burslu && (
 <span className="px-1.5 py-0.5 rounded-full text-[10px] font-extrabold bg-violet-600 text-white inline-flex items-center gap-0.5 shadow-sm shrink-0">
 <Award className="w-2.5 h-2.5" />
 <span>Burslu</span>
 </span>
 )}
 {isSinifPasif ? (
 <span className="px-2 py-0.5 rounded-full text-[10px] font-black border-transparent shrink-0 bg-slate-500 dark:bg-slate-600 text-white shadow-sm">
 Pasif
 </span>
 ) : (
 <span className={`px-2 py-0.5 rounded-full text-[10px] font-black border-transparent shrink-0 ${Number(s.kalan_ders_hakki) < 0 ? 'bg-rose-600 hover:bg-rose-700 transition-colors text-white border-transparent shadow-sm' : 'bg-[#2eb82e] hover:bg-[#269926] transition-colors text-white border-transparent shadow-sm'}`}>
 {s.kalan_ders_hakki} Hak
 </span>
 )}
 </span>
 );
 })}
 {o.siniflar.length > 2 && (
 <span className="text-[11px] font-bold text-slate-700 dark:text-slate-300 px-1.5 py-0.5 rounded-full shrink-0">
 +{o.siniflar.length - 2} Ders
 </span>
 )}
 </div>
 ) : (
 <span className="text-xs text-slate-400 italic">Ders kaydı yok</span>
 )}
 </td>

 {/* Bakiye */}
 {isAdmin && (
 <td className="py-3 px-3 font-bold text-[#2eb82e] whitespace-nowrap">
 ₺{formatTL(o.bakiye)}
 </td>
 )}

 {/* İşlemler & Aç/Kapa İkonu */}
 <td className="py-3 px-3 text-right whitespace-nowrap">
 <div className="flex items-center justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
 {isEditMode ? (
 <button
 type="button"
 onClick={() => handleEditOgrenci(o)}
 className="px-3 py-1.5 text-xs font-bold rounded-full transition-colors inline-flex items-center gap-1.5 cursor-pointer bg-[#2eb82e] hover:bg-[#269926] text-white border-transparent shadow-sm"
 title="Öğrenciyi Düzenle"
 >
 <Edit className="w-3.5 h-3.5" />
 <span>Düzenle</span>
 </button>
 ) : (
 <>
 <button
 type="button"
 onClick={() => handleEkDersEkle(o)}
 className="px-2 py-1.5 dark: text-xs font-semibold rounded-full transition-colors inline-flex items-center gap-1 -transparent cursor-pointer bg-indigo-500 hover:bg-indigo-600 text-white border-transparent shadow-sm"
 title="Ek Ders / Sınıf Ekle"
 >
 <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 5v14M5 12h14"/></svg>
 <span className="hidden xl:inline">Ders Ekle</span>
 </button>

 {o.durum === 'Aktif' ? (
 <button
 type="button"
 onClick={() => handleToggleDurum(o.id, `${o.isim} ${o.soyisim}`, o.durum)}
 className="px-2 py-1.5 dark: text-xs font-semibold rounded-full transition inline-flex items-center gap-1 -transparent cursor-pointer bg-[#0284c7] hover:bg-[#026aa3] transition-colors text-white border-transparent shadow-sm"
 title="Öğrenciyi Pasife Al"
 >
 <UserMinus className="w-3.5 h-3.5" />
 <span className="hidden xl:inline">Pasife Al</span>
 </button>
 ) : (
 <>
 <button
 type="button"
 onClick={() => handleToggleDurum(o.id, `${o.isim} ${o.soyisim}`, o.durum)}
 className="px-2 py-1.5 dark: text-xs font-semibold rounded-full transition inline-flex items-center gap-1 -transparent cursor-pointer bg-[#2eb82e] hover:bg-[#269926] transition-colors text-white border-transparent shadow-sm"
 title="Öğrenciyi Aktifleştir"
 >
 <UserCheck className="w-3.5 h-3.5" />
 <span className="hidden xl:inline">Aktifleştir</span>
 </button>
 <button
 type="button"
 onClick={() => handleDeleteOgrenci(o.id, `${o.isim} ${o.soyisim}`)}
 className="px-2 py-1.5 text-xs font-semibold rounded-full transition inline-flex items-center gap-1 cursor-pointer bg-rose-600 hover:bg-rose-700 transition-colors text-white border-transparent shadow-sm"
 title="Pasif Öğrenciyi Kalıcı Olarak Sil"
 >
 <Trash2 className="w-3.5 h-3.5" />
 <span className="hidden xl:inline">Sil</span>
 </button>
 </>
 )}

 <div className="pl-0.5 text-slate-400 shrink-0">
 {isExpanded ? <ChevronUp className="w-4 h-4 text-[#2eb82e]" /> : <ChevronDown className="w-4 h-4" />}
 </div>
 </>
 )}
 </div>
 </td>
 </tr>

 {/* EXPANDABLE INLINE ACCORDION DETAILS PANEL */}
 <tr className={` transition-all duration-500 ${isExpanded ? 'border-b ' : '!border-transparent !border-t-0'}`}>
 <td colSpan={isAdmin ? 5 : 4} className="p-0 border-none">
 <div className={`grid transition-all duration-500 ease-in-out ${isExpanded ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'}`}>
 <div className="overflow-hidden">
 <div className="p-5 grid grid-cols-1 md:grid-cols-3 gap-6 text-xs">
 
 {/* 1. ÖĞRENCİ KİŞİSEL & İLETİŞİM BİLGİLERİ */}
 <div className="space-y-2">
 <div className="font-bold text-[#2eb82e] flex items-center gap-1.5 pb-1.5 border-b">
 <User className="w-4 h-4 text-[#2eb82e]" />
 <span className="uppercase tracking-wider">1. Öğrenci Genel Bilgileri</span>
 </div>
 <div className="space-y-1 text-slate-700 dark:text-slate-300">
 <div><strong className="text-slate-800 dark:text-slate-200">TC Kimlik:</strong> {o.tc || '-'}</div>
 <div><strong className="text-slate-800 dark:text-slate-200">Doğum Tarihi:</strong> {o.dogum_tarihi ? new Date(o.dogum_tarihi).toLocaleDateString('tr-TR') : '-'}</div>
 <div><strong className="text-slate-800 dark:text-slate-200">Meslek:</strong> {o.meslek || '-'}</div>
 <div><strong className="text-slate-800 dark:text-slate-200">E-Posta:</strong> {o.eposta || '-'}</div>
 <div><strong className="text-slate-800 dark:text-slate-200">Telefon:</strong> {o.telefon || '-'}</div>
 <div><strong className="text-slate-800 dark:text-slate-200">Adres:</strong> {o.adres || '-'}</div>
 </div>
 {o.notlar && (
 <div className="mt-2 p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-slate-700 dark:text-slate-200">
 <div className="text-[10px] font-extrabold uppercase tracking-wider text-amber-600 dark:text-amber-300 flex items-center gap-1 mb-1">
 <FileText className="w-3 h-3" />
 <span>Kayıt Notu</span>
 </div>
 <p className="text-xs whitespace-pre-wrap leading-relaxed">{o.notlar}</p>
 </div>
 )}
 </div>

 {/* 2. ANNE / BABA VELİ BİLGİLERİ */}
 <div className="space-y-2">
 <div className="font-bold text-[#0284c7] flex items-center gap-1.5 pb-1.5 border-b">
 <Heart className="w-4 h-4 text-[#0284c7]" />
 <span className="uppercase tracking-wider">2. Anne & Baba Veli Bilgileri</span>
 </div>
 <div className="space-y-1.5 text-slate-700 dark:text-slate-300">
 <div className="p-2 rounded-full border">
 <strong className="text-slate-800 dark:text-slate-200 block text-[11px]">Anne: {o.anne_isim || '-'}</strong>
 <div className="text-[11px] text-slate-500 dark:text-slate-400">
 {o.anne_meslek && <span>Meslek: {o.anne_meslek} • </span>}
 {o.anne_telefon && <span>Tel: {o.anne_telefon}</span>}
 </div>
 </div>
 <div className="p-2 rounded-full border">
 <strong className="text-slate-800 dark:text-slate-200 block text-[11px]">Baba: {o.baba_isim || '-'}</strong>
 <div className="text-[11px] text-slate-500 dark:text-slate-400">
 {o.baba_meslek && <span>Meslek: {o.baba_meslek} • </span>}
 {o.baba_telefon && <span>Tel: {o.baba_telefon}</span>}
 </div>
 </div>
 {(o.diger_isim || o.diger_telefon || o.diger_yakinlik) && (
 <div className="p-2 rounded-2xl border border-purple-500/30 bg-purple-500/5">
 <strong className="text-slate-800 dark:text-slate-200 block text-[11px]">
 {o.diger_yakinlik ? `${o.diger_yakinlik}: ` : 'Diğer: '}{o.diger_isim || '-'}
 </strong>
 <div className="text-[11px] text-slate-500 dark:text-slate-400">
 {o.diger_meslek && <span>Meslek: {o.diger_meslek} • </span>}
 {o.diger_telefon && <span>Tel: {o.diger_telefon}</span>}
 {o.diger_eposta && <span> • {o.diger_eposta}</span>}
 </div>
 </div>
 )}
 </div>
 </div>

 {/* 3. KAYITLI DERSLER & KALAN DERS HAKLARI */}
 <div className="space-y-2">
 <div className="font-bold text-[#2eb82e] flex items-center gap-1.5 pb-1.5 border-b">
 <BookOpen className="w-4 h-4 text-[#2eb82e]" />
 <span className="uppercase tracking-wider">3. Kayıtlı Dersler & Kalan Haklar</span>
 </div>
 
 {o.siniflar && o.siniflar.length > 0 ? (
 <div className="space-y-1.5">
 {getSortedSiniflar(o.siniflar).map((s) => {
 const isSinifPasif = (s.durum || 'Aktif') === 'Pasif';
 return (
 <div key={s.id} className={`flex justify-between items-center p-2 rounded-full border ${isSinifPasif ? 'opacity-80 border-slate-300/60 dark:border-slate-700/70' : ''}`}>
 <div className="flex items-center gap-1.5 flex-wrap">
 <span className={`font-bold ${isSinifPasif ? 'text-slate-500 dark:text-slate-400' : 'text-slate-800 dark:text-slate-200'}`}>{s.sinif_adi}</span>
 {!isSinifPasif && s.burslu && (
 <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-violet-600 text-white inline-flex items-center gap-1 shadow-sm">
 <Award className="w-3 h-3" />
 <span>Burslu</span>
 </span>
 )}
 </div>
 <div className="flex items-center gap-2">
 {isSinifPasif ? (
 <span className="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold border-transparent bg-slate-500 dark:bg-slate-600 text-white shadow-sm">
 Pasif
 </span>
 ) : (
 <span className={`px-2 py-0.5 rounded-full text-[11px] font-extrabold border-transparent ${Number(s.kalan_ders_hakki) < 0 ? 'bg-rose-600 hover:bg-rose-700 transition-colors text-white border-transparent shadow-sm' : 'bg-[#2eb82e] hover:bg-[#269926] transition-colors text-white border-transparent shadow-sm'}`}>
 {s.kalan_ders_hakki} Ders Hakkı
 </span>
 )}
 <button
 type="button"
 onClick={() => handleRemoveFromSinif(o, s)}
 className="dark: dark: p-1 rounded transition cursor-pointer bg-rose-600 hover:bg-rose-700 transition-colors text-white border-transparent shadow-sm"
 title={isSinifPasif ? `"${s.sinif_adi}" pasif kaydını kalıcı sil` : `Öğrenciyi "${s.sinif_adi}" dersinde pasife al`}
 >
 <X className="w-3.5 h-3.5" />
 </button>
 </div>
 </div>
 );
 })}
 </div>
 ) : (
 <p className="text-slate-400 dark:text-slate-500 italic text-xs py-2">Henüz tanımlanmış ders kaydı bulunmuyor.</p>
 )}
 </div>

 </div>
 </div>
 </div>
 </td>
 </tr>
 </React.Fragment>
 );
 })
 )}
 </tbody>
  </table>
  </div>

  {/* Mobil Kart Görünümü */}
  <div className="md:hidden space-y-4 mt-4">
  {loading ? (
    <div className="text-center py-8 text-slate-400">Öğrenciler Yükleniyor...</div>
  ) : filteredOgrenciler.length === 0 ? (
    <div className="py-12 text-center flex flex-col items-center">
      <Users className="w-8 h-8 text-slate-400 mx-auto mb-2" />
      <span className="text-sm font-bold text-slate-500">Öğrenci Bulunamadı</span>
    </div>
  ) : (
    filteredOgrenciler.map((o) => {
      const isExpanded = !!expandedRows[o.id];

      let phoneToUse = o.telefon;
      let labelToUse = 'Kendisi';
      if (o.birincil_veli === 'Anne' && o.anne_telefon) { phoneToUse = o.anne_telefon; labelToUse = 'Anne'; }
      else if (o.birincil_veli === 'Baba' && o.baba_telefon) { phoneToUse = o.baba_telefon; labelToUse = 'Baba'; }
      else if (o.birincil_veli === 'Diğer' && o.diger_telefon) { phoneToUse = o.diger_telefon; labelToUse = o.diger_yakinlik || 'Diğer'; }
      else if (o.birincil_veli === 'Kendisi' && !o.telefon && o.anne_telefon) { phoneToUse = o.anne_telefon; labelToUse = 'Anne'; }
      else if (!phoneToUse && o.diger_telefon) { phoneToUse = o.diger_telefon; labelToUse = o.diger_yakinlik || 'Diğer'; }
      
      let waNumber = '';
      if (phoneToUse) {
        const cleanPhone = phoneToUse.replace(/\D/g, '');
        waNumber = cleanPhone.startsWith('90') ? cleanPhone : (cleanPhone.startsWith('0') ? '9' + cleanPhone : '90' + cleanPhone);
      }

      return (
        <div key={o.id} onClick={isEditMode ? () => handleEditOgrenci(o) : undefined} className={`neo-card p-4 rounded-xl border space-y-3 shadow-sm transition-all bg-white dark:bg-[#15181e] ${isEditMode ? 'border-emerald-500/50 hover:border-emerald-500 cursor-pointer' : (isExpanded ? 'border-emerald-500' : 'border-slate-100 dark:border-slate-800')}`}>
           <div className="flex justify-between items-center border-b pb-2 border-slate-100 dark:border-slate-800/60" onClick={() => (isEditMode ? handleEditOgrenci(o) : toggleRowExpand(o.id))}>
             <div className="flex items-center gap-2">
               <span className="font-bold text-slate-800 dark:text-slate-100 text-sm">{o.isim} {o.soyisim}</span>
               {o.durum === 'Pasif' ? (
                 <span className="text-[10px] px-1.5 py-0.5 rounded font-semibold -transparent bg-[#0284c7] hover:bg-[#026aa3] transition-colors text-white border-transparent shadow-sm">Pasif</span>
               ) : (
                 <span className="text-[10px] text-[#2eb82e] px-1.5 py-0.5 rounded font-semibold -transparent bg-[#2eb82e] hover:bg-[#269926] transition-colors text-white border-transparent shadow-sm">Aktif</span>
               )}
               {o.burslu_mu && (
                 <span className="text-[10px] px-1.5 py-0.5 rounded-full font-extrabold bg-violet-600 text-white inline-flex items-center gap-0.5 shadow-sm">
                   <Award className="w-2.5 h-2.5" />
                   <span>{o.tum_siniflar_burslu_mu ? 'Burslu' : `Burslu (${(o.burslu_siniflar || []).length})`}</span>
                 </span>
               )}
             </div>
             <div className="flex items-center gap-2">
               {isEditMode ? (
                 <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-[#2eb82e] text-white inline-flex items-center gap-1 shadow-sm">
                   <Edit className="w-2.5 h-2.5" /> Düzenle
                 </span>
               ) : (
                 isExpanded ? <ChevronUp className="w-4 h-4 text-[#2eb82e]" /> : <ChevronDown className="w-4 h-4 text-slate-400" />
               )}
             </div>
           </div>

           <div className="text-xs text-slate-600 dark:text-slate-300">
              <div className="flex justify-between items-center">
                 <span className="font-semibold">İletişim ({labelToUse}):</span>
                 <div className="flex items-center gap-2">
                    <span className="font-bold">{phoneToUse || '-'}</span>
                    {phoneToUse && (
                      <a href={`https://wa.me/${waNumber}`} target="_blank" rel="noopener noreferrer" className="p-1.5 bg-[#25D366]/10 text-[#25D366] hover:bg-[#25D366] hover:text-white rounded-full cursor-pointer" title="WhatsApp">
                        <MessageCircle className="w-3.5 h-3.5" />
                      </a>
                    )}
                 </div>
              </div>
           </div>

           {!isExpanded && (
             <div className="flex items-center gap-1.5 flex-wrap pt-1">
               {o.siniflar && o.siniflar.length > 0 ? (
                 getSortedSiniflar(o.siniflar).slice(0, 2).map((s) => {
                   const isSinifPasif = (s.durum || 'Aktif') === 'Pasif';
                   return (
                     <span key={s.id} className={`${isSinifPasif ? 'text-slate-500 dark:text-slate-400' : 'text-emerald-700'} border-transparent text-[10px] px-1.5 py-0.5 rounded font-bold inline-flex items-center gap-1`}>
                       <span>{s.sinif_adi}</span>
                       {!isSinifPasif && s.burslu && <span className="px-1.5 py-0.2 rounded-full bg-violet-600 text-white text-[9px] font-extrabold">Burslu</span>}
                       {isSinifPasif && <span className="px-1.5 py-0.2 rounded-full bg-slate-500 text-white text-[9px] font-extrabold">Pasif</span>}
                     </span>
                   );
                 })
               ) : <span className="text-[10px] text-slate-400 italic">Ders yok</span>}
             </div>
           )}

           {isAdmin && !isExpanded && (
             <div className="flex justify-between items-center pt-2 border-t border-slate-100 dark:border-slate-800/60">
               <span className="text-xs font-semibold text-slate-500">Bakiye</span>
               <span className="font-bold text-[#2eb82e] text-sm">₺{formatTL(o.bakiye)}</span>
             </div>
           )}

           {/* Genişletilmiş Görünüm */}
           {isExpanded && (
             <div className="pt-3 mt-2 border-t border-slate-100 dark:border-slate-800/60 space-y-4 text-xs">
               <div className="space-y-1.5">
                 <strong className="text-emerald-600 block border-b pb-1">Genel Bilgiler</strong>
                 <div className="flex justify-between"><span>TC:</span> <span className="font-bold">{o.tc || '-'}</span></div>
                 <div className="flex justify-between"><span>Doğum T:</span> <span className="font-bold">{o.dogum_tarihi ? new Date(o.dogum_tarihi).toLocaleDateString('tr-TR') : '-'}</span></div>
                 <div className="flex justify-between"><span>Meslek:</span> <span className="font-bold">{o.meslek || '-'}</span></div>
                 <div className="flex justify-between"><span>E-Posta:</span> <span className="font-bold">{o.eposta || '-'}</span></div>
                 {o.notlar && (
                   <div className="pt-1.5">
                     <span className="font-semibold text-amber-600 dark:text-amber-300 flex items-center gap-1 mb-1">
                       <FileText className="w-3 h-3" /> Kayıt Notu:
                     </span>
                     <p className="bg-amber-500/10 border border-amber-500/30 p-2.5 rounded-xl text-slate-700 dark:text-slate-200 whitespace-pre-wrap">{o.notlar}</p>
                   </div>
                 )}
               </div>

               <div className="space-y-1.5">
                 <strong className="text-sky-600 block border-b pb-1">Veli Bilgileri</strong>
                 <div className="p-3 neo-input rounded-xl border border-transparent dark:border-slate-800/40">
                   <strong className="block text-[11px] text-slate-700 dark:text-slate-300">Anne: {o.anne_isim || '-'}</strong>
                   <span className="text-slate-500">Tel: {o.anne_telefon || '-'}</span>
                 </div>
                 <div className="p-3 neo-input rounded-xl border border-transparent dark:border-slate-800/40">
                   <strong className="block text-[11px] text-slate-700 dark:text-slate-300">Baba: {o.baba_isim || '-'}</strong>
                   <span className="text-slate-500">Tel: {o.baba_telefon || '-'}</span>
                 </div>
                 {(o.diger_isim || o.diger_telefon || o.diger_yakinlik) && (
                   <div className="p-3 neo-input rounded-xl border border-purple-500/30">
                     <strong className="block text-[11px] text-slate-700 dark:text-slate-300">
                       {o.diger_yakinlik ? `${o.diger_yakinlik}: ` : 'Diğer: '}{o.diger_isim || '-'}
                     </strong>
                     <span className="text-slate-500">Tel: {o.diger_telefon || '-'}</span>
                   </div>
                 )}
               </div>

               <div className="space-y-2">
                 <strong className="text-emerald-600 block border-b pb-1">Kayıtlı Dersler</strong>
                 {o.siniflar && o.siniflar.length > 0 ? getSortedSiniflar(o.siniflar).map(s => {
                   const isSinifPasif = (s.durum || 'Aktif') === 'Pasif';
                   return (
                   <div key={s.id} className="flex justify-between items-center bg-slate-50 dark:bg-slate-800/50 p-2 rounded border">
                     <div className="flex items-center gap-1.5 flex-wrap">
                       <span className={`font-bold ${isSinifPasif ? 'text-slate-500 dark:text-slate-400' : ''}`}>{s.sinif_adi}</span>
                       {!isSinifPasif && s.burslu && (
                         <span className="px-1.5 py-0.5 rounded-full text-[9px] font-extrabold bg-violet-600 text-white inline-flex items-center gap-0.5">
                           <Award className="w-2.5 h-2.5" /> Burslu
                         </span>
                       )}
                     </div>
                     {isSinifPasif ? (
                       <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-slate-500 text-white shadow-sm">
                         Pasif
                       </span>
                     ) : (
                       <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold border-transparent ${Number(s.kalan_ders_hakki) < 0 ? 'bg-rose-600 hover:bg-rose-700 transition-colors text-white border-transparent shadow-sm' : 'bg-[#2eb82e] hover:bg-[#269926] transition-colors text-white border-transparent shadow-sm'}`}>
                         {s.kalan_ders_hakki} Hak
                       </span>
                     )}
                   </div>
                   );
                 }) : <span className="text-slate-400 italic">Ders kaydı yok</span>}
               </div>

               {/* İşlemler (Mobil) */}
               <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100 dark:border-slate-800/60">
                 <button onClick={() => handleEditOgrenci(o)} className="py-2 flex items-center justify-center bg-[#2eb82e] hover:bg-[#269926] transition-colors text-white border-transparent border-transparent rounded-full font-bold gap-1 transition">
                   <User className="w-3.5 h-3.5" /> Düzenle
                 </button>
                 <button onClick={() => handleEkDersEkle(o)} className="py-2 flex items-center justify-center -transparent rounded-full font-bold gap-1 transition bg-[#0284c7] hover:bg-[#026aa3] transition-colors text-white border-transparent shadow-sm">
                   <BookOpen className="w-3.5 h-3.5" /> Ders Ekle
                 </button>
                 <button onClick={() => handleToggleDurum(o.id, `${o.isim} ${o.soyisim}`, o.durum)} className={`${o.durum === 'Pasif' ? 'col-span-1' : 'col-span-2'} py-2 flex items-center justify-center bg-slate-100 dark:bg-slate-800/50 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700/50 rounded-full font-bold gap-1 transition`}>
                   {o.durum === 'Aktif' ? 'Pasife Al' : 'Aktifleştir'}
                 </button>
                 {o.durum === 'Pasif' && (
                   <button onClick={() => handleDeleteOgrenci(o.id, `${o.isim} ${o.soyisim}`)} className="col-span-1 py-2 flex items-center justify-center bg-rose-600 hover:bg-rose-700 text-white rounded-full font-bold gap-1 transition shadow-sm">
                     <Trash2 className="w-3.5 h-3.5" /> Sil
                   </button>
                 )}
               </div>
             </div>
           )}
        </div>
      );
    })
  )}
  </div>
 </div>

 {/* Modal: Yeni Öğrenci Ekle */}
 {showModal && (
 <div className="fixed inset-0 backdrop-blur-md z-50 flex items-center justify-center p-3 sm:p-4">
 <div className="neo-card rounded-2xl max-w-[92rem] w-full max-h-[92vh] flex flex-col -slate-200 overflow-hidden text-slate-800 dark:text-slate-100">
 {/* STICKY FIXED HEADER */}
 <div className="flex justify-between items-center border-b px-5 py-3.5 shrink-0">
 <h2 className="text-lg font-bold text-slate-800 dark:text-white flex items-center gap-2">
 <UserPlus className="w-5 h-5 text-emerald-600" />
 {isEditing ? "Öğrenciyi Düzenle" : "Yeni Öğrenci Ekle"}
 </h2>
 <button onClick={() => setShowModal(false)} className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 font-bold text-xl cursor-pointer">&times;</button>
 </div>

 {/* FORM WRAPPER (BODY SCROLLABLE + FOOTER SABİT) */}
 <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">
 <div className="p-5 overflow-y-auto flex-1">
 <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-start">
 {/* 1. KOLON: Öğrenci Temel Bilgileri + Adres */}
 <div className="space-y-3">
 <h3 className="text-xs font-bold uppercase tracking-wider border-b border-emerald-200 dark:border-emerald-800/50 pb-1.5 text-emerald-600 dark:text-emerald-400">
 {isEditing ? "1. Öğrenci Bilgilerini Güncelle" : "1. Öğrenci Temel Bilgileri"}
 </h3>
 <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
 <div>
 <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Adı *</label>
 <input type="text" name="isim" required value={formData.isim} onChange={handleInputChange} className="neo-input w-full px-3 py-1.5 rounded-full text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:border-[#2eb82e] outline-none" placeholder="Ahmet" />
 </div>
 <div>
 <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Soyadı *</label>
 <input type="text" name="soyisim" required value={formData.soyisim} onChange={handleInputChange} className="neo-input w-full px-3 py-1.5 rounded-full text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:border-[#2eb82e] outline-none" placeholder="Yılmaz" />
 </div>
 <div>
 <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Öğrenci TC Kimlik No</label>
 <input type="text" name="tc" value={formData.tc} onChange={handleInputChange} maxLength="11" className="neo-input w-full px-3 py-1.5 rounded-full text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:border-[#2eb82e] outline-none" placeholder="11122233344" />
 </div>
 <div>
 <CustomDatePicker
 label="Doğum Tarihi"
 value={formData.dogum_tarihi}
 onChange={(val) => setFormData(prev => ({ ...prev, dogum_tarihi: val }))}
 placeholder="Tarih Seçin"
 align="right"
 />
 </div>
 <div>
 <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Telefon</label>
 <input type="text" name="telefon" value={formData.telefon} onChange={handleInputChange} className="neo-input w-full px-3 py-1.5 rounded-full text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:border-[#2eb82e] outline-none" placeholder="05551112233" />
 </div>
 <div>
 <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">E-Posta</label>
 <input type="text" name="eposta" value={formData.eposta} onChange={handleInputChange} className="neo-input w-full px-3 py-1.5 rounded-full text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:border-[#2eb82e] outline-none" placeholder="ahmet@gmail.com" />
 </div>
 <div>
 <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Öğrenci Mesleği (Yetişkin ise)</label>
 <input type="text" name="meslek" value={formData.meslek || ''} onChange={handleInputChange} className="neo-input w-full px-3 py-1.5 rounded-full text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:border-[#2eb82e] outline-none" placeholder="Örn: Mimar, Üniversite Öğr..." />
 </div>
 <div>
 <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Branş / Sınıf Seçin</label>
 <SearchableSelect
 value={formData.sinif_adi}
 onChange={(val) => handleInputChange({ target: { name: 'sinif_adi', value: val } })}
 options={siniflar.map(s => ({ value: s.sinif_adi, label: `${s.sinif_adi} (Kapasite: ${s.kapasite})` }))}
 placeholder="-- Mevcut Sınıflardan Seçiniz --"
 searchPlaceholder="Sınıf ara..."
 />
 </div>
 <div className="sm:col-span-2">
 <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Açık Adres</label>
 <textarea name="adres" rows="2" value={formData.adres} onChange={handleInputChange} className="w-full px-3.5 py-2 rounded-2xl text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:border-[#2eb82e] outline-none resize-none neo-input" placeholder="Öğrenci açık adresi..."></textarea>
 </div>
 </div>
 </div>

 {/* 2. KOLON: 2. Anne & 3. Baba Veli Bilgileri */}
 <div className="space-y-3">
 {/* 2. Anne Bilgileri */}
 <div className="text-xs font-bold text-[#0284c7] uppercase tracking-wider border-b border-sky-200 dark:border-sky-900/50 pb-1.5">
 2. Anne Veli Bilgileri
 </div>
 <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
 <div>
 <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Anne Adı Soyadı</label>
 <input type="text" name="anne_isim" value={formData.anne_isim} onChange={handleInputChange} className="neo-input w-full px-3 py-1.5 rounded-full text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:border-[#2eb82e] outline-none" placeholder="Ayşe Yılmaz" />
 </div>
 <div>
 <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Anne Mesleği</label>
 <input type="text" name="anne_meslek" value={formData.anne_meslek} onChange={handleInputChange} className="neo-input w-full px-3 py-1.5 rounded-full text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:border-[#2eb82e] outline-none" placeholder="Örn: Öğretmen" />
 </div>
 <div>
 <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Anne TC Kimlik No</label>
 <input type="text" name="anne_tc" value={formData.anne_tc} onChange={handleInputChange} maxLength="11" className="neo-input w-full px-3 py-1.5 rounded-full text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:border-[#2eb82e] outline-none" placeholder="11122233355" />
 </div>
 <div>
 <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Anne Telefon</label>
 <input type="text" name="anne_telefon" value={formData.anne_telefon} onChange={handleInputChange} className="neo-input w-full px-3 py-1.5 rounded-full text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:border-[#2eb82e] outline-none" placeholder="05552223344" />
 </div>
 <div className="sm:col-span-2">
 <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Anne E-Posta</label>
 <input type="text" name="anne_eposta" value={formData.anne_eposta} onChange={handleInputChange} className="neo-input w-full px-3 py-1.5 rounded-full text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:border-[#2eb82e] outline-none" placeholder="anne@gmail.com" />
 </div>
 </div>

 {/* 3. Baba Bilgileri */}
 <div className="text-xs font-bold text-[#0284c7] uppercase tracking-wider border-b border-sky-200 dark:border-sky-900/50 pb-1.5 pt-1">
 3. Baba Veli Bilgileri
 </div>
 <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
 <div>
 <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Baba Adı Soyadı</label>
 <input type="text" name="baba_isim" value={formData.baba_isim} onChange={handleInputChange} className="neo-input w-full px-3 py-1.5 rounded-full text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:border-[#2eb82e] outline-none" placeholder="Mehmet Yılmaz" />
 </div>
 <div>
 <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Baba Mesleği</label>
 <input type="text" name="baba_meslek" value={formData.baba_meslek} onChange={handleInputChange} className="neo-input w-full px-3 py-1.5 rounded-full text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:border-[#2eb82e] outline-none" placeholder="Örn: Mühendis" />
 </div>
 <div>
 <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Baba TC Kimlik No</label>
 <input type="text" name="baba_tc" value={formData.baba_tc} onChange={handleInputChange} maxLength="11" className="neo-input w-full px-3 py-1.5 rounded-full text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:border-[#2eb82e] outline-none" placeholder="11122233366" />
 </div>
 <div>
 <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Baba Telefon</label>
 <input type="text" name="baba_telefon" value={formData.baba_telefon} onChange={handleInputChange} className="neo-input w-full px-3 py-1.5 rounded-full text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:border-[#2eb82e] outline-none" placeholder="05553334455" />
 </div>
 <div className="sm:col-span-2">
 <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Baba E-Posta</label>
 <input type="text" name="baba_eposta" value={formData.baba_eposta} onChange={handleInputChange} className="neo-input w-full px-3 py-1.5 rounded-full text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:border-[#2eb82e] outline-none" placeholder="baba@gmail.com" />
 </div>
 </div>
 </div>

 {/* 3. KOLON: 4. Birincil Veli, Diğer İletişim Kişisi & Kayıt Notu */}
 <div className="space-y-3">
 <div className="text-xs font-bold text-purple-500 uppercase tracking-wider border-b border-purple-200 dark:border-purple-900/50 pb-1.5">
 4. İletişim Tercihi & Notlar
 </div>

 {/* İletişim Kurulacak Kişi / Birincil Veli */}
 <div className="p-3 neo-card rounded-2xl bg-white/50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-700/50 space-y-2.5">
 <h3 className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
 <MessageCircle className="w-3.5 h-3.5 text-[#2eb82e]" />
 İletişim Kurulacak Kişi (Birincil Veli)
 </h3>
 <div className="grid grid-cols-4 bg-slate-100/80 dark:bg-slate-900/40 p-1 rounded-2xl gap-0.5">
 {['Kendisi', 'Anne', 'Baba', 'Diğer'].map(option => (
 <button
 key={option}
 type="button"
 onClick={() => handleInputChange({ target: { name: 'birincil_veli', value: option } })}
 className={`px-2 py-1.5 rounded-xl text-xs font-bold transition-all duration-200 cursor-pointer ${
 formData.birincil_veli === option 
 ? 'bg-white dark:bg-slate-800 text-[#2eb82e] shadow-sm ring-1 ring-slate-200/50 dark:ring-slate-700/50' 
 : 'text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200 hover:bg-slate-200/50 dark:hover:bg-slate-800/30'
 }`}
 >
 {option}
 </button>
 ))}
 </div>

 {(formData.birincil_veli === 'Diğer' || formData.diger_isim || formData.diger_telefon) && (
 <div className="pt-2.5 border-t border-slate-200/70 dark:border-slate-700/60 space-y-2">
 <div className="text-[11px] font-bold text-purple-500 uppercase tracking-wider">
 Diğer İletişim Kişisi Bilgileri
 </div>
 <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
 <div>
 <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Adı Soyadı</label>
 <input type="text" name="diger_isim" value={formData.diger_isim || ''} onChange={handleInputChange} className="neo-input w-full px-3 py-1.5 rounded-full text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:border-[#2eb82e] outline-none" placeholder="Örn: Zeynep Kaya" />
 </div>
 <div>
 <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Yakınlık Derecesi</label>
 <input type="text" name="diger_yakinlik" value={formData.diger_yakinlik || ''} onChange={handleInputChange} className="neo-input w-full px-3 py-1.5 rounded-full text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:border-[#2eb82e] outline-none" placeholder="Örn: Anneanne, Teyze" />
 </div>
 <div>
 <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Telefon</label>
 <input type="text" name="diger_telefon" value={formData.diger_telefon || ''} onChange={handleInputChange} className="neo-input w-full px-3 py-1.5 rounded-full text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:border-[#2eb82e] outline-none" placeholder="05554445566" />
 </div>
 <div>
 <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Meslek</label>
 <input type="text" name="diger_meslek" value={formData.diger_meslek || ''} onChange={handleInputChange} className="neo-input w-full px-3 py-1.5 rounded-full text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:border-[#2eb82e] outline-none" placeholder="Opsiyonel" />
 </div>
 <div>
 <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">TC Kimlik No</label>
 <input type="text" name="diger_tc" value={formData.diger_tc || ''} onChange={handleInputChange} maxLength="11" className="neo-input w-full px-3 py-1.5 rounded-full text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:border-[#2eb82e] outline-none" placeholder="Opsiyonel" />
 </div>
 <div>
 <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">E-Posta</label>
 <input type="text" name="diger_eposta" value={formData.diger_eposta || ''} onChange={handleInputChange} className="neo-input w-full px-3 py-1.5 rounded-full text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:border-[#2eb82e] outline-none" placeholder="Opsiyonel" />
 </div>
 </div>
 </div>
 )}
 </div>

 {/* Kayıt Notu */}
 <div>
 <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1 flex items-center gap-1.5">
 <FileText className="w-3.5 h-3.5 text-amber-500" />
 <span>Kayıt Notu</span>
 </label>
 <textarea name="notlar" rows="3" value={formData.notlar || ''} onChange={handleInputChange} className="w-full px-3.5 py-2 rounded-2xl text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:border-[#2eb82e] outline-none resize-none neo-input" placeholder="Örn: Hafta sonu müsait, sağlık notu, özel durum vb..."></textarea>
 </div>
 </div>
 </div>
 </div>

 {/* STICKY FIXED FOOTER */}
 <div className="flex justify-end gap-3 border-t px-5 py-3 shrink-0">
 <button type="button" onClick={() => setShowModal(false)} className="px-4 py-2 hover: dark:hover: text-slate-800 dark:text-slate-200 font-semibold text-sm rounded-full cursor-pointer">İptal</button>
 <button type="submit" className="px-5 py-2 text-white font-bold text-sm rounded-full -emerald-900/30 cursor-pointer neo-button-primary">Kaydet</button>
 </div>
 </form>
 </div>
 </div>
 )}

 {/* Modal: Ders Hakkı Tanımla */}
 {showEkDersModal && selectedOgrenci && (
 <div className="fixed inset-0 backdrop-blur-md z-50 flex items-center justify-center p-4">
 <div className="neo-card rounded-2xl max-w-md w-full p-6 -slate-200 space-y-4 text-slate-800 dark:text-slate-100">
 <div className="flex justify-between items-center border-b pb-3">
 <h3 className="text-base font-bold text-slate-800 dark:text-slate-100">
 <span>Ders Hakkı Tanımla: {selectedOgrenci.isim} {selectedOgrenci.soyisim}</span>
 </h3>
 <button onClick={() => setShowEkDersModal(false)} className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 text-lg font-bold cursor-pointer">&times;</button>
 </div>

 <form onSubmit={handleEkDersSubmit} className="space-y-3">
 <div>
 <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Eklenecek Sınıf / Branş Seçin *</label>
 <SearchableSelect
 value={ekDersData.sinif_adi}
 onChange={(val) => setEkDersData({ ...ekDersData, sinif_adi: val })}
 options={siniflar.map(s => ({ value: s.sinif_adi, label: s.sinif_adi }))}
 placeholder="-- Sınıf Seçiniz --"
 searchPlaceholder="Sınıf ara..."
 />
 </div>

 <div>
 <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Ders Hakkı Sayısı</label>
 <input type="number" value={ekDersData.kalan_ders_hakki} onChange={(e) => setEkDersData({ ...ekDersData, kalan_ders_hakki: e.target.value })} className="w-full px-3 py-2 rounded-full text-sm text-slate-900 dark:text-slate-100 focus:border-[#2eb82e] outline-none neo-input" />
 </div>
 <div className="flex justify-end gap-2 border-t pt-3">
 <button type="button" onClick={() => setShowEkDersModal(false)} className="px-3 py-1.5 text-slate-700 dark:text-slate-200 text-xs font-semibold rounded-full cursor-pointer">İptal</button>
 <button type="submit" className="px-4 py-1.5 text-white text-xs font-bold rounded-full cursor-pointer neo-button-primary">Ders Hakkını Kaydet</button>
 </div>
 </form>
 </div>
 </div>
 )}

 {/* Toast Notification */}
 {toastMessage && (
 <div
 className={`fixed bottom-6 right-6 z-50 px-5 py-3.5 rounded-2xl border backdrop-blur-md transition-all duration-300 flex items-center gap-3 text-sm font-semibold animate-scale-in ${
 toastMessage.type === 'error'
 ? 'bg-rose-950/90 text-rose-200 border-rose-700/60 -rose-950/40'
 : 'bg-emerald-950/90 text-emerald-200 border-emerald-700/60 -emerald-950/40'
 }`}
 >
 <Sparkles className="w-5 h-5 text-[#2eb82e]" />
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
};

export default Kayit;
