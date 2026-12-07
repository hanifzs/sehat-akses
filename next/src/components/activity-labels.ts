/** Presentation only: audit codes and stored records remain unchanged. */
const activities: Readonly<Record<string, string>> = {
  "auth.register": "Pendaftaran akun",
  "auth.login": "Masuk ke akun",
  "auth.logout": "Keluar dari akun",
  "catalog.create": "Penambahan katalog",
  "catalog.update": "Perubahan katalog",
  "catalog.delete": "Penghapusan katalog",
  "catalog.undo": "Pemulihan perubahan katalog",
  "catalog.relabel": "Pembaruan nama katalog",
  "account.create": "Pembuatan akun",
  "account.update": "Perubahan akun",
  "account.password": "Penggantian kata sandi akun",
  "account.delete": "Penghapusan akun",
  "account.assign": "Penugasan petugas",
  "account.unassign": "Pencabutan penugasan",
  "profile.update": "Perubahan profil",
  "profile.password": "Perubahan kata sandi",
  "queue.book": "Pengambilan nomor antrean",
  "queue.dibatalkan": "Pembatalan antrean",
  "queue.dipanggil": "Pemanggilan pasien",
  "queue.selesai": "Penyelesaian antrean",
};
const entities: Readonly<Record<string, string>> = {
  facilities: "Fasilitas", categories: "Kategori layanan", services: "Layanan",
  user: "Akun", users: "Akun", queues: "Antrean pasien",
};

export function activityLabel(code: string): string {
  return Object.hasOwn(activities, code) ? activities[code]! : "Aktivitas akun";
}

export function activityEntityLabel(code: string | null): string {
  return code && Object.hasOwn(entities, code) ? entities[code]! : "Akun Anda";
}
