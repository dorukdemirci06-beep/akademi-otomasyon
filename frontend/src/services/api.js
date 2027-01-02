import axios from 'axios';
import { isArchiveMode, getArchiveData } from './archiveMode';

const getApiUrl = () => {
  if (import.meta.env.VITE_API_URL) return import.meta.env.VITE_API_URL;
  if (window.location.hostname !== 'localhost' && window.location.hostname !== '127.0.0.1') {
    return `http://${window.location.hostname}:8005`;
  }
  return 'http://127.0.0.1:8005';
};

const API = axios.create({
  baseURL: getApiUrl(),
  timeout: 45000, // 45 seconds timeout to accommodate Neon serverless cold starts & Render wakeups
  headers: {
    'Content-Type': 'application/json',
  },
});


// --- ARŞİV MODU İÇİN API.GET OVERRIDE ---
const originalGet = API.get;
API.get = async (url, config) => {
  if (isArchiveMode()) {
    const archive = getArchiveData();
    if (archive) {
      // Sınıfın Öğrencileri
      const ogrMatch = url.match(/\/siniflar\/(\d+)\/ogrenciler\/?/);
      if (ogrMatch) {
          const sinifId = parseInt(ogrMatch[1]);
          const osForSinif = archive.ogrenci_siniflar.filter(os => os.sinif_id === sinifId);
          const osByOgrId = {};
          osForSinif.forEach(os => { osByOgrId[os.ogrenci_id] = os; });
          const ogrenciIds = osForSinif.map(os => os.ogrenci_id);
          const ogrencilerList = archive.ogrenciler.filter(o => ogrenciIds.includes(o.id)).map(o => ({
              ...o, // Siniflar.jsx o.isim, o.soyisim vb. bekliyor
              id: o.id,
              ogrenci_id: o.id,
              sinif_id: sinifId,
              kalan_ders_hakki: osByOgrId[o.id]?.kalan_ders_hakki ?? 0,
              burslu: !!osByOgrId[o.id]?.burslu,
              ogrenci: o // Yoklama.jsx o.ogrenci.isim bekliyor
          }));
          return { data: { sinif_id: sinifId, ogrenciler: ogrencilerList } };
      }

      // Öğrencinin Sınıfları
      const sinifMatch = url.match(/\/ogrenciler\/(\d+)\/siniflar\/?/);
      if (sinifMatch) {
          const ogrenciId = parseInt(sinifMatch[1]);
          const osForOgr = archive.ogrenci_siniflar.filter(os => os.ogrenci_id === ogrenciId);
          const siniflar = osForOgr.map(os => {
              const s = archive.siniflar.find(cl => cl.id === os.sinif_id);
              if (!s) return null;
              return {
                  ...s,
                  ogrenci_id: ogrenciId,
                  sinif_id: s.id,
                  kalan_ders_hakki: os.kalan_ders_hakki ?? 0,
                  burslu: !!os.burslu,
                  durum: os.durum || 'Aktif'
              };
          }).filter(Boolean);
          return { data: siniflar };
      }

      if (url.includes('/ogrenciler/')) {
        const ogrencilerWithSiniflar = archive.ogrenciler.map(o => {
            const osForOgr = archive.ogrenci_siniflar.filter(os => os.ogrenci_id === o.id);
            const ogrenciSiniflari = osForOgr.map(os => {
                const s = archive.siniflar.find(cl => cl.id === os.sinif_id);
                return s ? { id: s.id, sinif_id: s.id, sinif_adi: s.sinif_adi, kalan_ders_hakki: os.kalan_ders_hakki ?? 0, burslu: !!os.burslu, durum: os.durum || 'Aktif' } : null;
            }).filter(Boolean);
            const bursluSiniflar = ogrenciSiniflari.filter(s => s.burslu).map(s => s.sinif_adi);
            const bursluMu = bursluSiniflar.length > 0;
            const tumSiniflarBursluMu = ogrenciSiniflari.length > 0 && ogrenciSiniflari.every(s => s.burslu);
            return {
                ...o,
                siniflar: ogrenciSiniflari,
                sinif_isimleri: ogrenciSiniflari.map(s => s.sinif_adi),
                burslu_siniflar: bursluSiniflar,
                burslu_mu: bursluMu,
                tum_siniflar_burslu_mu: tumSiniflarBursluMu
            };
        });

        if (config && config.params && config.params.q) {
           const q = config.params.q.toLowerCase();
           return { data: ogrencilerWithSiniflar.filter(o => 
               o.isim.toLowerCase().includes(q) || 
               o.soyisim.toLowerCase().includes(q) || 
               (o.telefon && o.telefon.includes(q))
           )};
        }

        return { data: ogrencilerWithSiniflar };
      }
      
      const buildArchiveKatTipMap = () => {
        const map = {};
        (archive.sinif_kategorileri || []).forEach(k => {
          if (k.ad) map[k.ad.trim().toLowerCase()] = k.ders_tipi || 'Grup';
        });
        return map;
      };

      const formatArchiveGorunenAd = (sinifAdi, kategori, dersTipi, ogrenciIsimleri) => {
        if (dersTipi !== 'Özel' || !ogrenciIsimleri || ogrenciIsimleri.length === 0) return sinifAdi;
        const isimStr = ogrenciIsimleri.join(', ');
        const katLabel = (kategori || '').trim();
        if (!katLabel) return `${isimStr} Özel Ders`;
        const kl = katLabel.toLowerCase();
        if (kl.endsWith('özel ders') || kl.endsWith('ozel ders')) return `${isimStr} ${katLabel}`;
        if (kl.endsWith('özel') || kl.endsWith('ozel')) return `${isimStr} ${katLabel} Ders`;
        return `${isimStr} ${katLabel} Özel Ders`;
      };

      if (url.includes('/sinif-kategorileri/')) {
        return { data: archive.sinif_kategorileri || [] };
      }

      if (url.includes('/siniflar/')) {
        const katTipMap = buildArchiveKatTipMap();
        const siniflarWithDetails = archive.siniflar.map(s => {
           const osList = archive.ogrenci_siniflar.filter(os => os.sinif_id === s.id);
           const ogrenci_sayisi = osList.length;
           const ogrenci_isimleri = osList.map(os => {
              const o = archive.ogrenciler.find(st => st.id === os.ogrenci_id);
              return o ? `${o.isim} ${o.soyisim}`.trim() : null;
           }).filter(Boolean);
           const ders_tipi = katTipMap[(s.kategori || '').trim().toLowerCase()] || 'Grup';
           const gorunen_ad = formatArchiveGorunenAd(s.sinif_adi, s.kategori, ders_tipi, ogrenci_isimleri);
           const ders_programi = (archive.ders_programlari || [])
             .filter(dp => dp.sinif_id === s.id)
             .map(dp => ({ ...dp, ders_tipi, kategori: s.kategori || null, ogrenci_isimleri, gorunen_ad }));
           return { ...s, ogrenci_sayisi, ogrenci_isimleri, ders_tipi, gorunen_ad, ders_programi };
        });
        return { data: siniflarWithDetails };
      }
      
      if (url.includes('/odemeler-list/')) {
        const odemeler = (archive.odemeler || []).map(od => ({
            ...od,
            odeme_turu: od.odeme_turu || 'Kurs Ücreti',
            odeme_periyodu: od.odeme_periyodu || 'Aylık',
            taksit_sayisi: od.taksit_sayisi || 1,
            taksit_no: od.taksit_no || 1
        }));
        return { data: odemeler };
      }
      
      if (url.includes('/yoklama/')) {
         const katTipMap = buildArchiveKatTipMap();
         let yoks = (archive.yoklamalar || []).map(y => {
            const s = (archive.siniflar || []).find(cl => cl.id === y.sinif_id);
            const o = (archive.ogrenciler || []).find(st => st.id === y.ogrenci_id);
            const kategori = s?.kategori || null;
            const ders_tipi = katTipMap[(kategori || '').trim().toLowerCase()] || 'Grup';
            return {
              ...y,
              ogrenci_adi: y.ogrenci_adi || (o ? `${o.isim} ${o.soyisim}`.trim() : null),
              sinif_adi: y.sinif_adi || (s ? s.sinif_adi : null),
              ders_tipi,
              kategori
            };
         });
         if (config && config.params) {
            if (config.params.sinif_id) {
               yoks = yoks.filter(y => y.sinif_id == config.params.sinif_id);
            }
            if (config.params.tarih) {
               yoks = yoks.filter(y => y.tarih == config.params.tarih);
            }
         }
         return { data: yoks };
      }
      
      if (url.includes('/ders-programi/')) {
        const katTipMap = buildArchiveKatTipMap();
        const dersler = archive.ders_programlari || [];
        const enrichedDersler = dersler.map(d => {
           const colors = ['sky', 'blue', 'indigo', 'violet', 'purple', 'fuchsia', 'pink', 'rose', 'emerald', 'teal', 'cyan', 'orange', 'amber'];
           const randomColor = colors[(d.sinif_id || d.id || 0) % colors.length];
           const s = (archive.siniflar || []).find(cl => cl.id === d.sinif_id);
           const osList = (archive.ogrenci_siniflar || []).filter(os => os.sinif_id === d.sinif_id);
           const ogrenci_isimleri = osList.map(os => {
              const o = (archive.ogrenciler || []).find(st => st.id === os.ogrenci_id);
              return o ? `${o.isim} ${o.soyisim}`.trim() : null;
           }).filter(Boolean);
           const kategori = s?.kategori || null;
           const ders_tipi = katTipMap[(kategori || '').trim().toLowerCase()] || 'Grup';
           const sinif_adi = d.sinif_adi || (s ? s.sinif_adi : '');
           const gorunen_ad = formatArchiveGorunenAd(sinif_adi, kategori, ders_tipi, ogrenci_isimleri);
           return {
              ...d,
              renk: d.renk || randomColor,
              sinif_adi,
              ders_tipi,
              kategori,
              ogrenci_isimleri,
              gorunen_ad
           };
        });
        return { data: enrichedDersler };
      }
      if (url.includes('/on-kayitlar/')) return { data: [] };
    }
  }
  return originalGet.call(API, url, config);
};

// --- AKILLI ÖN BELLEK (CACHE) SİSTEMİ ---
const cache = {};
const CACHE_DURATION = 300000; // 5 Dakika boyunca hafızada tutar

export const clearCache = () => {
  for (let key in cache) {
    delete cache[key];
  }
};

const withCache = async (cacheKey, fetchPromiseCreator, bypassCache = false) => {
  let activeAkademi = 'global';
  try {
    const u = JSON.parse(localStorage.getItem('user') || '{}');
    if (u && u.akademi_adi) activeAkademi = u.akademi_adi;
  } catch (_) {}
  const scopedKey = `${activeAkademi}::${cacheKey}`;
  if (!bypassCache && cache[scopedKey] && Date.now() - cache[scopedKey].timestamp < CACHE_DURATION) {
    // Hafızada var ve süresi dolmamışsa anında döndür
    return { data: cache[scopedKey].data, fromCache: true };
  }
  const res = await fetchPromiseCreator();
  cache[scopedKey] = { data: res.data, timestamp: Date.now() };
  return res;
};

// Request Interceptor: Oturum açılmışsa JWT Token'ını istek başlığına ekle
API.interceptors.request.use(
  (config) => {
    // ARŞİV MODU: Veri değiştirici işlemleri tamamen engelle!
    if (isArchiveMode() && ['post', 'put', 'patch', 'delete'].includes(config.method.toLowerCase())) {
        return Promise.reject(new Error("Arşiv modunda değişiklik yapılamaz. Lütfen önce arşiv modundan çıkın."));
    }
    const token = localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response Interceptor: 401 kontrolü ve OTOMATİK CACHE TEMİZLİĞİ
API.interceptors.response.use(
  (response) => {
    // Eğer veri değiştirici bir işlemse (Ekleme, Güncelleme, Silme), tüm hafızayı temizle!
    if (['post', 'put', 'patch', 'delete'].includes(response.config.method.toLowerCase())) {
      clearCache();
    }
    return response;
  },
  async (error) => {
    const originalRequest = error.config;

    // Eğer sistem bakım moduna alınmışsa (503 Service Unavailable), açık ekranı anında bakım moduna geçir
    if (error.response && error.response.status === 503) {
      const detail = error.response.data?.detail;
      if (detail && typeof detail === 'object' && detail.is_maintenance_mode) {
        window.dispatchEvent(new CustomEvent('maintenance-mode-active', { detail }));
      } else {
        window.dispatchEvent(new CustomEvent('maintenance-mode-active', {
          detail: {
            is_maintenance_mode: true,
            maintenance_message: 'Sistemimizde bakım ve güncelleme çalışmaları yapılmaktadır. Kısa süre sonra tekrar hizmetinizde olacağız.',
            maintenance_end_time: ''
          }
        }));
      }
      return Promise.reject(error);
    }
    
    // Eğer hata 401 ise ve daha önce tekrar denenmemişse
    if (error.response && error.response.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true;
      
      const refreshToken = localStorage.getItem('refresh_token');
      if (refreshToken) {
        try {
          const res = await axios.post(`${getApiUrl()}/kullanicilar/refresh`, {
            refresh_token: refreshToken
          });
          
          if (res.data && res.data.access_token) {
            localStorage.setItem('token', res.data.access_token);
            if (res.data.refresh_token) {
               localStorage.setItem('refresh_token', res.data.refresh_token);
            }
            originalRequest.headers.Authorization = `Bearer ${res.data.access_token}`;
            return API(originalRequest);
          }
        } catch (refreshError) {
          // Refresh token geçersizse dışarı at
          localStorage.removeItem('token');
          localStorage.removeItem('refresh_token');
          localStorage.removeItem('user');
          if (window.location.pathname !== '/login') {
            window.location.href = '/login';
          }
          return Promise.reject(refreshError);
        }
      } else {
        // Refresh token yoksa doğrudan dışarı at
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        if (window.location.pathname !== '/login') {
          window.location.href = '/login';
        }
      }
    }
    return Promise.reject(error);
  }
);

// Öğrenci Endpointleri (CACHED)
export const getOgrenciler = (durum, bypass = false) => 
  withCache(`/ogrenciler/?durum=${durum||''}`, () => API.get('/ogrenciler/', { params: durum ? { durum } : {} }), bypass);
export const createOgrenci = (params) => API.post('/ogrenciler/', null, { params });
export const deleteOgrenci = (id) => API.delete(`/ogrenciler/${id}`);
export const updateOgrenciDurum = (id, durum) => API.put(`/ogrenciler/${id}/durum`, null, { params: { durum } });
export const updateOgrenciInfo = (id, data) => API.put(`/ogrenciler/${id}`, data);
export const araOgrenci = (q) => API.get('/ogrenciler/ara', { params: { q } });
export const getOgrenciSiniflar = (id, bypass = false) => withCache(`/ogrenciler/${id}/siniflar/`, () => API.get(`/ogrenciler/${id}/siniflar/`), bypass);

// Sınıf Endpointleri (CACHED)
export const getSiniflar = (bypass = false) => withCache('/siniflar/', () => API.get('/siniflar/'), bypass);
export const getSiniflarBasic = (bypass = false) => withCache('/siniflar/?basic=true', () => API.get('/siniflar/?basic=true'), bypass);
export const createSinif = (data) => API.post('/siniflar/', data);
export const updateSinif = (id, data) => API.put(`/siniflar/${id}`, data);
export const deleteSinif = (id) => API.delete(`/siniflar/${id}`);
export const getSinifKategorileri = (bypass = false) => withCache('/sinif-kategorileri/', () => API.get('/sinif-kategorileri/'), bypass);
export const createSinifKategori = (data) => API.post('/sinif-kategorileri/', data);
export const updateSinifKategori = (id, data) => API.put(`/sinif-kategorileri/${id}`, data);
export const deleteSinifKategori = (id) => API.delete(`/sinif-kategorileri/${id}`);
export const getSinifOgrencileri = (id, bypass = false) => withCache(`/siniflar/${id}/ogrenciler/`, () => API.get(`/siniflar/${id}/ogrenciler/`), bypass);

// Finans & Ders Kayıt Endpointleri (CACHED)
export const getOdemeler = (bypass = false) => withCache('/odemeler-list/', () => API.get('/odemeler-list/'), bypass);
export const createOdeme = (data) => API.post('/odemeler/', data);
export const odemeTahsilEt = (id, data) => API.put(`/odemeler/${id}/odendi`, data);
export const updateOdeme = (id, data) => API.put(`/odemeler/${id}`, data);
export const deleteOdeme = (id) => API.delete(`/odemeler/${id}`);
export const odemeGeriAl = (id) => API.put(`/odemeler/${id}/geri-al`);
export const kaydetOgrenciSinif = (params) => API.post('/ogrenci-sinif/', null, { params });
export const updateOgrenciSinifBurs = (id, burslu) => API.put(`/ogrenci-sinif/${id}/burs`, { burslu });
export const deleteOgrenciSinif = (id, permanent = false) => API.delete(`/ogrenci-sinif/${id}`, permanent ? { params: { permanent: true } } : undefined);

// Ön Kayıt Endpointleri (CACHED)
export const getOnKayitlar = (bypass = false) => withCache('/on-kayitlar/', () => API.get('/on-kayitlar/'), bypass);
export const createOnKayit = (data) => API.post('/on-kayitlar/', data);
export const updateOnKayit = (id, data) => API.put(`/on-kayitlar/${id}`, data);
export const updateOnKayitDurum = (id, durum) => API.put(`/on-kayitlar/${id}/durum`, { durum });
export const deleteOnKayit = (id) => API.delete(`/on-kayitlar/${id}`);

// WhatsApp Endpointleri
export const sendBulkWhatsAppMessage = (data) => API.post('/whatsapp/toplu-gonder', data);

// Akademi Endpointleri
const setupPinConfig = (pin) => (pin ? { headers: { 'X-Setup-Pin': pin } } : {});
export const verifySetupPin = (pin) => API.post('/api/setup/verify-pin', { pin });
export const setupQuickLogin = (akademiAdi, pin) => API.post('/api/setup/quick-login', { akademi_adi: akademiAdi }, setupPinConfig(pin));
export const getAkademiler = (bypass = false) => withCache('/akademiler/', () => API.get('/akademiler/'), bypass);
export const getAkademilerDetayli = (pin, bypass = false) => API.get('/akademiler/detayli', setupPinConfig(pin));
export const kurAkademi = (data, pin) => API.post('/akademiler/kurulum', data, setupPinConfig(pin));
export const updateAkademiMaintenance = (id, data, pin) => API.put(`/akademiler/${id}/maintenance`, data, setupPinConfig(pin));
export const deleteAkademi = (id, pin) => API.delete(`/akademiler/${id}`, setupPinConfig(pin));
export const getAkademiAyarlar = (bypass = false) => withCache('/akademiler/ayarlar', () => API.get('/akademiler/ayarlar'), bypass);
export const getPendingAutomations = () => API.get('/akademiler/ayarlar/pending-automations');
export const updateAkademiAyarlar = (data) => API.put('/akademiler/ayarlar', data);
export const getPublicSystemStatus = () => API.get('/public/system-status');
// Kullanıcı & Auth Endpointleri
export const loginKullanici = (credentials) => API.post('/kullanicilar/login', credentials);
export const getKullanicilar = (bypass = false) => withCache('/kullanicilar/', () => API.get('/kullanicilar/'), bypass);
export const createKullanici = (data) => API.post('/kullanicilar/', data);
export const deleteKullanici = (id) => API.delete(`/kullanicilar/${id}`);

// Öğretmen Endpointleri
export const getOgretmenler = (bypass = false) => withCache('/ogretmenler/', () => API.get('/ogretmenler/'), bypass);
export const createOgretmen = (data) => API.post('/ogretmenler/', data);
export const updateOgretmen = (id, data) => API.put(`/ogretmenler/${id}`, data);
export const deleteOgretmen = (id) => API.delete(`/ogretmenler/${id}`);

// Personel Endpointleri
export const getPersoneller = (bypass = false) => withCache('/personeller/', () => API.get('/personeller/'), bypass);
export const createPersonel = (data) => API.post('/personeller/', data);
export const updatePersonel = (id, data) => API.put(`/personeller/${id}`, data);
export const deletePersonel = (id) => API.delete(`/personeller/${id}`);

// Değerlendirme Endpointleri
export const getDegerlendirmeler = (bypass = false) => withCache('/degerlendirmeler/', () => API.get('/degerlendirmeler/'), bypass);
export const createDegerlendirme = (data) => API.post('/degerlendirmeler/', data);
export const updateDegerlendirme = (id, data) => API.put(`/degerlendirmeler/${id}`, data);
export const deleteDegerlendirme = (id) => API.delete(`/degerlendirmeler/${id}`);

// Ders Programı Endpointleri (CACHED)
export const getDersProgrami = (bypass = false) => withCache('/ders-programi/', () => API.get('/ders-programi/'), bypass);
export const createDersProgrami = (data) => API.post('/ders-programi/', data);
export const updateDersProgrami = (id, data) => API.put(`/ders-programi/${id}`, data);
export const deleteDersProgrami = (id) => API.delete(`/ders-programi/${id}`);

// Yoklama Endpointleri
export const getYoklama = (sinifId, tarih, bypass = false) => {
  const params = {};
  if (sinifId) params.sinif_id = sinifId;
  if (tarih) params.tarih = tarih;
  const cacheKey = `/yoklama/?sinif_id=${sinifId || ''}&tarih=${tarih || ''}`;
  return withCache(cacheKey, () => API.get('/yoklama/', { params }), bypass);
};
export const saveYoklamaToplu = (data) => API.post('/yoklama/toplu', data);
export const deleteYoklamaOturum = (sinifId, tarih) => API.delete('/yoklama/oturum', { params: { sinif_id: sinifId, tarih } });

// Derslik Endpointleri
export const getDerslikler = (bypass = false) => withCache('/derslikler/', () => API.get('/derslikler/'), bypass);
export const createDerslik = (data) => API.post('/derslikler/', data);
export const deleteDerslik = (id) => API.delete(`/derslikler/${id}`);

// Arşiv Endpointleri
export const getGecmisSezonlar = () => API.get('/api/arsiv/sezonlar');
export const getSezonDetay = (id) => API.get(`/api/arsiv/sezonlar/${id}`);
export const arsivleSezonSonu = (data) => API.post('/api/arsiv/sezon-sonu', data);
export const geriAlSezon = (id) => API.post(`/api/arsiv/geri-al/${id}`);
export const deleteSezonArsivi = (id) => API.delete(`/api/arsiv/sezonlar/${id}`);

// Yedekleme Endpointleri
export const triggerManualBackup = () => API.post('/api/backup/manual');
export const triggerSetupBackup = (pin) => API.post('/api/backup/setup_pin', { pin });

export default API;

export const updateSystemMaintenance = (data, pin) => API.put('/system/maintenance/global', data, setupPinConfig(pin));
