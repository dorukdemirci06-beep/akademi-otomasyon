import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight, RotateCcw, X, Check } from 'lucide-react';

const AYLAR = [
 'Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 
 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'
];

const GUN_ISIMLERI = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'];

const CustomDatePicker = ({ 
 value, 
 onChange, 
 label, 
 prefix = '',
 buttonClassName = '',
 icon: IconComponent = CalendarIcon,
 placeholder = 'Tarih Seçin', 
 className = '',
 align = 'left' 
}) => {
 const [isOpen, setIsOpen] = useState(false);

 // Parse YYYY-MM-DD safely
 const parseDateStr = (dateStr) => {
 if (!dateStr) return new Date();
 const parts = dateStr.split('-');
 if (parts.length === 3) {
 const year = parseInt(parts[0], 10);
 const month = parseInt(parts[1], 10) - 1;
 const day = parseInt(parts[2], 10);
 return new Date(year, month, day);
 }
 return new Date();
 };

 const selectedDate = value ? parseDateStr(value) : null;
 const [viewDate, setViewDate] = useState(() => selectedDate || new Date());
 const [isInputFocused, setIsInputFocused] = useState(false);

 const formatDateToDDMMYYYY = (dateObj) => {
   if (!dateObj || Number.isNaN(dateObj.getTime())) return '';
   const d = String(dateObj.getDate()).padStart(2, '0');
   const m = String(dateObj.getMonth() + 1).padStart(2, '0');
   const y = dateObj.getFullYear();
   return `${d}.${m}.${y}`;
 };

 const [textInput, setTextInput] = useState(() => (selectedDate ? formatDateToDDMMYYYY(selectedDate) : ''));
 
  const containerRef = useRef(null);
  const inputRef = useRef(null);
  const monthDropdownRef = useRef(null);
  const yearDropdownRef = useRef(null);
  const [dropdownPosition, setDropdownPosition] = useState({ top: 0, left: 0, width: 0 });
  const [openDropdown, setOpenDropdown] = useState(null); // 'month' | 'year' | null

  useEffect(() => {
    setTimeout(() => {
      if (openDropdown === 'month' && monthDropdownRef.current) {
        const activeBtn = monthDropdownRef.current.querySelector('.active-month');
        if (activeBtn) activeBtn.scrollIntoView({ block: 'center' });
      } else if (openDropdown === 'year' && yearDropdownRef.current) {
        const activeBtn = yearDropdownRef.current.querySelector('.active-year');
        if (activeBtn) activeBtn.scrollIntoView({ block: 'center' });
      }
    }, 10);
  }, [openDropdown]);

 // Update viewDate & textInput when value changes externally
 useEffect(() => {
 if (value) {
   const parsed = parseDateStr(value);
   setViewDate(parsed);
   if (!isInputFocused) {
     setTextInput(formatDateToDDMMYYYY(parsed));
   }
 } else if (!isInputFocused) {
   setTextInput('');
 }
 }, [value, isInputFocused]);

 const parseTypedDate = (rawStr) => {
   const s = (rawStr || '').trim();
   if (!s) return null;
   let day, month, year;
   // DD.MM.YYYY | DD/MM/YYYY | DD-MM-YYYY
   const dmyMatch = s.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/);
   // YYYY-MM-DD | YYYY.MM.DD | YYYY/MM/DD
   const ymdMatch = s.match(/^(\d{4})[./-](\d{1,2})[./-](\d{1,2})$/);
   if (dmyMatch) {
     day = parseInt(dmyMatch[1], 10);
     month = parseInt(dmyMatch[2], 10);
     year = parseInt(dmyMatch[3], 10);
   } else if (ymdMatch) {
     year = parseInt(ymdMatch[1], 10);
     month = parseInt(ymdMatch[2], 10);
     day = parseInt(ymdMatch[3], 10);
   } else {
     return null;
   }
   if (year < 1900 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
     return null;
   }
   const dt = new Date(year, month - 1, day);
   if (dt.getFullYear() !== year || dt.getMonth() !== month - 1 || dt.getDate() !== day) {
     return null;
   }
   return dt;
 };

 const handleTypedDateChange = (rawVal) => {
   const isDeleting = rawVal.length < textInput.length;
   let formatted = rawVal.replace(/[^\d./-]/g, '');

   // Otomatik nokta ekleme (sadece rakam girerken, GG.AA.YYYY akışı için)
   if (!isDeleting && !formatted.includes('/') && !formatted.includes('-')) {
     const digits = formatted.replace(/\./g, '');
     if (digits.length <= 8) {
       if (digits.length > 4) {
         formatted = `${digits.slice(0, 2)}.${digits.slice(2, 4)}.${digits.slice(4, 8)}`;
       } else if (digits.length > 2) {
         formatted = `${digits.slice(0, 2)}.${digits.slice(2, 4)}`;
       } else if (digits.length === 2 && !formatted.endsWith('.')) {
         formatted = `${digits}.`;
       }
     }
   }

   setTextInput(formatted);

   if (!formatted.trim()) {
     onChange('');
     return;
   }

   const parsed = parseTypedDate(formatted);
   if (parsed) {
     setViewDate(parsed);
     onChange(formatDateToYYYYMMDD(parsed));
   }
 };

 const updatePosition = () => {
   if (containerRef.current) {
     const rect = containerRef.current.getBoundingClientRect();
     const spaceBelow = window.innerHeight - rect.bottom;
     const spaceAbove = rect.top;
      const popupHeight = 440;
      let finalTop = rect.bottom + window.scrollY + 8; // Default to opening below
      
      // If there's more space above than below, and below is not enough
      if (spaceBelow < popupHeight && spaceAbove > spaceBelow) {
        finalTop = rect.top + window.scrollY - popupHeight - 8;
      }

      // Clamp to screen bounds to prevent cutoff
      const maxTop = window.innerHeight + window.scrollY - popupHeight - 16;
      const minTop = window.scrollY + 16;
      
      if (finalTop > maxTop) finalTop = maxTop;
      if (finalTop < minTop) finalTop = minTop;
     setDropdownPosition({
       top: finalTop,
       left: rect.left + window.scrollX,
       width: rect.width
     });
   }
 };

 useEffect(() => {
   if (isOpen) {
     const handleScroll = (e) => {
       if (e.target.closest && e.target.closest('.date-picker-popup')) return;
       updatePosition();
     };
     const handleClickOutside = (event) => {
       if (containerRef.current && !containerRef.current.contains(event.target) && (!event.target.closest || !event.target.closest('.date-picker-popup'))) {
         setIsOpen(false);
         setOpenDropdown(null);
       }
     };
     document.addEventListener('mousedown', handleClickOutside);
     window.addEventListener('scroll', handleScroll, true);
     window.addEventListener('resize', updatePosition);
     return () => {
       document.removeEventListener('mousedown', handleClickOutside);
       window.removeEventListener('scroll', handleScroll, true);
       window.removeEventListener('resize', updatePosition);
     };
   }
 }, [isOpen]);

 const viewYear = viewDate.getFullYear();
 const viewMonth = viewDate.getMonth();

 // Navigation handlers
 const handlePrevMonth = (e) => {
 e.stopPropagation();
 setViewDate(new Date(viewYear, viewMonth - 1, 1));
 };

 const handleNextMonth = (e) => {
 e.stopPropagation();
 setViewDate(new Date(viewYear, viewMonth + 1, 1));
 };

 const handleToday = (e) => {
 e.stopPropagation();
 const today = new Date();
 setViewDate(today);
 setTextInput(formatDateToDDMMYYYY(today));
 const todayStr = formatDateToYYYYMMDD(today);
 onChange(todayStr);
 setIsOpen(false);
 setOpenDropdown(null);
 };

 const formatDateToYYYYMMDD = (dateObj) => {
 const y = dateObj.getFullYear();
 const m = String(dateObj.getMonth() + 1).padStart(2, '0');
 const d = String(dateObj.getDate()).padStart(2, '0');
 return `${y}-${m}-${d}`;
 };

 const handleSelectDay = (day) => {
 const newDate = new Date(viewYear, viewMonth, day);
 const dateStr = formatDateToYYYYMMDD(newDate);
 setTextInput(formatDateToDDMMYYYY(newDate));
 onChange(dateStr);
 setIsOpen(false);
 setOpenDropdown(null);
 };

 // Generate calendar grid
 const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
 const firstDayIndex = (new Date(viewYear, viewMonth, 1).getDay() + 6) % 7; // Pazartesi = 0

 const daysInPrevMonth = new Date(viewYear, viewMonth, 0).getDate();
 const prevMonthDays = [];
 for (let i = firstDayIndex - 1; i >= 0; i--) {
 prevMonthDays.push(daysInPrevMonth - i);
 }

 const currentMonthDays = [];
 for (let d = 1; d <= daysInMonth; d++) {
 currentMonthDays.push(d);
 }

 const totalCellsSoFar = prevMonthDays.length + currentMonthDays.length;
 const nextMonthDaysCount = (7 - (totalCellsSoFar % 7)) % 7;
 const nextMonthDays = [];
 for (let d = 1; d <= nextMonthDaysCount; d++) {
 nextMonthDays.push(d);
 }

 // Format Turkish display string
 const getFormattedDisplay = () => {
 if (!value || !selectedDate) return placeholder;
 try {
 const dayName = selectedDate.toLocaleDateString('tr-TR', { weekday: 'short' });
 const monthName = AYLAR[selectedDate.getMonth()];
 return `${selectedDate.getDate()} ${monthName} ${selectedDate.getFullYear()} (${dayName})`;
 } catch {
 return value;
 }
 };

 const isToday = (day) => {
 const today = new Date();
 return (
 today.getDate() === day &&
 today.getMonth() === viewMonth &&
 today.getFullYear() === viewYear
 );
 };

 const isSelected = (day) => {
 if (!selectedDate) return false;
 return (
 selectedDate.getDate() === day &&
 selectedDate.getMonth() === viewMonth &&
 selectedDate.getFullYear() === viewYear
 );
 };

 return (
 <div className={`relative w-full ${className}`} ref={containerRef}>
 {label && (
 <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1 flex items-center gap-1.5">
 <span>{label}</span>
 </label>
 )}

 {/* Trigger Input / Button */}
 {buttonClassName ? (
 <button
 type="button"
 onClick={(e) => {
 e.stopPropagation();
 if (!isOpen) updatePosition();
 setIsOpen(!isOpen);
 if (isOpen) setOpenDropdown(null);
 }}
 className={`w-full flex flex-nowrap items-center justify-between gap-2 transition cursor-pointer min-w-0 overflow-hidden ${buttonClassName}`}
 >
 <div className="flex items-center gap-2 truncate min-w-0 flex-1 text-left">
 <IconComponent className="w-4 h-4 text-[#2eb82e] shrink-0" />
 <span className="truncate">{prefix}{getFormattedDisplay()}</span>
 </div>
 <ChevronRight className={`w-4 h-4 transition-transform duration-200 shrink-0 ${isOpen ? 'rotate-90 text-[#2eb82e]' : 'text-slate-400'}`} />
 </button>
 ) : (
 <div
 onClick={(e) => {
 e.stopPropagation();
 if (!isOpen) updatePosition();
 setIsOpen(true);
 if (inputRef.current) inputRef.current.focus();
 }}
 className="w-full flex flex-nowrap items-center justify-between gap-2 transition min-w-0 overflow-hidden px-3 py-2 border rounded-lg text-sm text-slate-900 dark:text-slate-100 h-[38px] cursor-text neo-input"
 >
 <button
 type="button"
 onClick={(e) => {
 e.stopPropagation();
 if (!isOpen) updatePosition();
 setIsOpen(prev => !prev);
 if (isOpen) setOpenDropdown(null);
 }}
 className="shrink-0 cursor-pointer"
 title="Takvimi Aç / Kapat"
 >
 <IconComponent className="w-4 h-4 text-[#2eb82e]" />
 </button>
 <input
 ref={inputRef}
 type="text"
 inputMode="numeric"
 value={isInputFocused ? textInput : (value && selectedDate ? `${prefix}${getFormattedDisplay()}` : '')}
 onFocus={() => {
 setIsInputFocused(true);
 setTextInput(selectedDate ? formatDateToDDMMYYYY(selectedDate) : '');
 if (!isOpen) {
 updatePosition();
 setIsOpen(true);
 }
 }}
 onBlur={() => {
 setIsInputFocused(false);
 setTextInput(selectedDate ? formatDateToDDMMYYYY(selectedDate) : '');
 }}
 onChange={(e) => handleTypedDateChange(e.target.value)}
 onKeyDown={(e) => {
 if (e.key === 'Enter') {
 e.preventDefault();
 setIsOpen(false);
 setOpenDropdown(null);
 e.currentTarget.blur();
 } else if (e.key === 'Escape') {
 setIsOpen(false);
 setOpenDropdown(null);
 e.currentTarget.blur();
 }
 }}
 placeholder={isInputFocused ? 'GG.AA.YYYY (örn: 15.05.2015)' : placeholder}
 className="w-full min-w-0 flex-1 bg-transparent outline-none text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 truncate"
 />
 <button
 type="button"
 onClick={(e) => {
 e.stopPropagation();
 if (!isOpen) updatePosition();
 setIsOpen(prev => !prev);
 if (isOpen) setOpenDropdown(null);
 }}
 className="shrink-0 cursor-pointer"
 title="Takvimi Aç / Kapat"
 >
 <ChevronRight className={`w-4 h-4 transition-transform duration-200 ${isOpen ? 'rotate-90 text-[#2eb82e]' : 'text-slate-400'}`} />
 </button>
 </div>
 )}

 {/* STANDARD SIZE POPUP CALENDAR MODAL */}
 {isOpen && createPortal(
 <div 
 className={`absolute z-[99999] date-picker-popup neo-card bg-slate-900/95 backdrop-blur-md border border-slate-700/50 shadow-2xl rounded-2xl p-4 w-[280px] sm:w-[320px] animate-scale-in text-slate-100`}
 style={{ 
   top: `${dropdownPosition.top}px`, 
   left: align === 'right' ? `${dropdownPosition.left + dropdownPosition.width - 280}px` : `${dropdownPosition.left}px`,
   minWidth: '280px',
   transitionProperty: 'opacity, transform'
 }}
 >
  {/* Klavyeden Hızlı Tarih Girişi */}
  <div className="mb-3">
    <input
      type="text"
      inputMode="numeric"
      value={textInput}
      onChange={(e) => handleTypedDateChange(e.target.value)}
      onKeyDown={(e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          setIsOpen(false);
          setOpenDropdown(null);
        } else if (e.key === 'Escape') {
          setIsOpen(false);
          setOpenDropdown(null);
        }
      }}
      placeholder="Tarih yazın: GG.AA.YYYY"
      className="w-full px-3 py-1.5 rounded-xl bg-slate-800/80 border border-slate-600/60 focus:border-emerald-500 text-xs font-semibold text-slate-100 placeholder-slate-400 outline-none transition"
    />
  </div>

  {/* Header Bar */}
  <div className="flex justify-between items-center border-b border-slate-700/50 pb-3 mb-4">
    <div className="flex items-center gap-2 relative">
      {/* Month Select */}
      <div className="relative">
        <button
          type="button"
          onClick={(e) => { e.stopPropagation(); setOpenDropdown(openDropdown === 'month' ? null : 'month'); }}
          className="text-slate-100 font-bold rounded-xl px-3 py-1.5 outline-none bg-slate-800/50 hover:bg-slate-700 transition cursor-pointer text-sm flex items-center gap-1 border border-slate-600/50"
        >
          {AYLAR[viewMonth]}
          <ChevronRight className={`w-3.5 h-3.5 transition-transform ${openDropdown === 'month' ? 'rotate-90' : ''}`} />
        </button>
        
        {openDropdown === 'month' && (
          <div ref={monthDropdownRef} className="absolute top-full left-0 mt-1 w-32 max-h-48 overflow-y-auto neo-card bg-slate-900 border border-emerald-500/30 rounded-xl shadow-xl z-50 py-1 custom-scrollbar">
            {AYLAR.map((ay, idx) => (
              <button
                key={ay}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setViewDate(new Date(viewYear, idx, 1));
                  if (selectedDate) {
                    const maxDay = new Date(viewYear, idx + 1, 0).getDate();
                    const clampedDay = Math.min(selectedDate.getDate(), maxDay);
                    onChange(formatDateToYYYYMMDD(new Date(viewYear, idx, clampedDay)));
                  }
                  setOpenDropdown(null);
                }}
                className={`w-full text-left px-4 py-2 text-sm transition-colors hover:bg-emerald-500/20 ${viewMonth === idx ? 'active-month text-emerald-400 font-bold bg-emerald-500/10' : 'text-slate-300'}`}
              >
                {ay}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Year Select */}
      <div className="relative">
        <button
          type="button"
          onClick={(e) => { e.stopPropagation(); setOpenDropdown(openDropdown === 'year' ? null : 'year'); }}
          className="text-slate-100 font-bold rounded-xl px-3 py-1.5 outline-none bg-slate-800/50 hover:bg-slate-700 transition cursor-pointer text-sm flex items-center gap-1 border border-slate-600/50"
        >
          {viewYear}
          <ChevronRight className={`w-3.5 h-3.5 transition-transform ${openDropdown === 'year' ? 'rotate-90' : ''}`} />
        </button>
        
        {openDropdown === 'year' && (
          <div ref={yearDropdownRef} className="absolute top-full left-0 mt-1 w-24 max-h-48 overflow-y-auto neo-card bg-slate-900 border border-emerald-500/30 rounded-xl shadow-xl z-50 py-1 custom-scrollbar">
            {Array.from({length: 120}, (_, i) => new Date().getFullYear() + 20 - i).map(yil => (
              <button
                key={yil}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setViewDate(new Date(yil, viewMonth, 1));
                  if (selectedDate) {
                    const maxDay = new Date(yil, viewMonth + 1, 0).getDate();
                    const clampedDay = Math.min(selectedDate.getDate(), maxDay);
                    onChange(formatDateToYYYYMMDD(new Date(yil, viewMonth, clampedDay)));
                  }
                  setOpenDropdown(null);
                }}
                className={`w-full text-left px-4 py-2 text-sm transition-colors hover:bg-emerald-500/20 ${viewYear === yil ? 'active-year text-emerald-400 font-bold bg-emerald-500/10' : 'text-slate-300'}`}
              >
                {yil}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>

 <div className="flex items-center gap-1">
 <button
 type="button"
 onClick={handlePrevMonth}
 className="p-2 rounded-full hover: text-slate-200 transition cursor-pointer neo-button"
 title="Önceki Ay"
 >
 <ChevronLeft className="w-5 h-5" />
 </button>
 <button
 type="button"
 onClick={handleNextMonth}
 className="p-2 rounded-full hover: text-slate-200 transition cursor-pointer neo-button"
 title="Sonraki Ay"
 >
 <ChevronRight className="w-5 h-5" />
 </button>
 </div>
 </div>

 {/* Days of Week Header */}
 <div className="grid grid-cols-7 gap-1 text-center mb-2">
 {GUN_ISIMLERI.map((g) => (
 <div key={g} className="text-xs font-black uppercase text-emerald-400 py-1 tracking-wider">
 {g}
 </div>
 ))}
 </div>

 {/* Days Grid */}
 <div className="grid grid-cols-7 gap-1 text-center">
 {/* Prev month days */}
 {prevMonthDays.map((d, idx) => (
 <div
 key={`prev-${idx}`}
 className="h-8 sm:h-9 flex items-center justify-center text-xs font-semibold text-slate-600 opacity-40 select-none"
 >
 {d}
 </div>
 ))}

 {/* Current month days */}
 {currentMonthDays.map((d) => {
 const selected = isSelected(d);
 const today = isToday(d);

 return (
 <button
 key={`curr-${d}`}
 type="button"
 onClick={() => handleSelectDay(d)}
 className={`h-8 sm:h-9 rounded-lg font-bold text-xs sm:text-sm flex items-center justify-center relative transition transform hover:scale-105 cursor-pointer ${
 selected
 ? 'neo-button-primary font-extrabold'
 : today
 ? 'text-emerald-500 font-extrabold border border-emerald-500/30'
 : 'text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800'
 }`}
 >
 <span>{d}</span>
 {today && !selected && (
 <span className="absolute bottom-1 w-1.5 h-1.5 rounded-full neo-button-primarymerald-400"></span>
 )}
 </button>
 );
 })}

 {/* Next month days */}
 {nextMonthDays.map((d, idx) => (
 <div
 key={`next-${idx}`}
 className="h-8 sm:h-9 flex items-center justify-center text-xs font-semibold text-slate-600 opacity-40 select-none"
 >
 {d}
 </div>
 ))}
 </div>

 {/* Footer Bar */}
 <div className="flex justify-between items-center border-t pt-3 mt-4 text-xs font-bold">
 <button
 type="button"
 onClick={handleToday}
 className="flex items-center gap-1.5 px-3 py-1.5 neo-button-primarymerald-950/80 hover:neo-button-primarymerald-900 text-emerald-300 border-emerald-700/60 rounded-full transition cursor-pointer neo-button"
 >
 <RotateCcw className="w-3.5 h-3.5" />
 <span>Bugün</span>
 </button>

 <button
 type="button"
 onClick={() => setIsOpen(false)}
 className="flex items-center gap-1 px-3 py-1.5 hover: text-slate-400 hover:text-white rounded-full transition cursor-pointer"
 >
 <X className="w-3.5 h-3.5" />
 <span>Kapat</span>
 </button>
 </div>
 </div>
 , document.body)}
 </div>
 );
};

export default CustomDatePicker;
