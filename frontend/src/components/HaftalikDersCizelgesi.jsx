import React, { useState, useEffect, useMemo } from 'react';
import { Calendar, Minimize2, Maximize2, Trash2, Clock, User, MapPin, LayoutGrid, List } from 'lucide-react';

export const GUNLER = ['Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi', 'Pazar'];
const GUN_KISA = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'];
const COMPACT_HOUR_HEIGHT = 90; // normal 7-gün görünüm (px/saat)
const EXPANDED_HOUR_HEIGHT = 136; // genişletilmiş görünüm (dikeyde de büyür, px/saat)

const getTodayGun = (dateObj = new Date()) => {
  const jsDay = dateObj.getDay(); // 0=Pazar, 1=Pazartesi ... 6=Cumartesi
  return jsDay === 0 ? 'Pazar' : GUNLER[jsDay - 1];
};

const formatTime = (t) => (t ? String(t).substring(0, 5) : '');

const parseTimeToMinutes = (timeStr, fallback = null) => {
  if (!timeStr) return fallback;
  const parts = String(timeStr).trim().split(':');
  if (parts.length < 2) return fallback;
  const h = parseInt(parts[0], 10);
  const m = parseInt(parts[1], 10);
  if (Number.isNaN(h) || Number.isNaN(m)) return fallback;
  return h * 60 + m;
};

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

const getTimelineCardStyle = (renk) => {
  const styles = {
    red: 'border-l-4 border-l-red-500 border border-red-500/25 bg-red-50/95 dark:bg-[#2a191c] text-slate-800 dark:text-slate-100',
    orange: 'border-l-4 border-l-orange-500 border border-orange-500/25 bg-orange-50/95 dark:bg-[#2b1e16] text-slate-800 dark:text-slate-100',
    amber: 'border-l-4 border-l-amber-500 border border-amber-500/25 bg-amber-50/95 dark:bg-[#2a2216] text-slate-800 dark:text-slate-100',
    yellow: 'border-l-4 border-l-yellow-500 border border-yellow-500/25 bg-yellow-50/95 dark:bg-[#292516] text-slate-800 dark:text-slate-100',
    lime: 'border-l-4 border-l-lime-500 border border-lime-500/25 bg-lime-50/95 dark:bg-[#202717] text-slate-800 dark:text-slate-100',
    green: 'border-l-4 border-l-green-500 border border-green-500/25 bg-green-50/95 dark:bg-[#17281d] text-slate-800 dark:text-slate-100',
    emerald: 'border-l-4 border-l-emerald-500 border border-emerald-500/25 bg-emerald-50/95 dark:bg-[#152822] text-slate-800 dark:text-slate-100',
    teal: 'border-l-4 border-l-teal-500 border border-teal-500/25 bg-teal-50/95 dark:bg-[#152728] text-slate-800 dark:text-slate-100',
    cyan: 'border-l-4 border-l-cyan-500 border border-cyan-500/25 bg-cyan-50/95 dark:bg-[#15252c] text-slate-800 dark:text-slate-100',
    sky: 'border-l-4 border-l-sky-500 border border-sky-500/25 bg-sky-50/95 dark:bg-[#162330] text-slate-800 dark:text-slate-100',
    blue: 'border-l-4 border-l-blue-500 border border-blue-500/25 bg-blue-50/95 dark:bg-[#182133] text-slate-800 dark:text-slate-100',
    indigo: 'border-l-4 border-l-indigo-500 border border-indigo-500/25 bg-indigo-50/95 dark:bg-[#1d1e34] text-slate-800 dark:text-slate-100',
    violet: 'border-l-4 border-l-violet-500 border border-violet-500/25 bg-violet-50/95 dark:bg-[#221c34] text-slate-800 dark:text-slate-100',
    purple: 'border-l-4 border-l-purple-500 border border-purple-500/25 bg-purple-50/95 dark:bg-[#261b33] text-slate-800 dark:text-slate-100',
    fuchsia: 'border-l-4 border-l-fuchsia-500 border border-fuchsia-500/25 bg-fuchsia-50/95 dark:bg-[#2b1a30] text-slate-800 dark:text-slate-100',
    pink: 'border-l-4 border-l-pink-500 border border-pink-500/25 bg-pink-50/95 dark:bg-[#2c1a26] text-slate-800 dark:text-slate-100',
    rose: 'border-l-4 border-l-rose-500 border border-rose-500/25 bg-rose-50/95 dark:bg-[#2c1920] text-slate-800 dark:text-slate-100',
    slate: 'border-l-4 border-l-slate-500 border border-slate-500/25 bg-slate-100/95 dark:bg-[#21252d] text-slate-800 dark:text-slate-100'
  };
  return styles[renk] || styles.indigo;
};

/**
 * Gün boyu sabit şeritli (track-first) yerleşim algoritması.
 * - Aynı derslik / dal / öğretmen grubundaki dersler gün boyunca AYNI dikey sütunda kalır (sağa-sola kaymaz).
 * - Gün içinde en fazla kaç sütun gerekiyorsa (örn. 3) o günün tüm dersleri aynı sütun genişliğini (1/3) korur.
 */
const layoutDayEvents = (lessons) => {
  const normalized = lessons
    .map((ders) => {
      const startMin = parseTimeToMinutes(ders.baslangic_saati, 10 * 60);
      const rawEnd = parseTimeToMinutes(ders.bitis_saati, startMin + 60);
      const endMin = rawEnd > startMin ? rawEnd : startMin + 60;
      const trackKey = (
        ders.derslik_adi ||
        ders.kategori ||
        ders.ogretmen_adi ||
        '__genel__'
      )
        .trim()
        .toLowerCase();
      return { ders, startMin, endMin, trackKey };
    })
    .sort((a, b) => a.startMin - b.startMin || (b.endMin - b.startMin) - (a.endMin - a.startMin));

  if (normalized.length === 0) return [];

  // Dersliği boş olan ama öğretmeni mevcut bir derslik grubuyla eşleşen dersleri aynı şeride bağla
  const teacherToTrack = {};
  for (const item of normalized) {
    if (item.ders.derslik_adi && item.ders.ogretmen_adi) {
      const tKey = item.ders.ogretmen_adi.trim().toLowerCase();
      if (!teacherToTrack[tKey]) teacherToTrack[tKey] = item.trackKey;
    }
  }
  for (const item of normalized) {
    if (!item.ders.derslik_adi && item.ders.ogretmen_adi) {
      const tKey = item.ders.ogretmen_adi.trim().toLowerCase();
      if (teacherToTrack[tKey]) item.trackKey = teacherToTrack[tKey];
    }
  }

  // Şerit (track) gruplarını oluştur ve ilk başlangıç saatine göre sırala
  const trackMap = new Map();
  for (const item of normalized) {
    if (!trackMap.has(item.trackKey)) trackMap.set(item.trackKey, []);
    trackMap.get(item.trackKey).push(item);
  }

  const tracks = Array.from(trackMap.entries())
    .map(([key, items]) => ({
      key,
      items,
      earliest: items[0].startMin,
      count: items.length
    }))
    .sort((a, b) => a.earliest - b.earliest || b.count - a.count || a.key.localeCompare(b.key, 'tr'));

  const overlaps = (a, b) => a.startMin < b.endMin && a.endMin > b.startMin;
  const laneHasConflict = (lane, item) => lane.some((existing) => overlaps(existing, item));

  const lanes = [];

  for (const track of tracks) {
    // 1. Önce bu şeritteki tüm derslerin kendi arasında çakışmadığı ve mevcut bir sütuna komple sığdığı yer var mı bak
    let selfConflict = false;
    for (let i = 0; i < track.items.length && !selfConflict; i++) {
      for (let j = i + 1; j < track.items.length; j++) {
        if (overlaps(track.items[i], track.items[j])) {
          selfConflict = true;
          break;
        }
      }
    }

    if (!selfConflict) {
      let targetCol = -1;
      for (let c = 0; c < lanes.length; c++) {
        if (track.items.every((it) => !laneHasConflict(lanes[c], it))) {
          targetCol = c;
          break;
        }
      }
      if (targetCol === -1) {
        targetCol = lanes.length;
        lanes.push([]);
      }
      for (const it of track.items) {
        it.col = targetCol;
        lanes[targetCol].push(it);
      }
    } else {
      // Aynı şeritte kendi içinde çakışan iki ders varsa ana sütunu koru, sadece çakışanı boş sütuna taşı
      let primaryCol = -1;
      for (const it of track.items) {
        let placedCol = -1;
        if (primaryCol !== -1 && !laneHasConflict(lanes[primaryCol], it)) {
          placedCol = primaryCol;
        } else {
          for (let c = 0; c < lanes.length; c++) {
            if (!laneHasConflict(lanes[c], it)) {
              placedCol = c;
              break;
            }
          }
        }
        if (placedCol === -1) {
          placedCol = lanes.length;
          lanes.push([]);
        }
        if (primaryCol === -1) primaryCol = placedCol;
        it.col = placedCol;
        lanes[placedCol].push(it);
      }
    }
  }

  const totalCols = Math.max(1, lanes.length);
  return normalized.map((item) => ({
    ...item,
    totalCols,
    leftPct: (item.col / totalCols) * 100,
    widthPct: 100 / totalCols
  }));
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
  const [viewMode, setViewMode] = useState('saatli'); // 'saatli' | 'liste'
  const [now, setNow] = useState(() => new Date());
  const [mobileDay, setMobileDay] = useState(() => getTodayGun());

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60000);
    return () => clearInterval(timer);
  }, []);

  const todayGun = getTodayGun(now);
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  const nowTimeLabel = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

  const filteredProgram = useMemo(() => {
    if (dersTipiFilter === 'tumu') return dersProgrami || [];
    return (dersProgrami || []).filter((d) => (d.ders_tipi || 'Grup') === dersTipiFilter);
  }, [dersProgrami, dersTipiFilter]);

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

  // Saat çizelgesi sınırlarını programdaki derslere göre akıllı hesapla
  const { gridStartHour, gridEndHour, hoursList } = useMemo(() => {
    if (!filteredProgram.length) {
      const startH = 9;
      const endH = 20;
      const list = Array.from({ length: endH - startH }, (_, i) => startH + i);
      return { gridStartHour: startH, gridEndHour: endH, hoursList: list };
    }

    let minStart = Infinity;
    let maxEnd = -Infinity;
    for (const d of filteredProgram) {
      const s = parseTimeToMinutes(d.baslangic_saati, 10 * 60);
      const rawE = parseTimeToMinutes(d.bitis_saati, s + 60);
      const e = rawE > s ? rawE : s + 60;
      if (s < minStart) minStart = s;
      if (e > maxEnd) maxEnd = e;
    }

    const startH = Math.max(7, Math.floor(minStart / 60));
    const endH = Math.min(24, Math.max(startH + 4, Math.ceil((maxEnd + 10) / 60)));
    const list = Array.from({ length: endH - startH }, (_, i) => startH + i);
    return {
      gridStartHour: startH,
      gridEndHour: endH,
      hoursList: list
    };
  }, [filteredProgram]);

  // Genişletilmiş görünümde dikeyde de büyüt (45-60 dk kartlar rahat okunsun)
  const activeHourHeight = expandedGun !== null ? EXPANDED_HOUR_HEIGHT : COMPACT_HOUR_HEIGHT;
  const totalGridHeight = hoursList.length * activeHourHeight;
  const mobileHourHeight = EXPANDED_HOUR_HEIGHT;
  const mobileGridHeight = hoursList.length * mobileHourHeight;

  const dayLayouts = useMemo(() => {
    const map = {};
    for (const gun of GUNLER) {
      const gunDersleri = filteredProgram.filter((d) => d.gun === gun);
      map[gun] = layoutDayEvents(gunDersleri);
    }
    return map;
  }, [filteredProgram]);

  // Normal 7 günlük görünümde sütun genişliğini o günün şerit sayısına göre orantılı dağıt
  // (örn. 3 şeritli Cumartesi daha geniş, boş Perşembe/Pazar daha dar — tüm kartlar okunur!)
  const getDayFlexGrow = (gun, isExpanded) => {
    if (expandedGun !== null) {
      return isExpanded ? 5.2 : 0.52;
    }
    const items = dayLayouts[gun] || [];
    if (items.length === 0) return 0.65;
    const cols = items[0].totalCols || 1;
    if (cols >= 3) return 2.15;
    if (cols === 2) return 1.45;
    return 1.05;
  };

  const gridStartMin = gridStartHour * 60;
  const gridEndMin = gridEndHour * 60;
  const pxPerMin = activeHourHeight / 60;
  const showNowLine = nowMinutes >= gridStartMin && nowMinutes <= gridEndMin;
  const nowTopPx = (nowMinutes - gridStartMin) * pxPerMin;
  const mobileNowTopPx = (nowMinutes - gridStartMin) * (mobileHourHeight / 60);

  const handleCardClick = (e, ders, gun) => {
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
    if (setExpandedGun) {
      setExpandedGun(gun);
    }
  };

  const renderTimelineDayColumn = (gun, { isExpanded, isCollapsed = false, isMobileSingle = false }) => {
    const events = dayLayouts[gun] || [];
    const isToday = gun === todayGun;
    const colHourHeight = isMobileSingle ? mobileHourHeight : activeHourHeight;
    const colPxPerMin = colHourHeight / 60;
    const colTotalHeight = hoursList.length * colHourHeight;
    const colNowTopPx = (nowMinutes - gridStartMin) * colPxPerMin;

    return (
      <div
        className={`relative w-full transition-[height] duration-300 ease-in-out ${isToday ? 'bg-sky-500/[0.035] dark:bg-sky-400/[0.04]' : ''}`}
        style={{ height: `${colTotalHeight}px` }}
      >
        {/* Saat çizgileri (saat başı düz, yarım saat kesikli) */}
        {hoursList.map((h, idx) => (
          <React.Fragment key={h}>
            <div
              className="absolute left-0 right-0 border-t border-slate-200/80 dark:border-slate-700/50 pointer-events-none"
              style={{ top: `${idx * colHourHeight}px` }}
            />
            <div
              className="absolute left-0 right-0 border-t border-dashed border-slate-200/45 dark:border-slate-700/25 pointer-events-none"
              style={{ top: `${idx * colHourHeight + colHourHeight / 2}px` }}
            />
          </React.Fragment>
        ))}

        {/* Şu anki saat çizgisi */}
        {showNowLine && (
          <div
            className="absolute left-0 right-0 pointer-events-none z-20 flex items-center"
            style={{ top: `${colNowTopPx}px` }}
          >
            {isToday ? (
              <>
                <span className="w-2.5 h-2.5 -ml-1.5 rounded-full bg-rose-500 shadow-[0_0_8px_rgba(244,63,94,0.85)] shrink-0" />
                <div className="flex-1 h-[2px] bg-rose-500 shadow-[0_0_6px_rgba(244,63,94,0.5)]" />
              </>
            ) : (
              <div className="w-full h-px bg-rose-500/25" />
            )}
          </div>
        )}

        {/* Ders Kartları */}
        {events.map(({ ders, startMin, endMin, leftPct, widthPct, totalCols }) => {
          const topPx = (startMin - gridStartMin) * colPxPerMin;
          const heightPx = Math.max(36, (endMin - startMin) * colPxPerMin - 3);
          const isSelected = selectedSinifId === String(ders.sinif_id);
          const isEditableCard = isEditMode && Number(ders.id) > 0;
          const isOzel = ders.ders_tipi === 'Özel';
          const isTelafi = !!(ders.ders_adi && ders.ders_adi.includes('[TELAFİ]'));
          const fullTitle = isTelafi
            ? ders.ders_adi
            : isOzel
            ? ders.gorunen_ad || ders.ders_adi || ders.sinif_adi
            : ders.ders_adi || ders.sinif_adi;
          const displayTitle = isOzel && !isExpanded && !isMobileSingle && !isTelafi
            ? formatCompactOzelLabel(ders)
            : fullTitle;
          const timeRange = `${formatTime(ders.baslangic_saati)}-${formatTime(ders.bitis_saati)}`;
          const tooltipText = [
            fullTitle,
            `${formatTime(ders.baslangic_saati)} - ${formatTime(ders.bitis_saati)}`,
            ders.ogretmen_adi,
            ders.derslik_adi
          ].filter(Boolean).join(' • ');

          const isNarrow = !isExpanded && !isMobileSingle && totalCols >= 2;
          const isExpandedView = isExpanded || isMobileSingle;
          const isUltraCollapsed = isCollapsed && totalCols >= 2;
          const canShowDetails = !isCollapsed && heightPx >= 52;
          const canShowRoom = heightPx >= 82;

          return (
            <div
              key={ders.id}
              title={tooltipText}
              onClick={(e) => handleCardClick(e, ders, gun)}
              style={{
                top: `${topPx + 1}px`,
                height: `${heightPx}px`,
                left: `calc(${leftPct}% + 2px)`,
                width: `calc(${widthPct}% - 4px)`
              }}
              className={`group/card absolute rounded-xl overflow-hidden cursor-pointer transition-all duration-200 hover:z-30 hover:shadow-lg select-none flex flex-col ${
                isExpandedView
                  ? 'px-2.5 py-1.5 justify-between gap-1'
                  : isCollapsed
                  ? 'px-1 py-1 justify-start'
                  : isNarrow
                  ? 'px-1.5 py-1 justify-between gap-0.5'
                  : 'px-2 py-1.5 justify-between gap-0.5'
              } ${getTimelineCardStyle(ders.renk)} ${
                isEditableCard
                  ? 'edit-mode-blink-border'
                  : isSelected
                  ? 'ring-2 ring-emerald-500 ring-offset-1 ring-offset-slate-100 dark:ring-offset-[#1b1f27] z-10'
                  : ''
              }`}
            >
              {!readonly && !isCollapsed && (
                <button
                  onClick={(e) => handleDeleteDers(e, ders.id)}
                  className="absolute top-1 right-1 opacity-0 group-hover/card:opacity-100 bg-white/80 dark:bg-slate-900/80 text-red-500 dark:text-red-300 hover:text-red-700 p-0.5 rounded transition cursor-pointer z-20"
                  title="Dersi Sil"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              )}

              {/* Başlık — tam genişlik, medium ağırlık; shrink-0 ile asla yarıdan kesilmez */}
              {!isUltraCollapsed && (
                <div
                  className={`font-medium leading-tight tracking-normal shrink-0 break-words ${
                    isExpandedView
                      ? 'text-[12px] pr-2'
                      : isCollapsed
                      ? 'text-[9.5px] line-clamp-2'
                      : isNarrow
                      ? `text-[10.5px] ${heightPx >= 100 ? 'line-clamp-3' : 'line-clamp-2'}`
                      : `text-[11px] ${heightPx >= 100 ? 'line-clamp-3' : 'line-clamp-2'} pr-2`
                  }`}
                >
                  {displayTitle}
                </div>
              )}

              {/* Öğretmen, Derslik ve (genişletilmişte) ince saat bilgisi */}
              {canShowDetails && (
                <div className={`shrink-0 leading-tight ${
                  isExpandedView ? 'text-[10.5px] space-y-0.5' : 'text-[9.5px] space-y-0.5'
                }`}>
                  {isExpandedView ? (
                    <div className="flex items-center flex-wrap gap-x-2 gap-y-0.5">
                      {ders.ogretmen_adi && (
                        <span className="opacity-75 inline-flex items-center gap-1 min-w-0 max-w-full">
                          <User className="w-2.5 h-2.5 opacity-70 shrink-0" />
                          <span className="truncate">{ders.ogretmen_adi}</span>
                        </span>
                      )}
                      {ders.derslik_adi && (
                        <span className="opacity-70 inline-flex items-center gap-1 min-w-0 max-w-full">
                          <MapPin className="w-2.5 h-2.5 opacity-70 shrink-0" />
                          <span className="truncate">{ders.derslik_adi}</span>
                        </span>
                      )}
                      <span className="inline-flex items-center gap-1.5 ml-auto shrink-0">
                        <span className="text-[9.5px] font-mono opacity-60">{timeRange}</span>
                        {isSelected && (
                          <span className="bg-emerald-500 text-white font-semibold px-1.5 py-0.5 rounded text-[8px] leading-none">
                            SEÇİLİ
                          </span>
                        )}
                      </span>
                    </div>
                  ) : (
                    <>
                      {ders.ogretmen_adi && (
                        <div className="opacity-75 flex items-center gap-1 min-w-0">
                          {!isNarrow && <User className="w-2.5 h-2.5 opacity-70 shrink-0" />}
                          <span className="truncate">{ders.ogretmen_adi}</span>
                        </div>
                      )}
                      {canShowRoom && ders.derslik_adi && (
                        <div className="opacity-70 flex items-center gap-1 min-w-0">
                          {!isNarrow && <MapPin className="w-2.5 h-2.5 opacity-70 shrink-0" />}
                          <span className="truncate">{ders.derslik_adi}</span>
                        </div>
                      )}
                    </>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    );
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
      <div className="neo-card rounded-3xl p-5 sm:p-6 space-y-4 text-slate-800 dark:text-slate-100">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 border-b pb-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="text-base font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
              <Calendar className="w-5 h-5 text-[#0284c7]" />
              <span>Haftalık Ders Çizelgesi</span>
            </h2>

            {/* Ders Tipi Filtresi */}
            <div className="inline-flex items-center gap-1 p-1 rounded-full neo-input">
              {[
                { key: 'tumu', label: 'Tümü' },
                { key: 'Grup', label: 'Grup' },
                { key: 'Özel', label: 'Özel Ders' }
              ].map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => setDersTipiFilter(opt.key)}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-bold transition cursor-pointer ${
                    dersTipiFilter === opt.key
                      ? opt.key === 'Özel'
                        ? 'bg-purple-600 text-white shadow-sm'
                        : 'bg-[#0284c7] text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {/* Görünüm Modu: Saatli Zaman Çizelgesi | Kompakt Liste */}
            <div className="inline-flex items-center gap-1 p-1 rounded-full neo-input">
              <button
                type="button"
                onClick={() => setViewMode('saatli')}
                className={`px-2.5 py-1 rounded-full text-[11px] font-bold transition inline-flex items-center gap-1 cursor-pointer ${
                  viewMode === 'saatli'
                    ? 'bg-[#2eb82e] text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <LayoutGrid className="w-3 h-3" />
                <span>Saatli</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('liste')}
                className={`px-2.5 py-1 rounded-full text-[11px] font-bold transition inline-flex items-center gap-1 cursor-pointer ${
                  viewMode === 'liste'
                    ? 'bg-[#2eb82e] text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <List className="w-3 h-3" />
                <span>Liste</span>
              </button>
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

        {/* ==================== GÖRÜNÜM 1: SAATLİ ZAMAN ÇİZELGESİ ==================== */}
        {viewMode === 'saatli' && (
          <>
            {/* MASAÜSTÜ 7 GÜN SAAT EKSENLİ ÇİZELGE */}
            <div className="hidden lg:block pt-1">
              {/* Gün Başlıkları Satırı */}
              <div className="flex items-stretch gap-1.5 mb-2">
                {/* Sol Saat Cetveli Boşluğu */}
                <div className="w-14 shrink-0 flex items-center justify-center text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Saat
                </div>

                {GUNLER.map((gun, gunIdx) => {
                  const isExpanded = expandedGun === gun;
                  const isCompactHeader = expandedGun !== null && !isExpanded;
                  const isToday = gun === todayGun;
                  const dayCount = (dayLayouts[gun] || []).length;
                  const flexGrowVal = getDayFlexGrow(gun, isExpanded);
                  const isNarrowEmpty = expandedGun === null && dayCount === 0;
                  return (
                    <div
                      key={gun}
                      style={{ flexGrow: flexGrowVal, flexBasis: 0 }}
                      onClick={() => setExpandedGun(isExpanded ? null : gun)}
                      className={`group rounded-xl px-2 py-2 flex items-center gap-1 cursor-pointer transition-all duration-500 ease-in-out min-w-0 select-none ${
                        isCompactHeader ? 'justify-center' : 'justify-between'
                      } ${
                        isExpanded
                          ? 'bg-sky-500/15 ring-1 ring-sky-500/60'
                          : isCompactHeader
                          ? 'opacity-80 hover:opacity-100 neo-card'
                          : isToday
                          ? 'bg-sky-500/10 ring-1 ring-sky-500/40'
                          : 'neo-card hover:ring-1 hover:ring-sky-500/30'
                      }`}
                    >
                      <div className="flex items-center gap-1 min-w-0">
                        {isToday && (
                          <span title="Bugün" className="w-2 h-2 rounded-full bg-rose-500 shrink-0 shadow-[0_0_6px_rgba(244,63,94,0.8)]" />
                        )}
                        <span
                          className={`text-[11px] font-bold uppercase tracking-wide truncate ${
                            isExpanded || isToday ? 'text-[#0284c7] dark:text-sky-400' : 'text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          {isCompactHeader || isNarrowEmpty ? GUN_KISA[gunIdx] : gun}
                        </span>
                      </div>
                      {!isCompactHeader && (
                        <div className="flex items-center gap-1 shrink-0">
                          {dayCount > 0 && !isExpanded && (
                            <span className="text-[10px] font-bold px-1.5 py-0.2 rounded-full bg-slate-200/80 dark:bg-slate-700/70 text-slate-600 dark:text-slate-300">
                              {dayCount}
                            </span>
                          )}
                          {isExpanded ? (
                            <span className="text-[9px] font-extrabold bg-[#0284c7] text-white px-1.5 py-0.5 rounded flex items-center gap-1">
                              <Minimize2 className="w-2.5 h-2.5" /> Geniş
                            </span>
                          ) : (
                            <Maximize2 className="w-3 h-3 text-slate-400 opacity-0 group-hover:opacity-100 transition" />
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Zaman Izgarası Gövdesi */}
              <div className="flex items-stretch gap-1.5">
                {/* Sol Saat Cetveli */}
                <div
                  className="relative w-14 shrink-0 select-none transition-[height] duration-300 ease-in-out"
                  style={{ height: `${totalGridHeight}px` }}
                >
                  {hoursList.map((h, idx) => (
                    <div
                      key={h}
                      className="absolute right-2 -translate-y-1/2 text-[11px] font-bold font-mono text-slate-400 dark:text-slate-500"
                      style={{ top: `${idx * activeHourHeight}px` }}
                    >
                      {String(h).padStart(2, '0')}:00
                    </div>
                  ))}
                  <div
                    className="absolute right-2 -translate-y-1/2 text-[11px] font-bold font-mono text-slate-400 dark:text-slate-500"
                    style={{ top: `${totalGridHeight}px` }}
                  >
                    {String(gridEndHour).padStart(2, '0')}:00
                  </div>

                  {/* Şu anki saat etiketi */}
                  {showNowLine && (
                    <div
                      className="absolute right-1 -translate-y-1/2 z-30 px-1.5 py-0.5 rounded-full bg-rose-500 text-white text-[9px] font-black font-mono shadow-sm"
                      style={{ top: `${nowTopPx}px` }}
                    >
                      {nowTimeLabel}
                    </div>
                  )}
                </div>

                {/* 7 Gün Sütunları */}
                {GUNLER.map((gun) => {
                  const isExpanded = expandedGun === gun;
                  const isCollapsed = expandedGun !== null && !isExpanded;
                  const isToday = gun === todayGun;
                  const flexGrowVal = getDayFlexGrow(gun, isExpanded);
                  return (
                    <div
                      key={gun}
                      style={{ flexGrow: flexGrowVal, flexBasis: 0 }}
                      onClick={() => setExpandedGun(isExpanded ? null : gun)}
                      className={`rounded-2xl overflow-hidden cursor-pointer transition-all duration-500 ease-in-out min-w-0 border ${
                        isExpanded
                          ? 'border-sky-500/50 bg-slate-50/40 dark:bg-slate-900/35 z-10'
                          : isCollapsed
                          ? 'opacity-70 hover:opacity-100 border-slate-200/70 dark:border-slate-700/50'
                          : isToday
                          ? 'border-sky-500/35'
                          : 'border-slate-200/70 dark:border-slate-700/50 hover:border-sky-500/30'
                      }`}
                    >
                      {renderTimelineDayColumn(gun, { isExpanded, isCollapsed })}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* MOBİL / TABLET TEK GÜN SEÇİCİLİ SAATLİ ÇİZELGE */}
            <div className="lg:hidden space-y-3">
              <div className="grid grid-cols-7 gap-1 p-1 rounded-2xl neo-input">
                {GUNLER.map((gun, idx) => {
                  const isActive = mobileDay === gun;
                  const isToday = gun === todayGun;
                  const count = (dayLayouts[gun] || []).length;
                  return (
                    <button
                      key={gun}
                      type="button"
                      onClick={() => setMobileDay(gun)}
                      className={`py-2 px-1 rounded-xl text-[11px] font-bold flex flex-col items-center justify-center gap-0.5 transition cursor-pointer ${
                        isActive
                          ? 'bg-[#0284c7] text-white shadow-sm'
                          : isToday
                          ? 'text-rose-500 dark:text-rose-400 bg-rose-500/10'
                          : 'text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      <span>{GUN_KISA[idx]}</span>
                      <span className={`text-[9px] font-extrabold ${isActive ? 'text-sky-100' : 'text-slate-400'}`}>
                        {count}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="flex items-stretch gap-2">
                <div
                  className="relative w-12 shrink-0 select-none"
                  style={{ height: `${mobileGridHeight}px` }}
                >
                  {hoursList.map((h, idx) => (
                    <div
                      key={h}
                      className="absolute right-1 -translate-y-1/2 text-[10px] font-bold font-mono text-slate-400"
                      style={{ top: `${idx * mobileHourHeight}px` }}
                    >
                      {String(h).padStart(2, '0')}:00
                    </div>
                  ))}
                  {showNowLine && mobileDay === todayGun && (
                    <div
                      className="absolute right-0.5 -translate-y-1/2 z-30 px-1 py-0.5 rounded-full bg-rose-500 text-white text-[9px] font-black font-mono"
                      style={{ top: `${mobileNowTopPx}px` }}
                    >
                      {nowTimeLabel}
                    </div>
                  )}
                </div>

                <div className="flex-1 rounded-2xl overflow-hidden border border-slate-200/70 dark:border-slate-700/50">
                  {renderTimelineDayColumn(mobileDay, { isExpanded: true, isMobileSingle: true })}
                </div>
              </div>
            </div>
          </>
        )}

        {/* ==================== GÖRÜNÜM 2: KOMPAKT LİSTE ==================== */}
        {viewMode === 'liste' && (
          <div className="flex flex-col lg:flex-row gap-2.5 pt-2 w-full items-stretch transition-all duration-500 ease-in-out">
            {GUNLER.map((gun) => {
              const isExpanded = expandedGun === gun;
              const isToday = gun === todayGun;
              const gunDersleri = filteredProgram.filter((d) => d.gun === gun);
              gunDersleri.sort((a, b) => (a.baslangic_saati || '').localeCompare(b.baslangic_saati || ''));

              const timeGroups = {};
              gunDersleri.forEach((ders) => {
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
                      : isToday
                      ? 'lg:flex-1 neo-card ring-1 ring-sky-500/40'
                      : 'lg:flex-1 neo-card hover:ring-1 hover:ring-sky-500/30'
                  }`}
                >
                  <div className="flex items-center justify-between border-b pb-1.5">
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`text-xs font-bold uppercase tracking-wider ${
                          isExpanded || isToday ? 'text-[#0284c7] font-extrabold text-sm' : 'text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        {gun}
                      </span>
                      {isToday && (
                        <span className="text-[8px] font-black px-1.5 py-0.5 rounded-full bg-rose-500 text-white">
                          BUGÜN
                        </span>
                      )}
                    </div>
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
                          {dersler.map((ders) => {
                            const isSelected = selectedSinifId === String(ders.sinif_id);
                            const isEditableCard = isEditMode && Number(ders.id) > 0;
                            const cardStyle = getStyleForRenk(ders.renk);
                            return (
                              <div
                                key={ders.id}
                                onClick={(e) => handleCardClick(e, ders, gun)}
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

                                {(() => {
                                  const isOzel = ders.ders_tipi === 'Özel';
                                  const isTelafi = !!(ders.ders_adi && ders.ders_adi.includes('[TELAFİ]'));
                                  const fullTitle = isTelafi
                                    ? ders.ders_adi
                                    : isOzel
                                    ? ders.gorunen_ad || ders.ders_adi || ders.sinif_adi
                                    : ders.ders_adi || ders.sinif_adi;
                                  const displayTitle = isOzel && !isExpanded && !isTelafi ? formatCompactOzelLabel(ders) : fullTitle;
                                  return (
                                    <div
                                      title={fullTitle}
                                      className={`font-extrabold tracking-tight pr-4 ${
                                        isExpanded ? 'text-sm whitespace-normal' : 'text-[11px] truncate'
                                      }`}
                                    >
                                      {displayTitle}
                                    </div>
                                  );
                                })()}

                                <div className={`font-medium opacity-90 mt-1 flex items-center gap-1 ${isExpanded ? 'text-xs' : 'text-[10px]'}`}>
                                  <Clock className="w-3 h-3 opacity-75 shrink-0" />
                                  <span className={isExpanded ? 'whitespace-normal font-bold' : 'truncate'}>
                                    {isExpanded
                                      ? `${formatTime(ders.baslangic_saati)} - ${formatTime(ders.bitis_saati)}`
                                      : formatTime(ders.baslangic_saati)}
                                  </span>
                                </div>

                                {ders.ogretmen_adi && (
                                  <div className={`opacity-75 mt-0.5 flex items-center gap-1 ${isExpanded ? 'text-xs font-semibold' : 'text-[9px]'}`}>
                                    <User className="w-2.5 h-2.5 opacity-70 shrink-0" />
                                    <span className={isExpanded ? 'whitespace-normal' : 'truncate'}>{ders.ogretmen_adi}</span>
                                  </div>
                                )}

                                {ders.derslik_adi && (
                                  <div className={`opacity-75 mt-0.5 flex items-center gap-1 ${isExpanded ? 'text-xs font-semibold' : 'text-[9px]'}`}>
                                    <MapPin className="w-2.5 h-2.5 opacity-70 shrink-0" />
                                    <span className={isExpanded ? 'whitespace-normal' : 'truncate'}>{ders.derslik_adi}</span>
                                  </div>
                                )}

                                <div className="mt-1.5 flex justify-between items-center gap-1 text-[10px] font-semibold opacity-85 pt-1 border-t dark:border-white/10">
                                  <span className={isExpanded ? 'whitespace-normal font-bold' : 'truncate'}>
                                    {ders.ders_tipi === 'Özel' ? ders.kategori || ders.sinif_adi : ders.sinif_adi}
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
        )}
      </div>
    </>
  );
};

export default HaftalikDersCizelgesi;
