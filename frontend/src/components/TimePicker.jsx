import React, { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Clock, ChevronDown, ChevronUp } from 'lucide-react';

const TimePicker = ({ value, onChange, label }) => {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef(null);
  const containerRef = useRef(null);
  const [popupPos, setPopupPos] = useState({ top: 0, left: 0 });

  // Parse initial value (HH:MM)
  const initialHour = value ? value.split(':')[0] : '10';
  const initialMinute = value ? value.split(':')[1] : '00';

  const [hour, setHour] = useState(initialHour);
  const [minute, setMinute] = useState(initialMinute);

  useEffect(() => {
    if (value) {
      setHour(value.split(':')[0]);
      setMinute(value.split(':')[1]);
    }
  }, [value]);

  const updatePosition = () => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const popupWidth = 256;
    const popupHeight = 276;
    const spaceBelow = window.innerHeight - rect.bottom;
    const spaceAbove = rect.top;

    let top = rect.bottom + 8;
    if (spaceBelow < popupHeight && spaceAbove > spaceBelow) {
      top = Math.max(12, rect.top - popupHeight - 8);
    } else if (top + popupHeight > window.innerHeight - 12) {
      top = Math.max(12, window.innerHeight - popupHeight - 12);
    }

    let left = rect.left;
    if (left + popupWidth > window.innerWidth - 12) {
      left = Math.max(12, window.innerWidth - popupWidth - 12);
    }

    setPopupPos({ top, left });
  };

  useEffect(() => {
    if (!isOpen) return;
    updatePosition();

    const handleClickOutside = (event) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target) &&
        (!event.target.closest || !event.target.closest('.time-picker-popup'))
      ) {
        setIsOpen(false);
      }
    };
    const handleScroll = (event) => {
      if (event.target && event.target.closest && event.target.closest('.time-picker-popup')) return;
      updatePosition();
    };
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') setIsOpen(false);
    };

    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('scroll', handleScroll, true);
    window.addEventListener('resize', updatePosition);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('scroll', handleScroll, true);
      window.removeEventListener('resize', updatePosition);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const generateHours = () => {
    const hours = [];
    for (let i = 8; i <= 22; i++) {
      hours.push(i.toString().padStart(2, '0'));
    }
    return hours;
  };

  const generateMinutes = () => ['00', '15', '30', '45'];

  return (
    <div className="relative" ref={dropdownRef}>
      {label && <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">{label}</label>}
      <div
        ref={containerRef}
        onClick={() => {
          if (!isOpen) updatePosition();
          setIsOpen(!isOpen);
        }}
        className={`neo-input w-full px-3.5 py-2 min-h-[42px] rounded-xl border text-xs font-bold flex items-center justify-between cursor-pointer group hover:text-sky-500 transition ${
          isOpen ? 'border-sky-500 ring-1 ring-sky-500/50' : 'border-transparent'
        }`}
      >
        <div className="flex items-center gap-2">
          <Clock className="w-4 h-4 text-sky-500 group-hover:animate-pulse shrink-0" />
          <span className="text-slate-900 dark:text-slate-100">{hour}:{minute}</span>
        </div>
        {isOpen ? <ChevronUp className="w-4 h-4 shrink-0 text-slate-400" /> : <ChevronDown className="w-4 h-4 shrink-0 text-slate-400" />}
      </div>

      {isOpen && createPortal(
        <div
          style={{ top: `${popupPos.top}px`, left: `${popupPos.left}px` }}
          className="time-picker-popup neo-card fixed z-[99999] w-64 p-4 shadow-2xl border border-slate-200 dark:border-slate-700/70 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md rounded-2xl animate-scale-in"
        >
          <div className="flex gap-4">
            {/* Hours Column */}
            <div className="flex-1">
              <div className="text-xs font-extrabold text-slate-400 mb-2 text-center tracking-widest">SAAT</div>
              <div className="h-48 overflow-y-auto pr-1 space-y-1 custom-scrollbar">
                {generateHours().map(h => (
                  <button
                    key={h}
                    type="button"
                    onClick={() => {
                      setHour(h);
                      onChange(`${h}:${minute}`);
                    }}
                    className={`w-full text-center py-2 rounded-lg text-sm font-bold transition-all cursor-pointer ${
                      hour === h 
                        ? 'bg-sky-500 text-white shadow-md shadow-sky-500/30 scale-105' 
                        : 'text-slate-700 dark:text-slate-300 hover:bg-sky-50 dark:hover:bg-sky-900/30'
                    }`}
                  >
                    {h}
                  </button>
                ))}
              </div>
            </div>

            {/* Divider */}
            <div className="w-px bg-slate-200 dark:bg-slate-700/50"></div>

            {/* Minutes Column */}
            <div className="flex-1">
              <div className="text-xs font-extrabold text-slate-400 mb-2 text-center tracking-widest">DAKİKA</div>
              <div className="space-y-1">
                {generateMinutes().map(m => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => {
                      setMinute(m);
                      onChange(`${hour}:${m}`);
                      setIsOpen(false);
                    }}
                    className={`w-full text-center py-2 rounded-lg text-sm font-bold transition-all cursor-pointer ${
                      minute === m 
                        ? 'bg-emerald-500 text-white shadow-md shadow-emerald-500/30 scale-105' 
                        : 'text-slate-700 dark:text-slate-300 hover:bg-sky-50 dark:hover:bg-sky-900/30'
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
};

export default TimePicker;
