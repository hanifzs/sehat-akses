"use client";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return <section className="container migration-page"><h1>Layanan sementara tidak tersedia</h1><p>Silakan coba kembali. Detail teknis tidak ditampilkan kepada pengunjung.</p><button type="button" className="button primary" onClick={reset}>Coba lagi</button></section>;
}
