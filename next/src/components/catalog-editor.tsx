import { MutationForm } from "./mutation-form";
import { Field, Hidden, Confirm } from "./forms";
import { districts, facilityTypes } from "@/domain/catalog";
import type { Input } from "@/domain/validation";
import type { Entity } from "@/services/catalog";

export function CatalogEditor({ kind, token, input, id, facilities, categories }: {
  kind: Entity; token: string; input: Input; id?: string; facilities: { id: bigint; name: string }[]; categories: { id: bigint; name: string }[];
}) {
  function select(name: string, label: string, choices: { value: string; label: string }[], optional = false) {
    return <div className="form-field"><label htmlFor={name}>{label}</label><select id={name} name={name} defaultValue={input[name] ?? (optional ? "" : choices[0]?.value)} required={!optional}>{optional && <option value="">Kategori utama</option>}{choices.map(choice => <option key={choice.value} value={choice.value}>{choice.label}</option>)}</select></div>;
  }
  return <MutationForm action="katalog-simpan" token={token} submit={id ? "Simpan perubahan" : "Tambah data"}>
    <Hidden name="entity" value={kind} />{id && <><Hidden name="id" value={id} /><Hidden name="row_version" value={input.row_version} /></>}
    <Field name="name" label="Nama" value={input.name} maxLength={kind === "facilities" ? 180 : kind === "services" ? 150 : 120} />
    <div className="form-field"><label htmlFor="description">Deskripsi</label><textarea id="description" name="description" defaultValue={input.description} maxLength={4000} required={kind === "facilities"} /></div>
    {select("is_demo", "Kategori data", [{ value: "1", label: "Data internal" }, { value: "0", label: "Data dengan sumber terverifikasi" }])}
    {kind === "categories" ? select("parent_id", "Kategori induk", categories.map(row => ({ value: String(row.id), label: row.name })), true) : <>
      {select("is_active", "Status", [{ value: "1", label: "Aktif" }, { value: "0", label: "Nonaktif" }])}
      <Field name="source_url" label="URL sumber informasi (HTTPS)" value={input.source_url} type="url" required={false} maxLength={2048} />
      <Field name="verified_at" label="Tanggal pemeriksaan informasi" value={input.verified_at} type="date" required={false} />
    </>}
    {kind === "facilities" && <>
      {select("type", "Jenis fasilitas", facilityTypes.map(value => ({ value, label: value.replaceAll("_", " ") })))}
      {select("district", "Kecamatan", districts.map(value => ({ value, label: value })))}
      <Field name="address" label="Alamat" value={input.address} maxLength={1000} /><Field name="phone" label="Telepon (opsional)" value={input.phone} required={false} maxLength={30} /><Field name="operating_hours" label="Jam layanan (jika sudah diperiksa)" value={input.operating_hours} required={false} maxLength={1000} />
      <fieldset><legend>Koordinat opsional</legend><p>Kosongkan keduanya bila belum diperiksa. Jangan memberi pin geografis pada fasilitas tanpa sumber lokasi.</p>
        <Field name="latitude" label="Latitude" value={input.latitude} required={false} /><Field name="longitude" label="Longitude" value={input.longitude} required={false} /><Field name="coordinate_source_url" label="Sumber lokasi (HTTPS)" value={input.coordinate_source_url} type="url" required={false} /><Field name="coordinates_verified_at" label="Tanggal pemeriksaan lokasi" value={input.coordinates_verified_at} type="date" required={false} /><label className="confirm-row"><input type="checkbox" name="coordinate_confirmed" value="1" /> Saya memeriksa koordinat ini.</label>
      </fieldset>
    </>}
    {kind === "services" && <>
      {select("facility_id", "Fasilitas", facilities.map(row => ({ value: String(row.id), label: row.name })))}
      {select("category_id", "Kategori", categories.map(row => ({ value: String(row.id), label: row.name })))}
      <Field name="daily_capacity" label="Kapasitas per tanggal (opsional, 1–10000)" value={input.daily_capacity ?? ""} type="number" required={false} />
      <p>Kosongkan untuk informasi layanan saja. Kuota terisi adalah batas internal Antrean Sehat Akses yang ditetapkan pengelola aplikasi, bukan kapasitas resmi fasilitas.</p>
    </>}
  </MutationForm>;
}
export function DeleteCatalogForm({ kind, token, id, version }: { kind: Entity; token: string; id: bigint; version: number }) {
  return <MutationForm action="katalog-hapus" token={token} submit="Hapus data ini"><Hidden name="entity" value={kind} /><Hidden name="id" value={id} /><Hidden name="row_version" value={version} /><p>Penghapusan berelasi akan ditolak. Gunakan nonaktifkan untuk mempertahankan riwayat. Aksi hapus tidak mendukung undo.</p><Confirm label="Saya mengonfirmasi penghapusan data ini." /></MutationForm>;
}
