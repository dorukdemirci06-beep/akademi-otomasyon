import gspread
import os
from datetime import datetime
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from config import settings
from services.backup_service import get_google_credentials, DEFAULT_GOOGLE_SHEET_ID
from models import (
    Base, Ogrenci, Sinif, SinifKategori, OgrenciSinif, Odeme, Yoklama, OnKayit, Akademi,
    Ogretmen, Personel, Degerlendirme, DersProgrami, Derslik
)

print("Google Sheets'ten Neon veritabanina aktarim basliyor...")

creds = get_google_credentials()
if not creds:
    raise RuntimeError("Google kimlik bilgileri bulunamadi!")

client = gspread.authorize(creds)
sheet_id = os.getenv("GOOGLE_SHEET_ID") or DEFAULT_GOOGLE_SHEET_ID
sheet = client.open_by_key(sheet_id)

engine = create_engine(settings.DATABASE_URL.replace('postgresql://', 'postgresql+psycopg2://'))
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
db = SessionLocal()

def parse_date(date_str):
    if not date_str:
        return None
    try:
        return datetime.strptime(date_str, "%Y-%m-%d %H:%M")
    except Exception:
        return None

def safe_col(row, idx, default=""):
    return row[idx] if idx < len(row) and row[idx] is not None else default

def process_sheet(ws_name, model_class, mapping_func):
    print(f"{ws_name} aktariliyor...")
    try:
        ws = sheet.worksheet(ws_name)
    except Exception:
        print(f"Hata: {ws_name} bulunamadi.")
        return

    inserted = 0
    for row in ws.get_all_values():
        if not row or len(row) < 2 or row[0].startswith('---') or row[1].endswith('ID'):
            continue
        try:
            obj = mapping_func(row)
            if obj:
                db.merge(obj)
                inserted += 1
        except Exception as e:
            print(f"Satir atlandi: {row} - Hata: {e}")
    db.commit()
    print(f"{ws_name} tamamlandi. {inserted} kayit eklendi.")


# 1. Akademiler
process_sheet("Akademiler", Akademi, lambda r: Akademi(
    id=int(r[0]),
    name=r[1],
    eklenme_tarihi=parse_date(safe_col(r, 2)) or datetime.utcnow(),
    whatsapp_phone_number=safe_col(r, 3)
))

# 1B. Dallar ve Kategoriler
process_sheet("Dallar ve Kategoriler", SinifKategori, lambda r: SinifKategori(
    akademi_adi=r[0],
    id=int(r[1]),
    ad=r[2],
    ders_tipi=safe_col(r, 3, "Grup") or "Grup"
))

# 1C. Derslikler
process_sheet("Derslikler", Derslik, lambda r: Derslik(
    akademi_adi=r[0],
    id=int(r[1]),
    ad=r[2],
    kapasite=int(safe_col(r, 3, "20") or 20)
))

# 2. Sınıflar (Yeni Mimari: Akademi Adı, Sınıf ID, Sınıf Adı, Dal / Kategori, Öğretmen Adı, Derslik Bilgisi, Kapasite, Kayıtlı Öğrenci Sayısı)
process_sheet("Sınıflar", Sinif, lambda r: Sinif(
    akademi_adi=r[0],
    id=int(r[1]),
    sinif_adi=r[2],
    kategori=None if safe_col(r, 3) in ("", "Kategorisiz") else safe_col(r, 3),
    ogretmen_adi=None if safe_col(r, 4) in ("", "Belirtilmedi") else safe_col(r, 4),
    kapasite=int(safe_col(r, 6, "20") or 20)
))

# 3. Öğrenciler (19 sütunlu yeni mimari)
process_sheet("Öğrenciler", Ogrenci, lambda r: Ogrenci(
    akademi_adi=r[0],
    id=int(r[1]),
    isim=r[2],
    soyisim=r[3],
    tc=safe_col(r, 4) or None,
    dogum_tarihi=safe_col(r, 5) or None,
    meslek=safe_col(r, 6) or None,
    birincil_veli=safe_col(r, 7, "Kendisi") or "Kendisi",
    telefon=safe_col(r, 8) or None,
    eposta=safe_col(r, 9) or None,
    kayit_tarihi=parse_date(safe_col(r, 10)) or datetime.utcnow(),
    durum=safe_col(r, 11, "Aktif") or "Aktif",
    bakiye=float(safe_col(r, 12, "0") or 0.0),
    anne_isim=safe_col(r, 13) or None,
    anne_meslek=safe_col(r, 14) or None,
    anne_telefon=safe_col(r, 15) or None,
    baba_isim=safe_col(r, 16) or None,
    baba_meslek=safe_col(r, 17) or None,
    baba_telefon=safe_col(r, 18) or None,
    notlar=safe_col(r, 19) or None,
    diger_isim=safe_col(r, 20) or None,
    diger_yakinlik=safe_col(r, 21) or None,
    diger_meslek=safe_col(r, 22) or None,
    diger_telefon=safe_col(r, 23) or None
))

# 4. Öğrenci Ders Kayıtları (Aktif Kontenjan & Kalan Ders Hakları)
process_sheet("Öğrenci Ders Kayıtları", OgrenciSinif, lambda r: OgrenciSinif(
    id=int(r[1]),
    ogrenci_id=int(r[2]) if safe_col(r, 2) else None,
    sinif_id=int(r[5]) if safe_col(r, 5) else None,
    kalan_ders_hakki=int(safe_col(r, 8, "0") or 0)
))

# 5. Ödemeler (13 sütunlu yeni mimari)
def map_odeme(r):
    taksit_raw = safe_col(r, 10, "1/1")
    parts = taksit_raw.split("/") if "/" in taksit_raw else ["1", "1"]
    t_no = int(parts[0]) if parts[0].isdigit() else 1
    t_say = int(parts[1]) if len(parts) > 1 and parts[1].isdigit() else 1
    return Odeme(
        akademi_adi=r[0],
        id=int(r[1]),
        ogrenci_id=int(r[2]) if safe_col(r, 2) else None,
        tutar=float(safe_col(r, 4, "0") or 0.0),
        tarih=parse_date(safe_col(r, 5)) or datetime.utcnow(),
        odeme_yontemi=safe_col(r, 6),
        durum=safe_col(r, 7),
        odeme_turu=safe_col(r, 8, "Kurs Ücreti"),
        odeme_periyodu=safe_col(r, 9, "Aylık") if len(r) >= 13 else "Aylık",
        taksit_no=t_no,
        taksit_sayisi=t_say,
        sinif_adi=safe_col(r, 11) or None if len(r) >= 13 else None,
        aciklama=safe_col(r, 12) if len(r) >= 13 else safe_col(r, 9)
    )

process_sheet("Ödemeler", Odeme, map_odeme)

# 6. Yoklamalar
process_sheet("Yoklamalar", Yoklama, lambda r: Yoklama(
    akademi_adi=r[0],
    id=int(r[1]),
    ogrenci_id=int(r[2]) if safe_col(r, 2) else None,
    sinif_id=int(r[4]) if safe_col(r, 4) else None,
    tarih=parse_date(safe_col(r, 6)) or datetime.utcnow(),
    durum=safe_col(r, 7),
    aciklama=safe_col(r, 8)
))

# 7. Ön Kayıtlar (13 sütunlu yeni mimari)
process_sheet("Ön Kayıtlar", OnKayit, lambda r: OnKayit(
    akademi_adi=r[0],
    id=int(r[1]),
    ogrenci_adi=r[2],
    ogrenci_soyadi=r[3],
    ogrenci_meslek=safe_col(r, 4) or None,
    veli_adi=safe_col(r, 5).split()[0] if safe_col(r, 5) else None,
    veli_soyadi=" ".join(safe_col(r, 5).split()[1:]) if len(safe_col(r, 5).split()) > 1 else None,
    veli_meslek=safe_col(r, 6) or None,
    telefon=safe_col(r, 7) or None,
    dogum_tarihi=safe_col(r, 8) or None,
    ilgilenilen_brans=safe_col(r, 9) or None,
    durum=safe_col(r, 10, "Aranacak") or "Aranacak",
    notlar=safe_col(r, 11) or None,
    eklenme_tarihi=parse_date(safe_col(r, 12)) or datetime.utcnow()
))

# 8. Öğretmenler
process_sheet("Öğretmenler", Ogretmen, lambda r: Ogretmen(
    akademi_adi=r[0],
    id=int(r[1]),
    isim=r[2],
    brans=safe_col(r, 3),
    telefon=safe_col(r, 4),
    eposta=safe_col(r, 5),
    baslama_tarihi=safe_col(r, 6),
    durum=safe_col(r, 7),
    notlar=safe_col(r, 8),
    eklenme_tarihi=parse_date(safe_col(r, 9)) or datetime.utcnow()
))

# 9. Personeller
process_sheet("Personeller", Personel, lambda r: Personel(
    akademi_adi=r[0],
    id=int(r[1]),
    isim=r[2],
    unvan=safe_col(r, 3),
    telefon=safe_col(r, 4),
    eposta=safe_col(r, 5),
    baslama_tarihi=safe_col(r, 6),
    durum=safe_col(r, 7),
    notlar=safe_col(r, 8),
    eklenme_tarihi=parse_date(safe_col(r, 9)) or datetime.utcnow()
))

# 10. Değerlendirmeler
process_sheet("Değerlendirmeler", Degerlendirme, lambda r: Degerlendirme(
    akademi_adi=r[0],
    id=int(r[1]),
    tur=safe_col(r, 2),
    calisan_id=int(r[3]) if safe_col(r, 3) else 0,
    isim=safe_col(r, 4),
    unvan=safe_col(r, 5),
    puan=int(float(r[6])) if safe_col(r, 6) else 5,
    kategori=safe_col(r, 7),
    notlar=safe_col(r, 8),
    tarih=parse_date(safe_col(r, 9)) or datetime.utcnow()
))

# 11. Ders Programı (saat bazlı derslik eşleştirmesi dahil)
sinif_lookup = {(s.akademi_adi or "", (s.sinif_adi or "").strip().lower()): s.id for s in db.query(Sinif).all()}
derslik_lookup = {(d.akademi_adi or "", (d.ad or "").strip().lower()): d.id for d in db.query(Derslik).all()}

def map_ders_programi(r):
    ak = r[0] or ""
    s_id_raw = safe_col(r, 10)
    s_id = int(s_id_raw) if str(s_id_raw).isdigit() else sinif_lookup.get((ak, safe_col(r, 2).strip().lower()))
    if not s_id:
        return None
    d_id_raw = safe_col(r, 11)
    d_name = safe_col(r, 3).strip()
    d_id = int(d_id_raw) if str(d_id_raw).isdigit() else None
    if not d_id and d_name and d_name != "Belirtilmedi":
        d_id = derslik_lookup.get((ak, d_name.lower()))
        if not d_id:
            yeni_d = Derslik(ad=d_name, kapasite=20, akademi_adi=ak or "Test1")
            db.add(yeni_d)
            db.flush()
            d_id = yeni_d.id
            derslik_lookup[(ak, d_name.lower())] = d_id
    return DersProgrami(
        id=int(r[1]),
        sinif_id=s_id,
        derslik_id=d_id,
        gun=safe_col(r, 4) or "Pazartesi",
        baslangic_saati=safe_col(r, 5) or "10:00",
        bitis_saati=safe_col(r, 6) or "11:00",
        ders_adi=safe_col(r, 7) or safe_col(r, 2),
        ogretmen_adi=safe_col(r, 8) or None,
        renk=safe_col(r, 9) or "indigo"
    )

process_sheet("Ders Programı", DersProgrami, map_ders_programi)

print("Tum veriler Google Sheets'ten basariyla Neon veritabanina kopyalandi!")
