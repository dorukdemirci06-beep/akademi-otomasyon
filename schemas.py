from pydantic import BaseModel, ConfigDict
from typing import Optional, List
from datetime import datetime


# ==================== SINIF SCHEMAS ====================
class SinifKategoriCreate(BaseModel):
    ad: str
    ders_tipi: Optional[str] = "Grup"

class SinifKategoriUpdate(BaseModel):
    ad: Optional[str] = None
    ders_tipi: Optional[str] = None

class SinifKategoriResponse(BaseModel):
    id: int
    ad: str
    ders_tipi: Optional[str] = "Grup"
    akademi_adi: Optional[str] = None

    model_config = ConfigDict(from_attributes=True)

class SinifBase(BaseModel):
    sinif_adi: str
    kategori: Optional[str] = None
    ogretmen_adi: Optional[str] = None
    derslik_id: Optional[int] = None
    kapasite: int = 20

class DersProgramiSlotCreate(BaseModel):
    gun: str
    baslangic_saati: str
    bitis_saati: str
    ders_adi: Optional[str] = None
    ogretmen_adi: Optional[str] = None
    derslik_id: Optional[int] = None
    renk: Optional[str] = "indigo"

class SinifCreate(SinifBase):
    gun: Optional[str] = None
    baslangic_saati: Optional[str] = None
    bitis_saati: Optional[str] = None
    ders_adi: Optional[str] = None
    ogretmen_adi: Optional[str] = None
    renk: Optional[str] = "indigo"
    ogrenci_ids: Optional[List[int]] = None
    ders_programi_slots: Optional[List[DersProgramiSlotCreate]] = None

class SinifUpdate(BaseModel):
    sinif_adi: Optional[str] = None
    kategori: Optional[str] = None
    ogretmen_adi: Optional[str] = None
    derslik_id: Optional[int] = None
    kapasite: Optional[int] = None

class SinifResponse(SinifBase):
    id: int
    ogrenci_sayisi: Optional[int] = 0
    ders_programi: Optional[List['DersProgramiResponse']] = []
    derslik_adi: Optional[str] = None
    ders_tipi: Optional[str] = "Grup"
    ogrenci_isimleri: Optional[List[str]] = []
    gorunen_ad: Optional[str] = None

    model_config = ConfigDict(from_attributes=True)


# ==================== OGRENCI SINIF SCHEMAS ====================
class OgrenciSinifCreate(BaseModel):
    ogrenci_id: int
    sinif_id: Optional[int] = None
    sinif_adi: Optional[str] = None
    kalan_ders_hakki: int = 0

class OgrenciSinifResponse(BaseModel):
    id: int
    ogrenci_id: int
    sinif_id: int
    kalan_ders_hakki: int
    burslu: bool = False
    durum: Optional[str] = "Aktif"
    sinif_adi: Optional[str] = None

    model_config = ConfigDict(from_attributes=True)

class OgrenciSinifBursUpdate(BaseModel):
    burslu: bool


# ==================== OGRENCI SCHEMAS ====================
class OgrenciBase(BaseModel):
    isim: str
    soyisim: str
    tc: Optional[str] = None
    telefon: Optional[str] = None
    eposta: Optional[str] = None
    adres: Optional[str] = None
    meslek: Optional[str] = None
    notlar: Optional[str] = None
    dogum_tarihi: Optional[str] = None
    durum: Optional[str] = "Aktif"
    
    anne_isim: Optional[str] = None
    anne_tc: Optional[str] = None
    anne_telefon: Optional[str] = None
    anne_eposta: Optional[str] = None
    anne_meslek: Optional[str] = None
    
    baba_isim: Optional[str] = None
    baba_tc: Optional[str] = None
    baba_telefon: Optional[str] = None
    baba_eposta: Optional[str] = None
    baba_meslek: Optional[str] = None
    diger_isim: Optional[str] = None
    diger_yakinlik: Optional[str] = None
    diger_tc: Optional[str] = None
    diger_telefon: Optional[str] = None
    diger_eposta: Optional[str] = None
    diger_meslek: Optional[str] = None
    birincil_veli: Optional[str] = "Kendisi"

class OgrenciCreate(OgrenciBase):
    sinif_adi: Optional[str] = None
    bakiye: float = 0.0

class OgrenciUpdate(BaseModel):
    isim: Optional[str] = None
    soyisim: Optional[str] = None
    tc: Optional[str] = None
    telefon: Optional[str] = None
    eposta: Optional[str] = None
    adres: Optional[str] = None
    meslek: Optional[str] = None
    notlar: Optional[str] = None
    dogum_tarihi: Optional[str] = None
    durum: Optional[str] = None
    
    anne_isim: Optional[str] = None
    anne_tc: Optional[str] = None
    anne_telefon: Optional[str] = None
    anne_eposta: Optional[str] = None
    anne_meslek: Optional[str] = None
    
    baba_isim: Optional[str] = None
    baba_tc: Optional[str] = None
    baba_telefon: Optional[str] = None
    baba_eposta: Optional[str] = None
    baba_meslek: Optional[str] = None
    
    diger_isim: Optional[str] = None
    diger_yakinlik: Optional[str] = None
    diger_tc: Optional[str] = None
    diger_telefon: Optional[str] = None
    diger_eposta: Optional[str] = None
    diger_meslek: Optional[str] = None
    
    birincil_veli: Optional[str] = None

class OgrenciResponse(OgrenciBase):
    id: int
    bakiye: float
    durum: Optional[str] = "Aktif"
    kayit_tarihi: Optional[datetime] = None
    son_odeme_tarihi: Optional[datetime] = None
    gecikmis_odeme_var_mi: Optional[bool] = False
    en_yakin_vade_tarihi: Optional[datetime] = None
    sinif_isimleri: Optional[List[str]] = []
    siniflar: Optional[List[OgrenciSinifResponse]] = []
    burslu_mu: Optional[bool] = False
    tum_siniflar_burslu_mu: Optional[bool] = False
    burslu_siniflar: Optional[List[str]] = []

    model_config = ConfigDict(from_attributes=True)


# ==================== ODEME SCHEMAS ====================
class OdemeCreate(BaseModel):
    ogrenci_id: int
    tutar: float
    odeme_turu: Optional[str] = "Kurs Ücreti"
    odeme_yontemi: Optional[str] = "Nakit"
    durum: Optional[str] = "Ödendi"
    odeme_periyodu: Optional[str] = "Aylık"
    taksit_sayisi: Optional[int] = 1
    tarih: Optional[str] = None
    eklenecek_ders_hakki: Optional[int] = 0
    sinif_id: Optional[int] = None
    sinif_adi: Optional[str] = None
    taksit_tarihleri: Optional[List[str]] = None
    taksit_tutar_listesi: Optional[List[float]] = None
    aciklama: Optional[str] = None

class OdemeResponse(BaseModel):
    id: int
    ogrenci_id: int
    tutar: float
    odeme_turu: Optional[str] = "Kurs Ücreti"
    tarih: Optional[datetime] = None
    odeme_yontemi: Optional[str] = None
    durum: Optional[str] = None
    odeme_periyodu: Optional[str] = "Aylık"
    taksit_sayisi: Optional[int] = 1
    taksit_no: Optional[int] = 1
    aciklama: Optional[str] = None
    sinif_adi: Optional[str] = None

    model_config = ConfigDict(from_attributes=True)

class OdemeTahsilatCreate(BaseModel):
    odeme_yontemi: Optional[str] = "Nakit"
    tarih: Optional[str] = None
    aciklama: Optional[str] = None

class OdemeUpdate(BaseModel):
    tutar: Optional[float] = None
    odeme_turu: Optional[str] = None
    tarih: Optional[str] = None
    odeme_yontemi: Optional[str] = None
    aciklama: Optional[str] = None
    durum: Optional[str] = None


# ==================== ÖN KAYIT SCHEMAS ====================
class OnKayitBase(BaseModel):
    ogrenci_adi: str
    ogrenci_soyadi: str
    ogrenci_meslek: Optional[str] = None
    veli_adi: Optional[str] = None
    veli_soyadi: Optional[str] = None
    veli_meslek: Optional[str] = None
    telefon: Optional[str] = None
    ilgilenilen_brans: Optional[str] = None
    notlar: Optional[str] = None
    dogum_tarihi: Optional[str] = None
    durum: Optional[str] = "Aranacak"

class OnKayitCreate(OnKayitBase):
    pass

class OnKayitDurumUpdate(BaseModel):
    durum: str

class OnKayitUpdate(BaseModel):
    ogrenci_adi: Optional[str] = None
    ogrenci_soyadi: Optional[str] = None
    ogrenci_meslek: Optional[str] = None
    veli_adi: Optional[str] = None
    veli_soyadi: Optional[str] = None
    veli_meslek: Optional[str] = None
    telefon: Optional[str] = None
    ilgilenilen_brans: Optional[str] = None
    notlar: Optional[str] = None
    dogum_tarihi: Optional[str] = None
    durum: Optional[str] = None

class OnKayitResponse(OnKayitBase):
    id: int
    eklenme_tarihi: Optional[datetime] = None

    model_config = ConfigDict(from_attributes=True)


# ==================== AKADEMİ SCHEMAS ====================
class AkademiBase(BaseModel):
    name: str

class AkademiPublicResponse(BaseModel):
    id: int
    name: str

    model_config = ConfigDict(from_attributes=True)

class AkademiCreate(AkademiBase):
    pass

class AkademiKurulumCreate(BaseModel):
    akademi_adi: str
    ad_soyad: Optional[str] = None
    kullanici_adi: str
    sifre: str

class AkademiUpdate(BaseModel):
    whatsapp_provider: Optional[str] = "callmebot"
    whatsapp_api_key: Optional[str] = None
    whatsapp_phone_number: Optional[str] = None
    google_sheet_id: Optional[str] = None
    msg_kayit: Optional[str] = None
    msg_ders_hatirlatma: Optional[str] = None
    msg_odeme_hatirlatma: Optional[str] = None
    msg_devamsizlik: Optional[str] = None
    msg_dogum_gunu: Optional[str] = None
    msg_ozel_gun: Optional[str] = None
    msg_ogretmen_hatirlatma: Optional[str] = None
    is_msg_kayit_active: Optional[bool] = None
    is_msg_ders_hatirlatma_active: Optional[bool] = None
    is_msg_odeme_hatirlatma_active: Optional[bool] = None
    is_msg_devamsizlik_active: Optional[bool] = None
    is_msg_dogum_gunu_active: Optional[bool] = None
    is_msg_ozel_gun_active: Optional[bool] = None
    is_msg_ogretmen_hatirlatma_active: Optional[bool] = None
    is_maintenance_mode: Optional[bool] = None
    maintenance_message: Optional[str] = None
    maintenance_end_time: Optional[str] = None

class AkademiResponse(AkademiBase):
    id: int
    whatsapp_provider: Optional[str] = None
    whatsapp_api_key: Optional[str] = None
    whatsapp_phone_number: Optional[str] = None
    google_sheet_id: Optional[str] = None
    msg_kayit: Optional[str] = None
    msg_ders_hatirlatma: Optional[str] = None
    msg_odeme_hatirlatma: Optional[str] = None
    msg_devamsizlik: Optional[str] = None
    msg_dogum_gunu: Optional[str] = None
    msg_ozel_gun: Optional[str] = None
    msg_ogretmen_hatirlatma: Optional[str] = None
    is_msg_kayit_active: Optional[bool] = False
    is_msg_ders_hatirlatma_active: Optional[bool] = False
    is_msg_odeme_hatirlatma_active: Optional[bool] = False
    is_msg_devamsizlik_active: Optional[bool] = False
    is_msg_dogum_gunu_active: Optional[bool] = False
    is_msg_ozel_gun_active: Optional[bool] = False
    is_msg_ogretmen_hatirlatma_active: Optional[bool] = False
    is_maintenance_mode: Optional[bool] = False
    maintenance_message: Optional[str] = None
    maintenance_end_time: Optional[str] = None
    eklenme_tarihi: Optional[datetime] = None

    model_config = ConfigDict(from_attributes=True)


# ==================== KULLANICI SCHEMAS ====================
class KullaniciBase(BaseModel):
    kullanici_adi: str
    rol: Optional[str] = "Personel"
    ad_soyad: Optional[str] = None
    akademi_adi: Optional[str] = "Test1"

class KullaniciCreate(KullaniciBase):
    sifre: str

class KullaniciLogin(BaseModel):
    kullanici_adi: str
    sifre: str
    akademi_adi: Optional[str] = "Test1"

class KullaniciResponse(KullaniciBase):
    id: int
    eklenme_tarihi: Optional[datetime] = None

    model_config = ConfigDict(from_attributes=True)


class TokenResponse(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"
    user: KullaniciResponse

    model_config = ConfigDict(from_attributes=True)

class RefreshTokenRequest(BaseModel):
    refresh_token: str


# ==================== DERS PROGRAMI SCHEMAS ====================
class DersProgramiBase(BaseModel):
    sinif_id: int
    gun: str
    baslangic_saati: str
    bitis_saati: str
    ders_adi: Optional[str] = None
    ogretmen_adi: Optional[str] = None
    renk: Optional[str] = "indigo"
    derslik_id: Optional[int] = None

class DersProgramiCreate(DersProgramiBase):
    pass

class DersProgramiResponse(DersProgramiBase):
    id: int
    sinif_adi: Optional[str] = None
    derslik_adi: Optional[str] = None
    ders_tipi: Optional[str] = "Grup"
    kategori: Optional[str] = None
    ogrenci_isimleri: Optional[List[str]] = []
    gorunen_ad: Optional[str] = None

    model_config = ConfigDict(from_attributes=True)

# ==================== DERSLIK SCHEMAS ====================
class DerslikBase(BaseModel):
    ad: str
    kapasite: int = 20

class DerslikCreate(DerslikBase):
    pass

class DerslikResponse(DerslikBase):
    id: int
    akademi_adi: Optional[str] = "Test1"

    model_config = ConfigDict(from_attributes=True)


# ==================== ÖĞRETMEN SCHEMAS ====================
class OgretmenBase(BaseModel):
    isim: str
    brans: Optional[str] = None
    telefon: Optional[str] = None
    eposta: Optional[str] = None
    baslama_tarihi: Optional[str] = None
    durum: Optional[str] = "Aktif"
    notlar: Optional[str] = None
    akademi_adi: Optional[str] = "Test1"

class OgretmenCreate(OgretmenBase):
    pass

class OgretmenUpdate(BaseModel):
    isim: Optional[str] = None
    brans: Optional[str] = None
    telefon: Optional[str] = None
    eposta: Optional[str] = None
    baslama_tarihi: Optional[str] = None
    durum: Optional[str] = None
    notlar: Optional[str] = None

class OgretmenResponse(OgretmenBase):
    id: int
    eklenme_tarihi: Optional[datetime] = None

    model_config = ConfigDict(from_attributes=True)


# ==================== PERSONEL SCHEMAS ====================
class PersonelBase(BaseModel):
    isim: str
    unvan: Optional[str] = None
    telefon: Optional[str] = None
    eposta: Optional[str] = None
    baslama_tarihi: Optional[str] = None
    durum: Optional[str] = "Aktif"
    notlar: Optional[str] = None
    akademi_adi: Optional[str] = "Test1"

class PersonelCreate(PersonelBase):
    pass

class PersonelUpdate(BaseModel):
    isim: Optional[str] = None
    unvan: Optional[str] = None
    telefon: Optional[str] = None
    eposta: Optional[str] = None
    baslama_tarihi: Optional[str] = None
    durum: Optional[str] = None
    notlar: Optional[str] = None

class PersonelResponse(PersonelBase):
    id: int
    eklenme_tarihi: Optional[datetime] = None

    model_config = ConfigDict(from_attributes=True)


# ==================== DEGERLENDIRME SCHEMAS ====================
class DegerlendirmeBase(BaseModel):
    tur: str
    calisan_id: int
    isim: Optional[str] = None
    unvan: Optional[str] = None
    puan: Optional[int] = 5
    notlar: Optional[str] = None
    kategori: Optional[str] = None
    akademi_adi: Optional[str] = "Test1"

class DegerlendirmeCreate(DegerlendirmeBase):
    pass

class DegerlendirmeUpdate(BaseModel):
    puan: Optional[int] = None
    notlar: Optional[str] = None
    kategori: Optional[str] = None

class DegerlendirmeResponse(DegerlendirmeBase):
    id: int
    tarih: Optional[datetime] = None

    model_config = ConfigDict(from_attributes=True)


# ==================== YOKLAMA SCHEMAS ====================
class YoklamaItem(BaseModel):
    ogrenci_id: int
    durum: str # Geldi, Gelmedi, Mazeret
    aciklama: Optional[str] = None

class YoklamaSaveRequest(BaseModel):
    sinif_id: int
    tarih: str # YYYY-MM-DD
    yoklamalar: List[YoklamaItem]

class YoklamaResponse(BaseModel):
    id: int
    ogrenci_id: int
    sinif_id: int
    tarih: Optional[datetime] = None
    durum: str
    aciklama: Optional[str] = None
    ogrenci_adi: Optional[str] = None
    sinif_adi: Optional[str] = None
    ders_tipi: Optional[str] = "Grup"
    kategori: Optional[str] = None

    model_config = ConfigDict(from_attributes=True)



class WhatsAppBulkRequest(BaseModel):
    target_type: str
    target_ids: List[str] = []
    message: str

# ==================== SEZON ARŞİVİ SCHEMAS ====================
class SezonArsiviCreate(BaseModel):
    sezon_adi: str

class SezonArsiviResponse(BaseModel):
    id: int
    akademi_adi: str
    sezon_adi: str
    olusturulma_tarihi: Optional[datetime] = None

    model_config = ConfigDict(from_attributes=True)

class SezonArsiviDetailResponse(SezonArsiviResponse):
    veri_dump: str

# ==================== PENDING AUTOMATIONS SCHEMAS ====================
class PendingMessageResponse(BaseModel):
    id: int
    isim: str
    phone: str
    message: str
    tur: str
