/** Reviewed public first-party sources, 6 Dec 2026. No quotas, fees or doctor schedules. */
export const reviewedAt = "2026-12-06T00:00:00+07:00";
export const serviceCategories = ["Rawat jalan", "Gawat darurat", "Rawat inap", "Penunjang medis", "Ibu dan anak", "Pencegahan dan kesehatan masyarakat", "Administrasi dan rujukan"] as const;
type Category = typeof serviceCategories[number];
type Entry = { name: string; category: Category; description: string; evidence: string; sourceUrl: string };
function entry(name: string, category: Category, description: string, evidence: string, sourceUrl: string): Entry { return { name, category, description, evidence, sourceUrl }; }
const rs = "https://rsudrtnotopuro.sidoarjokab.go.id/pages/standar-pelayanan";
const pk = "https://puskesmastaman.sidoarjokab.go.id/?page=layanan";
const clinic = "https://www.threads.com/@klinikmedisgelora";
const hospital = (name: string, category: Category, description: string, evidence = name) => entry(name, category, description, evidence, rs);
const taman = (name: string, category: Category, evidence: string) => entry(name, category, `${name} tercantum dalam daftar layanan resmi Puskesmas Taman. Persyaratan dan alur pelayanan dapat dilihat pada sumber fasilitas.`, evidence, pk);
const gelora = (name: string, category: Category, description: string, evidence: string) => entry(name, category, description, evidence, clinic);

export const researchedFacilities = [
  { id: 423n, name: "RSUD R.T. Notopuro Sidoarjo", type: "rumah_sakit" as const, services: [
    hospital("Poliklinik Spesialis", "Rawat jalan", "Pelayanan rawat jalan poliklinik spesialis. Pilihan dokter dan jadwal diperiksa melalui kanal resmi rumah sakit."),
    hospital("Poliklinik Eksekutif", "Rawat jalan", "Pelayanan rawat jalan poliklinik eksekutif tercantum pada standar pelayanan rumah sakit."),
    hospital("Instalasi Gawat Darurat (IGD)", "Gawat darurat", "Pelayanan gawat darurat dengan standar pelayanan Zona Merah dan Zona Kuning IGD.", "Zona Merah IGD | Zona Kuning IGD"),
    hospital("Rawat Inap", "Rawat inap", "Pelayanan rawat inap tercantum pada situs resmi rumah sakit. Informasi ruang dan ketersediaan tempat tidur mengikuti kanal resmi fasilitas.", "Rawat Inap : 24 Jam"),
    hospital("Farmasi", "Penunjang medis", "Layanan farmasi tercantum dalam standar pelayanan rumah sakit."),
    hospital("Laboratorium Patologi Klinik", "Penunjang medis", "Pemeriksaan laboratorium patologi klinik tercantum dalam standar pelayanan rumah sakit."),
    hospital("Laboratorium Patologi Anatomi", "Penunjang medis", "Pelayanan laboratorium patologi anatomi tercantum dalam standar pelayanan rumah sakit."),
    hospital("Laboratorium Mikrobiologi Klinik dan Biomolekuler", "Penunjang medis", "Pelayanan laboratorium mikrobiologi klinik dan biomolekuler tercantum dalam standar pelayanan rumah sakit."),
    hospital("Hemodialisis Rawat Jalan", "Penunjang medis", "Pelayanan hemodialisis rawat jalan tercantum dalam standar pelayanan rumah sakit."),
    hospital("Hemodialisis Rawat Inap", "Penunjang medis", "Pelayanan hemodialisis rawat inap tercantum dalam standar pelayanan rumah sakit."),
    hospital("Radiologi Foto Thorax", "Penunjang medis", "Pemeriksaan radiologi foto thorax tercantum dalam standar pelayanan rumah sakit."),
    hospital("Radiologi Pemeriksaan USG", "Penunjang medis", "Pemeriksaan ultrasonografi (USG) tercantum dalam standar pelayanan radiologi rumah sakit."),
    hospital("Rehabilitasi Medik Rawat Jalan", "Penunjang medis", "Pelayanan rehabilitasi medik rawat jalan tercantum dalam standar pelayanan rumah sakit."),
    hospital("Rehabilitasi Medik Rawat Inap", "Penunjang medis", "Pelayanan rehabilitasi medik rawat inap tercantum dalam standar pelayanan rumah sakit."),
    hospital("Instalasi Pelayanan Kanker Terpadu (IPKT)", "Rawat jalan", "Pelayanan pasien rawat jalan pada Instalasi Pelayanan Kanker Terpadu.", "Pasien Rawat Jalan Instalasi Pelayanan Kanker Terpadu (IPKT)"),
    hospital("Kemoterapi dan Radioterapi IPKT", "Penunjang medis", "Penjadwalan kemoterapi dan radiasi (radioterapi) pada Instalasi Pelayanan Kanker Terpadu tercantum dalam standar pelayanan.", "Penjadwalan Pelayanan Kemoterapi dan Radiasi (Radioterapi) Instalasi Pelayanan Kanker Terpadu (IPKT)"),
    hospital("Diagnostik dan Intervensi Kardiovaskuler", "Penunjang medis", "Layanan diagnostik dan intervensi kardiovaskuler tercantum dalam standar pelayanan rumah sakit."),
    hospital("Rawat Intensif Terpadu", "Rawat inap", "Pelayanan rawat intensif terpadu tercantum dalam standar pelayanan rumah sakit."),
    hospital("Bedah Elektif", "Rawat inap", "Pelayanan bedah elektif tercantum dalam standar pelayanan rumah sakit."),
    hospital("Bedah Digestif Elektif", "Rawat inap", "Pelayanan bedah digestif elektif tercantum dalam standar pelayanan rumah sakit."),
    hospital("Bedah Sectio Caesaria", "Ibu dan anak", "Pelayanan bedah sectio caesaria tercantum dalam standar pelayanan rumah sakit."),
    hospital("Maternal Neonatal Emergency Ibu", "Ibu dan anak", "Layanan maternal neonatal emergency untuk ibu tercantum dalam standar pelayanan rumah sakit."),
    hospital("Maternal Neonatal Emergency Bayi", "Ibu dan anak", "Layanan maternal neonatal emergency untuk bayi tercantum dalam standar pelayanan rumah sakit."),
    hospital("Ambulan Gawat Darurat", "Gawat darurat", "Layanan ambulan gawat darurat tercantum dalam standar pelayanan rumah sakit. Pengaturan layanan melalui fasilitas."),
  ] },
  { id: 424n, name: "Puskesmas Taman Sidoarjo", type: "puskesmas" as const, services: [
    taman("Imunisasi", "Pencegahan dan kesehatan masyarakat", "LAYANAN IMUNISASI"),
    taman("VCT", "Pencegahan dan kesehatan masyarakat", "LAYANAN VCT"),
    taman("Sanitasi", "Pencegahan dan kesehatan masyarakat", "LAYANAN SANITASI"),
    taman("Manajemen Terpadu Balita Sakit (MTBS)", "Ibu dan anak", "LAYANAN MTBS"),
    taman("Loket Pendaftaran", "Administrasi dan rujukan", "LAYANAN LOKET PENDAFTARAN"),
    taman("Kesehatan Jiwa", "Rawat jalan", "LAYANAN JIWA"),
    taman("Keluarga Berencana", "Ibu dan anak", "LAYANAN KELUARGA BERENCANA"),
    taman("Pelayanan Umum", "Rawat jalan", "LAYANAN UMUM"),
    taman("Tuberkulosis (TB)", "Pencegahan dan kesehatan masyarakat", "LAYANAN TB"),
    taman("Unit Gawat Darurat (UGD)", "Gawat darurat", "LAYANAN UGD"),
    taman("Farmasi", "Penunjang medis", "LAYANAN FARMASI"),
    taman("Gigi dan Mulut", "Rawat jalan", "LAYANAN GIGI DAN MULUT"),
    taman("Laboratorium", "Penunjang medis", "LAYANAN LABORATORIUM"),
    taman("Rawat Inap Umum", "Rawat inap", "LAYANAN RAWAT INAP UMUM"),
    taman("Rawat Inap Persalinan dan Kandungan", "Ibu dan anak", "LAYANAN RAWAT INAP PERSALINAN DAN KANDUNGAN"),
    taman("Pelayanan Lansia", "Rawat jalan", "LAYANAN LANSIA"),
    taman("Kesehatan Ibu dan Anak", "Ibu dan anak", "LAYANAN KESEHATAN IBU DAN ANAK"),
    taman("Kusta", "Pencegahan dan kesehatan masyarakat", "LAYANAN KUSTA"),
    taman("Refraksi", "Rawat jalan", "LAYANAN REFRAKSI"),
    taman("Kesehatan Tradisional", "Rawat jalan", "LAYANAN KESEHATAN TRADISIONAL"),
    taman("Gizi", "Penunjang medis", "LAYANAN GIZI"),
    taman("Penyakit Tidak Menular", "Pencegahan dan kesehatan masyarakat", "LAYANAN PENYAKIT TIDAK MENULAR"),
    taman("Pelayanan Rujukan", "Administrasi dan rujukan", "PELAYANAN RUJUKAN"),
  ] },
  { id: 426n, name: "Klinik Medis Gelora Sidoarjo", type: "klinik" as const, services: [
    gelora("Poli Umum", "Rawat jalan", "Pelayanan poli umum dipublikasikan pada profil resmi Klinik Medis Gelora.", "Poli Umum, Gigi, KIA, & Imunisasi"),
    gelora("Poli Gigi", "Rawat jalan", "Pelayanan poli gigi dipublikasikan pada profil resmi Klinik Medis Gelora.", "Poli Umum, Gigi, KIA, & Imunisasi"),
    gelora("Kesehatan Ibu dan Anak (KIA)", "Ibu dan anak", "Pelayanan KIA dipublikasikan pada profil resmi Klinik Medis Gelora.", "Poli Umum, Gigi, KIA, & Imunisasi"),
    gelora("Imunisasi", "Pencegahan dan kesehatan masyarakat", "Pelayanan imunisasi dipublikasikan pada profil resmi Klinik Medis Gelora.", "Poli Umum, Gigi, KIA, & Imunisasi"),
    entry("Pemeriksaan Pap Smear", "Ibu dan anak", "Pemeriksaan Pap Smear untuk deteksi dini kanker serviks dipublikasikan melalui akun Klinik Medis Gelora. Persyaratan dikonfirmasi langsung ke klinik.", "lakukan pemeriksaan Pap Smear", "https://www.threads.com/@klinikmedisgelora/post/Df6_L4WDN5O"),
    entry("Konsultasi Online", "Rawat jalan", "Klinik menyediakan tautan konsultasi online melalui WhatsApp pada halaman kontak resminya. Akses kontak melalui sumber layanan.", "Konsultasi Online (WhatsApp)", "https://linktr.ee/klinikmedisgelora"),
  ] },
] as const;
