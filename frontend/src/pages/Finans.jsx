import React, { useState, useEffect, useRef } from 'react';
import { Wallet, PlusCircle, CheckCircle, CreditCard, ArrowDownRight, ArrowUpDown, 
 Calendar, BookOpen, AlertTriangle, ChevronRight, ChevronDown, Info, Clock, Trash2, X, FileText, Check, Edit, RotateCcw, Search, Sparkles, MessageCircle, Award } from 'lucide-react';
import { getOgrenciler, createOdeme, getOgrenciSiniflar, getOdemeler, odemeTahsilEt, updateOdeme, deleteOdeme, odemeGeriAl, updateOgrenciSinifBurs } from '../services/api';
import { useLocation } from 'react-router-dom';
import CustomDatePicker from '../components/CustomDatePicker';
import ConfirmModal from '../components/ConfirmModal';
import SearchableSelect from '../components/SearchableSelect';
import { formatTL } from '../utils/formatters';

const Finans = () => {
 const location = useLocation();
 const [ogrenciler, setOgrenciler] = useState([]);
 const [odemeler, setOdemeler] = useState([]);
 const [loading, setLoading] = useState(true);
 const [sortOption, setSortOption] = useState('odeme_tarihi_desc');
 const [searchTerm, setSearchTerm] = useState('');
 const [vadeFilter, setVadeFilter] = useState('hepsi');
 const [isStudentDropdownOpen, setIsStudentDropdownOpen] = useState(false);
 const [formStudentSearchQuery, setFormStudentSearchQuery] = useState('');
 const studentDropdownRef = useRef(null);
 const [kasaStartDate, setKasaStartDate] = useState('');
 const [kasaEndDate, setKasaEndDate] = useState('');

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

 useEffect(() => {
 const handleClickOutside = (e) => {
 if (studentDropdownRef.current && !studentDropdownRef.current.contains(e.target)) {
 setIsStudentDropdownOpen(false);
 }
 };
 document.addEventListener('mousedown', handleClickOutside);
 return () => document.removeEventListener('mousedown', handleClickOutside);
 }, []);
 const [activeMainTab, setActiveMainTab] = useState('ogrenciler'); // 'ogrenciler' | 'bekleyen_taksitler' | 'gecmis_odemeler'
 const [toastMessage, setToastMessage] = useState(null);

 const showToast = (message) => {
 setToastMessage(message);
 setTimeout(() => {
 setToastMessage(null);
 }, 4000);
 };

 // Seçilen öğrencinin dersleri
 const [ogrenciSiniflari, setOgrenciSiniflari] = useState([]);
 const [sinifLoading, setSinifLoading] = useState(false);

 // Öğrenci Detay Modalı State
 const [selectedOgrenci, setSelectedOgrenci] = useState(null);
 const [selectedOgrenciSiniflari, setSelectedOgrenciSiniflari] = useState([]);
 const [selectedOgrenciSinifLoading, setSelectedOgrenciSinifLoading] = useState(false);
 const [modalTab, setModalTab] = useState('tumu'); // 'tumu' | 'bekleyenler' | 'odenenler'
 
 // Modal içi hızlı tahsilat dialog state
 const [tahsilatModalOdeme, setTahsilatModalOdeme] = useState(null);
 const [tahsilatYontemi, setTahsilatYontemi] = useState('Nakit');
 const [tahsilatTarihi, setTahsilatTarihi] = useState(new Date().toISOString().split('T')[0]);
 const [tahsilatAciklama, setTahsilatAciklama] = useState('');

 // Ödeme Düzenleme Modal State
 const [editingOdeme, setEditingOdeme] = useState(null);

 const getTodayString = () => new Date().toISOString().split('T')[0];

 // Odeme Form State
 const [odemeData, setOdemeData] = useState({
 ogrenci_id: '',
 sinif_adi: '',
 eklenecek_ders_hakki: 0,
 tutar: '',
 odeme_turu: 'Kurs Ücreti',
 odeme_periyodu: 'Aylık',
 taksit_sayisi: 1,
 tarih: getTodayString(),
 odeme_yontemi: 'Nakit',
 durum: 'Ödendi',
 aciklama: '',
 });

 // Taksit Tarihleri ve Tutarları State
 const [taksitTarihleri, setTaksitTarihleri] = useState([getTodayString()]);
 const [taksitTutarlari, setTaksitTutarlari] = useState(['']);

 const splitTutarIntoIntegers = (totalVal, count) => {
 const total = Math.round(parseFloat(totalVal) || 0);
 const n = Math.max(1, parseInt(count) || 1);
 if (total <= 0) return Array(n).fill('');
 if (n === 1) return [total];
 let base = Math.round((total / n) / 50) * 50;
 if (base <= 0 || base * (n - 1) >= total) {
   base = Math.floor(total / n);
 }
 const last = total - base * (n - 1);
 return Array.from({ length: n }, (_, idx) => (idx === n - 1 ? last : base));
 };

 useEffect(() => {
 fetchOgrencilerVeOdemeler();
 }, []);

 useEffect(() => {
 if (kasaStartDate || kasaEndDate) {
 setActiveMainTab('tahsilatlar');
 }
 }, [kasaStartDate, kasaEndDate]);

 const fetchSelectedOgrenciSiniflari = async (ogrenciId) => {
 if (!ogrenciId) {
 setSelectedOgrenciSiniflari([]);
 return;
 }
 try {
 setSelectedOgrenciSinifLoading(true);
 const res = await getOgrenciSiniflar(ogrenciId, true);
 setSelectedOgrenciSiniflari(res.data || []);
 } catch (err) {
 console.error('Modal öğrenci dersleri getirilemedi:', err);
 setSelectedOgrenciSiniflari([]);
 } finally {
 setSelectedOgrenciSinifLoading(false);
 }
 };

 useEffect(() => {
 if (selectedOgrenci?.id) {
 fetchSelectedOgrenciSiniflari(selectedOgrenci.id);
 } else {
 setSelectedOgrenciSiniflari([]);
 }
 }, [selectedOgrenci?.id]);

 const handleToggleSinifBurs = (sinifItem) => {
 const nextBurslu = !sinifItem.burslu;
 openConfirm({
 title: nextBurslu ? 'Branşı Burslu İşaretle' : 'Branş Bursunu Kaldır',
 message: nextBurslu
 ? `"${selectedOgrenci.isim} ${selectedOgrenci.soyisim}" öğrencisini "${sinifItem.sinif_adi}" dersinde BURSLU olarak işaretlemek istiyor musunuz?`
 : `"${selectedOgrenci.isim} ${selectedOgrenci.soyisim}" öğrencisinin "${sinifItem.sinif_adi}" dersindeki burs durumunu kaldırmak istiyor musunuz?`,
 type: nextBurslu ? 'info' : 'warning',
 confirmText: nextBurslu ? 'Evet, Burslu Yap' : 'Evet, Bursu Kaldır',
 onConfirm: async () => {
 try {
 await updateOgrenciSinifBurs(sinifItem.id, nextBurslu);
 setSelectedOgrenciSiniflari(prev => prev.map(item => item.id === sinifItem.id ? { ...item, burslu: nextBurslu } : item));
 showToast(nextBurslu ? `🏅 "${sinifItem.sinif_adi}" dersi burslu olarak işaretlendi.` : `✅ "${sinifItem.sinif_adi}" dersinin burs durumu kaldırıldı.`);
 await fetchOgrencilerVeOdemeler(selectedOgrenci.id, true);
 if (String(odemeData.ogrenci_id) === String(selectedOgrenci.id)) {
 const res = await getOgrenciSiniflar(selectedOgrenci.id, true);
 setOgrenciSiniflari(res.data || []);
 }
 } catch (err) {
 showToast('❌ Burs durumu güncellenemedi: ' + (err.response?.data?.detail || err.message));
 }
 }
 });
 };

 // Taksit sayısı veya başlangıç tarihi değiştiğinde taksit tarihlerini otomatik hesapla
 useEffect(() => {
 const count = parseInt(odemeData.taksit_sayisi) || 1;
 const baseDateStr = odemeData.tarih || getTodayString();
 const baseDate = new Date(baseDateStr);

 const dates = [];
 for (let i = 0; i < count; i++) {
 if (i === 0) {
 dates.push(baseDateStr);
 } else {
 const nextDate = new Date(baseDate);
 nextDate.setMonth(nextDate.getMonth() + i);
 dates.push(nextDate.toISOString().split('T')[0]);
 }
 }
 setTaksitTarihleri(dates);
 }, [odemeData.taksit_sayisi, odemeData.tarih]);

 const fetchOgrencilerVeOdemeler = async (autoOpenStudentId = null, silent = false) => {
 try {
 if (!silent && ogrenciler.length === 0) setLoading(true);
 const [ogrenciRes, odemeRes] = await Promise.all([
 getOgrenciler(undefined, true),
 getOdemeler(true).catch(() => ({ data: [] }))
 ]);
 const rawOgrenciler = ogrenciRes.data || [];
 const odemelerList = odemeRes.data || [];
 setOdemeler(odemelerList);

 const now = new Date();
 now.setHours(23, 59, 59, 999);
 const sevenDaysLater = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

 const enrichedOgrenciler = rawOgrenciler.map((o) => {
 const studentOdemeler = odemelerList.filter((p) => Number(p.ogrenci_id) === Number(o.id));
 
 // Son ödeme tarihi (Ödendi durumundakilerden en sonuncusu)
 const odenenler = studentOdemeler.filter((p) => p.durum === 'Ödendi');
 odenenler.sort((a, b) => new Date(b.tarih || 0) - new Date(a.tarih || 0));
 const sonOdeme = odenenler.length > 0 ? odenenler[0].tarih : o.son_odeme_tarihi;

 // Vadesi gelmiş / gecikmiş ödeme kontrolü
 const hasOverdue = studentOdemeler.some((p) => {
 if (p.durum === 'Bekliyor' || p.durum === 'Gecikti') {
 if (!p.tarih) return true;
 return new Date(p.tarih) <= now;
 }
 return false;
 });

 // 7 gün içinde yaklaşan ödeme kontrolü
 let minApproachingDays = null;
 const hasApproaching = studentOdemeler.some((p) => {
 if (p.durum === 'Bekliyor' || p.durum === 'Gecikti') {
 if (!p.tarih) return false;
 const pDate = new Date(p.tarih);
 if (pDate > now && pDate <= sevenDaysLater) {
 const diffDays = Math.max(1, Math.ceil((pDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)));
 if (minApproachingDays === null || diffDays < minApproachingDays) {
 minApproachingDays = diffDays;
 }
 return true;
 }
 }
 return false;
 });

 // En yakın bekleyen vade tarihi
 const bekleyenler = studentOdemeler.filter((p) => p.durum === 'Bekliyor' || p.durum === 'Gecikti');
 bekleyenler.sort((a, b) => new Date(a.tarih || 0) - new Date(b.tarih || 0));
 const enYakinVade = bekleyenler.length > 0 ? bekleyenler[0].tarih : null;

 return { 
 ...o, 
 son_odeme_tarihi: sonOdeme,
 gecikmis_odeme_var_mi: hasOverdue,
 yaklasan_odeme_var_mi: hasApproaching,
 yaklasan_gun_sayisi: minApproachingDays,
 en_yakin_vade_tarihi: enYakinVade,
 bekleyen_odeme_sayisi: bekleyenler.length
 };
 });

 setOgrenciler(enrichedOgrenciler);

 const targetId = autoOpenStudentId || (selectedOgrenci ? selectedOgrenci.id : null);
 if (targetId) {
 const updatedSelected = enrichedOgrenciler.find(s => Number(s.id) === Number(targetId));
 if (updatedSelected) {
 setSelectedOgrenci(updatedSelected);
 }
 }
 } catch (err) {
 console.error('Veriler getirilemedi:', err);
 } finally {
 setLoading(false);
 }
 };

 const handleOgrenciChange = async (e) => {
 const selectedId = e.target.value;
 setOdemeData((prev) => ({
 ...prev,
 ogrenci_id: selectedId,
 sinif_adi: '',
 eklenecek_ders_hakki: 0,
 }));
 setOgrenciSiniflari([]);

 if (selectedId) {
 try {
 setSinifLoading(true);
 const res = await getOgrenciSiniflar(selectedId);
 setOgrenciSiniflari(res.data || []);
 } catch (err) {
 console.error('Öğrenci dersleri getirilemedi:', err);
 } finally {
 setSinifLoading(false);
 }
 }
 };

 const handleTaksitTarihChange = (index, newDate) => {
 const updated = [...taksitTarihleri];
 updated[index] = newDate;
 setTaksitTarihleri(updated);
 };

 const handleMainTutarChange = (valStr) => {
 setOdemeData((prev) => {
 const nextTutar = valStr;
 setTaksitTutarlari(splitTutarIntoIntegers(nextTutar, prev.taksit_sayisi));
 return { ...prev, tutar: nextTutar };
 });
 };

 const handleTaksitSayisiChange = (newCountVal) => {
 const count = Number(newCountVal) || 1;
 setOdemeData((prev) => {
 setTaksitTutarlari(splitTutarIntoIntegers(prev.tutar, count));
 return { ...prev, taksit_sayisi: count };
 });
 };

 const handleTaksitTutarChange = (index, valStr) => {
 const count = parseInt(odemeData.taksit_sayisi) || 1;
 const updated = Array.from({ length: count }, (_, i) => taksitTutarlari[i] ?? '');
 const numericVal = valStr === '' ? '' : Math.max(0, Math.round(Number(valStr) || 0));
 updated[index] = numericVal;

 const totalTarget = Math.round(parseFloat(odemeData.tutar) || 0);
 const sumUpToIndex = updated
   .slice(0, index + 1)
   .reduce((acc, v) => acc + (Number(v) || 0), 0);

 if (totalTarget > 0 && index < count - 1 && sumUpToIndex <= totalTarget) {
   const remainingTotal = totalTarget - sumUpToIndex;
   const remainingCount = count - (index + 1);
   const remSplit =remainingTotal > 0 ? splitTutarIntoIntegers(remainingTotal, remainingCount) : Array(remainingCount).fill(0);
   for (let j = index + 1; j < count; j++) {
     updated[j] = remSplit[j - (index + 1)];
   }
 } else {
   const newSum = updated.reduce((acc, v) => acc + (Number(v) || 0), 0);
   setOdemeData((prev) => ({ ...prev, tutar: newSum > 0 ? String(newSum) : '' }));
 }

 setTaksitTutarlari(updated);
 };

 const handleOdemeSubmit = async (e) => {
 e.preventDefault();
 const isBursluMode = odemeData.odeme_turu === 'Burslu';
 if (!odemeData.ogrenci_id) {
 showToast('⚠️ Lütfen öğrenci seçiniz.');
 return;
 }
 if (isBursluMode) {
 if (!odemeData.sinif_adi) {
 showToast('⚠️ Burslu kayıt için lütfen burs uygulanacak ders / branşı seçiniz.');
 return;
 }
 const targetStudentId = Number(odemeData.ogrenci_id);
 try {
 await createOdeme({
 ogrenci_id: targetStudentId,
 tutar: 0,
 odeme_turu: 'Burslu',
 odeme_periyodu: 'Burslu',
 taksit_sayisi: 1,
 tarih: odemeData.tarih,
 odeme_yontemi: 'Burslu',
 durum: 'Ödendi',
 sinif_adi: odemeData.sinif_adi,
 eklenecek_ders_hakki: Number(odemeData.eklenecek_ders_hakki || 0),
 aciklama: odemeData.aciklama || null,
 });
 showToast('🏅 Burslu ders kaydı başarıyla işlendi! Detaylar açılıyor...');
 setOdemeData({
 ogrenci_id: '',
 sinif_adi: '',
 eklenecek_ders_hakki: 0,
 tutar: '',
 odeme_turu: 'Kurs Ücreti',
 odeme_periyodu: 'Aylık',
 taksit_sayisi: 1,
 tarih: getTodayString(),
 odeme_yontemi: 'Nakit',
 durum: 'Ödendi',
 aciklama: '',
 });
 setTaksitTutarlari(['']);
 setOgrenciSiniflari([]);
 setModalTab('tumu');
 await fetchOgrencilerVeOdemeler(targetStudentId);
 await fetchSelectedOgrenciSiniflari(targetStudentId);
 } catch (err) {
 const detail = err.response?.data?.detail || 'Burslu kayıt işlemi başarısız.';
 showToast(`❌ Hata: ${detail}`);
 }
 return;
 }
 if (!odemeData.tutar) {
 showToast('⚠️ Lütfen öğrenci ve tutar giriniz.');
 return;
 }
 const targetStudentId = Number(odemeData.ogrenci_id);
 const count = Number(odemeData.taksit_sayisi) || 1;
 const cleanTaksitTutarlari = count > 1
   ? Array.from({ length: count }, (_, i) => Math.round(Number(taksitTutarlari[i]) || 0))
   : null;
 const finalTutar = count > 1
   ? cleanTaksitTutarlari.reduce((acc, v) => acc + v, 0)
   : Math.round(Number(odemeData.tutar) || 0);
 try {
 await createOdeme({
 ogrenci_id: targetStudentId,
 tutar: finalTutar,
 odeme_turu: odemeData.odeme_turu,
 odeme_periyodu: odemeData.odeme_periyodu,
 taksit_sayisi: count,
 tarih: odemeData.tarih,
 odeme_yontemi: odemeData.odeme_yontemi,
 durum: odemeData.durum,
 sinif_adi: odemeData.sinif_adi || null,
 eklenecek_ders_hakki: Number(odemeData.eklenecek_ders_hakki || 0),
 taksit_tarihleri: count > 1 ? taksitTarihleri : null,
 taksit_tutar_listesi: cleanTaksitTutarlari,
 aciklama: odemeData.aciklama || null,
 });
 showToast('✅ Ödeme başarıyla işlendi! Detay & Taksitler açılıyor...');
 setOdemeData({
 ogrenci_id: '',
 sinif_adi: '',
 eklenecek_ders_hakki: 0,
 tutar: '',
 odeme_turu: 'Kurs Ücreti',
 odeme_periyodu: 'Aylık',
 taksit_sayisi: 1,
 tarih: getTodayString(),
 odeme_yontemi: 'Nakit',
 durum: 'Ödendi',
 aciklama: '',
 });
 setTaksitTutarlari(['']);
 setOgrenciSiniflari([]);
 setModalTab('tumu');
 await fetchOgrencilerVeOdemeler(targetStudentId);
 } catch (err) {
 const detail = err.response?.data?.detail || 'Ödeme işlemi başarısız.';
 showToast(`❌ Hata: ${detail}`);
 }
 };

 const handleQuickOdendiIsaretle = async (odemeRecord) => {
 const todayStr = getTodayString();
 setOdemeler(prev => prev.map(p => p.id === odemeRecord.id ? { ...p, durum: 'Ödendi', tarih: todayStr, odeme_yontemi: odemeRecord.odeme_yontemi || 'Nakit' } : p));
 showToast('✅ Ödeme "Ödendi" olarak işaretlendi ve bakiyeye aktarıldı!');
 try {
 await odemeTahsilEt(odemeRecord.id, {
 odeme_yontemi: odemeRecord.odeme_yontemi || 'Nakit',
 tarih: todayStr
 });
 fetchOgrencilerVeOdemeler(null, true);
 } catch (err) {
 fetchOgrencilerVeOdemeler(null, true);
 showToast('❌ Hata: ' + (err.response?.data?.detail || err.message));
 }
 };

 const handleOpenTahsilatModal = (p) => {
 setTahsilatModalOdeme(p);
 setTahsilatYontemi(p.odeme_yontemi || 'Nakit');
 setTahsilatTarihi(getTodayString());
 setTahsilatAciklama(p.aciklama || '');
 };

 const handleTahsilEtSubmit = async () => {
 if (!tahsilatModalOdeme) return;
 const targetOdeme = tahsilatModalOdeme;
 const yontem = tahsilatYontemi;
 const tarih = tahsilatTarihi;
 const aciklama = tahsilatAciklama;
 setOdemeler(prev => prev.map(p => p.id === targetOdeme.id ? { ...p, durum: 'Ödendi', odeme_yontemi: yontem, tarih: tarih, aciklama: aciklama || p.aciklama } : p));
 setTahsilatModalOdeme(null);
 showToast('✅ Ödeme başarıyla tahsil edildi ve bakiyeye işlendi!');
 try {
 await odemeTahsilEt(targetOdeme.id, {
 odeme_yontemi: yontem,
 tarih: tarih,
 aciklama: aciklama
 });
 fetchOgrencilerVeOdemeler(null, true);
 } catch (err) {
 fetchOgrencilerVeOdemeler(null, true);
 showToast('❌ Tahsilat hatası: ' + (err.response?.data?.detail || err.message));
 }
 };

 const handleOpenEditModal = (p) => {
 let dateStr = getTodayString();
 if (p.tarih) {
 try {
 dateStr = new Date(p.tarih).toISOString().split('T')[0];
 } catch {
 dateStr = getTodayString();
 }
 }
 setEditingOdeme({
 id: p.id,
 tutar: p.tutar,
 tarih: dateStr,
 odeme_yontemi: p.odeme_yontemi || 'Nakit',
 aciklama: p.aciklama || ''
 });
 };

 const handleEditOdemeSubmit = async (e) => {
 e.preventDefault();
 if (!editingOdeme) return;
 const targetEdit = { ...editingOdeme, tutar: Number(editingOdeme.tutar) };
 setOdemeler(prev => prev.map(p => p.id === targetEdit.id ? { ...p, tutar: targetEdit.tutar, tarih: targetEdit.tarih, odeme_yontemi: targetEdit.odeme_yontemi, aciklama: targetEdit.aciklama } : p));
 setEditingOdeme(null);
 showToast('✅ Ödeme kaydı başarıyla güncellendi!');
 try {
 await updateOdeme(targetEdit.id, {
 tutar: targetEdit.tutar,
 tarih: targetEdit.tarih,
 odeme_yontemi: targetEdit.odeme_yontemi,
 aciklama: targetEdit.aciklama
 });
 fetchOgrencilerVeOdemeler(null, true);
 } catch (err) {
 fetchOgrencilerVeOdemeler(null, true);
 showToast('❌ Güncelleme hatası: ' + (err.response?.data?.detail || err.message));
 }
 };

 const handleDeleteOdemeRecord = (odemeId) => {
 openConfirm({
 title: 'Ödeme Kaydı Silme Onayı',
 message: 'Bu ödeme/taksit kaydını silmek istediğinize emin misiniz?',
 type: 'danger',
 confirmText: 'Ödeme Kaydını Sil',
 onConfirm: async () => {
 setOdemeler(prev => prev.filter(p => p.id !== odemeId));
 showToast('✅ Ödeme kaydı silindi.');
 try {
 await deleteOdeme(odemeId);
 fetchOgrencilerVeOdemeler(null, true);
 if (selectedOgrenci?.id) {
 fetchSelectedOgrenciSiniflari(selectedOgrenci.id);
 }
 } catch (err) {
 fetchOgrencilerVeOdemeler(null, true);
 showToast('❌ Silme hatası: ' + (err.response?.data?.detail || err.message));
 }
 }
 });
 };

 const handleOdemeGeriAl = (p) => {
 const confirmMsg = `₺${formatTL(p.tutar)} tutarındaki tahsil edilmiş ödemeyi tekrar ALINACAKLAR / BEKLEYENLER listesine taşımak istediğinize emin misiniz?`;
 openConfirm({
 title: 'Ödemeyi Geri Alma Onayı',
 message: confirmMsg,
 type: 'warning',
 confirmText: 'Geri Al ve Alacaklara Taşı',
 onConfirm: async () => {
 setOdemeler(prev => prev.map(item => item.id === p.id ? { ...item, durum: 'Bekliyor' } : item));
 showToast('↩️ Ödeme tekrar Alınacaklar listesine taşındı ve bakiye güncellendi.');
 try {
 await odemeGeriAl(p.id);
 fetchOgrencilerVeOdemeler(null, true);
 } catch (err) {
 fetchOgrencilerVeOdemeler(null, true);
 console.error('Ödeme geri alma hatası:', err);
 showToast('❌ İşlem gerçekleştirilemedi: ' + (err.response?.data?.detail || err.message));
 }
 }
 });
 };

 const currentUser = (() => {
 try {
 return JSON.parse(localStorage.getItem('user') || '{}');
 } catch {
 return {};
 }
 })();
 const roleLower = (currentUser?.rol || '').toLowerCase();
 const isAdmin = roleLower.includes('yönetici') || roleLower.includes('yonetici') || roleLower.includes('admin') || roleLower.includes('super') || roleLower.includes('süper');
 
 const filteredOdemelerForKasa = odemeler.filter(p => {
   if (p.durum !== 'Ödendi') return false;
   if (!p.tarih) return !(kasaStartDate || kasaEndDate);
   const pDateStr = typeof p.tarih === 'string' ? p.tarih.slice(0, 10) : new Date(p.tarih).toISOString().slice(0, 10);

   if (kasaStartDate && pDateStr < kasaStartDate) return false;
   if (kasaEndDate && pDateStr > kasaEndDate) return false;
   return true;
 });

 const totalKasaFromOdemeler = filteredOdemelerForKasa.reduce((acc, curr) => acc + (Number(curr.tutar) || 0), 0);
 const totalStudentBakiye = ogrenciler.reduce((acc, o) => acc + (Number(o.bakiye) || 0), 0);
 const totalKasa = (kasaStartDate || kasaEndDate)
   ? totalKasaFromOdemeler
   : Math.max(totalKasaFromOdemeler, totalStudentBakiye);

 const tutarNum = parseFloat(odemeData.tutar) || 0;
 const taksitNum = parseInt(odemeData.taksit_sayisi) || 1;
 const taksitBasinaTutar = tutarNum > 0 ? formatTL(tutarNum / taksitNum) : '0,00';

 // Filtreleme ve Sıralama Mantığı
 const filteredOgrenciler = ogrenciler.filter((o) => {
 // Vade Filtresi
 if (vadeFilter === 'gecikmis' && !o.gecikmis_odeme_var_mi) return false;
 if (vadeFilter === 'yaklasan' && !o.yaklasan_odeme_var_mi) return false;
 if (vadeFilter === 'bekleyen' && o.bekleyen_odeme_sayisi === 0) return false;
 if (vadeFilter === 'burslu' && !o.burslu_mu) return false;
 if (vadeFilter === 'sorunsuz' && o.bekleyen_odeme_sayisi > 0) return false;

 if (!searchTerm.trim()) return true;
 const term = searchTerm.toLowerCase().trim();
 const name = `${o.isim} ${o.soyisim}`.toLowerCase();
 const phone = (o.telefon || '').toLowerCase();
 const tc = (o.tc || '').toLowerCase();
 const classes = (o.sinif_isimleri || []).join(' ').toLowerCase();
 const bursMatch = o.burslu_mu && ('burslu'.includes(term) || (o.burslu_siniflar || []).join(' ').toLowerCase().includes(term));
 return name.includes(term) || String(o.id) === term || phone.includes(term) || tc.includes(term) || classes.includes(term) || bursMatch;
 });

 const selectedFormOgrenci = ogrenciler.find(o => String(o.id) === String(odemeData.ogrenci_id));

 const filteredFormOgrenciler = ogrenciler.filter((o) => {
 if (String(o.id) === String(odemeData.ogrenci_id)) return true;
 if (!formStudentSearchQuery.trim()) return true;
 const term = formStudentSearchQuery.toLowerCase().trim();
 const name = `${o.isim} ${o.soyisim}`.toLowerCase();
 const phone = (o.telefon || '').toLowerCase();
 const tc = (o.tc || '').toLowerCase();
 return name.includes(term) || String(o.id) === term || phone.includes(term) || tc.includes(term);
 });

 const handleOgrenciSelectDirect = async (ogrenciId) => {
 setOdemeData(prev => ({ ...prev, ogrenci_id: ogrenciId, sinif_adi: '' }));
 if (ogrenciId) {
 try {
 setSinifLoading(true);
 const res = await getOgrenciSiniflar(ogrenciId, true);
 const fetchedSiniflar = res.data || [];
 setOgrenciSiniflari(fetchedSiniflar);
 if (fetchedSiniflar.length === 1) {
 setOdemeData(prev => prev.odeme_turu === 'Burslu' ? { ...prev, sinif_adi: fetchedSiniflar[0].sinif_adi } : prev);
 }
 } catch (err) {
 console.error('Öğrenci dersleri getirilemedi:', err);
 } finally {
 setSinifLoading(false);
 }
 } else {
 setOgrenciSiniflari([]);
 }
 };

 useEffect(() => {
 if (location.state?.autoSelectStudentId) {
 handleOgrenciSelectDirect(location.state.autoSelectStudentId);
 window.history.replaceState({}, document.title);
 }
 }, [location.state]);

 const sortedOgrenciler = [...filteredOgrenciler].sort((a, b) => {
 if (sortOption === 'odeme_tarihi_desc') {
 const dateA = a.son_odeme_tarihi ? new Date(a.son_odeme_tarihi).getTime() : 0;
 const dateB = b.son_odeme_tarihi ? new Date(b.son_odeme_tarihi).getTime() : 0;
 return dateB - dateA;
 }
 if (sortOption === 'odeme_tarihi_asc') {
 const dateA = a.son_odeme_tarihi ? new Date(a.son_odeme_tarihi).getTime() : Infinity;
 const dateB = b.son_odeme_tarihi ? new Date(b.son_odeme_tarihi).getTime() : Infinity;
 return dateA - dateB;
 }
 if (sortOption === 'isim_asc') {
 return `${a.isim} ${a.soyisim}`.localeCompare(`${b.isim} ${b.soyisim}`, 'tr');
 }
 if (sortOption === 'isim_desc') {
 return `${b.isim} ${b.soyisim}`.localeCompare(`${a.isim} ${a.soyisim}`, 'tr');
 }
 if (sortOption === 'bakiye_desc') {
 return (b.bakiye || 0) - (a.bakiye || 0);
 }
 if (sortOption === 'bakiye_asc') {
 return (a.bakiye || 0) - (b.bakiye || 0);
 }
 if (sortOption === 'tarih_desc') {
 return (new Date(b.kayit_tarihi || 0)) - (new Date(a.kayit_tarihi || 0));
 }
 if (sortOption === 'tarih_asc') {
 return (new Date(a.kayit_tarihi || 0)) - (new Date(b.kayit_tarihi || 0));
 }
 return 0;
 });

 // Seçili öğrencinin ödemeleri
 const selectedStudentPayments = selectedOgrenci 
 ? odemeler.filter(p => Number(p.ogrenci_id) === Number(selectedOgrenci.id))
 : [];

 const studentOdenenler = selectedStudentPayments.filter(p => p.durum === 'Ödendi');
 const studentBekleyenler = selectedStudentPayments.filter(p => p.durum === 'Bekliyor' || p.durum === 'Gecikti');

 const nowTime = new Date();
 nowTime.setHours(23, 59, 59, 999);
 const sevenDaysTime = new Date(nowTime.getTime() + 7 * 24 * 60 * 60 * 1000);

 const allBekleyenOdemeler = odemeler.filter((p) => p.durum === 'Bekliyor' || p.durum === 'Gecikti');
 allBekleyenOdemeler.sort((a, b) => new Date(a.tarih || 0) - new Date(b.tarih || 0));

 const allOdenenOdemeler = odemeler.filter((p) => p.durum === 'Ödendi');
 allOdenenOdemeler.sort((a, b) => new Date(b.tarih || 0) - new Date(a.tarih || 0));

 return (
 <div className="space-y-6">
 {/* Toast Notification */}
 {toastMessage && (
 <div className="neo-card fixed bottom-6 right-6 z-[100] px-5 py-3.5 rounded-2xl backdrop-blur-md text-slate-900 dark:text-slate-100 -slate-600/80 flex items-center gap-3 text-sm font-semibold animate-in fade-in slide-in-from-bottom-4 duration-300 max-w-md">
 <span>{toastMessage}</span>
 </div>
 )}

 {/* Top Banner */}
 <div className="neo-card p-6 rounded-2xl -slate-200 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
 <div>
 <h1 className="text-xl font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
 <Wallet className="w-6 h-6 text-[#0284c7]" />
 <span>Ödeme Modülü & Taksit Yönetimi</span>
 </h1>
 <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">Ödeme ve taksit girişleri yapın, tarihleri özelleştirin, vadesi gelen alacakları takip edip tahsil edin.</p>
 </div>

 {isAdmin && (
 <div className="flex flex-col xl:flex-row items-end xl:items-center gap-3">
   <div className="flex items-center gap-2">
     <div className="w-32 sm:w-36">
       <CustomDatePicker
         value={kasaStartDate}
         onChange={(val) => setKasaStartDate(val)}
         placeholder="Başlangıç"
       />
     </div>
     <div className="w-32 sm:w-36">
       <CustomDatePicker
         value={kasaEndDate}
         onChange={(val) => setKasaEndDate(val)}
         placeholder="Bitiş"
       />
     </div>
     {(kasaStartDate || kasaEndDate) && (
       <button 
         onClick={() => { setKasaStartDate(''); setKasaEndDate(''); }}
         className="p-1.5 text-slate-400 hover:text-rose-500 transition-colors rounded-full hover:bg-slate-100 dark:hover:bg-slate-800"
         title="Filtreyi Temizle"
       >
         <X className="w-4 h-4" />
       </button>
     )}
   </div>

   <div
     onClick={() => setActiveMainTab(activeMainTab === 'tahsilatlar' ? 'ogrenciler' : 'tahsilatlar')}
     title="Tahsilat geçmişini görüntülemek için tıklayın"
     className="px-4 py-2 rounded-full flex items-center gap-3 bg-gradient-to-r from-sky-500 to-sky-600 hover:from-sky-600 hover:to-sky-700 transition-colors text-white border-transparent shadow-sm cursor-pointer"
   >
     <div className="text-right">
       <span className="block text-[10px] font-bold uppercase text-sky-50/90">
         {(kasaStartDate || kasaEndDate) ? 'Filtrelenmiş Kasa' : 'Toplam Cari Kasa'}
       </span>
       <span className="text-xl font-bold text-white">₺{formatTL(totalKasa)}</span>
     </div>
   </div>
 </div>
 )}
 </div>

 <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
 
 {/* Payment Entry Form Card */}
 <div className="neo-card rounded-2xl -slate-200 p-6 space-y-4 text-slate-800 dark:text-slate-100">
 <h2 className="text-base font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2 border-b pb-3">
 <PlusCircle className="w-5 h-5 text-[#2eb82e]" />
 <span>Yeni Ödeme Al / Tahsilat</span>
 </h2>

 <form onSubmit={handleOdemeSubmit} className="space-y-3.5">
 {/* Öğrenci Seçiniz (Tek Birleşik Arama & Seçim Çubuğu) */}
 <div className={`relative space-y-1 ${isStudentDropdownOpen ? 'z-50' : ''}`} ref={studentDropdownRef}>
 <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">Öğrenci Seçiniz *</label>
 
 <div 
 onClick={() => setIsStudentDropdownOpen(!isStudentDropdownOpen)}
 className={`flex items-center justify-between gap-2 px-3.5 py-2.5 border rounded-xl cursor-pointer transition ${
 isStudentDropdownOpen ? 'border-[#2eb82e] ring-1 ring-[#2eb82e]' : ' hover:bg-slate-50 dark:hover:bg-slate-800/50'
 }`}
 >
 <div className="flex items-center gap-2.5 flex-1 min-w-0">
 <Search className="w-4 h-4 text-slate-400 shrink-0" />
 {isStudentDropdownOpen ? (
 <input
 type="text"
 autoFocus
 placeholder="Öğrenci adı, ID veya telefon yazın..."
 value={formStudentSearchQuery}
 onChange={(e) => setFormStudentSearchQuery(e.target.value)}
 onClick={(e) => e.stopPropagation()}
 className="w-full bg-transparent text-xs font-bold text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none neo-input"
 />
 ) : selectedFormOgrenci ? (
 <span className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
 {selectedFormOgrenci.isim} {selectedFormOgrenci.soyisim} <span className="text-[#2eb82e] font-semibold">(₺{formatTL(selectedFormOgrenci.bakiye)})</span>
 </span>
 ) : (
 <span className="text-xs font-semibold text-slate-400">-- Öğrenci Ara veya Seçiniz --</span>
 )}
 </div>

 <div className="flex items-center gap-1 shrink-0">
 {odemeData.ogrenci_id && (
 <button
 type="button"
 onClick={(e) => {
 e.stopPropagation();
 handleOgrenciSelectDirect('');
 setFormStudentSearchQuery('');
 }}
 className="p-1 text-slate-400 hover:text-slate-200 transition cursor-pointer"
 title="Seçimi Temizle"
 >
 <X className="w-3.5 h-3.5" />
 </button>
 )}
 <ChevronDown className={`w-4 h-4 text-slate-400 transition-transform duration-200 ${isStudentDropdownOpen ? 'rotate-180 text-[#2eb82e]' : ''}`} />
 </div>
 </div>

 {/* Form doğrulaması için gizli input */}
 <input 
 type="text" 
 required 
 value={odemeData.ogrenci_id} 
 onChange={() => {}}
 className="opacity-0 absolute bottom-0 left-0 w-full h-0 pointer-events-none neo-input" 
 />

 {/* Birleşik Açılır Arama Listesi Paneli */}
 {isStudentDropdownOpen && (
 <div className="absolute left-0 right-0 top-full mt-1 glass-dropdown rounded-2xl z-50 max-h-56 overflow-y-auto p-1.5 space-y-0.5 animate-in fade-in duration-150 custom-scrollbar">
 {filteredFormOgrenciler.length === 0 ? (
 <div className="py-4 text-center text-xs text-slate-500 italic">
 Aradığınız kriterlere uygun öğrenci bulunamadı.
 </div>
 ) : (
 filteredFormOgrenciler.map((o) => {
 const isSelected = String(o.id) === String(odemeData.ogrenci_id);
 return (
 <div
 key={o.id}
 onClick={(e) => {
 e.stopPropagation();
 handleOgrenciSelectDirect(o.id);
 setIsStudentDropdownOpen(false);
 setFormStudentSearchQuery('');
 }}
 className={`flex items-center justify-between px-3 py-2 rounded-lg text-xs font-bold cursor-pointer transition ${
 isSelected 
 ? 'bg-emerald-950/90 text-[#2eb82e] border border-emerald-800/80 ' 
 : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100/50 dark:hover:bg-white/5 dark:hover:text-white'
 }`}
 >
 <div className="flex items-center gap-2 truncate">
 <span className="truncate">{o.isim} {o.soyisim}</span>
 {o.burslu_mu && (
 <span className="text-[10px] font-extrabold px-1.5 py-0.5 rounded-full bg-violet-600 text-white shrink-0">
 Burslu
 </span>
 )}
 {o.telefon && <span className="text-[11px] text-slate-500 font-normal shrink-0">({o.telefon})</span>}
 </div>
 <span className="text-[#2eb82e] px-2 py-0.5 rounded font-mono border shrink-0 ml-2">
 ₺{formatTL(o.bakiye)}
 </span>
 </div>
 );
 })
 )}
 </div>
 )}
 </div>

  {/* Ödeme Türü */}
  <div>
  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">Ödeme Türü *</label>
  <div className="grid grid-cols-3 gap-2">
  <button
  type="button"
  onClick={() => setOdemeData({ ...odemeData, odeme_turu: 'Kurs Ücreti' })}
  className={`py-2 px-2.5 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1 cursor-pointer ${
  odemeData.odeme_turu === 'Kurs Ücreti'
  ? 'bg-gradient-to-r from-emerald-500 to-emerald-600 text-white shadow-sm border-transparent'
  : 'border border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800'
  }`}
  >
  <span>🎓 Kurs</span>
  </button>
  <button
  type="button"
  onClick={() => {
    setOdemeData((prev) => ({
      ...prev,
      odeme_turu: 'Burslu',
      tutar: '0',
      taksit_sayisi: 1,
      sinif_adi: prev.sinif_adi || (ogrenciSiniflari.length === 1 ? ogrenciSiniflari[0].sinif_adi : '')
    }));
    setTaksitTutarlari(['']);
  }}
  className={`py-2 px-2.5 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1 cursor-pointer ${
  odemeData.odeme_turu === 'Burslu'
  ? 'bg-gradient-to-r from-violet-500 to-purple-600 text-white shadow-sm border-transparent'
  : 'border border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800'
  }`}
  >
  <span>🏅 Burslu</span>
  </button>
  <button
  type="button"
  onClick={() => setOdemeData({ ...odemeData, odeme_turu: 'Diğer' })}
  className={`py-2 px-2.5 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1 cursor-pointer ${
  odemeData.odeme_turu === 'Diğer'
  ? 'bg-gradient-to-r from-sky-500 to-sky-600 text-white shadow-sm border-transparent'
  : 'border border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800'
  }`}
  >
  <span>📦 Diğer</span>
  </button>
  </div>
  </div>

 {/* Seçilen Öğrenciye Kayıtlı Ders Seçeneği */}
 {odemeData.ogrenci_id && (
 <div>
 <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1 flex items-center justify-between">
 <span>{odemeData.odeme_turu === 'Burslu' ? 'Burs Uygulanacak Ders / Branş *' : 'Ödeme Yapılan Ders / Branş'}</span>
 <span className={`text-[10px] font-normal ${odemeData.odeme_turu === 'Burslu' ? 'text-violet-500 font-bold' : 'text-slate-400'}`}>
 {odemeData.odeme_turu === 'Burslu' ? '(Zorunlu)' : '(İsteğe Bağlı)'}
 </span>
 </label>
 {odemeData.odeme_turu === 'Burslu' && !sinifLoading && ogrenciSiniflari.length === 0 ? (
 <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/30 text-amber-800 dark:text-amber-300 text-xs flex items-start gap-2">
 <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-500" />
 <span>Bu öğrencinin kayıtlı dersi bulunmuyor. Burs tanımlamak için önce <strong>Kayıt</strong> veya <strong>Sınıflar</strong> ekranından öğrenciyi bir derse ekleyin.</span>
 </div>
 ) : (
 <SearchableSelect
 value={odemeData.sinif_adi}
 onChange={(val) => setOdemeData({ ...odemeData, sinif_adi: val })}
 options={ogrenciSiniflari.map(s => ({
   value: s.sinif_adi,
   label: `${s.sinif_adi} (Mevcut Hak: ${s.kalan_ders_hakki} Ders)${s.burslu ? ' • 🏅 Burslu' : ''}`
 }))}
 placeholder={odemeData.odeme_turu === 'Burslu' ? '-- Burslu Ders / Branş Seçin --' : '-- Genel Ödeme / Cari Bakiye --'}
 searchPlaceholder="Ders ara..."
 />
 )}
 </div>
 )}

 {/* Seçilen Derse Eklenecek Ders Hakkı */}
 {odemeData.sinif_adi && (
 <div>
 <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
 Eklenecek Ders Hakkı (Adet)
 </label>
 <input
 type="number"
 min="0"
 placeholder="0"
 value={odemeData.eklenecek_ders_hakki}
 onChange={(e) => setOdemeData({ ...odemeData, eklenecek_ders_hakki: e.target.value })}
 className="w-full px-3.5 py-2.5 neo-input w-full rounded-full text-sm font-bold text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#2eb82e]"
 />
 </div>
 )}

 <div>
 <CustomDatePicker
 label={odemeData.odeme_turu === 'Burslu' ? 'Burs / İşlem Tarihi *' : 'Ödeme Alınan Tarih (1. Vade) *'}
 value={odemeData.tarih}
 onChange={(newDate) => setOdemeData({ ...odemeData, tarih: newDate })}
 />
 </div>

 {/* Burslu Bilgilendirme ve Açıklama Alanı */}
 {odemeData.odeme_turu === 'Burslu' ? (
 <>
 <div className="p-3 rounded-xl flex items-start gap-2.5 text-xs bg-violet-50 dark:bg-violet-500/10 text-violet-800 dark:text-violet-300 border border-violet-200 dark:border-violet-500/25 shadow-sm">
 <Award className="w-4 h-4 text-violet-500 shrink-0 mt-0.5" />
 <span>
 Seçilen branş <strong>Burslu (₺0,00)</strong> olarak kaydedilir. Kasa bakiyesine eklenmez ve gelecek vade/alacak oluşturulmaz. Ders hakkı normal öğrenciler gibi tanımlanıp yoklamada düşer.
 </span>
 </div>
 <div>
 <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Burs Açıklaması / Notu (İsteğe Bağlı)</label>
 <input
 type="text"
 placeholder="Örn: Başarı Bursu, Kurum Bursu..."
 value={odemeData.aciklama}
 onChange={(e) => setOdemeData({ ...odemeData, aciklama: e.target.value })}
 className="w-full px-3.5 py-2.5 neo-input w-full rounded-full text-sm font-bold text-slate-900 dark:text-slate-100 focus:outline-none focus:border-violet-500 placeholder-slate-400"
 />
 </div>
 </>
 ) : (
 <>
 <div>
 <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Ödenecek Toplam Tutar (₺) *</label>
 <input
 type="number"
 step="1"
 min="0"
 required
 placeholder="Örn: 13000"
 value={odemeData.tutar}
 onChange={(e) => handleMainTutarChange(e.target.value)}
 className="w-full px-3.5 py-2.5 neo-input w-full rounded-full text-sm font-bold text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#2eb82e] placeholder-slate-400 dark:placeholder-slate-500"
 />
 </div>

 {/* Diğer Seçildiyse Açıklama Inputu */}
 {odemeData.odeme_turu === 'Diğer' && (
 <div>
 <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Açıklama (Ne Ödemesi?)</label>
 <input
 type="text"
 placeholder="Örn: Sınav Ücreti"
 value={odemeData.aciklama}
 onChange={(e) => setOdemeData({ ...odemeData, aciklama: e.target.value })}
 className="w-full px-3.5 py-2.5 neo-input w-full rounded-full text-sm font-bold text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#2eb82e] placeholder-slate-400"
 />
 </div>
 )}

 {/* Ödeme Periyodu: Aylık / Senelik (Sadece Kurs Ücreti için) */}
 {odemeData.odeme_turu === 'Kurs Ücreti' && (
  <div>
  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">Ödeme Periyodu *</label>
  <div className="grid grid-cols-2 gap-2">
  <button
  type="button"
  onClick={() => setOdemeData({ ...odemeData, odeme_periyodu: 'Aylık' })}
  className={`py-2 px-3 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 ${
  odemeData.odeme_periyodu === 'Aylık'
  ? 'bg-gradient-to-r from-emerald-500 to-emerald-600 text-white shadow-sm border-transparent'
  : 'border border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800'
  }`}
  >
  <span>📅 Aylık (4 Hafta)</span>
  </button>
  <button
  type="button"
  onClick={() => setOdemeData({ ...odemeData, odeme_periyodu: 'Senelik' })}
  className={`py-2 px-3 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 ${
  odemeData.odeme_periyodu === 'Senelik'
  ? 'bg-gradient-to-r from-sky-500 to-sky-600 text-white shadow-sm border-transparent'
  : 'border border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800'
  }`}
  >
  <span>📆 Senelik / Peşin</span>
  </button>
  </div>
  {/* Aylık Ödeme Bilgilendirmesi */}
  {odemeData.odeme_periyodu === 'Aylık' && taksitNum === 1 && (
  <div className="p-3 mt-3 rounded-xl flex items-start gap-2.5 text-xs bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-500/20 shadow-sm">
  <Info className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
  <span>Aylık ödeme alındığında, <strong>4 hafta (28 gün)</strong> sonrası için otomatik olarak <em>"Bekliyor"</em> durumunda gelecek dönem alacak kaydı oluşturulur.</span>
  </div>
  )}
  </div>
  )}

 {/* Taksit Seçenekleri (2 - 12 Taksit) */}
 <div>
 <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Taksit Seçeneği *</label>
 <SearchableSelect
 value={odemeData.taksit_sayisi}
 onChange={(val) => handleTaksitSayisiChange(val)}
 options={[
   { value: 1, label: 'Tek Çekim / Peşin (1 Taksit)' },
   { value: 2, label: '2 Taksit' },
   { value: 3, label: '3 Taksit' },
   { value: 4, label: '4 Taksit' },
   { value: 5, label: '5 Taksit' },
   { value: 6, label: '6 Taksit' },
   { value: 7, label: '7 Taksit' },
   { value: 8, label: '8 Taksit' },
   { value: 9, label: '9 Taksit' },
   { value: 10, label: '10 Taksit' },
   { value: 11, label: '11 Taksit' },
   { value: 12, label: '12 Taksit' }
 ]}
 placeholder="-- Taksit Seçin --"
 searchPlaceholder="Taksit ara..."
 />
 </div>

 {/* Özelleştirilebilir Taksit Tarihleri & Tutarları Girişi */}
 {taksitNum > 1 && (
  <div className="p-3.5 border border-slate-200 dark:border-slate-700/80 rounded-2xl space-y-2.5">
  <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-700/80 pb-2">
 <span className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
 <Calendar className="w-3.5 h-3.5 text-[#0284c7]" />
 <span>Taksit Vade & Tutarları</span>
 </span>
 <span className="text-[11px] text-emerald-600 dark:text-emerald-400 font-bold">
 Toplam: ₺{formatTL(taksitTutarlari.slice(0, taksitNum).reduce((acc, v) => acc + (Number(v) || 0), 0))}
 </span>
 </div>
 <div className="space-y-2.5 max-h-64 overflow-y-auto overflow-x-hidden pr-1">
 {taksitTarihleri.map((tarihVal, idx) => (
  <div key={idx} className="p-2.5 rounded-xl bg-slate-100/50 dark:bg-slate-800/40 border border-slate-200/70 dark:border-slate-700/60 space-y-2">
  <div className="flex items-center justify-between">
  <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
  {idx + 1}. Taksit
  </span>
  {idx === 0 ? (
  <span className="text-[10px] px-2 py-0.5 rounded-full font-bold bg-[#2eb82e] text-white shadow-sm">
  Bugün Alınacak
  </span>
  ) : (
  <span className="text-[10px] px-2 py-0.5 rounded-full font-semibold bg-sky-500/15 text-sky-600 dark:text-sky-400">
  Gelecek Vade
  </span>
  )}
  </div>
  <div className="grid grid-cols-12 gap-2 items-center">
  <div className="col-span-7">
  <CustomDatePicker
  value={tarihVal}
  onChange={(newDate) => handleTaksitTarihChange(idx, newDate)}
  />
  </div>
  <div className="col-span-5 relative">
  <input
  type="number"
  step="1"
  min="0"
  placeholder="Tutar"
  value={taksitTutarlari[idx] ?? ''}
  onChange={(e) => handleTaksitTutarChange(idx, e.target.value)}
  className="w-full pl-3 pr-6 py-2.5 neo-input rounded-full text-xs font-bold text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#2eb82e]"
  />
  <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400 pointer-events-none">
  ₺
  </span>
  </div>
  </div>
 </div>
 ))}
 </div>
 </div>
 )}

 <div>
 <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Ödeme Yöntemi</label>
 <SearchableSelect
 value={odemeData.odeme_yontemi}
 onChange={(val) => setOdemeData({ ...odemeData, odeme_yontemi: val })}
 options={[
   { value: 'Nakit', label: 'Nakit' },
   { value: 'Kredi Kartı', label: 'Kredi Kartı' },
   { value: 'Havale/EFT', label: 'Havale/EFT' }
 ]}
 placeholder="-- Ödeme Yöntemi Seçin --"
 searchPlaceholder="Yöntem ara..."
 />
 </div>
 </>
 )}

 <button
 type="submit"
 className={`w-full py-3 text-white font-bold text-sm rounded-full transition mt-2 flex items-center justify-center gap-2 cursor-pointer ${
   odemeData.odeme_turu === 'Burslu'
     ? 'bg-gradient-to-r from-violet-600 to-purple-600 hover:from-violet-700 hover:to-purple-700 shadow-md'
     : '-emerald-900/30 neo-button-primary'
 }`}
 >
 {odemeData.odeme_turu === 'Burslu' ? (
   <>
     <Award className="w-4 h-4" />
     <span>Burslu Kaydı İşle</span>
   </>
 ) : (
   <>
     <CheckCircle className="w-4 h-4" />
     <span>Ödemeyi İşle</span>
   </>
 )}
 </button>
 </form>
 </div>

 {/* Student Balances & Status Table */}
 <div className="lg:col-span-2 neo-card p-6 space-y-4">
 
 {/* Tabs Header */}
 <div className="flex border-b border-slate-200 dark:border-slate-700/60 mb-2 gap-2 px-1">
   <button
     onClick={() => setActiveMainTab('ogrenciler')}
     className={`py-2.5 px-4 text-sm font-bold border-b-2 transition-colors ${
       activeMainTab === 'ogrenciler'
         ? 'border-[#0284c7] text-[#0284c7]'
         : 'border-transparent text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200'
     }`}
   >
     Öğrenci Bakiyeleri & Durum
   </button>
   <button
     onClick={() => setActiveMainTab('tahsilatlar')}
     className={`py-2.5 px-4 text-sm font-bold border-b-2 transition-colors flex items-center gap-2 ${
       activeMainTab === 'tahsilatlar'
         ? 'border-[#2eb82e] text-[#2eb82e]'
         : 'border-transparent text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200'
     }`}
   >
     Tahsilat Geçmişi (Ödemeler)
   </button>
 </div>

 {activeMainTab === 'ogrenciler' && (
 <div className="space-y-4 animate-in fade-in duration-300">
 <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 border-b pb-3">
 <div>
 <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
 <CreditCard className="w-5 h-5 text-[#0284c7]" />
 <span>Öğrenci Bakiyeleri & Tahsilat Durumu</span>
 </h2>
 <p className="text-xs text-slate-400 mt-0.5">Öğrenciye tıklayarak ödeme geçmişini ve gelecek taksitlerini inceleyebilirsiniz.</p>
 </div>

 {/* Sıralama Seçenekleri */}
 <div className="flex items-center gap-2">
 <ArrowUpDown className="w-4 h-4 text-slate-400" />
 <SearchableSelect
 value={sortOption}
 onChange={(val) => setSortOption(val)}
 options={[
   { value: 'odeme_tarihi_desc', label: 'Sırala: Ödeme Tarihi (Yeniden Eskiden)' },
   { value: 'odeme_tarihi_asc', label: 'Sırala: Ödeme Tarihi (Eskiden Yeniye)' },
   { value: 'isim_asc', label: 'Sırala: İsme Göre (A - Z)' },
   { value: 'isim_desc', label: 'Sırala: İsme Göre (Z - A)' },
   ...(isAdmin ? [{ value: 'bakiye_desc', label: 'Sırala: Bakiye (En Yüksek)' }] : []),
   ...(isAdmin ? [{ value: 'bakiye_asc', label: 'Sırala: Bakiye (En Düşük)' }] : []),
   { value: 'tarih_desc', label: 'Sırala: Kayıt Tarihi (Yeniden Eskiden)' },
   { value: 'tarih_asc', label: 'Sırala: Kayıt Tarihi (Eskiden Yeniye)' }
 ]}
 placeholder="-- Sıralama Seçin --"
 searchPlaceholder="Sıralama ara..."
 />
 </div>
 
 <div className="relative">
 <SearchableSelect
 value={vadeFilter}
 onChange={(val) => setVadeFilter(val)}
 options={[
   { value: 'hepsi', label: 'Tüm Vade Durumları' },
   { value: 'gecikmis', label: 'Vadesi Gecikenler' },
   { value: 'yaklasan', label: 'Vadesi Yaklaşanlar (7 Gün)' },
   { value: 'bekleyen', label: 'Ödeme Bekleyenler' },
   { value: 'burslu', label: '🏅 Burslu Öğrenciler' },
   { value: 'sorunsuz', label: 'Sorunsuz / Borçsuz' }
 ]}
 placeholder="-- Vade Filtresi --"
 searchPlaceholder="Vade ara..."
 />
 </div>
 </div>

 {/* Arama Çubuğu */}
 <div className="flex justify-between items-center gap-4 flex-wrap">
 <div className="relative flex-1 min-w-[240px]">
 <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
 <input
 type="text"
 placeholder="Öğrenci Adı, ID, Telefon veya TC ile ara..."
 value={searchTerm}
 onChange={(e) => setSearchTerm(e.target.value)}
 className="w-full pl-10 pr-4 py-2 neo-input w-full rounded-full text-xs font-semibold text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-[#0284c7] transition"
 />
 </div>
 <div className="text-xs text-slate-400 font-semibold">
 Listelenen: <span className="text-[#0284c7] font-bold">{sortedOgrenciler.length}</span> Öğrenci
 </div>
 </div>

 <div className="hidden md:block w-full">
 <table className="w-full text-left border-collapse">
 <thead>
 <tr className="border-b text-xs font-bold text-slate-400 tracking-wider">
 <th className="py-3 px-3">ADI SOYADI</th>
 <th className="py-3 px-3">SON ÖDEME TARİHİ</th>
 {isAdmin && <th className="py-3 px-3">CARİ BAKİYE</th>}
 <th className="py-3 px-3">TAHSİLAT / VADE DURUMU</th>
 <th className="py-3 px-3 text-right">İŞLEM</th>
 </tr>
 </thead>
 <tbody className="divide-y divide-slate-700/60 text-sm">
 {loading ? (
 <tr>
 <td colSpan={isAdmin ? 5 : 4} className="text-center py-8 text-slate-400">Yükleniyor...</td>
 </tr>
 ) : sortedOgrenciler.length === 0 ? (
 <tr>
 <td colSpan={isAdmin ? 5 : 4} className="text-center py-8 text-slate-400">Öğrenci bulunamadı.</td>
 </tr>
 ) : (
 sortedOgrenciler.map((o) => {
 const bakiye = o.bakiye || 0;
 const isOverdue = o.gecikmis_odeme_var_mi;
 const isApproaching = !isOverdue && o.yaklasan_odeme_var_mi;

 return (
 <tr 
 key={o.id} 
 onClick={() => setSelectedOgrenci(o)}
 className={`cursor-pointer transition ${
 isOverdue 
 ? 'bg-rose-50 dark:bg-rose-950/20 hover:bg-rose-100 dark:hover:bg-rose-950/40 border-l-4 border-l-rose-500' 
 : isApproaching
 ? 'bg-amber-50/80 dark:bg-amber-950/20 hover:bg-amber-100/80 dark:hover:bg-amber-950/35 border-l-4 border-l-amber-500'
 : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
 }`}
 >
 <td className="py-3.5 px-4 font-bold text-slate-900 dark:text-slate-100 flex items-center flex-wrap gap-2">
 <span>{o.isim} {o.soyisim}</span>
 {o.burslu_mu && (
 <span
   title={`Burslu Branşlar: ${(o.burslu_siniflar || []).join(', ')}`}
   className="text-[10px] font-extrabold px-2 py-0.5 rounded-full inline-flex items-center gap-1 bg-violet-600 text-white shadow-sm"
 >
   <Award className="w-3 h-3" />
   <span>{o.tum_siniflar_burslu_mu ? 'Burslu' : `Burslu (${(o.burslu_siniflar || []).length})`}</span>
 </span>
 )}
 {isOverdue && (
 <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full flex items-center gap-1 -transparent animate-pulse bg-rose-600 hover:bg-rose-700 transition-colors text-white border-transparent shadow-sm">
 <AlertTriangle className="w-3 h-3 text-white" />
 <span>Vadesi Geldi!</span>
 </span>
 )}
 {isApproaching && (
 <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full flex items-center gap-1 bg-amber-500 hover:bg-amber-600 transition-colors text-white border-transparent shadow-sm">
 <Clock className="w-3 h-3 text-white" />
 <span>Yaklaşıyor ({o.yaklasan_gun_sayisi} Gün)</span>
 </span>
 )}
 </td>
 <td className="py-3.5 px-4 text-xs font-semibold text-slate-700 dark:text-slate-300">
 {o.son_odeme_tarihi ? new Date(o.son_odeme_tarihi).toLocaleDateString('tr-TR', { day: '2-digit', month: '2-digit', year: 'numeric' }) : '-'}
 </td>
 {isAdmin && <td className="py-3.5 px-4 font-bold text-slate-900 dark:text-slate-100">₺{formatTL(bakiye)}</td>}
 <td className="py-3.5 px-4">
 {isOverdue ? (
 <span className="-transparent text-xs px-2.5 py-1 rounded-full font-bold inline-flex items-center gap-1 bg-rose-600 hover:bg-rose-700 transition-colors text-white border-transparent shadow-sm">
 <AlertTriangle className="w-3.5 h-3.5" />
 <span>Ödeme Vadesi Gecikti</span>
 </span>
 ) : isApproaching ? (
 <span className="text-xs px-2.5 py-1 rounded-full font-bold inline-flex items-center gap-1 bg-amber-500 hover:bg-amber-600 transition-colors text-white border-transparent shadow-sm">
 <Clock className="w-3.5 h-3.5" />
 <span>Ödeme Yaklaşıyor ({o.yaklasan_gun_sayisi} Gün Kaldı)</span>
 </span>
 ) : o.tum_siniflar_burslu_mu && bakiye === 0 ? (
 <span className="text-xs px-2.5 py-1 rounded-full font-bold inline-flex items-center gap-1 bg-violet-600 hover:bg-violet-700 transition-colors text-white border-transparent shadow-sm">
 <Award className="w-3.5 h-3.5" />
 <span>Burslu</span>
 </span>
 ) : bakiye > 0 ? (
 <span className="text-[#2eb82e] -transparent text-xs px-2.5 py-1 rounded-full font-bold inline-flex items-center gap-1 bg-[#2eb82e] hover:bg-[#269926] transition-colors text-white border-transparent shadow-sm">
 <CheckCircle className="w-3.5 h-3.5" />
 <span>Tahsil Edildi</span>
 </span>
 ) : (
 <span className="-transparent text-xs px-2.5 py-1 rounded-full font-bold inline-flex items-center gap-1 bg-[#0284c7] hover:bg-[#026aa3] transition-colors text-white border-transparent shadow-sm">
 <ArrowDownRight className="w-3.5 h-3.5" />
 <span>Ödeme Bekliyor</span>
 </span>
 )}
 </td>
 <td className="py-3.5 px-4 text-right">
 <button 
 onClick={(e) => {
 e.stopPropagation();
 setSelectedOgrenci(o);
 }}
 className="px-3 py-1.5 hover:bg-slate-100 dark:hover:bg-white/5 text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white rounded-full text-xs font-bold transition inline-flex items-center gap-1"
 >
 <span>Detay & Taksitler</span>
 <ChevronRight className="w-3.5 h-3.5" />
 </button>
 </td>
 </tr>
 );
 })
 )}
 </tbody>
 </table>
 </div>

  {/* MOBİL GÖRÜNÜM (KARTLAR) */}
  <div className="md:hidden space-y-3 mt-4">
  {loading ? (
    <div className="text-center py-8 text-slate-400">Yükleniyor...</div>
  ) : sortedOgrenciler.length === 0 ? (
    <div className="text-center py-8 text-slate-400">Öğrenci bulunamadı.</div>
  ) : (
    sortedOgrenciler.map((o) => {
      const bakiye = o.bakiye || 0;
      const isOverdue = o.gecikmis_odeme_var_mi;
      const isApproaching = !isOverdue && o.yaklasan_odeme_var_mi;

      return (
        <div
          key={o.id}
          onClick={() => setSelectedOgrenci(o)}
          className={`neo-card p-4 rounded-xl border border-slate-100 dark:border-slate-800 space-y-3 shadow-sm bg-white dark:bg-[#15181e] cursor-pointer transition ${
            isOverdue ? '!border-l-4 !border-l-rose-500' : isApproaching ? '!border-l-4 !border-l-amber-500' : ''
          }`}
        >
          <div className="flex justify-between items-start border-b pb-2 border-slate-100 dark:border-slate-800/60">
            <div className="flex flex-col">
              <span className="font-bold text-slate-800 dark:text-slate-100 text-sm flex items-center flex-wrap gap-1.5">
                {o.isim} {o.soyisim}
                {o.burslu_mu && (
                  <span className="text-[10px] font-extrabold px-1.5 py-0.5 rounded-full inline-flex items-center gap-1 bg-violet-600 text-white shadow-sm">
                    <Award className="w-3 h-3" />
                    <span>{o.tum_siniflar_burslu_mu ? 'Burslu' : `Burslu (${(o.burslu_siniflar || []).length})`}</span>
                  </span>
                )}
                {isOverdue && (
                  <span className="text-[10px] font-extrabold px-1.5 py-0.5 rounded-full flex items-center gap-1 -transparent animate-pulse bg-rose-600 text-white shadow-sm">
                    <AlertTriangle className="w-3 h-3" />
                  </span>
                )}
                {isApproaching && (
                  <span className="text-[10px] font-extrabold px-1.5 py-0.5 rounded-full flex items-center gap-1 bg-amber-500 text-white shadow-sm">
                    <Clock className="w-3 h-3" />
                    <span>{o.yaklasan_gun_sayisi}g</span>
                  </span>
                )}
              </span>
            </div>
            {isAdmin && (
              <span className="font-bold text-slate-900 dark:text-slate-100 text-sm">
                ₺{formatTL(bakiye)}
              </span>
            )}
          </div>

          <div className="text-xs text-slate-600 dark:text-slate-300 space-y-2.5">
            <div className="flex justify-between items-center">
              <span className="font-semibold text-slate-500">Son Ödeme:</span>
              <span className="font-bold text-slate-800 dark:text-slate-200">
                {o.son_odeme_tarihi ? new Date(o.son_odeme_tarihi).toLocaleDateString('tr-TR') : '-'}
              </span>
            </div>
            <div className="flex justify-between items-center">
              <span className="font-semibold text-slate-500">Durum:</span>
              {isOverdue ? (
                <span className="-transparent text-[11px] px-2 py-0.5 rounded font-extrabold inline-flex items-center gap-1 bg-rose-600 text-white shadow-sm">
                  <AlertTriangle className="w-3 h-3" /> Gecikti
                </span>
              ) : isApproaching ? (
                <span className="text-[11px] px-2 py-0.5 rounded font-extrabold inline-flex items-center gap-1 bg-amber-500 text-white shadow-sm">
                  <Clock className="w-3 h-3" /> Yaklaşıyor ({o.yaklasan_gun_sayisi} Gün)
                </span>
              ) : o.tum_siniflar_burslu_mu && bakiye === 0 ? (
                <span className="text-[11px] px-2 py-0.5 rounded font-extrabold inline-flex items-center gap-1 bg-violet-600 text-white shadow-sm">
                  <Award className="w-3 h-3" /> Burslu
                </span>
              ) : bakiye > 0 ? (
                <span className="text-[#2eb82e] -transparent text-[11px] px-2 py-0.5 rounded font-extrabold inline-flex items-center gap-1 bg-[#2eb82e] text-white shadow-sm">
                  <CheckCircle className="w-3 h-3" /> Tahsil Edildi
                </span>
              ) : (
                <span className="-transparent text-[11px] px-2 py-0.5 rounded font-extrabold inline-flex items-center gap-1 bg-[#0284c7] text-white shadow-sm">
                  <ArrowDownRight className="w-3 h-3" /> Bekliyor
                </span>
              )}
            </div>
          </div>
          
          <div className="pt-1 border-t border-slate-100 dark:border-slate-800/60 mt-2">
            <button 
              onClick={(e) => {
                e.stopPropagation();
                setSelectedOgrenci(o);
              }}
              className="w-full mt-2 py-2 bg-slate-50 dark:bg-slate-800/50 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 rounded-full border border-slate-200 dark:border-slate-700/50 text-xs font-bold transition flex items-center justify-center gap-1.5"
            >
              <span>Detay & Taksitler</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      );
    })
  )}
  </div>
 </div>
 )}

 {activeMainTab === 'tahsilatlar' && (
 <div className="space-y-4 animate-in fade-in duration-300">
   <div className="flex justify-between items-center mb-2 border-b border-slate-100 dark:border-slate-800 pb-3">
      <h3 className="font-bold text-sm text-slate-800 dark:text-slate-200 flex items-center gap-2">
        <CreditCard className="w-4 h-4 text-[#2eb82e]" />
        {kasaStartDate || kasaEndDate ? 'Filtrelenmiş Tahsilatlar (Ödemeler)' : 'Tüm Tahsilatlar'}
      </h3>
      <span className="text-xs font-bold bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400 px-3 py-1 rounded-full flex items-center gap-1.5 shadow-sm">
        <CheckCircle className="w-3.5 h-3.5" />
        Toplam: ₺{formatTL(totalKasa)}
      </span>
   </div>
   
   <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-700/60">
     <table className="w-full text-left text-xs border-collapse">
       <thead className="bg-slate-50 dark:bg-slate-800/50">
         <tr className="border-b border-slate-200 dark:border-slate-700/60 text-slate-500 dark:text-slate-400 font-bold tracking-wider">
           <th className="py-3 px-4">TARİH</th>
           <th className="py-3 px-4">ÖĞRENCİ</th>
           <th className="py-3 px-4">AÇIKLAMA / TÜR</th>
           <th className="py-3 px-4">YÖNTEM</th>
           <th className="py-3 px-4 text-right">TUTAR</th>
         </tr>
       </thead>
       <tbody className="divide-y divide-slate-200 dark:divide-slate-700/60 font-semibold text-slate-700 dark:text-slate-200">
         {filteredOdemelerForKasa.length === 0 ? (
           <tr>
             <td colSpan={5} className="text-center py-10">
               <div className="flex flex-col items-center justify-center space-y-2">
                 <Clock className="w-8 h-8 text-slate-300 dark:text-slate-600" />
                 <span className="text-slate-500 dark:text-slate-400">Bu tarih aralığında tahsilat bulunmuyor.</span>
               </div>
             </td>
           </tr>
         ) : (
           filteredOdemelerForKasa.sort((a, b) => new Date(b.tarih || 0) - new Date(a.tarih || 0)).map((p) => {
             const ogrenci = ogrenciler.find(o => String(o.id) === String(p.ogrenci_id));
             const ogrenciAd = ogrenci ? `${ogrenci.isim} ${ogrenci.soyisim}` : 'Bilinmeyen Öğrenci';
             
             return (
               <tr key={p.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
                 <td className="py-3.5 px-4 font-bold text-slate-900 dark:text-slate-100">
                   {p.tarih ? new Date(p.tarih).toLocaleDateString('tr-TR', { day: '2-digit', month: '2-digit', year: 'numeric' }) : '-'}
                 </td>
                 <td className="py-3.5 px-4 font-bold text-[#0284c7]">
                   <span 
                     className="cursor-pointer hover:underline flex items-center gap-1.5"
                     onClick={() => { setSelectedOgrenci(ogrenci); }}
                   >
                     {ogrenciAd}
                     <ChevronRight className="w-3 h-3 text-slate-400" />
                   </span>
                 </td>
                 <td className="py-3.5 px-4">
                   <span className="text-slate-600 dark:text-slate-300">{p.aciklama || p.odeme_turu || 'Kurs Ücreti'}</span>
                 </td>
                 <td className="py-3.5 px-4">
                   <span className={`px-2 py-1 rounded font-bold text-[10px] ${
                     p.odeme_turu === 'Burslu' || p.odeme_yontemi === 'Burslu'
                       ? 'bg-violet-600 text-white'
                       : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                   }`}>
                     {p.odeme_turu === 'Burslu' ? '🏅 Burslu' : (p.odeme_yontemi || 'Nakit')}
                   </span>
                 </td>
                 <td className={`py-3.5 px-4 text-right font-extrabold text-sm ${
                   p.odeme_turu === 'Burslu' ? 'text-violet-600 dark:text-violet-400' : 'text-emerald-600 dark:text-emerald-400'
                 }`}>
                   {p.odeme_turu === 'Burslu' ? 'Burslu (₺0)' : `₺${formatTL(p.tutar)}`}
                 </td>
               </tr>
             );
           })
         )}
       </tbody>
     </table>
   </div>
 </div>
 )}

 </div>

</div>

 {/* STUDENT PAYMENT DETAILS MODAL */}
 {selectedOgrenci && (
 <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
 <div className="neo-card rounded-2xl w-full max-w-6xl max-h-[90vh] flex flex-col overflow-hidden animate-in fade-in zoom-in duration-150">
 
 {/* Modal Header */}
 <div className="p-5 border-b flex items-center justify-between">
 <div>
 <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
 <CreditCard className="w-5 h-5 text-[#0284c7]" />
 <span>Öğrenci Ödeme & Taksit Detayları</span>
 </h2>
 <p className="text-xs text-slate-400 mt-0.5 flex items-center flex-wrap gap-2">
 <strong>{selectedOgrenci.isim} {selectedOgrenci.soyisim}</strong>
 {selectedOgrenci.burslu_mu && (
 <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full inline-flex items-center gap-1 bg-violet-600 text-white shadow-sm">
 <Award className="w-3 h-3" />
 <span>{selectedOgrenci.tum_siniflar_burslu_mu ? 'Burslu' : `Burslu Branşlar: ${(selectedOgrenci.burslu_siniflar || []).join(', ')}`}</span>
 </span>
 )}
 </p>
 </div>
 <button
 onClick={() => {
 setSelectedOgrenci(null);
 setTahsilatModalOdeme(null);
 }}
 className="p-2 rounded-full text-slate-400 hover:text-slate-900 dark:text-slate-100 hover: transition"
 >
 <X className="w-5 h-5" />
 </button>
 </div>

 {/* Student Quick Summary Bar */}
 <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-4 border-b text-xs">
 <div className="p-3 border rounded-full text-center flex flex-col items-center justify-center">
 <span className="text-slate-400 block font-semibold">Toplam Cari Bakiye</span>
 <span className="text-base font-bold text-slate-900 dark:text-slate-100">₺{formatTL(studentOdenenler.reduce((acc, p) => acc + (p.tutar || 0), 0) + studentBekleyenler.reduce((acc, p) => acc + (p.tutar || 0), 0))}</span>
 </div>
 <div className="p-3 rounded-full bg-gradient-to-r from-emerald-500 to-emerald-600 transition-colors text-white border-transparent shadow-sm flex flex-col items-center justify-center text-center">
 <span className="text-emerald-50/90 block font-semibold">Tahsil Edilenler</span>
 <span className="text-base font-bold text-white">
 ₺{formatTL(studentOdenenler.reduce((acc, p) => acc + (p.tutar || 0), 0))}
 </span>
 </div>
 <div className="p-3 rounded-full bg-gradient-to-r from-sky-500 to-sky-600 transition-colors text-white border-transparent shadow-sm flex flex-col items-center justify-center text-center">
 <span className="text-sky-50/90 block font-semibold">Alınacak Taksitler</span>
 <span className="text-base font-bold text-white">
 ₺{formatTL(studentBekleyenler.reduce((acc, p) => acc + (p.tutar || 0), 0))}
 </span>
 </div>
  <div className="p-3 border rounded-full flex flex-col items-center justify-center text-center">
 <span className="text-slate-400 block font-semibold">Vade Durumu</span>
 {studentBekleyenler.some(p => p.tarih && new Date(p.tarih) <= nowTime) ? (
 <span className="text-red-400 font-bold flex items-center gap-1">
 <AlertTriangle className="w-3.5 h-3.5" /> Gecikmiş Alacak Var
 </span>
 ) : studentBekleyenler.some(p => p.tarih && new Date(p.tarih) > nowTime && new Date(p.tarih) <= sevenDaysTime) ? (
 <span className="text-amber-500 font-bold flex items-center gap-1">
 <Clock className="w-3.5 h-3.5" /> Ödeme Yaklaşıyor
 </span>
 ) : (
 <span className="text-slate-700 dark:text-slate-300 font-bold">Zamanında / Temiz</span>
 )}
 </div>
 </div>

 {/* Öğrenci Branşları & Burs Yönetimi Şeridi */}
 {!selectedOgrenciSinifLoading && selectedOgrenciSiniflari.length > 0 && (
 <div className="px-5 py-3 border-b bg-slate-50/60 dark:bg-slate-800/30 flex flex-wrap items-center gap-2 text-xs">
 <span className="font-bold text-slate-500 dark:text-slate-400 flex items-center gap-1.5 mr-1">
 <BookOpen className="w-3.5 h-3.5 text-violet-500" />
 <span>Kayıtlı Branşlar & Burs:</span>
 </span>
 {selectedOgrenciSiniflari.map((s) => {
 const isSinifPasif = (s.durum || 'Aktif') === 'Pasif';
 return (
 <div
 key={s.id}
 className={`inline-flex items-center gap-2 px-3 py-1 rounded-full border text-xs font-bold transition ${
 isSinifPasif
 ? 'bg-slate-100/80 dark:bg-slate-800/40 border-slate-300/60 dark:border-slate-700/60 text-slate-500 dark:text-slate-400'
 : s.burslu
 ? 'bg-violet-500/15 border-violet-500/40 text-violet-700 dark:text-violet-300'
 : 'bg-white dark:bg-slate-800/70 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
 }`}
 >
 <span>{s.sinif_adi}</span>
 {isSinifPasif ? (
 <span className="px-1.5 py-0.5 rounded-full text-[10px] font-black text-white bg-slate-500">
 Pasif
 </span>
 ) : (
 <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-black text-white ${Number(s.kalan_ders_hakki) < 0 ? 'bg-rose-600' : 'bg-[#2eb82e]'}`}>
 {s.kalan_ders_hakki} Hak
 </span>
 )}
 {!isSinifPasif && (s.burslu ? (
 <button
 type="button"
 onClick={() => handleToggleSinifBurs(s)}
 title="Bu branştaki burs durumunu kaldır"
 className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-violet-600 hover:bg-rose-600 text-white transition inline-flex items-center gap-1 cursor-pointer"
 >
 <Award className="w-3 h-3" />
 <span>Burslu</span>
 <X className="w-2.5 h-2.5 ml-0.5" />
 </button>
 ) : (
 <button
 type="button"
 onClick={() => handleToggleSinifBurs(s)}
 title="Bu branşı burslu olarak işaretle"
 className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-200/80 dark:bg-slate-700 hover:bg-violet-600 hover:text-white text-slate-600 dark:text-slate-300 transition cursor-pointer"
 >
 Burslu Yap
 </button>
 ))}
 </div>
 );
 })}
 </div>
 )}

 {/* Modal Tabs Header */}
 <div className="flex flex-wrap border-b px-5 gap-1">
 <button
 onClick={() => setModalTab('tumu')}
 className={`py-3 px-4 font-bold text-xs border-b-2 flex items-center gap-2 transition cursor-pointer ${
 modalTab === 'tumu'
 ? 'border-indigo-500 text-indigo-500'
 : 'border-transparent text-slate-400 hover:text-slate-200'
 }`}
 >
 <FileText className="w-4 h-4" />
 <span>Tüm Ödemeler & Taksitler ({selectedStudentPayments.length})</span>
 </button>
 <button
 onClick={() => setModalTab('bekleyenler')}
 className={`py-3 px-4 font-bold text-xs border-b-2 flex items-center gap-2 transition cursor-pointer ${
 modalTab === 'bekleyenler'
 ? 'border-[#0284c7] text-[#0284c7]'
 : 'border-transparent text-slate-400 hover:text-slate-200'
 }`}
 >
 <Clock className="w-4 h-4" />
 <span>Alınacak Taksitler & Gelecek Ödemeler ({studentBekleyenler.length})</span>
 </button>
 <button
 onClick={() => setModalTab('odenenler')}
 className={`py-3 px-4 font-bold text-xs border-b-2 flex items-center gap-2 transition cursor-pointer ${
 modalTab === 'odenenler'
 ? 'border-[#2eb82e] text-[#2eb82e]'
 : 'border-transparent text-slate-400 hover:text-slate-200'
 }`}
 >
 <CheckCircle className="w-4 h-4" />
 <span>Şimdiye Kadar Alınanlar ({studentOdenenler.length})</span>
 </button>
 </div>

 {/* Modal Content Body */}
 <div className="p-5 overflow-y-auto flex-1 space-y-4">

 {/* Inline Tahsil Et Dialog Box */}
 {tahsilatModalOdeme && (
 <div className="neo-card p-5 rounded-2xl border border-emerald-500/30 space-y-4 animate-in fade-in duration-200">
 <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-700/70 pb-3">
 <h3 className="text-xs font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-2">
 <CheckCircle className="w-4 h-4 text-[#2eb82e]" />
 <span>Taksit / Gelecek Ödemeyi Tahsil Et</span>
 </h3>
 <button
 type="button"
 onClick={() => setTahsilatModalOdeme(null)}
 className="p-1 rounded-full text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition cursor-pointer"
 >
 <X className="w-4 h-4" />
 </button>
 </div>
 <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs items-end">
 <div>
 <span className="text-slate-700 dark:text-slate-300 block mb-1.5 font-semibold">Tutar</span>
 <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 px-3.5 neo-input rounded-full flex items-center h-[40px]">
 ₺{formatTL(tahsilatModalOdeme.tutar)}
 </span>
 </div>
 <div>
 <CustomDatePicker
 label="Tahsilat Tarihi"
 value={tahsilatTarihi}
 onChange={(newDate) => setTahsilatTarihi(newDate)}
 />
 </div>
 <div>
 <span className="text-slate-700 dark:text-slate-300 block mb-1.5 font-semibold">Ödeme Yöntemi</span>
 <SearchableSelect
 value={tahsilatYontemi}
 onChange={(val) => setTahsilatYontemi(val)}
 options={[
   { value: 'Nakit', label: 'Nakit' },
   { value: 'Kredi Kartı', label: 'Kredi Kartı' },
   { value: 'Havale/EFT', label: 'Havale/EFT' }
 ]}
 placeholder="-- Ödeme Yöntemi --"
 searchPlaceholder="Yöntem ara..."
 />
 </div>
 <div>
 <span className="text-slate-700 dark:text-slate-300 block mb-1.5 font-semibold">Ödeme Açıklaması</span>
 <input
 type="text"
 value={tahsilatAciklama}
 onChange={(e) => setTahsilatAciklama(e.target.value)}
 placeholder="Örn: 2. Taksit"
 className="w-full px-3.5 neo-input rounded-full text-xs font-bold text-slate-900 dark:text-slate-100 h-[40px] focus:outline-none focus:border-[#2eb82e]"
 />
 </div>
 </div>
 <div className="flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-700/70">
 <button
 type="button"
 onClick={() => setTahsilatModalOdeme(null)}
 className="px-4 py-2 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold rounded-full transition cursor-pointer"
 >
 İptal
 </button>
 <button
 type="button"
 onClick={handleTahsilEtSubmit}
 className="px-4 py-2 bg-[#2eb82e] hover:bg-[#269926] text-white text-xs font-bold rounded-full flex items-center gap-1.5 shadow-sm transition cursor-pointer"
 >
 <CheckCircle className="w-3.5 h-3.5" />
 <span>Tahsilatı Onayla</span>
 </button>
 </div>
 </div>
 )}

 {/* TAB 1: ALINACAK TAKSİTLER & GELECEK ÖDEMELER */}
 {(modalTab === 'tumu' || modalTab === 'bekleyenler') && (
 <div className="space-y-2">
 {modalTab === 'tumu' && (
 <h4 className="text-xs font-extrabold uppercase tracking-wider text-[#0284c7] flex items-center gap-1.5 px-1">
 <Clock className="w-3.5 h-3.5" />
 <span>Alınacak Taksitler & Gelecek Ödemeler ({studentBekleyenler.length})</span>
 </h4>
 )}
 {studentBekleyenler.length === 0 ? (
 <div className="text-center py-10 neo-card space-y-2">
 <CheckCircle className="w-8 h-8 text-emerald-400 mx-auto" />
 <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">Bu öğrencinin bekleyen bir taksidi veya alacağı bulunmuyor.</p>
 <p className="text-xs text-slate-500">Tüm ödemeler zamanında tahsil edilmiştir.</p>
 </div>
 ) : (
 <div className="overflow-x-auto neo-card rounded-2xl">
 <table className="w-full text-left text-xs border-collapse">
 <thead>
 <tr className="border-b text-slate-400 font-bold tracking-wider">
 <th className="py-3 px-3.5">VADE TARİHİ</th>
 <th className="py-3 px-3.5">AÇIKLAMA / TAKSİT NO</th>
 <th className="py-3 px-3.5">TUTAR</th>
 <th className="py-3 px-3.5">ÖDEME TÜRÜ</th>
 <th className="py-3 px-3.5">DERS / BRANŞ</th>
 <th className="py-3 px-3.5">DURUM</th>
 <th className="py-3 px-3.5 text-right">İŞLEM</th>
 </tr>
 </thead>
 <tbody className="divide-y divide-slate-700/60 font-semibold">
 {studentBekleyenler.map((p) => {
 const pDate = p.tarih ? new Date(p.tarih) : null;
 const isPastDue = pDate && pDate <= nowTime;
 const isApproaching = pDate && pDate > nowTime && pDate <= sevenDaysTime;
 const kalanGun = isApproaching ? Math.max(1, Math.ceil((pDate.getTime() - nowTime.getTime()) / (1000 * 60 * 60 * 24))) : null;
 return (
 <tr 
 key={p.id} 
 className={
   isPastDue
     ? 'bg-rose-50 dark:bg-rose-500/10 hover:bg-rose-100 dark:hover:bg-rose-500/20 text-rose-700 dark:text-rose-300'
     : isApproaching
     ? 'bg-amber-50 dark:bg-amber-500/10 hover:bg-amber-100 dark:hover:bg-amber-500/20 text-amber-800 dark:text-amber-300'
     : 'hover:bg-slate-50 dark:hover:bg-slate-800/50 text-slate-700 dark:text-slate-300'
 }
 >
 <td className="py-3 px-3.5 font-bold">
 {p.tarih ? new Date(p.tarih).toLocaleDateString('tr-TR', { day: '2-digit', month: '2-digit', year: 'numeric' }) : '-'}
 </td>
 <td className="py-3 px-3.5">{p.aciklama || (p.taksit_no ? `${p.taksit_no}. Taksit` : 'Taksit')}</td>
 <td className="py-3 px-3.5 font-bold text-sky-400">₺{formatTL(p.tutar)}</td>
 <td className="py-3 px-3.5 text-slate-400">{p.odeme_turu || 'Kurs Ücreti'}</td>
 <td className="py-3 px-3.5 text-slate-400">{p.sinif_adi || 'Genel'}</td>
 <td className="py-3 px-3.5">
 {isPastDue ? (
 <span className="text-[10px] px-2 py-0.5 rounded font-extrabold inline-flex items-center gap-1 bg-rose-600 hover:bg-rose-700 transition-colors text-white border-transparent shadow-sm">
 <AlertTriangle className="w-3 h-3" />
 <span>Vadesi Gecikti</span>
 </span>
 ) : isApproaching ? (
 <span className="text-[10px] px-2 py-0.5 rounded font-extrabold inline-flex items-center gap-1 bg-amber-500 hover:bg-amber-600 transition-colors text-white border-transparent shadow-sm">
 <Clock className="w-3 h-3" />
 <span>Yaklaşıyor ({kalanGun} Gün)</span>
 </span>
 ) : (
 <span className="text-[10px] px-2 py-0.5 rounded font-extrabold inline-flex items-center gap-1 bg-[#0284c7] hover:bg-[#026aa3] transition-colors text-white border-transparent shadow-sm">
 <Clock className="w-3 h-3 text-sky-400" />
 <span>Gelecek Vade</span>
 </span>
 )}
 </td>
 <td className="py-3 px-3.5 text-right space-x-1.5 whitespace-nowrap">
 <button
 onClick={() => handleQuickOdendiIsaretle(p)}
 className="px-2.5 py-1 bg-[#2eb82e] hover:bg-[#269926] transition-colors text-white text-[11px] font-bold rounded-full inline-flex items-center gap-1 transition"
 title="Doğrudan Ödendi olarak işaretle ve bakiyeye ekle"
 >
 <CheckCircle className="w-3 h-3" />
 <span>Ödendi İşaretle</span>
 </button>
 <button
 onClick={() => handleOpenTahsilatModal(p)}
 className="px-2 py-1 hover: text-slate-200 border text-[11px] font-bold rounded-full inline-flex items-center gap-1 transition"
 title="Tarih, açıklama veya ödeme yöntemi girerek tahsil et"
 >
 <CreditCard className="w-3 h-3 text-[#0284c7]" />
 <span>Tahsil Et / Yöntem</span>
 </button>
 <button
 onClick={() => handleOpenEditModal(p)}
 className="p-1 text-slate-400 hover:text-sky-400 transition cursor-pointer"
 title="Ödeme Kaydını Düzenle (Tarih, Açıklama, Tutar)"
 >
 <Edit className="w-3.5 h-3.5" />
 </button>
 <button
 onClick={() => handleDeleteOdemeRecord(p.id)}
 className="p-1 text-slate-400 hover:text-red-400 transition"
 title="Taksit Kaydını Sil"
 >
 <Trash2 className="w-3.5 h-3.5" />
 </button>
 </td>
 </tr>
 );
 })}
 </tbody>
 </table>
 </div>
 )}
 </div>
 )}

 {/* TAB 2: ŞİMDİYE KADAR ALINAN ÖDEMELER */}
 {(modalTab === 'tumu' || modalTab === 'odenenler') && (
 <div className="space-y-2">
 {modalTab === 'tumu' && (
 <h4 className="text-xs font-extrabold uppercase tracking-wider text-[#2eb82e] flex items-center gap-1.5 px-1 pt-2">
 <CheckCircle className="w-3.5 h-3.5" />
 <span>Şimdiye Kadar Alınan Ödemeler ({studentOdenenler.length})</span>
 </h4>
 )}
 {studentOdenenler.length === 0 ? (
 <div className="text-center py-10 neo-card space-y-2">
 <Clock className="w-8 h-8 text-slate-500 mx-auto" />
 <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">Henüz tahsil edilmiş ödeme kaydı yok.</p>
 </div>
 ) : (
 <div className="overflow-x-auto neo-card rounded-2xl">
 <table className="w-full text-left text-xs border-collapse">
 <thead>
 <tr className="border-b text-slate-400 font-bold tracking-wider">
 <th className="py-3 px-3.5">TAHSİLAT TARİHİ</th>
 <th className="py-3 px-3.5">AÇIKLAMA / TAKSİT</th>
 <th className="py-3 px-3.5">TUTAR</th>
 <th className="py-3 px-3.5">ÖDEME TÜRÜ</th>
 <th className="py-3 px-3.5">ÖDEME YÖNTEMİ</th>
 <th className="py-3 px-3.5">PERİYOT</th>
 <th className="py-3 px-3.5">DERS / BRANŞ</th>
 <th className="py-3 px-3.5 text-right">İŞLEM</th>
 </tr>
 </thead>
 <tbody className="divide-y divide-slate-200 dark:divide-slate-700/60 font-semibold text-slate-700 dark:text-slate-200">
 {studentOdenenler.map((p) => {
 const isBursluPayment = p.odeme_turu === 'Burslu';
 return (
 <tr key={p.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
 <td className="py-3 px-3.5 font-bold">
 {p.tarih ? new Date(p.tarih).toLocaleDateString('tr-TR', { day: '2-digit', month: '2-digit', year: 'numeric' }) : '-'}
 </td>
 <td className="py-3 px-3.5">{p.aciklama || (p.taksit_no ? `${p.taksit_no}. Taksit` : 'Ödeme')}</td>
 <td className={`py-3 px-3.5 font-bold ${isBursluPayment ? 'text-violet-600 dark:text-violet-400' : 'text-emerald-600 dark:text-emerald-400'}`}>
 {isBursluPayment ? 'Burslu (₺0)' : `₺${formatTL(p.tutar)}`}
 </td>
 <td className="py-3 px-3.5 text-slate-400">
 {isBursluPayment ? (
 <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-violet-600 text-white inline-flex items-center gap-1">
 <Award className="w-3 h-3" /> Burslu
 </span>
 ) : (p.odeme_turu || 'Kurs Ücreti')}
 </td>
 <td className="py-3 px-3.5 text-slate-700 dark:text-slate-300">{p.odeme_yontemi || 'Nakit'}</td>
 <td className="py-3 px-3.5 text-slate-400">{p.odeme_periyodu || 'Aylık'}</td>
 <td className="py-3 px-3.5 text-slate-400">{p.sinif_adi || 'Genel'}</td>
 <td className="py-3 px-3.5 text-right space-x-1 whitespace-nowrap">
 {!isBursluPayment && (
 <button
 onClick={() => handleOdemeGeriAl(p)}
 className="p-1 text-slate-400 hover:text-sky-400 transition cursor-pointer"
 title="Ödemeyi Geri Al (Alınacaklar / Bekleyenler listesine taşı)"
 >
 <RotateCcw className="w-3.5 h-3.5" />
 </button>
 )}
 <button
 onClick={() => handleOpenEditModal(p)}
 className="p-1 text-slate-400 hover:text-sky-400 transition"
 title="Ödeme Kaydını Düzenle (Tarih, Açıklama, Tutar)"
 >
 <Edit className="w-3.5 h-3.5" />
 </button>
 <button
 onClick={() => handleDeleteOdemeRecord(p.id)}
 className="p-1 text-slate-400 hover:text-red-400 transition"
 title="Ödeme Kaydını Sil"
 >
 <Trash2 className="w-3.5 h-3.5" />
 </button>
 </td>
 </tr>
 );
 })}
 </tbody>
 </table>
 </div>
 )}
 </div>
 )}

 </div>

 {/* Modal Footer */}
 <div className="p-4 border-t flex justify-between items-center text-xs">
 <span className="text-slate-400">Toplam {selectedStudentPayments.length} ödeme kaydı listeleniyor</span>
 <button
 onClick={() => setSelectedOgrenci(null)}
 className="px-4 py-2 hover: text-slate-900 dark:text-slate-100 font-bold rounded-full transition"
 >
 Kapat
 </button>
 </div>

 </div>
 </div>
 )}

 {/* EDIT PAYMENT MODAL */}
 {editingOdeme && (
 <div className="fixed inset-0 z-[60] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
 <div className="neo-card -slate-300 rounded-2xl w-full max-w-md p-5 space-y-4 animate-in fade-in zoom-in duration-150">
 <div className="flex items-center justify-between border-b pb-3">
 <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
 <Edit className="w-4 h-4 text-[#0284c7]" />
 <span>Ödeme Kaydını Düzenle</span>
 </h3>
 <button onClick={() => setEditingOdeme(null)} className="text-slate-400 hover:text-slate-900 dark:text-slate-100">
 <X className="w-4 h-4" />
 </button>
 </div>

 <form onSubmit={handleEditOdemeSubmit} className="space-y-3 text-xs">
 <div>
 <CustomDatePicker
 label="Tarih"
 value={editingOdeme.tarih}
 onChange={(newDate) => setEditingOdeme({ ...editingOdeme, tarih: newDate })}
 />
 </div>

 <div>
 <label className="text-slate-700 dark:text-slate-300 block mb-1 font-semibold">Açıklama</label>
 <input
 type="text"
 value={editingOdeme.aciklama}
 onChange={(e) => setEditingOdeme({ ...editingOdeme, aciklama: e.target.value })}
 placeholder="Örn: 2. Taksit, Telafi Ödemesi vb."
 className="w-full px-3 py-2 neo-input w-full rounded-full text-xs font-bold text-slate-900 dark:text-slate-100"
 />
 </div>

 <div>
 <label className="text-slate-700 dark:text-slate-300 block mb-1 font-semibold">Tutar (₺)</label>
 <input
 type="number"
 step="0.01"
 value={editingOdeme.tutar}
 onChange={(e) => setEditingOdeme({ ...editingOdeme, tutar: e.target.value })}
 className="w-full px-3 py-2 neo-input w-full rounded-full text-xs font-bold text-slate-900 dark:text-slate-100"
 required
 />
 </div>

 <div>
 <label className="text-slate-700 dark:text-slate-300 block mb-1 font-semibold">Ödeme Yöntemi</label>
 <SearchableSelect
 value={editingOdeme.odeme_yontemi}
 onChange={(val) => setEditingOdeme({ ...editingOdeme, odeme_yontemi: val })}
 options={[
   { value: 'Nakit', label: 'Nakit' },
   { value: 'Kredi Kartı', label: 'Kredi Kartı' },
   { value: 'Havale/EFT', label: 'Havale/EFT' },
   ...(editingOdeme.odeme_yontemi === 'Burslu' ? [{ value: 'Burslu', label: '🏅 Burslu' }] : [])
 ]}
 placeholder="-- Ödeme Yöntemi --"
 searchPlaceholder="Yöntem ara..."
 />
 </div>

 <div className="flex justify-end gap-2 pt-2 border-t">
 <button
 type="button"
 onClick={() => setEditingOdeme(null)}
 className="px-4 py-2 text-slate-700 dark:text-slate-300 hover: text-xs font-semibold rounded-full"
 >
 İptal
 </button>
 <button
 type="submit"
 className="px-4 py-2 bg-[#0284c7] hover:bg-[#026aa3] transition-colors hover:bg-[#0369a1] text-white text-xs font-bold rounded-full flex items-center gap-1.5 neo-button"
 >
 <Check className="w-4 h-4" />
 <span>Değişiklikleri Kaydet</span>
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
 typeof toastMessage === 'object' && toastMessage?.type === 'error'
 ? 'bg-rose-950/90 text-rose-200 border-rose-700/60 -rose-950/40'
 : 'bg-emerald-950/90 text-emerald-200 border-emerald-700/60 -emerald-950/40'
 }`}
 >
 <Sparkles className="w-5 h-5 text-[#2eb82e]" />
 <span>{typeof toastMessage === 'string' ? toastMessage : toastMessage.message}</span>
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

export default Finans;
