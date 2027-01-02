import React, { useState, useEffect, useRef } from 'react';
import { ClipboardCheck, CheckCircle2, XCircle, AlertCircle, Users, BookOpen, 
 Calendar, Clock, Plus, Trash2, Save, FileText, X, Sparkles, User,
 History, ChevronDown, ChevronUp, Filter, RefreshCw, CalendarPlus, Maximize2, Minimize2, MessageCircle, Check, AlertTriangle, Edit, Award } from 'lucide-react';
import { 
 getSiniflar, getSiniflarBasic, getSinifOgrencileri, getDersProgrami, 
 createDersProgrami, updateDersProgrami, deleteDersProgrami, getYoklama, saveYoklamaToplu,
 deleteYoklamaOturum, getDerslikler, getOgretmenler
} from '../services/api';
import CustomDatePicker from '../components/CustomDatePicker';
import HaftalikDersCizelgesi from '../components/HaftalikDersCizelgesi';
import ConfirmModal from '../components/ConfirmModal';
import SearchableSelect from '../components/SearchableSelect';
import TimePicker from '../components/TimePicker';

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

const Yoklama = () => {
  const [teachersList, setTeachersList] = useState([]);
  const fetchTeachers = async () => {
    try {
      const res = await getOgretmenler();
      setTeachersList(res.data || []);
    } catch (err) {
      console.error('Öğretmenler yüklenirken hata:', err);
    }
  };

  const getRegisteredTeachers = () => {
    return teachersList.map(t => ({ isim: t.isim, soyisim: '' }));
  };

 const [siniflar, setSiniflar] = useState([]);
 const [selectedSinifId, setSelectedSinifId] = useState('');
 const [isTelafiWarningOpen, setIsTelafiWarningOpen] = useState(false);
 const [selectedDate, setSelectedDate] = useState(() => new Date().toISOString().split('T')[0]);
 const [sinifOgrencileri, setSinifOgrencileri] = useState([]);
 
 // State for student attendance: { [ogrenciId]: 'Geldi' | 'Gelmedi' | 'Mazeret' }
 const [attendanceState, setAttendanceState] = useState({});
 // State for mazeret explanations: { [ogrenciId]: string }
 const [attendanceNotes, setAttendanceNotes] = useState({});

 const [dersProgrami, setDersProgrami] = useState([]);
 const [loadingOgrenciler, setLoadingOgrenciler] = useState(false);
 const [savingAttendance, setSavingAttendance] = useState(false);
 const [successMessage, setSuccessMessage] = useState('');
 const [dersliklerList, setDersliklerList] = useState([]);

 // Genişletilmiş Gün State'i
 const [expandedGun, setExpandedGun] = useState(null);

 // Toast Notification State
 const [toastMessage, setToastMessage] = useState(null);

 const showToast = (message, type = 'success') => {
 setToastMessage({ message, type });
 setTimeout(() => {
 setToastMessage(null);
 }, 4000);
 };

 // Yoklama geçmişi state'leri
 const [yoklamaGecmisi, setYoklamaGecmisi] = useState([]);
 const [loadingGecmis, setLoadingGecmis] = useState(false);
 const [gecmisSinifFilter, setGecmisSinifFilter] = useState('');
 const [gecmisTipFilter, setGecmisTipFilter] = useState('tumu'); // 'tumu' | 'Grup' | 'Özel'
 const [gecmisSearchTerm, setGecmisSearchTerm] = useState('');
 const [expandedOturumlar, setExpandedOturumlar] = useState({});
 const [expandAll, setExpandAll] = useState(false);
 const historySectionRef = useRef(null);

 const formatOzelDersLabel = (ogrenciIsimleri, kategori, fallbackSinifAdi) => {
   const uniqueNames = Array.from(new Set((ogrenciIsimleri || []).map(n => (n || '').trim()).filter(Boolean)));
   if (uniqueNames.length === 0) return fallbackSinifAdi;
   const isimStr = uniqueNames.join(', ');
   const katLabel = (kategori || '').trim();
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

 const getSinifDisplayName = (sinifObj) => {
   if (!sinifObj) return '';
   if (sinifObj.ders_tipi === 'Özel') {
     return sinifObj.gorunen_ad || formatOzelDersLabel(sinifObj.ogrenci_isimleri, sinifObj.kategori, sinifObj.sinif_adi);
   }
   return sinifObj.sinif_adi;
 };

 // Ders ekleme / düzenleme modalı state
 const [showAddModal, setShowAddModal] = useState(false);
 const [isEditScheduleMode, setIsEditScheduleMode] = useState(false);
 const [editingDersId, setEditingDersId] = useState(null);
 const [newDersForm, setNewDersForm] = useState({
 sinif_id: '',
 gun: 'Pazartesi',
 baslangic_saati: '10:00',
 ders_suresi: '60',
 ders_adi: '',
 ogretmen_adi: '',
 derslik_id: '',
 renk: 'amber'
 });

 const calculateDurationMinutes = (startTime, endTime) => {
   if (!startTime || !endTime) return '60';
   try {
     const [sh, sm] = startTime.substring(0, 5).split(':').map(Number);
     const [eh, em] = endTime.substring(0, 5).split(':').map(Number);
     const diff = (eh * 60 + em) - (sh * 60 + sm);
     const validDurations = [30, 40, 45, 50, 60, 90, 120];
     if (validDurations.includes(diff)) return String(diff);
     return diff > 0 ? String(diff) : '60';
   } catch {
     return '60';
   }
 };

 const handleOpenEditDersModal = (ders) => {
   setEditingDersId(ders.id);
   setNewDersForm({
     sinif_id: ders.sinif_id || '',
     gun: ders.gun || 'Pazartesi',
     baslangic_saati: (ders.baslangic_saati || '10:00').substring(0, 5),
     ders_suresi: calculateDurationMinutes(ders.baslangic_saati, ders.bitis_saati),
     ders_adi: ders.ders_adi || '',
     ogretmen_adi: ders.ogretmen_adi || '',
     derslik_id: ders.derslik_id || '',
     renk: ders.renk || 'amber'
   });
   setShowAddModal(true);
 };

 const calculateEndTime = (startTime, durationMinutes) => {
    if (!startTime) return '00:00';
    const [hours, minutes] = startTime.split(':').map(Number);
    const date = new Date();
    date.setHours(hours, minutes + Number(durationMinutes), 0, 0);
    return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
  };

  const handleSinifChangeForNewDers = (val) => {
    let defaultTeacher = newDersForm.ogretmen_adi;
    let defaultDerslik = newDersForm.derslik_id;
    if (val) {
      const selectedSinifObj = siniflar.find(s => s.id && s.id.toString() === val.toString());
      const classSchedules = dersProgrami.filter(dp => dp.sinif_id && dp.sinif_id.toString() === val.toString());
      if (selectedSinifObj?.ogretmen_adi) {
        defaultTeacher = selectedSinifObj.ogretmen_adi;
      } else if (classSchedules.length > 0 && classSchedules[0].ogretmen_adi) {
        defaultTeacher = classSchedules[0].ogretmen_adi;
      }
      if (!defaultDerslik) {
        const distinctRooms = Array.from(new Set(classSchedules.map(dp => dp.derslik_id).filter(Boolean)));
        if (distinctRooms.length === 1) {
          defaultDerslik = distinctRooms[0];
        } else if (distinctRooms.length === 0 && selectedSinifObj?.derslik_id) {
          defaultDerslik = selectedSinifObj.derslik_id;
        }
      }
    }
    setNewDersForm(prev => ({ ...prev, sinif_id: val, ogretmen_adi: defaultTeacher, derslik_id: defaultDerslik }));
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

 // Telafi Dersi Modalı State
 const [showTelafiModal, setShowTelafiModal] = useState(false);
 const [telafiForm, setTelafiForm] = useState({
 sinif_id: '',
 asil_tarih: new Date().toISOString().split('T')[0],
 telafi_tarihi: new Date().toISOString().split('T')[0],
 aciklama: ''
 });

 const handleOpenTelafiModal = () => {
 const curDate = selectedDate || new Date().toISOString().split('T')[0];
 setTelafiForm({
 sinif_id: selectedSinifId || (siniflar[0] ? siniflar[0].id.toString() : ''),
 asil_tarih: curDate,
 telafi_tarihi: curDate,
 aciklama: 'İptal Edilen Ders Telafisi'
 });
 setShowTelafiModal(true);
 };

 const handleCreateTelafiSubmit = async (e) => {
 e.preventDefault();
 if (!telafiForm.sinif_id) {
 showToast('Lütfen bir sınıf seçiniz.', 'error');
 return;
 }

 try {
 setSavingAttendance(true);
 const res = await getSinifOgrencileri(telafiForm.sinif_id);
 const ogrencilerList = res.data?.ogrenciler || (Array.isArray(res.data) ? res.data : []);

 if (!Array.isArray(ogrencilerList) || ogrencilerList.length === 0) {
 showToast('Seçilen sınıfta kayıtlı aktif öğrenci bulunmuyor.', 'error');
 setSavingAttendance(false);
 return;
 }

 const noteSuffix = telafiForm.aciklama.trim() ? `: ${telafiForm.aciklama.trim()}` : '';
 const fullNote = `[TELAFİ DERSİ | Telafi Tarihi: ${telafiForm.telafi_tarihi}]${noteSuffix}`;

 const yoklamalarPayload = ogrencilerList.map(o => ({
 ogrenci_id: o.ogrenci_id || o.id,
 durum: 'Geldi',
 aciklama: fullNote
 }));

 await saveYoklamaToplu({
 sinif_id: parseInt(telafiForm.sinif_id),
 tarih: telafiForm.asil_tarih,
 yoklamalar: yoklamalarPayload
 });

 setShowTelafiModal(false);
 setSuccessMessage('Telafi dersi başarıyla kaydedildi!');

 await loadYoklamaGecmisi();
 const newKey = `${telafiForm.sinif_id}_${telafiForm.asil_tarih}`;
 setExpandedOturumlar(prev => ({ ...prev, [newKey]: true }));

 setTimeout(() => setSuccessMessage(''), 4000);
 } catch (err) {
 const detail = err.response?.data?.detail || err.message;
 showToast(`Telafi dersi oluşturulamadı: ${detail}`, 'error');
 } finally {
 setSavingAttendance(false);
 }
 };

 const handleUpdateHistoryStudentStatus = async (oturum, targetItem, newDurum) => {
 try {
 const updatedYoklamalar = oturum.items.map(item => ({
 ogrenci_id: item.ogrenci_id,
 durum: item.ogrenci_id === targetItem.ogrenci_id ? newDurum : item.durum,
 aciklama: item.ogrenci_id === targetItem.ogrenci_id ? (item.aciklama || null) : item.aciklama
 }));

 await saveYoklamaToplu({
 sinif_id: oturum.sinif_id,
 tarih: oturum.tarihStr,
 yoklamalar: updatedYoklamalar
 });

 setSuccessMessage(`Yoklama durumu "${newDurum}" olarak güncellendi.`);
 await loadYoklamaGecmisi();
 if (selectedSinifId && selectedDate && Number(selectedSinifId) === Number(oturum.sinif_id)) {
   loadAttendanceData(selectedSinifId, selectedDate);
 }

 setTimeout(() => setSuccessMessage(''), 3000);
 } catch (err) {
 console.error('Yoklama kaydı güncelleme hatası:', err);
 showToast('Yoklama güncellenemedi.', 'error');
 }
 };

 const handleUpdateTelafiDate = async (oturum, newTelafiDate) => {
 try {
 setSavingAttendance(true);
 const updatedYoklamalar = oturum.items.map(item => {
 let currentNote = item.aciklama || '';
 let newNote = '';

 if (currentNote.includes('Telafi Tarihi:')) {
 newNote = currentNote.replace(/Telafi Tarihi:\s*[0-9]{4}-[0-9]{2}-[0-9]{2}/i, `Telafi Tarihi: ${newTelafiDate}`);
 } else if (currentNote.includes('TELAFİ DERSİ')) {
 newNote = currentNote.replace('[TELAFİ DERSİ]', `[TELAFİ DERSİ | Telafi Tarihi: ${newTelafiDate}]`);
 } else {
 newNote = `[TELAFİ DERSİ | Telafi Tarihi: ${newTelafiDate}] ${currentNote}`.trim();
 }

 return {
 ogrenci_id: item.ogrenci_id,
 durum: item.durum,
 aciklama: newNote
 };
 });

 await saveYoklamaToplu({
 sinif_id: oturum.sinif_id,
 tarih: oturum.tarihStr,
 yoklamalar: updatedYoklamalar
 });

 setSuccessMessage('Telafi tarihi başarıyla güncellendi!');
 await loadYoklamaGecmisi();

 setTimeout(() => setSuccessMessage(''), 3000);
 } catch (err) {
 console.error('Telafi tarihi güncelleme hatası:', err);
 showToast('Telafi tarihi güncellenemedi.', 'error');
 } finally {
 setSavingAttendance(false);
 }
 };

 useEffect(() => {
 fetchInitialData();
 loadYoklamaGecmisi();
 fetchTeachers();
 }, []);

 useEffect(() => {
 if (selectedSinifId && selectedDate) {
 loadAttendanceData(selectedSinifId, selectedDate);
 }
 }, [selectedSinifId, selectedDate]);

 useEffect(() => {
 loadYoklamaGecmisi();
 }, [gecmisSinifFilter]);

 const fetchInitialData = async () => {
 try {
 const [sinifRes, progRes, derslikRes] = await Promise.all([
 getSiniflar(),
 getDersProgrami(),
 getDerslikler()
 ]);

 const sinifList = sinifRes.data || [];
 setSiniflar(sinifList);
 setDersProgrami(progRes.data || []);
 setDersliklerList(derslikRes.data || []);

 if (sinifList.length > 0 && !selectedSinifId) {
 setSelectedSinifId(sinifList[0].id.toString());
 }
 } catch (err) {
 console.error('İlk veriler yüklenirken hata:', err);
 }
 };

 const loadAttendanceData = async (sinifId, dateStr) => {
 try {
 setLoadingOgrenciler(true);
 const [ogrencilerRes, yoklamaRes] = await Promise.all([
 getSinifOgrencileri(sinifId),
 getYoklama(sinifId, dateStr)
 ]);

 const ogrencilerList = ogrencilerRes.data?.ogrenciler || (Array.isArray(ogrencilerRes.data) ? ogrencilerRes.data : []);
 setSinifOgrencileri(ogrencilerList);

 const existingYoklamalar = yoklamaRes.data || [];
 const initialState = {};
 const initialNotes = {};

 ogrencilerList.forEach(o => {
 const found = existingYoklamalar.find(y => y.ogrenci_id === o.ogrenci_id);
 if (found) {
 initialState[o.ogrenci_id] = found.durum;
 initialNotes[o.ogrenci_id] = found.aciklama || '';
 } else {
 initialState[o.ogrenci_id] = 'Geldi';
 initialNotes[o.ogrenci_id] = '';
 }
 });

 setAttendanceState(initialState);
 setAttendanceNotes(initialNotes);
 } catch (err) {
 console.error('Yoklama verileri yüklenemedi:', err);
 } finally {
 setLoadingOgrenciler(false);
 }
 };

 const loadYoklamaGecmisi = async (silent = false) => {
 try {
 if (!silent && yoklamaGecmisi.length === 0) setLoadingGecmis(true);
 const res = await getYoklama(gecmisSinifFilter || null, null);
 setYoklamaGecmisi(res.data || []);
 } catch (err) {
 console.error('Yoklama geçmişi yüklenemedi:', err);
 } finally {
 setLoadingGecmis(false);
 }
 };

 const markAttendance = (ogrenciId, status) => {
 setAttendanceState(prev => ({
 ...prev,
 [ogrenciId]: status
 }));
 };

 const handleNoteChange = (ogrenciId, noteText) => {
 setAttendanceNotes(prev => ({
 ...prev,
 [ogrenciId]: noteText
 }));
 };

 const handleSaveAttendance = async () => {
 if (!selectedSinifId || sinifOgrencileri.length === 0) return;

 try {
 setSavingAttendance(true);
 const yoklamalarPayload = sinifOgrencileri.map(o => ({
 ogrenci_id: o.ogrenci_id,
 durum: attendanceState[o.ogrenci_id] || 'Geldi',
 aciklama: attendanceNotes[o.ogrenci_id] || null
 }));

 await saveYoklamaToplu({
 sinif_id: parseInt(selectedSinifId),
 tarih: selectedDate,
 yoklamalar: yoklamalarPayload
 });

 const selectedSinif = siniflar.find(s => s.id.toString() === selectedSinifId.toString());
 const sinifAdi = selectedSinif ? getSinifDisplayName(selectedSinif) : 'Sınıf';
 setSuccessMessage(`"${sinifAdi}" için ${selectedDate} tarihli yoklama kaydı başarıyla tamamlandı!`);

 fetchInitialData();
 await loadAttendanceData(selectedSinifId, selectedDate);
 await loadYoklamaGecmisi();

 setTimeout(() => {
 if (historySectionRef.current) {
 historySectionRef.current.scrollIntoView({ behavior: 'smooth' });
 }
 }, 300);

 setTimeout(() => {
 setSuccessMessage('');
 }, 5000);
 } catch (err) {
 console.error('Yoklama kaydetme hatası:', err);
 showToast('Yoklama kaydedilirken bir hata oluştu.', 'error');
 } finally {
 setSavingAttendance(false);
 }
 };

 const handleAddDersSubmit = async (e) => {
 e.preventDefault();
 if (!newDersForm.sinif_id) {
 showToast('Lütfen bir sınıf seçiniz.', 'error');
 return;
 }

 const payload = {
  ...newDersForm,
  bitis_saati: calculateEndTime(newDersForm.baslangic_saati, newDersForm.ders_suresi),
  sinif_id: parseInt(newDersForm.sinif_id),
  derslik_id: newDersForm.derslik_id ? parseInt(newDersForm.derslik_id) : null
 };

 const selectedSinifObj = siniflar.find(s => Number(s.id) === Number(payload.sinif_id));
 const selectedDerslikObj = dersliklerList.find(d => Number(d.id) === Number(payload.derslik_id));
 const targetEditId = editingDersId;

 setNewDersForm({
 sinif_id: '',
 gun: 'Pazartesi',
 baslangic_saati: '10:00',
 ders_suresi: '60',
 ders_adi: '',
 ogretmen_adi: '',
 derslik_id: '',
 renk: 'amber'
 });
 setEditingDersId(null);
 setIsEditScheduleMode(false);
 setShowAddModal(false);

 try {
  if (targetEditId) {
    // 0ms Optimistic Update
    setDersProgrami(prev => prev.map(dp => dp.id === targetEditId ? {
      ...dp,
      ...payload,
      ders_adi: payload.ders_adi || (selectedSinifObj ? selectedSinifObj.sinif_adi : dp.ders_adi),
      sinif_adi: selectedSinifObj ? selectedSinifObj.sinif_adi : dp.sinif_adi,
      derslik_adi: selectedDerslikObj ? selectedDerslikObj.ad : null,
      ders_tipi: selectedSinifObj ? (selectedSinifObj.ders_tipi || 'Grup') : dp.ders_tipi,
      kategori: selectedSinifObj ? selectedSinifObj.kategori : dp.kategori,
      ogrenci_isimleri: selectedSinifObj ? (selectedSinifObj.ogrenci_isimleri || []) : dp.ogrenci_isimleri,
      gorunen_ad: selectedSinifObj ? (selectedSinifObj.gorunen_ad || selectedSinifObj.sinif_adi) : dp.gorunen_ad
    } : dp));
    showToast('Ders programı başarıyla güncellendi!');
    const res = await updateDersProgrami(targetEditId, payload);
    if (res?.data) {
      setDersProgrami(prev => prev.map(dp => dp.id === targetEditId ? res.data : dp));
    }
  } else {
    const res = await createDersProgrami(payload);
    if (res?.data) {
      setDersProgrami(prev => [...prev, res.data]);
    } else {
      fetchInitialData();
    }
    showToast('Haftalık ders programına yeni ders başarıyla eklendi!');
  }
 } catch (err) {
  console.error('Ders kaydetme hatası:', err);
  showToast(err.response?.data?.detail || 'Ders programı kaydedilemedi.', 'error');
  fetchInitialData();
 }
 };

 const handleDeleteDers = (e, id) => {
 e.stopPropagation();
 openConfirm({
 title: 'Ders Programı Silme Onayı',
 message: 'Bu dersi haftalık programdan silmek istediğinize emin misiniz?',
 type: 'danger',
 confirmText: 'Dersi Sil',
 onConfirm: async () => {
 const prevProg = dersProgrami;
 setDersProgrami(prev => prev.filter(d => d.id !== id));
 try {
 await deleteDersProgrami(id);
 } catch (err) {
 setDersProgrami(prevProg);
 console.error('Ders silinemedi:', err);
 }
 }
 });
 };

 const handleDeleteOturum = (sinifId, tarihStr, sinifAdi) => {
 openConfirm({
 title: 'Yoklama Oturumu Silme Onayı',
 message: `"${sinifAdi}" sınıfının ${tarihStr} tarihli yoklama kaydını tamamen silmek istediğinize emin misiniz?`,
 type: 'danger',
 confirmText: 'Yoklamayı Sil',
 onConfirm: async () => {
 try {
 await deleteYoklamaOturum(sinifId, tarihStr);
 showToast(`"${sinifAdi}" sınıfının ${tarihStr} tarihli yoklama kaydı başarıyla silindi.`);
 loadYoklamaGecmisi();
 } catch (err) {
 console.error('Yoklama silme hatası:', err);
 showToast('Yoklama kaydı silinemedi.', 'error');
 }
 }
 });
 };

 const handleProgramCardClick = (ders) => {
 setSelectedSinifId(ders.sinif_id.toString());
 };

 const getStyleForRenk = (renkVal) => {
 const found = RENK_OPTIONS.find(r => r.value === renkVal);
 return found ? found.bg : RENK_OPTIONS[0].bg;
 };

 const toggleOturumExpand = (key) => {
 setExpandedOturumlar(prev => ({
 ...prev,
 [key]: !prev[key]
 }));
 };

 const toggleExpandAll = () => {
 const nextState = !expandAll;
 setExpandAll(nextState);
 const newExpanded = {};
 filteredOturumlar.forEach(oturum => {
 newExpanded[oturum.key] = nextState;
 });
 setExpandedOturumlar(newExpanded);
 };

 // Group history items by session
 const getGroupedOturumlar = () => {
 const groups = {};
 yoklamaGecmisi.forEach(item => {
 const datePart = item.tarih ? item.tarih.split('T')[0] : 'Bilinmeyen Tarih';
 const key = `${item.sinif_id}_${datePart}`;
 if (!groups[key]) {
 const matchingSinif = siniflar.find(s => Number(s.id) === Number(item.sinif_id));
 const dersTipi = item.ders_tipi || matchingSinif?.ders_tipi || 'Grup';
 const kategori = item.kategori || matchingSinif?.kategori || null;
 groups[key] = {
 key,
 sinif_id: item.sinif_id,
 sinif_adi: item.sinif_adi || `Sınıf #${item.sinif_id}`,
 ders_tipi: dersTipi,
 kategori,
 tarihStr: datePart,
 items: []
 };
 }
 groups[key].items.push(item);
 });

 return Object.values(groups).map(g => {
 const geldi = g.items.filter(i => i.durum === 'Geldi').length;
 const gelmedi = g.items.filter(i => i.durum === 'Gelmedi').length;
 const mazeret = g.items.filter(i => i.durum === 'Mazeretli' || i.durum === 'Mazeret').length;
 const sessionStudentNames = g.items.map(i => i.ogrenci_adi).filter(Boolean);
 const displaySinifAdi = g.ders_tipi === 'Özel'
   ? formatOzelDersLabel(sessionStudentNames, g.kategori, g.sinif_adi)
   : g.sinif_adi;
 
 let displayDate = g.tarihStr;
 try {
 const [dY, dM, dD] = g.tarihStr.split('-');
 if (dY && dM && dD) {
 const dt = new Date(parseInt(dY), parseInt(dM) - 1, parseInt(dD));
 displayDate = dt.toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric', weekday: 'long' });
 }
 } catch (e) {}

 return {
 ...g,
 displaySinifAdi,
 displayDate,
 geldiCount: geldi,
 gelmediCount: gelmedi,
 mazeretCount: mazeret,
 totalCount: g.items.length
 };
 });
 };

 const yoklamaOturumlari = getGroupedOturumlar();

 const filteredOturumlar = yoklamaOturumlari.filter(oturum => {
 if (gecmisTipFilter !== 'tumu' && (oturum.ders_tipi || 'Grup') !== gecmisTipFilter) {
   return false;
 }
 if (!gecmisSearchTerm.trim()) return true;
 const q = gecmisSearchTerm.toLowerCase().trim();
 const matchesClass = (oturum.displaySinifAdi || '').toLowerCase().includes(q) || (oturum.sinif_adi || '').toLowerCase().includes(q);
 const matchesKat = (oturum.kategori || '').toLowerCase().includes(q);
 const matchesDate = (oturum.displayDate || '').toLowerCase().includes(q) || (oturum.tarihStr || '').includes(q);
 const matchesStudent = oturum.items.some(i => (i.ogrenci_adi || '').toLowerCase().includes(q));
 return matchesClass || matchesKat || matchesDate || matchesStudent;
 });

 const selectedSinifObj = siniflar.find(s => s.id.toString() === selectedSinifId.toString());
 const isSelectedSinifOzel = selectedSinifObj?.ders_tipi === 'Özel';
 const selectedSinifDisplayName = selectedSinifObj ? getSinifDisplayName(selectedSinifObj) : '';

 const handleTelafiClick = (ders) => {
    setSelectedSinifId(ders.sinif_id.toString());
    setIsTelafiWarningOpen(true);
 };

 return (
 <div className="space-y-8">
 {/* Top Banner */}
 <div className="neo-card flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 p-6 rounded-3xl">
 <div>
 <h1 className="text-2xl font-black text-slate-800 dark:text-slate-100 flex items-center gap-3 tracking-tight">
 <ClipboardCheck className="w-7 h-7 text-[#2eb82e]" />
 <span>Haftalık Ders Programı & Yoklama Takibi</span>
 </h1>
 <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
 Haftalık programdan dersinizi seçip tarihi belirleyerek hızlıca sınıf yoklaması alın.
 </p>
 </div>

 <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 w-full sm:w-auto">
 <button
 type="button"
 onClick={() => {
   setEditingDersId(null);
   setNewDersForm({
     sinif_id: '',
     gun: 'Pazartesi',
     baslangic_saati: '10:00',
     ders_suresi: '60',
     ders_adi: '',
     ogretmen_adi: '',
     derslik_id: '',
     renk: 'amber'
   });
   setShowAddModal(true);
 }}
 className="flex items-center justify-center gap-2 px-5 py-2.5 bg-gradient-to-r from-[#2eb82e] to-[#0284c7] hover:from-emerald-600 hover:to-sky-600 text-white font-bold text-sm rounded-full -emerald-950/20 transition transform hover:-translate-y-0.5 cursor-pointer w-full sm:w-auto"
 >
 <Plus className="w-4 h-4" />
 <span>Programa Ders Ekle</span>
 </button>
 <button
 type="button"
 onClick={() => setIsEditScheduleMode(prev => !prev)}
 className={`flex items-center justify-center gap-2 px-5 py-2.5 font-bold text-sm rounded-full transition transform hover:-translate-y-0.5 cursor-pointer w-full sm:w-auto ${
   isEditScheduleMode
     ? 'bg-[#2eb82e] text-white ring-2 ring-[#2eb82e]/50 shadow-lg shadow-[#2eb82e]/25'
     : 'neo-button text-slate-700 dark:text-slate-200 hover:text-[#2eb82e]'
 }`}
 title="Programdaki mevcut dersleri seçerek düzenle"
 >
 <Edit className="w-4 h-4" />
 <span>{isEditScheduleMode ? 'Düzenlemeyi Bitir' : 'Düzenle'}</span>
 </button>
 </div>
 </div>

 
 <HaftalikDersCizelgesi 
 dersProgrami={dersProgrami}
 expandedGun={expandedGun}
 setExpandedGun={setExpandedGun}
 selectedSinifId={selectedSinifId}
 setSelectedSinifId={setSelectedSinifId}
 handleDeleteDers={handleDeleteDers}
 onTelafiClick={handleTelafiClick}
 isEditMode={isEditScheduleMode}
 onEditDers={handleOpenEditDersModal}
 />
 
 {/* YOKLAMA ALMA ALANI */}
 <div className="neo-card rounded-3xl p-6 space-y-6">
 
 {isTelafiWarningOpen && (
     <div 
         onClick={() => {
             setIsTelafiWarningOpen(false);
             if (historySectionRef.current) {
                 historySectionRef.current.scrollIntoView({ behavior: 'smooth' });
             }
         }}
         className="cursor-pointer group relative overflow-hidden flex items-start gap-4 p-5 rounded-2xl neo-card !border-l-4 !border-l-orange-500 bg-gradient-to-r from-orange-500/10 to-transparent hover:from-orange-500/20 transition-all duration-300 transform hover:-translate-y-0.5 shadow-lg"
     >
         <div className="absolute -top-4 -right-4 p-4 opacity-10 group-hover:opacity-20 transition-opacity pointer-events-none">
             <AlertTriangle className="w-32 h-32 text-orange-500" />
         </div>
         <div className="p-3 bg-gradient-to-br from-orange-400 to-red-500 rounded-xl shrink-0 group-hover:scale-110 transition-transform shadow-md z-10">
             <AlertTriangle className="w-6 h-6 text-white" />
         </div>
         <div className="flex-1 z-10">
             <h3 className="text-lg font-black text-orange-600 dark:text-orange-400 tracking-tight">Bu bir Telafi Dersidir!</h3>
             <p className="text-sm font-medium text-slate-700 dark:text-slate-300 mt-1 leading-relaxed">
                 Lütfen yeni yoklama kaydetmek yerine, <strong className="text-orange-600 dark:text-orange-400 font-extrabold">Geçmiş Kayıtlardan</strong> telafi tarihli satırı bulup öğrencilerin durumunu güncelleyin. Aksi takdirde öğrenciden fazladan ders hakkı düşülecektir.
             </p>
             <div className="text-sm font-extrabold mt-3 text-orange-600 dark:text-orange-400 flex items-center gap-1 group-hover:translate-x-1 transition-transform inline-flex">
                 Geçmiş Kayıtlara Git &rarr;
             </div>
         </div>
     </div>
 )}

 {/* Filtre ve Tarih Düzenleme BARI */}
 <div className="space-y-4 border-b pb-5">
 <div className="flex flex-wrap items-center justify-between gap-2">
 <div>
 <h2 className="text-lg font-bold text-slate-800 dark:text-slate-100 flex items-center flex-wrap gap-2">
 <Users className="w-5 h-5 text-[#2eb82e]" />
 <span>Sınıf Yoklama Listesi</span>
 {isSelectedSinifOzel && (
 <span className="text-[11px] font-black uppercase px-2.5 py-0.5 rounded-full bg-purple-600 text-white shadow-sm">
 Özel Ders
 </span>
 )}
 </h2>
 <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
 {isSelectedSinifOzel
   ? `${selectedSinifDisplayName} — Özel derste "Mazeretli / Ertelendi" seçilirse ders hakkından düşülmez.`
   : 'Yoklama tarihini değiştirebilir, öğrencilerin katılımını ve mazeret detaylarını kaydedebilirsiniz.'}
 </p>
 </div>
 </div>

 {/* Tek Hizada 4 Eşit Sütunlu Kontrol Çubuğu */}
 <div className="neo-card grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3.5 p-4 rounded-2xl -slate-200 items-end">
 {/* 1. Tarih Seçici */}
 <div>
 <CustomDatePicker
 label="Yoklama Tarihi:"
 value={selectedDate}
 onChange={(newDate) => setSelectedDate(newDate)}
 />
 </div>

 {/* 2. Sınıf Seçimi */}
 <div className="flex flex-col gap-1">
 <label className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
 <BookOpen className="w-3.5 h-3.5 text-[#0284c7]" />
 <span>Sınıf / Ders Seçimi:</span>
 </label>
 <SearchableSelect
 value={selectedSinifId}
 onChange={(val) => {
     setSelectedSinifId(val);
     setIsTelafiWarningOpen(false);
 }}
 options={siniflar.map(s => ({
   value: s.id,
   label: s.ders_tipi === 'Özel'
     ? `[Özel] ${getSinifDisplayName(s)}`
     : `${s.sinif_adi} (${s.ogrenci_sayisi || 0} Öğrenci)`
 }))}
 placeholder="-- Sınıf Seçin --"
 searchPlaceholder="Sınıf veya öğrenci ara..."
 />
 </div>

 {/* 3. Yoklamayı Kaydet Butonu */}
 <div>
 <button
 type="button"
 onClick={handleSaveAttendance}
 disabled={savingAttendance || !selectedSinifId}
 className="w-full flex items-center justify-center gap-2 px-4 h-[40px] text-white font-black text-xs uppercase tracking-wider rounded-full -emerald-900/30 transition disabled:opacity-50 cursor-pointer whitespace-nowrap neo-button-primary"
 >
 <Save className="w-4 h-4" />
 <span>{savingAttendance ? 'Kaydediliyor...' : 'Yoklamayı Kaydet'}</span>
 </button>
 </div>

 {/* 4. Telafi Dersi Oluştur Butonu */}
 <div>
 <button
 type="button"
 onClick={handleOpenTelafiModal}
 disabled={savingAttendance || !selectedSinifId}
 className="w-full flex items-center justify-center gap-2 px-4 h-[40px] bg-rose-600 hover:bg-rose-700 transition-colors text-white font-black text-xs uppercase tracking-wider rounded-full -rose-950/30 transition disabled:opacity-50 cursor-pointer whitespace-nowrap neo-button"
 title="Seçili Sınıf İçin Telafi Dersi Oluştur"
 >
 <CalendarPlus className="w-4 h-4" />
 <span>Telafi Dersi Oluştur</span>
 </button>
 </div>
 </div>
 </div>

 {/* Bildirim Mesajı */}
 {successMessage && (
 <div className="bg-[#2eb82e] hover:bg-[#269926] transition-colors text-white border-transparent shadow-md px-4 py-3 rounded-full flex items-center justify-between text-sm font-bold animate-fade-in">
 <div className="flex items-center gap-2">
 <Sparkles className="w-5 h-5 text-[#2eb82e]" />
 <span>{successMessage}</span>
 </div>
 <button onClick={() => setSuccessMessage('')} className="text-emerald-700 hover:text-emerald-900 dark:hover:text-white">
 <X className="w-4 h-4" />
 </button>
 </div>
 )}

 {/* ÖĞRENCİ YOKLAMA TABLOSU */}
 <div className="hidden md:block neo-card overflow-x-auto rounded-2xl -slate-200">
 <table className="w-full text-left border-collapse">
 <thead>
 <tr className="border-b text-xs font-bold text-slate-500 dark:text-slate-400 tracking-wider">
 <th className="py-3.5 px-4">ÖĞRENCİ ADI SOYADI</th>
 <th className="py-3.5 px-4">KALAN DERS HAKKI</th>
 <th className="py-3.5 px-4">VELİ İLETİŞİM</th>
 <th className="py-3.5 px-4 text-center">KATILIM DURUMU</th>
 </tr>
 </thead>
 <tbody className="divide-y divide-slate-200 dark:divide-slate-700/60 text-sm">
 {loadingOgrenciler ? (
 <tr>
 <td colSpan="5" className="text-center py-10 text-slate-400 font-medium">
 <div className="flex items-center justify-center gap-2">
 <div className="w-5 h-5 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin"></div>
 <span>Yoklama Kayıtları ve Öğrenciler Yükleniyor...</span>
 </div>
 </td>
 </tr>
 ) : !selectedSinifId ? (
 <tr>
 <td colSpan="5" className="text-center py-10 text-slate-400 font-medium">
 Lütfen yoklama almak için yukarıdan bir ders veya sınıf seçiniz.
 </td>
 </tr>
 ) : sinifOgrencileri.length === 0 ? (
 <tr>
 <td colSpan="5" className="text-center py-10 text-slate-400 font-medium">
 Seçilen sınıfa ait kayıtlı aktif öğrenci bulunmamaktadır.
 </td>
 </tr>
 ) : (
 sinifOgrencileri.map((o) => {
 const status = attendanceState[o.ogrenci_id];
 const note = attendanceNotes[o.ogrenci_id] || '';
 const isGelmedi = status === 'Gelmedi';
 const isMazeretli = status === 'Mazeretli' || status === 'Mazeret';

 return (
 <React.Fragment key={o.ogrenci_id}>
 <tr className="hover: dark:hover: transition">
 <td className="py-4 px-4 font-bold text-slate-800 dark:text-slate-100">
 <div className="flex items-center gap-2 flex-wrap">
 <span>{o.isim} {o.soyisim}</span>
 {o.burslu && (
 <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full inline-flex items-center gap-1 bg-violet-600 text-white shadow-sm">
 <Award className="w-3 h-3" />
 <span>Burslu</span>
 </span>
 )}
 </div>
 </td>
 <td className="py-4 px-4">
 <span className={`text-xs px-3 py-1 rounded-full font-bold border-transparent ${Number(o.kalan_ders_hakki) < 0 ? 'bg-rose-600 hover:bg-rose-700 transition-colors text-white border-transparent shadow-sm' : 'bg-[#2eb82e] hover:bg-[#269926] transition-colors text-white border-transparent shadow-sm'}`}>
 {o.kalan_ders_hakki} Ders
 </span>
 </td>
 <td className="py-4 px-4 text-xs text-slate-500 dark:text-slate-400 space-y-0.5">
 <div><strong className="text-slate-700 dark:text-slate-300">Anne:</strong> {o.anne_isim || '-'} ({o.anne_telefon || '-'})</div>
 <div><strong className="text-slate-700 dark:text-slate-300">Baba:</strong> {o.baba_isim || '-'} ({o.baba_telefon || '-'})</div>
 </td>
 <td className="py-4 px-4">
 <div className="flex justify-center items-center gap-2.5 whitespace-nowrap min-w-max">
 {/* Geldi Butonu */}
 <button
 onClick={() => markAttendance(o.ogrenci_id, 'Geldi')}
 className={`px-4 py-2 rounded-full font-bold text-xs flex items-center gap-1.5 transition cursor-pointer ${
 status === 'Geldi'
 ? 'bg-[#2eb82e] hover:bg-[#269926] transition-colors text-white -emerald-900/30 scale-105'
 : ' text-slate-600 dark:text-slate-400 border hover:bg-emerald-50 dark:hover:bg-emerald-950/60 hover:text-[#2eb82e]'
 }`}
 >
 <CheckCircle2 className="w-4 h-4" />
 <span>Geldi</span>
 </button>

 {/* Gelmedi Butonu */}
 <button
 onClick={() => markAttendance(o.ogrenci_id, 'Gelmedi')}
 className={`px-4 py-2 rounded-full font-bold text-xs flex items-center gap-1.5 transition cursor-pointer ${
 status === 'Gelmedi'
 ? 'bg-rose-600 hover:bg-rose-700 transition-colors text-white scale-105'
 : ' text-slate-600 dark:text-slate-400 border hover:bg-rose-50 dark:hover:bg-rose-950/60 hover:text-rose-600'
 }`}
 >
 <XCircle className="w-4 h-4" />
 <span>Gelmedi</span>
 </button>

 {/* Özel Ders için Mazeretli / Ertelendi Butonu (Hak Düşmez) */}
 {isSelectedSinifOzel && (
 <button
 onClick={() => markAttendance(o.ogrenci_id, 'Mazeretli')}
 className={`px-3.5 py-2 rounded-full font-bold text-xs flex items-center gap-1.5 transition cursor-pointer ${
 isMazeretli
 ? 'bg-purple-600 hover:bg-purple-700 transition-colors text-white scale-105 shadow-sm'
 : ' text-slate-600 dark:text-slate-400 border hover:bg-purple-50 dark:hover:bg-purple-950/60 hover:text-purple-600'
 }`}
 title="Özel derste mazeretli / ertelendi seçilirse ders hakkı düşülmez"
 >
 <AlertCircle className="w-4 h-4" />
 <span>Mazeretli / Ertelendi</span>
 </button>
 )}
 </div>
 </td>
 </tr>

 {/* Mazeret / Gelmeme Nedeni Açıklama Alanı (Gelmedi veya Mazeretli Seçildiğinde Açılır) */}
 {(isGelmedi || isMazeretli) && (
 <tr className={`-b text-white border-transparent shadow-sm ${
   isMazeretli && isSelectedSinifOzel
     ? 'bg-purple-600'
     : 'bg-[#0284c7]'
 }`}>
 <td colSpan="5" className="py-2.5 px-6">
 <div className="flex flex-wrap items-center gap-3">
 <FileText className="w-4 h-4 text-white shrink-0" />
 <span className="text-xs font-bold shrink-0">
 {isMazeretli && isSelectedSinifOzel
   ? 'Erteleme / Mazeret Notu (Ders Hakkı Düşülmez):'
   : 'Mazeret / Gelmeme Nedeni Açıklaması:'}
 </span>
 <input
 type="text"
 value={note}
 onChange={(e) => handleNoteChange(o.ogrenci_id, e.target.value)}
 placeholder="Örn: Sağlık Raporlu, İzinli, Ders Ertelendi vb. (Opsiyonel)"
 className="flex-1 min-w-[200px] px-3 py-1.5 border-sky-300 dark:border-sky-700/60 rounded-full text-xs text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:border-[#0284c7] neo-input"
 />
 {isMazeretli && isSelectedSinifOzel && (
 <button
 type="button"
 onClick={handleOpenTelafiModal}
 className="px-3 py-1.5 rounded-full bg-white/20 hover:bg-white/30 text-white text-[11px] font-black flex items-center gap-1 transition cursor-pointer shrink-0"
 >
 <CalendarPlus className="w-3.5 h-3.5" />
 <span>Telafi Planla</span>
 </button>
 )}
 </div>
 </td>
 </tr>
 )}
 </React.Fragment>
 );
 })
 )}
 </tbody>
 </table>
 </div>

 {/* MOBİL ÖĞRENCİ YOKLAMA KARTLARI */}
 <div className="md:hidden space-y-3">
 {loadingOgrenciler ? (
 <div className="neo-card rounded-2xl p-6 text-center text-slate-400 font-medium text-sm">
 <div className="flex items-center justify-center gap-2">
 <div className="w-5 h-5 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin"></div>
 <span>Yoklama Kayıtları ve Öğrenciler Yükleniyor...</span>
 </div>
 </div>
 ) : !selectedSinifId ? (
 <div className="neo-card rounded-2xl p-6 text-center text-slate-400 font-medium text-sm">
 Lütfen yoklama almak için yukarıdan bir ders veya sınıf seçiniz.
 </div>
 ) : sinifOgrencileri.length === 0 ? (
 <div className="neo-card rounded-2xl p-6 text-center text-slate-400 font-medium text-sm">
 Seçilen sınıfa ait kayıtlı aktif öğrenci bulunmamaktadır.
 </div>
 ) : (
 sinifOgrencileri.map((o) => {
 const status = attendanceState[o.ogrenci_id];
 const note = attendanceNotes[o.ogrenci_id] || '';
 const isGelmedi = status === 'Gelmedi';
 const isMazeretli = status === 'Mazeretli' || status === 'Mazeret';

 return (
 <div key={o.ogrenci_id} className="neo-card rounded-2xl p-4 space-y-3">
 <div className="flex items-start justify-between gap-2">
 <div className="flex items-center gap-2 flex-wrap">
 <span className="font-bold text-sm text-slate-800 dark:text-slate-100">{o.isim} {o.soyisim}</span>
 {o.burslu && (
 <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full inline-flex items-center gap-1 bg-violet-600 text-white shadow-sm">
 <Award className="w-3 h-3" />
 <span>Burslu</span>
 </span>
 )}
 </div>
 <span className={`text-[11px] px-2.5 py-1 rounded-full font-bold shrink-0 text-white shadow-sm ${Number(o.kalan_ders_hakki) < 0 ? 'bg-rose-600' : 'bg-[#2eb82e]'}`}>
 {o.kalan_ders_hakki} Ders
 </span>
 </div>

 {(o.anne_isim || o.anne_telefon || o.baba_isim || o.baba_telefon) && (
 <div className="text-[11px] text-slate-500 dark:text-slate-400 space-y-0.5 border-t border-slate-200/70 dark:border-slate-700/60 pt-2">
 {(o.anne_isim || o.anne_telefon) && (
 <div><strong className="text-slate-700 dark:text-slate-300">Anne:</strong> {o.anne_isim || '-'} ({o.anne_telefon || '-'})</div>
 )}
 {(o.baba_isim || o.baba_telefon) && (
 <div><strong className="text-slate-700 dark:text-slate-300">Baba:</strong> {o.baba_isim || '-'} ({o.baba_telefon || '-'})</div>
 )}
 </div>
 )}

 <div className="flex flex-wrap items-center gap-2 pt-1">
 <button
 type="button"
 onClick={() => markAttendance(o.ogrenci_id, 'Geldi')}
 className={`flex-1 min-w-[90px] px-3 py-2 rounded-full font-bold text-xs flex items-center justify-center gap-1.5 transition cursor-pointer ${
 status === 'Geldi'
 ? 'bg-[#2eb82e] hover:bg-[#269926] text-white shadow-sm'
 : 'text-slate-600 dark:text-slate-400 border hover:bg-emerald-50 dark:hover:bg-emerald-950/60 hover:text-[#2eb82e]'
 }`}
 >
 <CheckCircle2 className="w-4 h-4" />
 <span>Geldi</span>
 </button>

 <button
 type="button"
 onClick={() => markAttendance(o.ogrenci_id, 'Gelmedi')}
 className={`flex-1 min-w-[90px] px-3 py-2 rounded-full font-bold text-xs flex items-center justify-center gap-1.5 transition cursor-pointer ${
 status === 'Gelmedi'
 ? 'bg-rose-600 hover:bg-rose-700 text-white shadow-sm'
 : 'text-slate-600 dark:text-slate-400 border hover:bg-rose-50 dark:hover:bg-rose-950/60 hover:text-rose-600'
 }`}
 >
 <XCircle className="w-4 h-4" />
 <span>Gelmedi</span>
 </button>

 {isSelectedSinifOzel && (
 <button
 type="button"
 onClick={() => markAttendance(o.ogrenci_id, 'Mazeretli')}
 className={`w-full px-3 py-2 rounded-full font-bold text-xs flex items-center justify-center gap-1.5 transition cursor-pointer ${
 isMazeretli
 ? 'bg-purple-600 hover:bg-purple-700 text-white shadow-sm'
 : 'text-slate-600 dark:text-slate-400 border hover:bg-purple-50 dark:hover:bg-purple-950/60 hover:text-purple-600'
 }`}
 title="Özel derste mazeretli / ertelendi seçilirse ders hakkı düşülmez"
 >
 <AlertCircle className="w-4 h-4" />
 <span>Mazeretli / Ertelendi</span>
 </button>
 )}
 </div>

 {(isGelmedi || isMazeretli) && (
 <div className={`p-3 rounded-2xl text-white space-y-2 shadow-sm ${
 isMazeretli && isSelectedSinifOzel ? 'bg-purple-600' : 'bg-[#0284c7]'
 }`}>
 <div className="flex items-center gap-2 text-xs font-bold">
 <FileText className="w-4 h-4 shrink-0" />
 <span>
 {isMazeretli && isSelectedSinifOzel
 ? 'Erteleme / Mazeret Notu (Ders Hakkı Düşülmez):'
 : 'Mazeret / Gelmeme Nedeni Açıklaması:'}
 </span>
 </div>
 <input
 type="text"
 value={note}
 onChange={(e) => handleNoteChange(o.ogrenci_id, e.target.value)}
 placeholder="Örn: Sağlık Raporlu, İzinli, Ders Ertelendi vb."
 className="w-full px-3 py-1.5 rounded-full text-xs text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none neo-input"
 />
 {isMazeretli && isSelectedSinifOzel && (
 <button
 type="button"
 onClick={handleOpenTelafiModal}
 className="w-full px-3 py-1.5 rounded-full bg-white/20 hover:bg-white/30 text-white text-xs font-black flex items-center justify-center gap-1.5 transition cursor-pointer"
 >
 <CalendarPlus className="w-3.5 h-3.5" />
 <span>Telafi Planla</span>
 </button>
 )}
 </div>
 )}
 </div>
 );
 })
 )}
 </div>
 </div>

 {/* KAYDEDİLEN YOKLAMA GEÇMİŞİ AKIŞI (ACCORDION HISTORY) */}
 <div ref={historySectionRef} className="neo-card rounded-3xl p-6 space-y-6">
 <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 border-b pb-4">
 <div>
 <h2 className="text-lg font-extrabold text-slate-800 dark:text-slate-100 flex items-center gap-2.5">
 <History className="w-5 h-5 text-[#2eb82e]" />
 <span>Kaydedilen Yoklama Geçmişi</span>
 {yoklamaOturumlari.length > 0 && (
 <span className="text-xs px-2.5 py-0.5 rounded-full font-bold bg-[#2eb82e] hover:bg-[#269926] transition-colors text-white border-transparent shadow-sm">
 {filteredOturumlar.length} / {yoklamaOturumlari.length} Oturum
 </span>
 )}
 </h2>
 <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
 Geçmiş yoklamalar kompakt akordiyon kartları şeklinde listelenir. İstediğiniz oturuma tıklayarak öğrenci listesini açabilirsiniz.
 </p>
 </div>

 <div className="flex flex-wrap items-center gap-3 w-full lg:w-auto">
 {/* Ders Tipi Filtresi (Tümü / Grup / Özel Ders) */}
 <div className="inline-flex items-center gap-1 p-1 rounded-full neo-input">
 {[
   { key: 'tumu', label: 'Tümü' },
   { key: 'Grup', label: 'Grup' },
   { key: 'Özel', label: 'Özel Ders' }
 ].map(opt => (
   <button
     key={opt.key}
     type="button"
     onClick={() => setGecmisTipFilter(opt.key)}
     className={`px-2.5 py-1 rounded-full text-[11px] font-bold transition cursor-pointer ${
       gecmisTipFilter === opt.key
         ? (opt.key === 'Özel' ? 'bg-purple-600 text-white shadow-sm' : 'bg-[#0284c7] text-white shadow-sm')
         : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
     }`}
   >
     {opt.label}
   </button>
 ))}
 </div>

 {/* Arama Kutusu */}
 <div className="relative flex-1 sm:w-48">
 <input
 type="text"
 placeholder="Tarih, öğrenci veya sınıf..."
 value={gecmisSearchTerm}
 onChange={(e) => setGecmisSearchTerm(e.target.value)}
 className="w-full pl-8 pr-3 py-1.5 rounded-full text-xs font-semibold text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:border-indigo-500 neo-input"
 />
 <Filter className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
 </div>

 {/* Sınıf Filtresi */}
 <SearchableSelect
 value={gecmisSinifFilter}
 onChange={(val) => setGecmisSinifFilter(val)}
 options={siniflar.map(s => ({
   value: s.id,
   label: s.ders_tipi === 'Özel' ? `[Özel] ${getSinifDisplayName(s)}` : s.sinif_adi
 }))}
 placeholder="-- Tüm Sınıflar --"
 searchPlaceholder="Sınıf ara..."
 />

 {/* Tümünü Aç / Daralt Butonu */}
 <button
 type="button"
 onClick={toggleExpandAll}
 className="px-3 py-1.5 hover: dark:hover: text-slate-700 dark:text-slate-300 text-xs font-bold rounded-full transition cursor-pointer neo-button"
 >
 {expandAll ? 'Tümünü Daralt' : 'Tümünü Genişlet'}
 </button>

 {/* Yenile Butonu */}
 <button
 type="button"
 onClick={loadYoklamaGecmisi}
 className="p-2 hover: dark:hover: text-slate-700 dark:text-slate-300 rounded-full transition cursor-pointer neo-button"
 title="Geçmişi Yenile"
 >
 <RefreshCw className={`w-4 h-4 ${loadingGecmis ? 'animate-spin text-indigo-400' : ''}`} />
 </button>
 </div>
 </div>

 {/* CONTAINER WITH COMPACT ACCORDION ITEMS (PADDINGS APPLIED TO PREVENT MARGIN CLIPPING) */}
 <div className="max-h-[650px] overflow-y-auto p-1.5 space-y-3">
 {loadingGecmis ? (
 <div className="text-center py-12 text-slate-400 font-medium">
 <div className="flex items-center justify-center gap-2">
 <div className="w-5 h-5 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin"></div>
 <span>Yoklama Geçmişi Yükleniyor...</span>
 </div>
 </div>
 ) : filteredOturumlar.length === 0 ? (
 <div className="neo-card rounded-2xl -slate-200 p-8 text-center text-slate-400">
 <AlertCircle className="w-8 h-8 text-slate-400 mx-auto mb-2" />
 <p className="font-bold text-sm text-slate-700 dark:text-slate-300">Uygun Yoklama Kaydı Bulunamadı</p>
 <p className="text-xs text-slate-500 mt-1">
 Filtrenizi değiştirebilir veya yukarıdaki formdan yeni yoklama kaydedebilirsiniz.
 </p>
 </div>
 ) : (
 filteredOturumlar.map((oturum, idx) => {
 const isOzelOturum = oturum.ders_tipi === 'Özel';
 const isExpanded = expandedOturumlar[oturum.key] !== undefined 
 ? expandedOturumlar[oturum.key] 
 : (expandAll || idx === 0);

 const telafiItem = oturum.items.find(i => i.aciklama && i.aciklama.includes('TELAFİ'));
 const isTelafi = !!telafiItem;
 let telafiDateFormatted = '';
 let rawTelafiDate = '';

 if (telafiItem) {
 const match = telafiItem.aciklama.match(/Telafi Tarihi:\s*([0-9]{4}-[0-9]{2}-[0-9]{2})/i);
 if (match && match[1]) {
 rawTelafiDate = match[1];
 try {
 const [dY, dM, dD] = match[1].split('-');
 const dt = new Date(parseInt(dY), parseInt(dM) - 1, parseInt(dD));
 telafiDateFormatted = dt.toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric', weekday: 'short' });
 } catch {
 telafiDateFormatted = match[1];
 }
 }
 }

 return (
 <div
 key={oturum.key}
 className={`neo-card transition mb-4 ${
 isTelafi 
 ? '!border-l-4 !border-l-rose-500' 
 : ''
 }`}
 >
 {/* Oturum Kartı Başlığı */}
 <div
 onClick={() => toggleOturumExpand(oturum.key)}
 className="p-3.5 cursor-pointer flex flex-wrap justify-between items-center gap-3 select-none transition"
 >
 <div className="flex flex-wrap items-center gap-3">
 {(() => {
    const programDers = dersProgrami.find(p => p.sinif_id === oturum.sinif_id);
    const sinifRenk = programDers?.renk || (isOzelOturum ? 'purple' : 'indigo');
    const renkObj = RENK_OPTIONS.find(r => r.value === sinifRenk) || RENK_OPTIONS.find(r => r.value === 'indigo');
    
    return (
      <div className="flex flex-wrap items-center gap-2">
        <div className={`${renkObj.dotClass} text-white px-3 py-1 rounded-full text-xs font-black tracking-tight flex items-center gap-1.5 shadow-md border border-white/20 dark:border-black/20`}>
          {isOzelOturum ? <User className="w-3.5 h-3.5 text-white/90 shrink-0" /> : <BookOpen className="w-3.5 h-3.5 text-white/90 shrink-0" />}
          <span>{oturum.displaySinifAdi}</span>
        </div>
        {isOzelOturum && (
          <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-purple-600/15 text-purple-600 dark:text-purple-300 border border-purple-500/30">
            Özel Ders
          </span>
        )}
      </div>
    );
  })()}

 <div className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
 <Calendar className="w-3.5 h-3.5 text-emerald-500" />
 <span>{oturum.displayDate}</span>
 </div>

 {isTelafi && (
 <div onClick={(e) => e.stopPropagation()}>
 <CustomDatePicker
 value={rawTelafiDate || oturum.tarihStr}
 onChange={(newDate) => {
 if (newDate) {
 handleUpdateTelafiDate(oturum, newDate);
 }
 }}
 prefix="TELAFİ: "
 icon={CalendarPlus}
 buttonClassName="bg-rose-600 hover:bg-rose-700 transition-colors text-white border-none shadow-md px-3 py-1.5 rounded-full text-[11px] sm:text-xs font-black uppercase tracking-wider flex items-center justify-between gap-2 transition cursor-pointer max-w-full truncate"
 align="left"
 />
 </div>
 )}
 </div>

 <div className="flex items-center gap-3">
 {/* Katılım Özeti Pill'leri */}
 <div className="flex items-center gap-2 text-[11px] font-bold">
 <span className="px-2.5 py-0.5 rounded-full flex items-center gap-1 bg-[#2eb82e] hover:bg-[#269926] transition-colors text-white border-transparent shadow-sm">
 <CheckCircle2 className="w-3 h-3" />
 <span>{oturum.geldiCount} Geldi</span>
 </span>

 {oturum.gelmediCount > 0 && (
 <span className="px-2.5 py-0.5 rounded-full flex items-center gap-1 bg-rose-600 hover:bg-rose-700 transition-colors text-white border-transparent shadow-sm">
 <XCircle className="w-3 h-3" />
 <span>{oturum.gelmediCount} Gelmedi</span>
 </span>
 )}

 {oturum.mazeretCount > 0 && (
 <span className={`px-2.5 py-0.5 rounded-full flex items-center gap-1 transition-colors text-white border-transparent shadow-sm ${
   isOzelOturum ? 'bg-purple-600 hover:bg-purple-700' : 'bg-[#0284c7] hover:bg-[#026aa3]'
 }`}>
 <AlertCircle className="w-3 h-3" />
 <span>{oturum.mazeretCount} Mazeretli</span>
 </span>
 )}

 <span className="bg-slate-600 text-white border-transparent px-2.5 py-0.5 rounded-full shadow-sm">
 {oturum.totalCount} Öğrenci
 </span>
 </div>

 {/* Sil Butonu */}
 <button
 type="button"
 onClick={(e) => {
 e.stopPropagation();
 handleDeleteOturum(oturum.sinif_id, oturum.tarihStr, oturum.displaySinifAdi);
 }}
 className="p-1.5 text-slate-400 dark:hover:text-red-400 dark:hover:bg-red-950/40 rounded-full transition cursor-pointer bg-rose-600 hover:bg-rose-700 transition-colors text-white border-transparent shadow-sm"
 title="Bu Yoklama Oturumunu Sil"
 >
 <Trash2 className="w-4 h-4" />
 </button>

 {/* Genişlet/Daralt İkonu */}
 <div className="text-slate-400 hover:text-slate-700 dark:hover:text-white p-1">
 {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
 </div>
 </div>
 </div>

 {/* Oturum Öğrenci Listesi Tablosu (ETKİLEŞİMLİ DÜZENLEME) */}
 <div className={`grid transition-all duration-500 ease-in-out ${isExpanded ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'}`}>
 <div className="overflow-hidden">
  <div className="hidden md:block p-4 overflow-x-auto border-t border-slate-200 dark:border-slate-700/50">
 <table className="w-full text-left text-xs border-collapse">
 <thead>
 <tr className="text-slate-500 dark:text-slate-400 font-bold tracking-wider border-b pb-2">
 <th className="pb-2 px-3">ÖĞRENCİ ADI SOYADI</th>
 <th className="pb-2 px-3 text-center">YOKLAMA İŞLE (DURUM)</th>
 <th className="pb-2 px-3">MAZERET / DERS NOTU</th>
 </tr>
 </thead>
 <tbody className="divide-y divide-slate-200 dark:divide-slate-800/60">
 {oturum.items.map(item => (
 <tr key={item.id} className="transition">
 <td className="py-2.5 px-3 font-bold text-slate-800 dark:text-slate-200">{item.ogrenci_adi || 'İsimsiz Öğrenci'}</td>
 
 {/* Etkileşimli Yoklama Durum Butonları */}
 <td className="py-2.5 px-3 text-center">
 <div className="flex items-center justify-center gap-1.5">
 <button
 type="button"
 onClick={() => handleUpdateHistoryStudentStatus(oturum, item, 'Geldi')}
 className={`px-2.5 py-1 rounded-full text-[11px] font-black border transition cursor-pointer flex items-center gap-1 ${
 item.durum === 'Geldi'
 ? 'bg-[#2eb82e] hover:bg-[#269926] transition-colors text-white border-transparent shadow-sm '
 : ' text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
 }`}
 title="Geldi Olarak İşle"
 >
 <CheckCircle2 className="w-3 h-3" />
 <span>Geldi</span>
 </button>

 <button
 type="button"
 onClick={() => handleUpdateHistoryStudentStatus(oturum, item, 'Gelmedi')}
 className={`px-2.5 py-1 rounded-full text-[11px] font-black border transition cursor-pointer flex items-center gap-1 ${
 item.durum === 'Gelmedi'
 ? 'bg-rose-600 hover:bg-rose-700 transition-colors text-white border-transparent shadow-sm '
 : ' text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
 }`}
 title="Gelmedi Olarak İşle"
 >
 <XCircle className="w-3 h-3" />
 <span>Gelmedi</span>
 </button>

 <button
 type="button"
 onClick={() => handleUpdateHistoryStudentStatus(oturum, item, 'Mazeretli')}
 className={`px-2.5 py-1 rounded-full text-[11px] font-black border transition cursor-pointer flex items-center gap-1 ${
 item.durum === 'Mazeretli' || item.durum === 'Mazeret'
 ? (oturum.ders_tipi === 'Özel' ? 'bg-purple-600 hover:bg-purple-700 transition-colors text-white border-transparent shadow-sm ' : 'bg-[#0284c7] hover:bg-[#026aa3] transition-colors text-white border-transparent shadow-sm ')
 : ' text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
 }`}
 title={oturum.ders_tipi === 'Özel' ? 'Mazeretli / Ertelendi (Özel derste ders hakkı düşülmez)' : 'Mazeretli Olarak İşle'}
 >
 <AlertCircle className="w-3 h-3" />
 <span>{oturum.ders_tipi === 'Özel' ? 'Mazeretli (Hak Düşmez)' : 'Mazeretli'}</span>
 </button>
 </div>
 </td>

 <td className="py-2.5 px-3 text-slate-600 dark:text-slate-400 font-medium">
 {item.aciklama ? (
 <span className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border ${
 item.aciklama.includes('TELAFİ') 
 ? 'bg-rose-600 hover:bg-rose-700 transition-colors text-white border-transparent shadow-sm' 
 : 'bg-[#0284c7] hover:bg-[#026aa3] transition-colors text-white border-transparent shadow-sm'
 }`}>
 {item.aciklama}
 </span>
 ) : (
 <span className="text-slate-400 italic">-</span>
 )}
 </td>
 </tr>
 ))}
 </tbody>
 </table>
 </div>

 {/* MOBİL OTURUM ÖĞRENCİ KARTLARI */}
 <div className="md:hidden p-3 space-y-2.5 border-t border-slate-200 dark:border-slate-700/50">
 {oturum.items.map(item => (
 <div key={item.id} className="rounded-2xl p-3 bg-slate-50/70 dark:bg-slate-800/40 border border-slate-200/70 dark:border-slate-700/50 space-y-2">
 <div className="font-bold text-xs text-slate-800 dark:text-slate-100">
 {item.ogrenci_adi || 'İsimsiz Öğrenci'}
 </div>

 <div className="flex flex-wrap items-center gap-1.5">
 <button
 type="button"
 onClick={() => handleUpdateHistoryStudentStatus(oturum, item, 'Geldi')}
 className={`flex-1 min-w-[72px] px-2.5 py-1.5 rounded-full text-[11px] font-black border transition cursor-pointer flex items-center justify-center gap-1 ${
 item.durum === 'Geldi'
 ? 'bg-[#2eb82e] hover:bg-[#269926] text-white border-transparent shadow-sm'
 : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
 }`}
 >
 <CheckCircle2 className="w-3 h-3" />
 <span>Geldi</span>
 </button>

 <button
 type="button"
 onClick={() => handleUpdateHistoryStudentStatus(oturum, item, 'Gelmedi')}
 className={`flex-1 min-w-[72px] px-2.5 py-1.5 rounded-full text-[11px] font-black border transition cursor-pointer flex items-center justify-center gap-1 ${
 item.durum === 'Gelmedi'
 ? 'bg-rose-600 hover:bg-rose-700 text-white border-transparent shadow-sm'
 : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
 }`}
 >
 <XCircle className="w-3 h-3" />
 <span>Gelmedi</span>
 </button>

 <button
 type="button"
 onClick={() => handleUpdateHistoryStudentStatus(oturum, item, 'Mazeretli')}
 className={`w-full sm:w-auto flex-1 min-w-[96px] px-2.5 py-1.5 rounded-full text-[11px] font-black border transition cursor-pointer flex items-center justify-center gap-1 ${
 item.durum === 'Mazeretli' || item.durum === 'Mazeret'
 ? (isOzelOturum ? 'bg-purple-600 hover:bg-purple-700 text-white border-transparent shadow-sm' : 'bg-[#0284c7] hover:bg-[#026aa3] text-white border-transparent shadow-sm')
 : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
 }`}
 >
 <AlertCircle className="w-3 h-3" />
 <span>{isOzelOturum ? 'Mazeretli (Hak Düşmez)' : 'Mazeretli'}</span>
 </button>
 </div>

 {item.aciklama && (
 <div className="pt-0.5">
 <span className={`inline-block px-2.5 py-1 rounded-2xl text-[11px] font-semibold text-white shadow-sm break-words ${
 item.aciklama.includes('TELAFİ') ? 'bg-rose-600' : 'bg-[#0284c7]'
 }`}>
 {item.aciklama}
 </span>
 </div>
 )}
 </div>
 ))}
 </div>
 </div>
 </div>
 </div>
 );
 })
 )}
 </div>
 </div>

 {/* DERS PROGRAMINA YENİ DERS EKLEME MODALI */}
 {showAddModal && (
 <div className="fixed inset-0 backdrop-blur-sm z-50 flex items-center justify-center p-4">
 <div className="neo-card rounded-3xl w-full max-w-2xl max-h-[90vh] overflow-y-auto p-6 space-y-5 animate-scale-in text-slate-800 dark:text-slate-100">
 <div className="flex justify-between items-center border-b pb-3">
 <h3 className="text-base font-bold flex items-center gap-2">
 <Calendar className="w-5 h-5 text-indigo-500" />
 <span>{editingDersId ? 'Ders Programını Düzenle' : 'Haftalık Ders Programı Ekle'}</span>
 </h3>
 <button
 onClick={() => { setShowAddModal(false); setEditingDersId(null); }}
 className="text-slate-400 hover:text-slate-600 dark:hover:text-white p-1 rounded-full transition cursor-pointer"
 >
 <X className="w-5 h-5" />
 </button>
 </div>

 <form onSubmit={handleAddDersSubmit} className="space-y-4 text-sm">
 <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
 <div>
 <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Sınıf Seçiniz</label>
 <SearchableSelect
  value={newDersForm.sinif_id}
  onChange={handleSinifChangeForNewDers}
 options={siniflar.map(s => ({
   value: s.id,
   label: s.ders_tipi === 'Özel' ? `[Özel] ${getSinifDisplayName(s)}` : s.sinif_adi
 }))}
 placeholder="-- Sınıf Seçin --"
 searchPlaceholder="Sınıf ara..."
 />
 </div>

 <div>
 <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Gün Seçiniz</label>
 <SearchableSelect
 value={newDersForm.gun}
 onChange={(val) => setNewDersForm(prev => ({ ...prev, gun: val }))}
 options={GUNLER.map(g => ({ value: g, label: g }))}
 placeholder="-- Gün Seçin --"
 searchPlaceholder="Gün ara..."
 />
 </div>

 <div>
 <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Başlangıç Saati</label>
 <TimePicker 
   value={newDersForm.baslangic_saati}
   onChange={(val) => setNewDersForm(prev => ({ ...prev, baslangic_saati: val }))}
 />
 </div>

 <div>
  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Ders Süresi (dk)</label>
  <select
    value={newDersForm.ders_suresi}
    onChange={(e) => setNewDersForm(prev => ({ ...prev, ders_suresi: e.target.value }))}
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

 <div>
 <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Eğitmen / Öğretmen Atayın</label>
 <SearchableSelect
  value={newDersForm.ogretmen_adi}
  onChange={(val) => setNewDersForm(prev => ({ ...prev, ogretmen_adi: val }))}
  options={getRegisteredTeachers().map(t => ({ value: `${t.isim} ${t.soyisim || ""}`.trim(), label: `${t.isim} ${t.soyisim || ""}`.trim() }))}
  placeholder="-- Öğretmen Seçin (Opsiyonel) --"
  searchPlaceholder="Öğretmen ara..."
/>
 </div>

 <div>
 <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Bu Ders Saatinin Dersliği (Opsiyonel)</label>
 <SearchableSelect
 value={newDersForm.derslik_id || ''}
 onChange={(val) => setNewDersForm(prev => ({ ...prev, derslik_id: val }))}
 options={dersliklerList.map(d => ({ value: d.id, label: d.ad }))}
 placeholder="-- Derslik Seçin --"
 searchPlaceholder="Derslik ara..."
 />
 </div>

 <div className="md:col-span-2">
 <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Ders Adı / Konu (Opsiyonel)</label>
 <input
 type="text"
 placeholder="Örn: Piyano Temel Eğitimi"
 value={newDersForm.ders_adi}
 onChange={(e) => setNewDersForm(prev => ({ ...prev, ders_adi: e.target.value }))}
 className="w-full px-3.5 py-2 neo-input rounded-full text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:border-indigo-500"
 />
 </div>

 <div className="md:col-span-2">
 <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-2">Kart Rengi</label>
 <div className="flex flex-wrap gap-2">
 {RENK_OPTIONS.map(r => {
 const isSelected = newDersForm.renk === r.value;
 return (
 <button
 key={r.value}
 type="button"
 title={r.label}
 onClick={() => setNewDersForm(prev => ({ ...prev, renk: r.value }))}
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
 </div>

 <div className="flex justify-end gap-3 pt-3 border-t">
 <button
 type="button"
 onClick={() => { setShowAddModal(false); setEditingDersId(null); }}
 className="px-4 py-2 hover: dark:hover: text-slate-700 dark:text-slate-200 text-xs font-bold rounded-full transition cursor-pointer"
 >
 İptal
 </button>
 <button
 type="submit"
 className="px-5 py-2 bg-[#0284c7] hover:bg-[#026aa3] transition-colors hover:bg-[#0369a1] text-white text-xs font-bold rounded-full cursor-pointer neo-button"
 >
 {editingDersId ? 'Değişiklikleri Kaydet' : 'Dersi Kaydet'}
 </button>
 </div>
 </form>
 </div>
 </div>
 )}

 {/* TELAFİ DERSİ OLUŞTURMA MODALI */}
 {showTelafiModal && (
 <div className="fixed inset-0 backdrop-blur-md z-50 flex items-center justify-center p-4 overflow-y-auto">
 <div className="neo-card rounded-3xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-5 animate-scale-in text-slate-800 dark:text-slate-100">
 <div className="flex justify-between items-center border-b pb-3">
 <h3 className="text-base font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
 <CalendarPlus className="w-5 h-5 text-rose-500" />
 <span>Telafi Dersi & Yoklaması Oluştur</span>
 </h3>
 <button
 type="button"
 onClick={() => setShowTelafiModal(false)}
 className="text-slate-400 hover:text-slate-600 dark:hover:text-white p-1 rounded-full transition cursor-pointer"
 >
 <X className="w-5 h-5" />
 </button>
 </div>

 <form onSubmit={handleCreateTelafiSubmit} className="space-y-4 text-sm">
 <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
 <div className="md:col-span-2">
 <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Telafi Edilecek Sınıf / Branş *</label>
 <SearchableSelect
 value={telafiForm.sinif_id}
 onChange={(val) => setTelafiForm({ ...telafiForm, sinif_id: val })}
 options={siniflar.map(s => ({
   value: s.id,
   label: s.ders_tipi === 'Özel'
     ? `[Özel] ${getSinifDisplayName(s)}`
     : `${s.sinif_adi} (${s.ogrenci_sayisi || 0} Öğrenci)`
 }))}
 placeholder="-- Sınıf Seçin --"
 searchPlaceholder="Sınıf ara..."
 />
 </div>

 <div>
 <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">1. Dersin Asıl Tarihi (İptal/Telafiye Kalan Ders) *</label>
 <CustomDatePicker
 value={telafiForm.asil_tarih}
 onChange={(newDate) => setTelafiForm({ ...telafiForm, asil_tarih: newDate })}
 />
 <span className="text-[10px] text-slate-500 dark:text-slate-400 mt-1 block">Bu tarih yoklama geçmişinde dersin kendi asıl tarihi olarak kaydedilir.</span>
 </div>

 <div>
 <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">2. Telafi Dersi Yapılacağı Tarih (Ek Telafi Tarihi) *</label>
 <CustomDatePicker
 value={telafiForm.telafi_tarihi}
 onChange={(newDate) => setTelafiForm({ ...telafiForm, telafi_tarihi: newDate })}
 />
 <span className="text-[10px] text-slate-500 dark:text-slate-400 mt-1 block">Bu tarih yoklama geçmişinde Telafi Tarihi rozeti olarak görüntülenir.</span>
 </div>

 <div className="md:col-span-2">
 <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Telafi Açıklaması / Sebebi (Opsiyonel)</label>
 <input
 type="text"
 placeholder="Örn: 1 Ağustos İptal Dersinin Telafisi"
 value={telafiForm.aciklama}
 onChange={(e) => setTelafiForm({ ...telafiForm, aciklama: e.target.value })}
 className="w-full px-3.5 py-2.5 neo-input rounded-full text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:border-rose-500"
 />
 </div>
 </div>

 <div className="flex justify-end gap-3 pt-3 border-t">
 <button
 type="button"
 onClick={() => setShowTelafiModal(false)}
 className="px-4 py-2 hover: dark:hover: text-slate-700 dark:text-slate-200 text-xs font-bold rounded-full transition cursor-pointer"
 >
 İptal
 </button>
 <button
 type="submit"
 disabled={savingAttendance}
 className="px-5 py-2 bg-rose-600 hover:bg-rose-700 transition-colors text-white text-xs font-black rounded-full -rose-950/40 transition cursor-pointer disabled:opacity-50 neo-button"
 >
 {savingAttendance ? 'Oluşturuluyor...' : 'Telafi Dersini Oluştur & Kaydet'}
 </button>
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

export default Yoklama;
