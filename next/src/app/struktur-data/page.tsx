import Link from "next/link";
import { readAdminStructures } from "@/server/structure-read";
import { requireUser } from "@/server/session-read";
import { Workspace } from "@/components/workspace";

export const dynamic = "force-dynamic";
export default async function StructurePage() {
  const result = await readAdminStructures();
  const user = await requireUser("admin");
  return <Workspace user={user} title="Ringkasan pengelolaan">
    <p>Tinjau kategori layanan dan perubahan katalog milik Anda.</p>
    <div className="info-card"><h2>Kategori Layanan</h2><p>{result.categoryCount} kategori</p><ol>{result.outline.map(row => <li key={String(row.id)}>{row.path}</li>)}</ol>
      <Link href="/kelola/categories">Kelola kategori layanan →</Link>
      <h2>Aktivitas &amp; Undo</h2><p>{result.pendingUndo} perubahan yang dapat ditinjau untuk dipulihkan.</p>
      <Link href="/aktivitas">Lihat aktivitas Anda →</Link>
    </div>
  </Workspace>;
}
