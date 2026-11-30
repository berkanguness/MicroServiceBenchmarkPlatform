import * as React from 'react';
import { useState, type CSSProperties } from 'react';
import type { SayfaTipi } from './src/App';

type NavigationItem = {
  label: string;
  icon: string;
};

interface HastaOzet {
  id: string;
  tcNo: string;
  adSoyad: string;
  randevuTarih: string;
  poliklinik: string;
  doktor: string;
  nabiz: string;
  tansiyon: string;
  sonTahlil: string;
  tahlilDurumu: 'Tamamlandı' | 'Kritik Değer' | 'İnceleniyor';
}

const HASTALAR: HastaOzet[] = [
  {
    id: 'HST-01',
    tcNo: '12345678901',
    adSoyad: 'Ayşe Gül',
    randevuTarih: '19.10.2026 - 14.00',
    poliklinik: 'Dahiliye',
    doktor: 'Dr. Demir',
    nabiz: '72 bpm',
    tansiyon: '120/80 mmHg',
    sonTahlil: 'Tam Kan Sayımı (Hemogram)',
    tahlilDurumu: 'Tamamlandı',
  },
  {
    id: 'HST-02',
    tcNo: '23456789012',
    adSoyad: 'Mehmet Öz',
    randevuTarih: '19.10.2026 - 15.00',
    poliklinik: 'Kardiyoloji',
    doktor: 'Dr. Demir',
    nabiz: '86 bpm',
    tansiyon: '142/90 mmHg',
    sonTahlil: 'Biyokimya & Kan Şekeri',
    tahlilDurumu: 'Kritik Değer',
  },
  {
    id: 'HST-03',
    tcNo: '34567890123',
    adSoyad: 'Selin Arslan',
    randevuTarih: '20.10.2026 - 10.30',
    poliklinik: 'Endokrinoloji',
    doktor: 'Dr. Kaya',
    nabiz: '78 bpm',
    tansiyon: '118/76 mmHg',
    sonTahlil: 'Tiroid Paneli (TSH, T3, T4)',
    tahlilDurumu: 'İnceleniyor',
  },
];

const navigationItems: NavigationItem[] = [
  { label: 'Ana Sayfa', icon: '🏠' },
  { label: 'Hasta Kayıt', icon: '👥' },
  { label: 'Randevular', icon: '🗓️' },
  { label: 'Laboratuvar Sonuçları', icon: '🧪' },
  { label: 'Ayarlar', icon: '⚙️' },
];

interface MacbookAirProps {
    onSayfaDegistir?: (sayfa: SayfaTipi) => void;
    onLabAc?: (tc: string) => void;
}

export const MacbookAir = ({ onSayfaDegistir, onLabAc }: MacbookAirProps) => {
        const [searchTerm, setSearchTerm] = useState('');
        const [activeNavigation, setActiveNavigation] = useState('Ana Sayfa');
        const [seciliHastaId, setSeciliHastaId] = useState<string>(HASTALAR[0].id);
        const [isLabDataLoaded, setIsLabDataLoaded] = useState(false);
        const [isFetchingLab, setIsFetchingLab] = useState(false);
        const [bildirimAcik, setBildirimAcik] = useState(false);
        const [profilAcik, setProfilAcik] = useState(false);

        // Hasta Kayıt Form State'i
        const [formData, setFormData] = useState({
            tcKimlik: '',
            adSoyad: '',
            dogumTarihi: '',
            cinsiyet: '',
            telefon: '',
            eposta: '',
            sikayet: '',
        });

        const filtrelenmisHastalar = HASTALAR.filter(
            (h) =>
                h.adSoyad.toLowerCase().includes(searchTerm.toLowerCase()) ||
                h.tcNo.includes(searchTerm) ||
                h.poliklinik.toLowerCase().includes(searchTerm.toLowerCase())
        );

        const seciliHasta =
            HASTALAR.find((h) => h.id === seciliHastaId) || filtrelenmisHastalar[0] || HASTALAR[0];

        const handleFormChange = (
            e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>
        ) => {
            setFormData({...formData, [e.target.name]: e.target.value});
        };

        const handleFormSubmit = (e: React.FormEvent) => {
            e.preventDefault();
            console.log('Kaydedilen Hasta:', formData);
            alert('Hasta başarıyla kaydedildi!');
        };

        const handleLabVeriCek = () => {
            setIsFetchingLab(true);
            setIsLabDataLoaded(true);

            setTimeout(() => {
                setIsFetchingLab(false);
                onLabAc?.(seciliHasta.tcNo);
            }, 300);
        };

        const durumRozetStili = (durum: HastaOzet['tahlilDurumu']): CSSProperties => {
            if (durum === 'Tamamlandı') {
                return {
                    backgroundColor: 'rgba(16, 185, 129, 0.18)',
                    color: '#6ee7b7',
                    border: '1px solid rgba(16, 185, 129, 0.45)',
                };
            }
            if (durum === 'Kritik Değer') {
                return {
                    backgroundColor: 'rgba(244, 63, 94, 0.18)',
                    color: '#fda4af',
                    border: '1px solid rgba(244, 63, 94, 0.45)',
                };
            }
            return {
                backgroundColor: 'rgba(245, 158, 11, 0.18)',
                color: '#fcd34d',
                border: '1px solid rgba(245, 158, 11, 0.45)',
            };
        };

        return (
            <div
                style={{
                    display: 'flex',
                    minHeight: '100vh',
                    backgroundColor: '#111215',
                    color: '#ffffff',
                    fontFamily: 'Inter, system-ui, sans-serif',
                    boxSizing: 'border-box',
                }}
            >
                {/* Sol Sidebar */}
                <aside
                    style={{
                        width: '260px',
                        minWidth: '260px',
                        padding: '32px 24px',
                        borderRight: '1px solid #1e2025',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '28px',
                        backgroundColor: '#14161b',
                    }}
                >
                    <div>
                        <div style={{fontSize: '11px', fontWeight: 700, color: '#60a5fa', letterSpacing: '0.8px'}}>
                            KLİNİK PANELİ
                        </div>
                        <h1
                            style={{
                                fontSize: '17px',
                                fontWeight: 700,
                                lineHeight: '1.4',
                                margin: '4px 0 0 0',
                                letterSpacing: '0.4px',
                            }}
                        >
                            HASTANE &amp; SAĞLIK
                            <br/>
                            YÖNETİM SİSTEMİ
                        </h1>
                    </div>

                    <nav style={{display: 'flex', flexDirection: 'column', gap: '8px'}}>
                        {navigationItems.map((item) => {
                            const isActive = activeNavigation === item.label;
                            return (
                                <button
                                    key={item.label}
                                    type="button"
                                    onClick={() => {
                                        setActiveNavigation(item.label);
                                        if (item.label === 'Laboratuvar Sonuçları') {
                                            onSayfaDegistir?.('laboratuvar');
                                        } else if (item.label === 'Hasta Kayıt') {
                                            onSayfaDegistir?.('hasta-kayit');
                                        } else if (item.label === 'Randevular') {
                                            onSayfaDegistir?.('randevular');
                                        } else if (item.label === 'Ayarlar') {
                                            onSayfaDegistir?.('ayarlar');
                                        } else if (item.label === 'Ana Sayfa') {
                                            onSayfaDegistir?.('ana-sayfa');
                                        }
                                    }}
                                    style={{
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: '12px',
                                        padding: '10px 14px',
                                        borderRadius: '12px',
                                        border: 'none',
                                        backgroundColor: isActive ? '#242730' : 'transparent',
                                        color: isActive ? '#ffffff' : '#9ca3af',
                                        fontSize: '14px',
                                        fontWeight: isActive ? 600 : 400,
                                        cursor: 'pointer',
                                        textAlign: 'left',
                                        transition: 'background-color 0.2s',
                                    }}
                                >
                                    <span style={{fontSize: '17px'}}>{item.icon}</span>
                                    <span>{item.label}</span>
                                </button>
                            );
                        })}
                    </nav>
                </aside>

                {/* Sağ Ana İçerik */}
                <main
                    style={{
                        flex: 1,
                        padding: '28px 36px',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '24px',
                        maxWidth: '1060px',
                    }}
                >
                    {/* Üst Bar: Arama + Hızlı Hasta Seçimi + Bildirimler */}
                    <header
                        style={{
                            display: 'flex',
                            flexWrap: 'wrap',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: '14px',
                        }}
                    >
                        <div
                            style={{
                                flex: '1 1 320px',
                                maxWidth: '480px',
                                backgroundColor: '#1b1d24',
                                border: '1px solid #2a2e39',
                                borderRadius: '24px',
                                display: 'flex',
                                alignItems: 'center',
                                padding: '8px 16px',
                                gap: '10px',
                            }}
                        >
                            <span style={{color: '#6b7280', fontSize: '15px'}}>🔍</span>
                            <input
                                type="search"
                                placeholder="Hasta adı, T.C. veya poliklinik ara..."
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                                style={{
                                    background: 'transparent',
                                    border: 'none',
                                    outline: 'none',
                                    color: '#ffffff',
                                    fontSize: '14px',
                                    width: '100%',
                                }}
                            />
                        </div>

                        <div style={{position: 'relative', display: 'flex', alignItems: 'center', gap: '12px'}}>
                            <button
                                type="button"
                                onClick={() => onSayfaDegistir?.('hasta-kayit')}
                                style={{
                                    backgroundColor: '#1b1d24',
                                    color: '#e5e7eb',
                                    border: '1px solid #2e3340',
                                    borderRadius: '10px',
                                    padding: '8px 14px',
                                    fontSize: '13px',
                                    fontWeight: 600,
                                    cursor: 'pointer',
                                }}
                            >
                                + Yeni Hasta
                            </button>

                            <button
                                type="button"
                                aria-label="Bildirimler"
                                onClick={() => {
                                    setBildirimAcik((prev) => !prev);
                                    setProfilAcik(false);
                                }}
                                style={{
                                    backgroundColor: bildirimAcik ? '#2563eb' : '#1b1d24',
                                    border: '1px solid #2a2e39',
                                    borderRadius: '50%',
                                    width: '38px',
                                    height: '38px',
                                    fontSize: '17px',
                                    cursor: 'pointer',
                                }}
                            >
                                🔔
                            </button>

                            <button
                                type="button"
                                aria-label="Profil"
                                onClick={() => {
                                    setProfilAcik((prev) => !prev);
                                    setBildirimAcik(false);
                                }}
                                style={{
                                    backgroundColor: profilAcik ? '#2563eb' : '#1b1d24',
                                    border: '1px solid #2a2e39',
                                    borderRadius: '50%',
                                    width: '38px',
                                    height: '38px',
                                    fontSize: '17px',
                                    cursor: 'pointer',
                                }}
                            >
                                👤
                            </button>

                            {/* Bildirimler Açılır Paneli */}
                            {bildirimAcik && (
                                <div
                                    style={{
                                        position: 'absolute',
                                        top: '46px',
                                        right: '48px',
                                        width: '280px',
                                        backgroundColor: '#1b1d24',
                                        border: '1px solid #2e3340',
                                        borderRadius: '14px',
                                        padding: '14px',
                                        zIndex: 40,
                                        boxShadow: '0 14px 30px rgba(0, 0, 0, 0.5)',
                                        fontSize: '12px',
                                    }}
                                >
                                    <div
                                        style={{
                                            display: 'flex',
                                            justifyContent: 'space-between',
                                            alignItems: 'center',
                                            marginBottom: '10px',
                                        }}
                                    >
                                        <span style={{fontWeight: 700, color: '#ffffff'}}>Bildirimler (2)</span>
                                        <button
                                            type="button"
                                            onClick={() => setBildirimAcik(false)}
                                            style={{
                                                background: 'none',
                                                border: 'none',
                                                color: '#9ca3af',
                                                cursor: 'pointer',
                                                fontSize: '15px',
                                            }}
                                        >
                                            ×
                                        </button>
                                    </div>

                                    <div
                                        onClick={() => {
                                            setBildirimAcik(false);
                                            onLabAc?.('23456789012');
                                        }}
                                        style={{
                                            padding: '9px 10px',
                                            borderRadius: '8px',
                                            backgroundColor: '#2a151b',
                                            border: '1px solid rgba(244, 63, 94, 0.35)',
                                            color: '#fda4af',
                                            marginBottom: '8px',
                                            cursor: 'pointer',
                                        }}
                                    >
                                        <strong>Kritik Değer:</strong> Mehmet Öz — Açlık Kan Şekeri yüksek (168 mg/dL)
                                    </div>

                                    <div
                                        onClick={() => {
                                            setBildirimAcik(false);
                                            onLabAc?.('12345678901');
                                        }}
                                        style={{
                                            padding: '9px 10px',
                                            borderRadius: '8px',
                                            backgroundColor: '#131b2e',
                                            border: '1px solid rgba(59, 130, 246, 0.35)',
                                            color: '#e5e7eb',
                                            cursor: 'pointer',
                                        }}
                                    >
                                        <strong>Tahlil Hazır:</strong> Ayşe Gül — Tam Kan Sayımı sonuçlandı.
                                    </div>
                                </div>
                            )}

                            {/* Profil Açılır Paneli */}
                            {profilAcik && (
                                <div
                                    style={{
                                        position: 'absolute',
                                        top: '46px',
                                        right: '0px',
                                        width: '220px',
                                        backgroundColor: '#1b1d24',
                                        border: '1px solid #2e3340',
                                        borderRadius: '14px',
                                        padding: '14px',
                                        zIndex: 40,
                                        boxShadow: '0 14px 30px rgba(0, 0, 0, 0.5)',
                                        fontSize: '12px',
                                    }}
                                >
                                    <div style={{fontWeight: 700, fontSize: '13px', color: '#ffffff'}}>Dr. Demir</div>
                                    <div style={{color: '#9ca3af', marginTop: '2px', marginBottom: '12px'}}>
                                        Dahiliye • Merkez Poliklinik
                                    </div>

                                    <button
                                        type="button"
                                        onClick={() => {
                                            setProfilAcik(false);
                                            onSayfaDegistir?.('ayarlar');
                                        }}
                                        style={{
                                            width: '100%',
                                            backgroundColor: '#2563eb',
                                            color: '#ffffff',
                                            border: 'none',
                                            borderRadius: '8px',
                                            padding: '8px 10px',
                                            fontSize: '12px',
                                            fontWeight: 600,
                                            cursor: 'pointer',
                                        }}
                                    >
                                        Sistem Ayarlarına Git
                                    </button>
                                </div>
                            )}
                        </div>
                    </header>

                    {/* KOŞULLU ALAN: Ana Sayfa veya Hasta Kayıt */}
                    {activeNavigation === 'Hasta Kayıt' ? (
                        <div style={{display: 'flex', flexDirection: 'column', gap: '20px'}}>
                            <h2 style={{fontSize: '18px', fontWeight: 700, margin: 0, letterSpacing: '0.5px'}}>
                                HASTA KAYIT
                            </h2>

                            <form
                                onSubmit={handleFormSubmit}
                                style={{
                                    backgroundColor: '#1b1d24',
                                    borderRadius: '20px',
                                    border: '1.5px solid #2a2e39',
                                    padding: '28px',
                                    display: 'flex',
                                    flexDirection: 'column',
                                    gap: '20px',
                                    boxSizing: 'border-box',
                                }}
                            >
                                <div style={{
                                    display: 'grid',
                                    gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
                                    gap: '20px'
                                }}>
                                    <div style={{display: 'flex', flexDirection: 'column', gap: '14px'}}>
                                        <div>
                                            <label style={labelStyle}>T.C. KİMLİK NO</label>
                                            <input
                                                type="text"
                                                name="tcKimlik"
                                                maxLength={11}
                                                placeholder="11 haneli T.C. Kimlik No girin"
                                                value={formData.tcKimlik}
                                                onChange={handleFormChange}
                                                style={inputStyle}
                                            />
                                        </div>

                                        <div>
                                            <label style={labelStyle}>ADI SOYADI</label>
                                            <input
                                                type="text"
                                                name="adSoyad"
                                                placeholder="Adı ve Soyadı"
                                                value={formData.adSoyad}
                                                onChange={handleFormChange}
                                                style={inputStyle}
                                            />
                                        </div>

                                        <div>
                                            <label style={labelStyle}>DOĞUM TARİHİ</label>
                                            <input
                                                type="date"
                                                name="dogumTarihi"
                                                value={formData.dogumTarihi}
                                                onChange={handleFormChange}
                                                style={inputStyle}
                                            />
                                        </div>

                                        <div>
                                            <label style={labelStyle}>CİNSİYET</label>
                                            <select
                                                name="cinsiyet"
                                                value={formData.cinsiyet}
                                                onChange={handleFormChange}
                                                style={{...inputStyle, cursor: 'pointer'}}
                                            >
                                                <option value="">Seçiniz</option>
                                                <option value="Kadın">Kadın</option>
                                                <option value="Erkek">Erkek</option>
                                            </select>
                                        </div>
                                    </div>

                                    <div style={{display: 'flex', flexDirection: 'column', gap: '14px'}}>
                                        <div>
                                            <label style={labelStyle}>TELEFON NUMARASI</label>
                                            <input
                                                type="tel"
                                                name="telefon"
                                                placeholder="0 (5XX) XXX XX XX"
                                                value={formData.telefon}
                                                onChange={handleFormChange}
                                                style={inputStyle}
                                            />
                                        </div>

                                        <div>
                                            <label style={labelStyle}>E-POSTA</label>
                                            <input
                                                type="email"
                                                name="eposta"
                                                placeholder="ornek@eposta.com"
                                                value={formData.eposta}
                                                onChange={handleFormChange}
                                                style={inputStyle}
                                            />
                                        </div>

                                        <div style={{flex: 1, display: 'flex', flexDirection: 'column'}}>
                                            <label style={labelStyle}>ŞİKAYET / ÖN TANI</label>
                                            <textarea
                                                name="sikayet"
                                                placeholder="Hastanın şikayetini veya ön tanısını girin..."
                                                value={formData.sikayet}
                                                onChange={handleFormChange}
                                                style={{...inputStyle, flex: 1, minHeight: '90px', resize: 'none'}}
                                            />
                                        </div>
                                    </div>
                                </div>

                                <div style={{display: 'flex', justifyContent: 'flex-end', gap: '12px'}}>
                                    <button
                                        type="button"
                                        onClick={() =>
                                            setFormData({
                                                tcKimlik: '',
                                                adSoyad: '',
                                                dogumTarihi: '',
                                                cinsiyet: '',
                                                telefon: '',
                                                eposta: '',
                                                sikayet: '',
                                            })
                                        }
                                        style={{
                                            padding: '10px 20px',
                                            backgroundColor: '#242730',
                                            color: '#9ca3af',
                                            border: 'none',
                                            borderRadius: '8px',
                                            fontSize: '13px',
                                            fontWeight: 600,
                                            cursor: 'pointer',
                                        }}
                                    >
                                        İPTAL
                                    </button>
                                    <button
                                        type="submit"
                                        style={{
                                            padding: '10px 22px',
                                            backgroundColor: '#2563eb',
                                            color: '#ffffff',
                                            border: 'none',
                                            borderRadius: '8px',
                                            fontSize: '13px',
                                            fontWeight: 600,
                                            cursor: 'pointer',
                                        }}
                                    >
                                        HASTAYI KAYDET
                                    </button>
                                </div>
                            </form>
                        </div>
                    ) : (
                        /* GELİŞMİŞ ANA SAYFA */
                        <>
                            {/* Başlık + Aktif Hasta Seçim Sekmeleri */}
                            <div
                                style={{
                                    display: 'flex',
                                    flexWrap: 'wrap',
                                    alignItems: 'center',
                                    justifyContent: 'space-between',
                                    gap: '12px',
                                }}
                            >
                                <div>
                                    <h2 style={{fontSize: '18px', fontWeight: 700, margin: 0, letterSpacing: '0.5px'}}>
                                        HASTANE RANDEVU &amp; TAHLİL DETAYI
                                    </h2>
                                    <p style={{fontSize: '12px', color: '#9ca3af', margin: '4px 0 0 0'}}>
                                        Seçili hastanın randevu, vital bulgu ve laboratuvar özetini görüntüleyin
                                    </p>
                                </div>

                                <div style={{display: 'flex', flexWrap: 'wrap', gap: '8px'}}>
                                    {filtrelenmisHastalar.map((hasta) => {
                                        const aktif = hasta.id === seciliHasta.id;
                                        return (
                                            <button
                                                key={hasta.id}
                                                type="button"
                                                onClick={() => setSeciliHastaId(hasta.id)}
                                                style={{
                                                    backgroundColor: aktif ? '#2563eb' : '#1b1d24',
                                                    color: aktif ? '#ffffff' : '#9ca3af',
                                                    border: aktif ? '1px solid #3b82f6' : '1px solid #2a2e39',
                                                    borderRadius: '999px',
                                                    padding: '6px 14px',
                                                    fontSize: '12px',
                                                    fontWeight: 600,
                                                    cursor: 'pointer',
                                                }}
                                            >
                                                {hasta.adSoyad}
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>

                            {/* Üst Mini KPI Kartları */}
                            <div
                                style={{
                                    display: 'grid',
                                    gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))',
                                    gap: '14px',
                                }}
                            >
                                <div style={kpiKartStili('#131b2e', '#1e3a8a')}>
                                    <div style={{fontSize: '11px', fontWeight: 700, color: '#93c5fd'}}>BUGÜNKÜ RANDEVU
                                    </div>
                                    <div style={{fontSize: '22px', fontWeight: 700, marginTop: '4px'}}>8 Hasta</div>
                                </div>
                                <div style={kpiKartStili('#0f2420', '#065f46')}>
                                    <div style={{fontSize: '11px', fontWeight: 700, color: '#6ee7b7'}}>TAMAMLANAN
                                        TAHLİL
                                    </div>
                                    <div style={{fontSize: '22px', fontWeight: 700, marginTop: '4px'}}>19 Rapor</div>
                                </div>
                                <div style={kpiKartStili('#2a151b', '#881337')}>
                                    <div style={{fontSize: '11px', fontWeight: 700, color: '#fda4af'}}>KRİTİK DEĞER
                                    </div>
                                    <div style={{fontSize: '22px', fontWeight: 700, marginTop: '4px'}}>2 Uyarı</div>
                                </div>
                                <div style={kpiKartStili('#1b1d24', '#2e3340')}>
                                    <div style={{fontSize: '11px', fontWeight: 700, color: '#9ca3af'}}>AKTİF
                                        POLİKLİNİK
                                    </div>
                                    <div style={{fontSize: '22px', fontWeight: 700, marginTop: '4px'}}>4 Birim</div>
                                </div>
                            </div>

                            {/* Ana İki Kart: Hasta Bilgileri + Laboratuvar & Tahlil Sonuçları */}
                            <div
                                style={{
                                    display: 'grid',
                                    gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
                                    gap: '20px',
                                    alignItems: 'stretch',
                                }}
                            >
                                {/* Hasta Bilgileri Kartı */}
                                <article
                                    style={{
                                        backgroundColor: '#131b2e',
                                        borderRadius: '20px',
                                        border: '1.5px solid #1e3a8a',
                                        padding: '24px',
                                        display: 'flex',
                                        flexDirection: 'column',
                                        justifyContent: 'space-between',
                                        minHeight: '260px',
                                        boxShadow: '0 12px 28px rgba(0, 0, 0, 0.28)',
                                    }}
                                >
                                    <div>
                                        <div
                                            style={{
                                                display: 'flex',
                                                alignItems: 'center',
                                                justifyContent: 'space-between',
                                                marginBottom: '16px',
                                            }}
                                        >
                                            <h3 style={{margin: 0, fontSize: '17px', fontWeight: 600}}>Hasta
                                                Bilgileri</h3>
                                            <span
                                                style={{
                                                    fontSize: '11px',
                                                    fontWeight: 700,
                                                    color: '#93c5fd',
                                                    backgroundColor: 'rgba(37, 99, 235, 0.2)',
                                                    border: '1px solid rgba(59, 130, 246, 0.4)',
                                                    padding: '3px 10px',
                                                    borderRadius: '999px',
                                                }}
                                            >
                      {seciliHasta.poliklinik}
                    </span>
                                        </div>

                                        <p style={{
                                            margin: '0 0 12px 0',
                                            fontSize: '14px',
                                            lineHeight: 1.5,
                                            color: '#d1d5db'
                                        }}>
                                            <span style={{color: '#93c5fd', fontSize: '12px'}}>Ad Soyad:</span>
                                            <br/>
                                            <strong style={{
                                                color: '#ffffff',
                                                fontSize: '15px'
                                            }}>{seciliHasta.adSoyad}</strong>{' '}
                                            <span
                                                style={{color: '#9ca3af', fontSize: '12px'}}>({seciliHasta.tcNo})</span>
                                        </p>

                                        <p style={{margin: 0, fontSize: '14px', lineHeight: 1.5, color: '#d1d5db'}}>
                                            <span
                                                style={{color: '#93c5fd', fontSize: '12px'}}>Randevu &amp; Hekim:</span>
                                            <br/>
                                            <strong
                                                style={{color: '#ffffff'}}>{seciliHasta.randevuTarih}</strong> •{' '}
                                            <span style={{color: '#d1d5db'}}>{seciliHasta.doktor}</span>
                                        </p>
                                    </div>

                                    <div style={{display: 'flex', gap: '10px', marginTop: '22px'}}>
                                        <button
                                            type="button"
                                            disabled={isFetchingLab}
                                            onClick={handleLabVeriCek}
                                            style={{
                                                flex: 1,
                                                backgroundColor: '#2563eb',
                                                color: '#ffffff',
                                                border: 'none',
                                                borderRadius: '10px',
                                                padding: '10px 14px',
                                                fontSize: '13px',
                                                fontWeight: 600,
                                                cursor: 'pointer',
                                                textAlign: 'center',
                                                transition: 'background-color 0.2s',
                                            }}
                                        >
                                            {isFetchingLab
                                                ? 'Veriler Çekiliyor...'
                                                : isLabDataLoaded
                                                    ? 'Veriler Güncellendi ✓'
                                                    : 'Laboratuvardan Veri Çek'}
                                        </button>

                                        <button
                                            type="button"
                                            onClick={() => onSayfaDegistir?.('randevular')}
                                            style={{
                                                backgroundColor: 'rgba(15, 23, 42, 0.75)',
                                                color: '#e2e8f0',
                                                border: '1px solid #3b82f6',
                                                borderRadius: '10px',
                                                padding: '10px 14px',
                                                fontSize: '13px',
                                                fontWeight: 600,
                                                cursor: 'pointer',
                                            }}
                                        >
                                            Takvim
                                        </button>
                                    </div>
                                </article>

                                {/* Laboratuvar & Tahlil Sonuçları Kartı */}
                                <article
                                    style={{
                                        backgroundColor: '#0f2420',
                                        borderRadius: '20px',
                                        border: '1.5px solid #065f46',
                                        padding: '24px',
                                        display: 'flex',
                                        flexDirection: 'column',
                                        justifyContent: 'space-between',
                                        minHeight: '260px',
                                        boxShadow: '0 12px 28px rgba(0, 0, 0, 0.28)',
                                    }}
                                >
                                    <div>
                                        <div
                                            style={{
                                                display: 'flex',
                                                alignItems: 'center',
                                                justifyContent: 'space-between',
                                                gap: '8px',
                                                marginBottom: '16px',
                                            }}
                                        >
                                            <h3 style={{margin: 0, fontSize: '17px', fontWeight: 600}}>
                                                Laboratuvar &amp; Tahlil Sonuçları
                                            </h3>
                                            <span
                                                style={{
                                                    ...durumRozetStili(seciliHasta.tahlilDurumu),
                                                    fontSize: '11px',
                                                    fontWeight: 700,
                                                    padding: '3px 10px',
                                                    borderRadius: '999px',
                                                    whiteSpace: 'nowrap',
                                                }}
                                            >
                      {seciliHasta.tahlilDurumu}
                    </span>
                                        </div>

                                        <p style={{
                                            margin: '0 0 14px 0',
                                            fontSize: '14px',
                                            lineHeight: 1.6,
                                            color: '#d1d5db'
                                        }}>
                                            <span style={{color: '#6ee7b7', fontSize: '12px'}}>Vital Bulgular:</span>
                                            <br/>
                                            - Nabız: <strong style={{color: '#ffffff'}}>{seciliHasta.nabiz}</strong>
                                            <br/>
                                            - Tansiyon: <strong
                                            style={{color: '#ffffff'}}>{seciliHasta.tansiyon}</strong>
                                        </p>

                                        <p style={{margin: 0, fontSize: '14px', lineHeight: 1.6, color: '#d1d5db'}}>
                                            <span style={{color: '#6ee7b7', fontSize: '12px'}}>Son Tahliller:</span>
                                            <br/>
                                            <strong style={{color: '#ffffff'}}>{seciliHasta.sonTahlil}</strong>
                                        </p>
                                    </div>

                                    <div
                                        style={{
                                            marginTop: '22px',
                                            paddingTop: '12px',
                                            borderTop: '1px solid rgba(16, 185, 129, 0.25)',
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'space-between',
                                        }}
                                    >
                  <span style={{fontSize: '12px', color: '#a7f3d0'}}>
                    Detaylı parametre ve referans tablosu hazır
                  </span>
                                        <button
                                            type="button"
                                            onClick={() => onLabAc?.(seciliHasta.tcNo)}
                                            style={{
                                                backgroundColor: '#059669',
                                                color: '#ffffff',
                                                border: 'none',
                                                borderRadius: '8px',
                                                padding: '7px 12px',
                                                fontSize: '12px',
                                                fontWeight: 600,
                                                cursor: 'pointer',
                                            }}
                                        >
                                            Detaya Git →
                                        </button>
                                    </div>
                                </article>
                            </div>

                            {/* Alt Panel: Bugünkü Hasta Akışı */}
                            <section
                                style={{
                                    backgroundColor: '#1b1d24',
                                    borderRadius: '18px',
                                    border: '1px solid #2a2e39',
                                    padding: '18px 20px',
                                }}
                            >
                                <div
                                    style={{
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'space-between',
                                        marginBottom: '12px',
                                    }}
                                >
                                    <h3 style={{margin: 0, fontSize: '14px', fontWeight: 700, color: '#e5e7eb'}}>
                                        GÜNCEL HASTA &amp; TAHLİL AKIŞI
                                    </h3>
                                    <span style={{fontSize: '12px', color: '#9ca3af'}}>
                  Satıra tıklayarak kartları güncelleyin
                </span>
                                </div>

                                <div style={{display: 'flex', flexDirection: 'column', gap: '8px'}}>
                                    {filtrelenmisHastalar.map((h) => {
                                        const secili = h.id === seciliHasta.id;
                                        return (
                                            <div
                                                key={h.id}
                                                onClick={() => setSeciliHastaId(h.id)}
                                                style={{
                                                    display: 'flex',
                                                    flexWrap: 'wrap',
                                                    alignItems: 'center',
                                                    justifyContent: 'space-between',
                                                    gap: '10px',
                                                    padding: '10px 14px',
                                                    borderRadius: '12px',
                                                    backgroundColor: secili ? 'rgba(37, 99, 235, 0.16)' : '#14161b',
                                                    border: secili ? '1px solid #3b82f6' : '1px solid #242832',
                                                    cursor: 'pointer',
                                                }}
                                            >
                                                <div>
                                                    <strong style={{
                                                        fontSize: '13px',
                                                        color: '#ffffff'
                                                    }}>{h.adSoyad}</strong>
                                                    <span style={{
                                                        fontSize: '12px',
                                                        color: '#9ca3af',
                                                        marginLeft: '10px'
                                                    }}>
                          {h.poliklinik} • {h.randevuTarih}
                        </span>
                                                </div>

                                                <div style={{display: 'flex', alignItems: 'center', gap: '10px'}}>
                                                    <span style={{
                                                        fontSize: '12px',
                                                        color: '#d1d5db'
                                                    }}>{h.sonTahlil}</span>
                                                    <span
                                                        style={{
                                                            ...durumRozetStili(h.tahlilDurumu),
                                                            fontSize: '11px',
                                                            fontWeight: 600,
                                                            padding: '3px 9px',
                                                            borderRadius: '999px',
                                                        }}
                                                    >
                          {h.tahlilDurumu}
                        </span>
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            </section>
                        </>
                    )}
                </main>
            </div>
        );
    };

    const kpiKartStili = (bg: string, border: string): CSSProperties => ({
        backgroundColor: bg,
        border: `1px solid ${border}`,
        borderRadius: '14px',
        padding: '14px 16px',
    });

    const labelStyle: React.CSSProperties = {
        display: 'block',
        fontSize: '11px',
        fontWeight: 600,
        color: '#9ca3af',
        marginBottom: '6px',
        letterSpacing: '0.4px',
    };

    const inputStyle: React.CSSProperties = {
        width: '100%',
        padding: '10px 14px',
        backgroundColor: '#111215',
        border: '1px solid #2e323e',
        borderRadius: '8px',
        color: '#ffffff',
        fontSize: '13px',
        outline: 'none',
        boxSizing: 'border-box',
    };

    export default MacbookAir;
