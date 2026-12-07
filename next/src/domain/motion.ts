/** Shared motion budget. Motion supports feedback; it never delays content. */
export const motionTokens = {
  fast: 0.14,
  base: 0.22,
  enter: 0.38,
  reveal: 0.4,
  stagger: 0.07,
  lift: 10,
  toastHold: 3400,
  scrollThreshold: 8,
} as const;

/** Gentle deceleration; no bounce or overshoot on healthcare screens. */
export const motionEase = [0.2, 0.7, 0.2, 1] as const;

/** Cap stagger so long lists cannot make late items feel laggy. */
export function revealDelay(index: number): number {
  return Math.min(Math.max(index, 0), 3) * motionTokens.stagger;
}

const success: Record<string, string> = {
  masuk: "Berhasil masuk. Selamat datang di Sehat Akses.",
  daftar: "Akun pasien berhasil dibuat. Silakan masuk.",
  keluar: "Anda telah keluar dari akun.",
  profil: "Profil berhasil diperbarui.",
  password: "Password berhasil diubah.",
  booking: "Nomor antrean berhasil dibuat.",
  batal: "Antrean berhasil dibatalkan.",
  "batal-petugas": "Antrean berhasil dibatalkan.",
  panggil: "Pasien berikutnya dipanggil.",
  selesai: "Antrean ditandai selesai.",
  undo: "Perubahan terakhir berhasil dipulihkan.",
  akun: "Perubahan akun berhasil disimpan.",
  "katalog-simpan": "Perubahan katalog berhasil disimpan.",
  "katalog-hapus": "Data berhasil dihapus.",
};

/** Product-facing confirmation text, never an internal code or implementation term. */
export function successMessage(action: string): string {
  return success[action] ?? "Perubahan berhasil disimpan.";
}

export const failureMessage = "Perubahan gagal disimpan. Periksa kembali isian Anda.";
