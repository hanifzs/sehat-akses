import Link from "next/link";
import type { QueueStatus } from "@/domain/queue";

type PatientTicket = {
  id: bigint; queueNumber: bigint; queueDate: Date; status: QueueStatus;
  service: { name: string; facility: { name: string } };
};
const labels: Record<QueueStatus, string> = { menunggu: "Menunggu", dipanggil: "Dipanggil", selesai: "Selesai", dibatalkan: "Dibatalkan" };
const stages = ["Nomor dibuat", "Menunggu", "Dipanggil", "Selesai"];

function CheckMark() {
  return <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="m5 12 4 4 10-10" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" /></svg>;
}

export function PatientHomeCards({ ticket, patientName }: { ticket: PatientTicket | null; patientName: string }) {
  const activeStage = ticket ? { menunggu: 1, dipanggil: 2, selesai: 3, dibatalkan: null }[ticket.status] : null;
  return <div className="patient-home-panels">
    <section className="info-card patient-active-ticket" aria-labelledby="patient-active-title" data-ticket-status={ticket?.status}>
      <div className="patient-ticket-heading"><h2 id="patient-active-title">Antrean aktif Anda</h2>
        {ticket && <span className={`patient-ticket-badge patient-ticket-badge-${ticket.status}`}><span aria-hidden="true" />{labels[ticket.status]}</span>}
      </div>
      {ticket ? <>
        <div className="patient-ticket-content">
          <div className="patient-ticket-number-block"><span className="patient-ticket-label">Nomor antrean</span>
            <strong className="patient-ticket-number">{String(ticket.queueNumber).padStart(3, "0")}</strong>
            <time dateTime={ticket.queueDate.toISOString().slice(0, 10)}>{new Intl.DateTimeFormat("id-ID", { timeZone: "Asia/Jakarta", dateStyle: "long" }).format(ticket.queueDate)}</time>
          </div>
          <dl className="patient-ticket-details"><div><dt>Fasilitas kesehatan</dt><dd>{ticket.service.facility.name}</dd></div><div><dt>Layanan</dt><dd>{ticket.service.name}</dd></div><div><dt>Nama pada tiket</dt><dd>{patientName}</dd></div></dl>
        </div>
        {activeStage !== null && <ol className="patient-ticket-progress" aria-label="Tahapan antrean">
          {stages.map((label, index) => {
            const complete = index < activeStage || ticket.status === "selesai", current = index === activeStage;
            return <li key={label} className={`${complete ? "is-complete" : ""} ${current ? "is-current" : ""}`} aria-current={current ? "step" : undefined}>
              <span className="patient-step-marker" aria-hidden="true">{complete ? <CheckMark /> : index + 1}</span><span className="patient-step-label">{label}</span>
            </li>;
          })}
        </ol>}
      </> : <p className="patient-ticket-empty">Belum ada antrean aktif. Pilih fasilitas dan layanan untuk mengambil nomor.</p>}
      <div className="patient-ticket-links">{ticket && <Link href={`/antrean/detail?id=${ticket.id}`}>Lihat tiket <span aria-hidden="true">→</span></Link>}<Link href="/antrean">Antrean &amp; riwayat saya</Link></div>
    </section>
    <section className="info-card patient-home-help" aria-labelledby="patient-help-title">
      <span className="patient-help-symbol" aria-hidden="true"><svg width="30" height="30" viewBox="0 0 24 24" fill="none"><path d="M9 8a3 3 0 1 1 5 2.2c-1.2.8-2 1.3-2 3.3" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" /><circle cx="12" cy="18" r="1.3" fill="currentColor" /></svg></span>
      <h2 id="patient-help-title">Butuh panduan?</h2><p>Pelajari cara memilih layanan dan mengambil nomor antrean.</p>
      <Link href="/cara-kerja">Lihat panduan <span aria-hidden="true">→</span></Link>
    </section>
  </div>;
}
