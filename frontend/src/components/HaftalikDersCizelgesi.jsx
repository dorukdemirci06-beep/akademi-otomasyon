import React, { useState } from 'react';
import { Calendar, Minimize2, Maximize2, Trash2, Clock, User, Users, MapPin } from 'lucide-react';

export const GUNLER = ['Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi', 'Pazar'];

export const getStyleForRenk = (renk) => {
 const styles = {
  red: 'neo-card !border-l-4 !border-l-red-500 !bg-transparent text-slate-800 dark:text-slate-100',
  orange: 'neo-card !border-l-4 !border-l-orange-500 !bg-transparent text-slate-800 dark:text-slate-100',
  amber: 'neo-card !border-l-4 !border-l-amber-500 !bg-transparent text-slate-800 dark:text-slate-100',
  yellow: 'neo-card !border-l-4 !border-l-yellow-500 !bg-transparent text-slate-800 dark:text-slate-100',
  lime: 'neo-card !border-l-4 !border-l-lime-500 !bg-transparent text-slate-800 dark:text-slate-100',
  green: 'neo-card !border-l-4 !border-l-green-500 !bg-transparent text-slate-800 dark:text-slate-100',
  emerald: 'neo-card !border-l-4 !border-l-emerald-500 !bg-transparent text-slate-800 dark:text-slate-100',
  teal: 'neo-card !border-l-4 !border-l-teal-500 !bg-transparent text-slate-800 dark:text-slate-100',
  cyan: 'neo-card !border-l-4 !border-l-cyan-500 !bg-transparent text-slate-800 dark:text-slate-100',
  sky: 'neo-card !border-l-4 !border-l-sky-500 !bg-transparent text-slate-800 dark:text-slate-100',
  blue: 'neo-card !border-l-4 !border-l-blue-500 !bg-transparent text-slate-800 dark:text-slate-100',
  indigo: 'neo-card !border-l-4 !border-l-indigo-500 !bg-transparent text-slate-800 dark:text-slate-100',
  violet: 'neo-card !border-l-4 !border-l-violet-500 !bg-transparent text-slate-800 dark:text-slate-100',
  purple: 'neo-card !border-l-4 !border-l-purple-500 !bg-transparent text-slate-800 dark:text-slate-100',
  fuchsia: 'neo-card !border-l-4 !border-l-fuchsia-500 !bg-transparent text-slate-800 dark:text-slate-100',
  pink: 'neo-card !border-l-4 !border-l-pink-500 !bg-transparent text-slate-800 dark:text-slate-100',
  rose: 'neo-card !border-l-4 !border-l-rose-500 !bg-transparent text-slate-800 dark:text-slate-100',
  slate: 'neo-card !border-l-4 !border-l-slate-500 !bg-transparent text-slate-800 dark:text-slate-100'
 };
 return styles[renk] || styles.indigo;
};

const HaftalikDersCizelgesi = ({
 dersProgrami,
 expandedGun,
 setExpandedGun,
 selectedSinifId,
 setSelectedSinifId,
 handleDeleteDers,
 onTelafiClick,
 isEditMode = false,
 onEditDers,
 readonly = false
}) => {
 const [dersTipiFilter, setDersTipiFilter] = useState('tumu'); // 'tumu' | 'Grup' | 'Özel'

 const filteredProgram = dersTipiFilter === 'tumu'
   ? (dersProgrami || [])
   : (dersProgrami || []).filter(d => (d.ders_tipi || 'Grup') === dersTipiFilter);

 const formatCompactOzelLabel = (ders) => {
   const names = Array.isArray(ders.ogrenci_isimleri) ? ders.ogrenci_isimleri : [];
   const katLabel = (ders.kategori || '').trim();
   if (names.length > 2) {
     const shortNames = `${names[0].split(' ')[0]}, ${names[1].split(' ')[0]} +${names.length - 2}`;
     if (!katLabel) return `${shortNames} Özel Ders`;
     const kl = katLabel.toLowerCase();
     if (kl.endsWith('özel ders') || kl.endsWith('ozel ders')) return `${shortNames} ${katLabel}`;
     if (kl.endsWith('özel') || kl.endsWith('ozel')) return `${shortNames} ${katLabel} Ders`;
     return `${shortNames} ${katLabel} Özel Ders`;
   }
   return ders.gorunen_ad || ders.ders_adi || ders.sinif_adi;
 };

 return (
 <>
 <style>{`
   @keyframes editGreenBorderBlink {
     0%, 100% {
       box-shadow: 0 0 0 1.5px #2eb82e, 0 0 10px rgba(46, 184, 46, 0.55);
     }
     50% {
       box-shadow: 0 0 0 1.5px rgba(46, 184, 46, 0.12), 0 0 2px rgba(46, 184, 46, 0.05);
     }
   }
   .edit-mode-blink-border {
     animation: editGreenBorderBlink 1.25s infinite ease-in-out !important;
   }
 `}</style>
 {/* HAFTALIK DERS PROGRAMI SEKSİYONU */}
 <div className="neo-card rounded-3xl p-6 space-y-4 text-slate-800 dark:text-slate-100">
 <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 border-b pb-3">
 <div className="flex flex-wrap items-center gap-3">
 <h2 className="text-base font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
 <Calendar className="w-5 h-5 text-[#0284c7]" />
 <span>Haftalık Ders Çizelgesi</span>
 </h2>
 <div className="inline-flex items-center gap-1 p-1 rounded-full neo-input">
   {[
     { key: 'tumu', label: 'Tümü' },
     { key: 'Grup', label: 'Grup' },
     { key: 'Özel', label: 'Özel Ders' }
   ].map(opt => (
     <button
       key={opt.key}
       type="button"
       onClick={() => setDersTipiFilter(opt.key)}
       className={`px-2.5 py-1 rounded-full text-[11px] font-bold transition cursor-pointer ${
         dersTipiFilter === opt.key
           ? (opt.key === 'Özel' ? 'bg-purple-600 text-white shadow-sm' : 'bg-[#0284c7] text-white shadow-sm')
           : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
       }`}
     >
       {opt.label}
     </button>
   ))}
 </div>
 </div>
 {isEditMode ? (
 <span className="text-xs font-bold text-[#2eb82e] animate-pulse flex items-center gap-1.5">
 <span className="w-2 h-2 rounded-full bg-[#2eb82e] inline-block"></span>
 Düzenleme modu aktif: Düzenlemek istediğiniz dersin üzerine tıklayın.
 </span>
 ) : (
 <span className="text-xs text-slate-500 dark:text-slate-400">
 Güne tıklayarak sütunu yatayda genişletip tüm detayları okuyabilirsiniz.
 </span>
 )}
 </div>

 <div className="flex flex-col lg:flex-row gap-2.5 pt-2 w-full items-stretch transition-all duration-500 ease-in-out">
 {GUNLER.map(gun => {
 const isExpanded = expandedGun === gun;
 const gunDersleri = filteredProgram.filter(d => d.gun === gun);
 gunDersleri.sort((a, b) => (a.baslangic_saati || '').localeCompare(b.baslangic_saati || ''));

 const formatTime = (t) => t ? t.substring(0, 5) : '';
 const timeGroups = {};
 gunDersleri.forEach(ders => {
 const key = formatTime(ders.baslangic_saati) || '00:00';
 if (!timeGroups[key]) timeGroups[key] = [];
 timeGroups[key].push(ders);
 });

 const hasDers = Object.keys(timeGroups).length > 0;

 return (
 <div
 key={gun}
 onClick={() => setExpandedGun(isExpanded ? null : gun)}
 className={`group rounded-2xl p-2.5 min-h-[170px] flex flex-col space-y-2 cursor-pointer transition-all duration-500 ease-in-out min-w-0 ${
 isExpanded
 ? 'lg:flex-[3] neo-input !rounded-2xl ring-1 ring-sky-500/50 z-10'
 : expandedGun !== null
 ? 'lg:flex-[0.65] opacity-75 hover:opacity-100 neo-card'
 : 'lg:flex-1 neo-card hover:ring-1 hover:ring-sky-500/30'
 }`}
 >
 <div className="flex items-center justify-between border-b pb-1.5">
 <span className={`text-xs font-bold uppercase tracking-wider ${isExpanded ? 'text-[#0284c7]  font-extrabold text-sm' : 'text-slate-600 dark:text-slate-400'}`}>
 {gun}
 </span>
 <div className="flex items-center gap-1">
 {isExpanded ? (
 <span className="text-[9px] font-extrabold bg-[#0284c7] hover:bg-[#026aa3] transition-colors text-white px-1.5 py-0.5 rounded flex items-center gap-1">
 <Minimize2 className="w-3 h-3" /> Geniş
 </span>
 ) : (
 <span className="text-slate-400 hover:text-[#0284c7] opacity-0 group-hover:opacity-100 transition p-0.5">
 <Maximize2 className="w-3.5 h-3.5" />
 </span>
 )}
 </div>
 </div>

 <div className="flex-1 space-y-2.5 pt-0.5">
 {!hasDers ? (
 <div className="h-full flex items-center justify-center text-slate-400 dark:text-slate-600 text-[11px] font-medium py-6 italic text-center">
 Ders Yok
 </div>
 ) : (
 Object.entries(timeGroups).map(([time, dersler]) => (
 <div key={time} className="flex flex-col sm:flex-row gap-1.5 w-full">
 {dersler.map(ders => {
 const isSelected = selectedSinifId === ders.sinif_id.toString();
 const isEditableCard = isEditMode && Number(ders.id) > 0;
 const cardStyle = getStyleForRenk(ders.renk);
 return (
 <div
 key={ders.id}
 onClick={(e) => {
 e.stopPropagation();
 if (isEditMode) {
   if (Number(ders.id) > 0 && onEditDers) {
     onEditDers(ders);
   }
   return;
 }
 if (setSelectedSinifId && ders.sinif_id) {
 setSelectedSinifId(ders.sinif_id.toString());
 }
 if (onTelafiClick && ders.ders_adi && ders.ders_adi.includes('[TELAFİ]')) {
 onTelafiClick(ders);
 }
 setExpandedGun(gun);
 }}
 className={`group/card relative cursor-pointer transition-all duration-300 transform hover:scale-[1.02] flex-1 min-w-0 ${
 isExpanded ? 'p-3' : 'p-2'
 } ${cardStyle} ${
 isEditableCard
   ? 'edit-mode-blink-border'
   : isSelected
   ? 'ring-2 ring-emerald-500 ring-offset-1 ring-offset-slate-100 dark:ring-offset-[#1b1f27]'
   : ''
 }`}
 >
 {!readonly && (
 <button
 onClick={(e) => handleDeleteDers(e, ders.id)}
 className="absolute top-1 right-1 opacity-0 group-hover/card:opacity-100 text-red-500 dark:text-red-300 hover:text-red-700 dark:hover:text-red-100 p-0.5 rounded transition cursor-pointer z-10"
 title="Dersi Sil"
 >
 <Trash2 className="w-3 h-3" />
 </button>
 )}

 {/* Ders / Sınıf Adı */}
 {(() => {
   const isOzel = ders.ders_tipi === 'Özel';
   const isTelafi = !!(ders.ders_adi && ders.ders_adi.includes('[TELAFİ]'));
   const fullTitle = isTelafi
     ? ders.ders_adi
     : isOzel
     ? (ders.gorunen_ad || ders.ders_adi || ders.sinif_adi)
     : (ders.ders_adi || ders.sinif_adi);
   const displayTitle = isOzel && !isExpanded && !isTelafi ? formatCompactOzelLabel(ders) : fullTitle;
   return (
     <div
       title={fullTitle}
       className={`font-extrabold tracking-tight pr-4 ${isExpanded ? 'text-sm whitespace-normal' : 'text-[11px] truncate'}`}
     >
       {displayTitle}
     </div>
   );
 })()}

 {/* Saat */}
 <div className={`font-medium opacity-90 mt-1 flex items-center gap-1 ${isExpanded ? 'text-xs' : 'text-[10px]'}`}>
 <Clock className="w-3 h-3 opacity-75 shrink-0" />
 <span className={isExpanded ? 'whitespace-normal font-bold' : 'truncate'}>
 {isExpanded ? `${formatTime(ders.baslangic_saati)} - ${formatTime(ders.bitis_saati)}` : formatTime(ders.baslangic_saati)}
 </span>
 </div>

 {/* Öğretmen */}
 {ders.ogretmen_adi && (
 <div className={`opacity-75 mt-0.5 flex items-center gap-1 ${isExpanded ? 'text-xs font-semibold' : 'text-[9px]'}`}>
 <User className="w-2.5 h-2.5 opacity-70 shrink-0" />
 <span className={isExpanded ? 'whitespace-normal' : 'truncate'}>{ders.ogretmen_adi}</span>
 </div>
 )}

 {/* Derslik */}
 {ders.derslik_adi && (
 <div className={`opacity-75 mt-0.5 flex items-center gap-1 ${isExpanded ? 'text-xs font-semibold' : 'text-[9px]'}`}>
 <MapPin className="w-2.5 h-2.5 opacity-70 shrink-0" />
 <span className={isExpanded ? 'whitespace-normal' : 'truncate'}>{ders.derslik_adi}</span>
 </div>
 )}

 {/* Sınıf Bilgisi & Seçili / Özel Ders Rozeti */}
 <div className="mt-1.5 flex justify-between items-center gap-1 text-[10px] font-semibold opacity-85 pt-1 border-t dark:border-white/10">
 <span className={isExpanded ? 'whitespace-normal font-bold' : 'truncate'}>
 {ders.ders_tipi === 'Özel' ? (ders.kategori || ders.sinif_adi) : ders.sinif_adi}
 </span>
 <div className="flex items-center gap-1 shrink-0 ml-1">
 {ders.ders_tipi === 'Özel' && (
 <span className="bg-purple-600 text-white font-black px-1.5 py-0.5 rounded text-[8px]">
 ÖZEL
 </span>
 )}
 {isSelected && (
 <span className="bg-emerald-500 text-white dark:text-slate-950 font-black px-1.5 py-0.5 rounded text-[8px]">
 SEÇİLİ
 </span>
 )}
 </div>
 </div>
 </div>
 );
 })}
 </div>
 ))
 )}
 </div>
 </div>
 );
 })}
 </div>
 </div>
 </>
 );
};

export default HaftalikDersCizelgesi;
