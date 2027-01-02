from sqlalchemy import Column, Integer, String, Float, DateTime, ForeignKey, Boolean
from sqlalchemy.orm import declarative_base, relationship
from datetime import datetime
from sqlalchemy_utils import StringEncryptedType
from sqlalchemy_utils.types.encrypted.encrypted_type import FernetEngine
from config import settings

Base = declarative_base()

class Ogrenci(Base):
    __tablename__ = "ogrenciler"

    id = Column(Integer, primary_key=True, index=True)
    isim = Column(String, nullable=False)
    soyisim = Column(String, nullable=False)
    tc = Column(StringEncryptedType(String, settings.ENCRYPTION_KEY, FernetEngine), nullable=True)
    telefon = Column(String, index=True, nullable=True)
    eposta = Column(String, index=True, nullable=True)
    adres = Column(String, nullable=True)
    
    anne_isim = Column(String, nullable=True)
    anne_tc = Column(StringEncryptedType(String, settings.ENCRYPTION_KEY, FernetEngine), nullable=True)
    anne_telefon = Column(String, nullable=True)
    anne_eposta = Column(String, nullable=True)
    anne_meslek = Column(String, nullable=True)
    
    baba_isim = Column(String, nullable=True)
    baba_tc = Column(StringEncryptedType(String, settings.ENCRYPTION_KEY, FernetEngine), nullable=True)
    baba_telefon = Column(String, nullable=True)
    baba_eposta = Column(String, nullable=True)
    baba_meslek = Column(String, nullable=True)
    
    diger_isim = Column(String, nullable=True)
    diger_yakinlik = Column(String, nullable=True)
    diger_tc = Column(StringEncryptedType(String, settings.ENCRYPTION_KEY, FernetEngine), nullable=True)
    diger_telefon = Column(String, nullable=True)
    diger_eposta = Column(String, nullable=True)
    diger_meslek = Column(String, nullable=True)
    
    birincil_veli = Column(String, nullable=True, default="Kendisi")
    meslek = Column(String, nullable=True) # Yetişkin öğrenci mesleği
    notlar = Column(String, nullable=True) # Öğrenci kayıt notu
    
    dogum_tarihi = Column(String, nullable=True) # YYYY-MM-DD

    bakiye = Column(Float, default=0.0)
    durum = Column(String, default="Aktif") # Aktif, Pasif
    akademi_adi = Column(String, nullable=True, default="Test1", index=True)
    kayit_tarihi = Column(DateTime, default=datetime.utcnow)

    # İlişkiler
    siniflar = relationship("OgrenciSinif", back_populates="ogrenci")
    odemeler = relationship("Odeme", back_populates="ogrenci")
    yoklamalar = relationship("Yoklama", back_populates="ogrenci")

    @property
    def son_odeme_tarihi(self):
        if self.odemeler:
            tarihler = [o.tarih for o in self.odemeler if o.tarih and o.durum == 'Ödendi']
            if not tarihler:
                tarihler = [o.tarih for o in self.odemeler if o.tarih]
            return max(tarihler) if tarihler else None
        return None

    @property
    def gecikmis_odeme_var_mi(self):
        if self.odemeler:
            now = datetime.utcnow()
            for o in self.odemeler:
                if o.durum in ['Bekliyor', 'Gecikti'] and o.tarih and o.tarih <= now:
                    return True
        return False

    @property
    def en_yakin_vade_tarihi(self):
        if self.odemeler:
            vabeler = [o.tarih for o in self.odemeler if o.durum in ['Bekliyor', 'Gecikti'] and o.tarih]
            return min(vabeler) if vabeler else None
        return None

    @property
    def sinif_isimleri(self):
        if self.siniflar:
            return [s.sinif.sinif_adi for s in self.siniflar if s.sinif]
        return []

    @property
    def burslu_siniflar(self):
        if self.siniflar:
            return [s.sinif.sinif_adi for s in self.siniflar if (s.durum or "Aktif") != "Pasif" and bool(s.burslu) and s.sinif]
        return []

    @property
    def burslu_mu(self):
        if self.siniflar:
            return any((s.durum or "Aktif") != "Pasif" and bool(s.burslu) for s in self.siniflar)
        return False

    @property
    def tum_siniflar_burslu_mu(self):
        if self.siniflar:
            aktif = [s for s in self.siniflar if (s.durum or "Aktif") != "Pasif"]
            return len(aktif) > 0 and all(bool(s.burslu) for s in aktif)
        return False

class SinifKategori(Base):
    __tablename__ = "sinif_kategorileri"

    id = Column(Integer, primary_key=True, index=True)
    ad = Column(String, nullable=False, index=True)
    ders_tipi = Column(String, nullable=False, default="Grup") # Grup, Özel
    akademi_adi = Column(String, nullable=True, default="Test1", index=True)


class Sinif(Base):
    __tablename__ = "siniflar"

    id = Column(Integer, primary_key=True, index=True)
    sinif_adi = Column(String, nullable=False, index=True)
    kategori = Column(String, nullable=True, index=True)
    ogretmen_adi = Column(String, nullable=True)
    derslik_id = Column(Integer, ForeignKey("derslikler.id"), nullable=True)
    kapasite = Column(Integer, default=20)
    akademi_adi = Column(String, nullable=True, default="Test1", index=True)
    silindi = Column(Boolean, default=False)

    # İlişkiler
    ogrenciler = relationship("OgrenciSinif", back_populates="sinif")
    yoklamalar = relationship("Yoklama", back_populates="sinif")
    ders_programi = relationship("DersProgrami", back_populates="sinif")
    derslik = relationship("Derslik")

    @property
    def derslik_adi(self):
        return self.derslik.ad if self.derslik else None

class OgrenciSinif(Base):
    __tablename__ = "ogrenci_sinif"

    id = Column(Integer, primary_key=True, index=True)
    ogrenci_id = Column(Integer, ForeignKey("ogrenciler.id"))
    sinif_id = Column(Integer, ForeignKey("siniflar.id"))
    kalan_ders_hakki = Column(Integer, default=0)
    burslu = Column(Boolean, default=False)
    durum = Column(String, default="Aktif") # Aktif, Pasif

    # İlişkiler
    ogrenci = relationship("Ogrenci", back_populates="siniflar")
    sinif = relationship("Sinif", back_populates="ogrenciler")

    @property
    def sinif_adi(self):
        return self.sinif.sinif_adi if self.sinif else None

class Odeme(Base):
    __tablename__ = "odemeler"

    id = Column(Integer, primary_key=True, index=True)
    ogrenci_id = Column(Integer, ForeignKey("ogrenciler.id"))
    tutar = Column(Float, nullable=False)
    tarih = Column(DateTime, default=datetime.utcnow)
    odeme_yontemi = Column(String) # Kredi Kartı, Nakit, Havale
    durum = Column(String) # Ödendi, Bekliyor, Gecikti
    odeme_periyodu = Column(String, default="Aylık") # Aylık, Senelik
    taksit_sayisi = Column(Integer, default=1) # 1-6 taksit
    taksit_no = Column(Integer, default=1) # 1, 2, 3...
    aciklama = Column(String, nullable=True) # "1. Taksit", "4 Hafta Sonraki Ödeme" vb.
    sinif_adi = Column(String, nullable=True)
    akademi_adi = Column(String, nullable=True, default="Test1", index=True)
    odeme_turu = Column(String, default="Kurs Ücreti")

    # İlişkiler
    ogrenci = relationship("Ogrenci", back_populates="odemeler")

class Yoklama(Base):
    __tablename__ = "yoklamalar"

    id = Column(Integer, primary_key=True, index=True)
    ogrenci_id = Column(Integer, ForeignKey("ogrenciler.id"))
    sinif_id = Column(Integer, ForeignKey("siniflar.id"))
    tarih = Column(DateTime, default=datetime.utcnow)
    durum = Column(String) # Geldi, Gelmedi, Mazeret
    aciklama = Column(String, nullable=True) # Mazeret açıklaması
    akademi_adi = Column(String, nullable=True, default="Test1", index=True)

    # İlişkiler
    ogrenci = relationship("Ogrenci", back_populates="yoklamalar")
    sinif = relationship("Sinif", back_populates="yoklamalar")

class DersProgrami(Base):
    __tablename__ = "ders_programi"

    id = Column(Integer, primary_key=True, index=True)
    sinif_id = Column(Integer, ForeignKey("siniflar.id"), nullable=False)
    gun = Column(String, nullable=False) # Pazartesi, Salı, Çarşamba, Perşembe, Cuma, Cumartesi, Pazar
    baslangic_saati = Column(String, nullable=False) # örn: "10:00"
    bitis_saati = Column(String, nullable=False) # örn: "11:30"
    ders_adi = Column(String, nullable=True)
    ogretmen_adi = Column(String, nullable=True)
    renk = Column(String, default="indigo")

    derslik_id = Column(Integer, ForeignKey("derslikler.id"), nullable=True)

    # İlişkiler
    sinif = relationship("Sinif", back_populates="ders_programi")
    derslik = relationship("Derslik")


class OnKayit(Base):
    __tablename__ = "on_kayitlar"

    id = Column(Integer, primary_key=True, index=True)
    ogrenci_adi = Column(String, nullable=False)
    ogrenci_soyadi = Column(String, nullable=False)
    ogrenci_meslek = Column(String, nullable=True)
    veli_adi = Column(String, nullable=True)
    veli_soyadi = Column(String, nullable=True)
    veli_meslek = Column(String, nullable=True)
    telefon = Column(String, nullable=True, index=True)
    ilgilenilen_brans = Column(String, nullable=True) # Sınıflar tablosu ile FK OLMAYACAK, serbest metin
    durum = Column(String, default="Aranacak") # Aranacak, Arandı, Ulaşılamadı, Olumsuz, Kesin Kayıt
    akademi_adi = Column(String, nullable=True, default="Test1", index=True)
    notlar = Column(String, nullable=True)
    dogum_tarihi = Column(String, nullable=True) # YYYY-MM-DD
    eklenme_tarihi = Column(DateTime, default=datetime.utcnow)

class Akademi(Base):
    __tablename__ = "akademiler"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, unique=True, index=True, nullable=False)
    whatsapp_provider = Column(String, nullable=True, default="callmebot")
    whatsapp_api_key = Column(String, nullable=True)
    whatsapp_phone_number = Column(String, nullable=True)
    msg_kayit = Column(String, nullable=True)
    msg_ders_hatirlatma = Column(String, nullable=True)
    msg_odeme_hatirlatma = Column(String, nullable=True)
    msg_devamsizlik = Column(String, nullable=True)
    msg_dogum_gunu = Column(String, nullable=True)
    msg_ozel_gun = Column(String, nullable=True)
    msg_ogretmen_hatirlatma = Column(String, nullable=True)
    is_msg_kayit_active = Column(Boolean, default=False)
    is_msg_ders_hatirlatma_active = Column(Boolean, default=False)
    is_msg_odeme_hatirlatma_active = Column(Boolean, default=False)
    is_msg_devamsizlik_active = Column(Boolean, default=False)
    is_msg_dogum_gunu_active = Column(Boolean, default=False)
    is_msg_ozel_gun_active = Column(Boolean, default=False)
    is_msg_ogretmen_hatirlatma_active = Column(Boolean, default=False)
    is_maintenance_mode = Column(Boolean, default=False)
    maintenance_message = Column(String, nullable=True)
    maintenance_end_time = Column(String, nullable=True)
    eklenme_tarihi = Column(DateTime, default=datetime.utcnow)


class Kullanici(Base):
    __tablename__ = "kullanicilar"

    id = Column(Integer, primary_key=True, index=True)
    kullanici_adi = Column(String, unique=True, index=True, nullable=False)
    sifre = Column(String, nullable=False)
    rol = Column(String, nullable=False, default="Personel") # Yönetici, Personel
    ad_soyad = Column(String, nullable=True)
    akademi_adi = Column(String, nullable=True, default="Test1")
    eklenme_tarihi = Column(DateTime, default=datetime.utcnow)

class Derslik(Base):
    __tablename__ = "derslikler"

    id = Column(Integer, primary_key=True, index=True)
    ad = Column(String, nullable=False, index=True)
    kapasite = Column(Integer, default=20)
    akademi_adi = Column(String, nullable=True, default="Test1", index=True)
    silindi = Column(Boolean, default=False)

class Ogretmen(Base):
    __tablename__ = "ogretmenler"

    id = Column(Integer, primary_key=True, index=True)
    isim = Column(String, nullable=False)
    brans = Column(String, nullable=True)
    telefon = Column(String, nullable=True)
    eposta = Column(String, nullable=True)
    baslama_tarihi = Column(String, nullable=True)
    durum = Column(String, default="Aktif")
    notlar = Column(String, nullable=True)
    akademi_adi = Column(String, nullable=True, default="Test1", index=True)
    eklenme_tarihi = Column(DateTime, default=datetime.utcnow)


class Personel(Base):
    __tablename__ = "personeller"

    id = Column(Integer, primary_key=True, index=True)
    isim = Column(String, nullable=False)
    unvan = Column(String, nullable=True)
    telefon = Column(String, nullable=True)
    eposta = Column(String, nullable=True)
    baslama_tarihi = Column(String, nullable=True)
    durum = Column(String, default="Aktif")
    notlar = Column(String, nullable=True)
    akademi_adi = Column(String, nullable=True, default="Test1", index=True)
    eklenme_tarihi = Column(DateTime, default=datetime.utcnow)


class Degerlendirme(Base):
    __tablename__ = "degerlendirmeler"

    id = Column(Integer, primary_key=True, index=True)
    tur = Column(String, nullable=False) # 'ogretmen' veya 'personel'
    calisan_id = Column(Integer, nullable=False)
    isim = Column(String, nullable=True)
    unvan = Column(String, nullable=True)
    puan = Column(Integer, default=5)
    notlar = Column(String, nullable=True)
    kategori = Column(String, nullable=True)
    akademi_adi = Column(String, nullable=True, default="Test1", index=True)
    tarih = Column(DateTime, default=datetime.utcnow)

class SezonArsivi(Base):
    __tablename__ = "sezon_arsivleri"

    id = Column(Integer, primary_key=True, index=True)
    akademi_adi = Column(String, nullable=False, index=True)
    sezon_adi = Column(String, nullable=False) # Örn: "2023-2024"
    veri_dump = Column(String, nullable=False) # JSON payload
    olusturulma_tarihi = Column(DateTime, default=datetime.utcnow)
