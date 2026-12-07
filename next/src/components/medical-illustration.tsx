/** Decorative artwork only; no facility, location or service claims. */
export function MedicalIllustration({ compact = false }: { compact?: boolean }) {
  return <div className={`health-illustration${compact ? " health-illustration-compact" : ""}`} aria-hidden="true">
    <svg viewBox={compact ? "100 35 440 300" : "0 0 600 390"} fill="none" focusable="false">
      <rect width="600" height="390" rx="28" fill="currentColor" className="illustration-surface" />
      {!compact && <g fill="#d6e8e3"><rect x="42" y="56" width="112" height="78" rx="18" /><rect x="437" y="67" width="113" height="55" rx="18" /><rect x="430" y="266" width="112" height="68" rx="18" /></g>}
      <rect x="161" y="96" width="274" height="196" rx="32" fill="#0b807b" />
      <rect x="231" y="60" width="134" height="54" rx="18" fill="#10464b" />
      {!compact && <rect x="256" y="75" width="84" height="12" rx="6" fill="#8fd2c8" />}
      <path d="M278 138h40v39h39v40h-39v39h-40v-39h-39v-40h39z" fill="#fff" />
      <circle cx="462" cy="208" r="54" fill="#fff" />
      <circle cx="462" cy="208" r="34" fill="#e4f1ed" />
      <path d="M462 186a13 13 0 0 0-13 13c0 9 13 30 13 30s13-21 13-30a13 13 0 0 0-13-13Z" fill="#0b807b" />
    </svg>
    {!compact && <><span className="illustration-tag">Puskesmas <span>·</span> Klinik</span><span className="illustration-caption"><span className="illustration-plus">+</span><span><strong>Informasi fasilitas</strong><small>Lihat layanan &amp; lokasi</small></span></span></>}
  </div>;
}

export function MapIllustration() {
  return <svg className="map-illustration" viewBox="0 0 680 320" fill="none" aria-hidden="true" focusable="false">
    <rect x="14" y="12" width="650" height="294" rx="24" fill="#d8e9e4" />
    <g fill="#caddd7"><rect x="42" y="32" width="114" height="67" rx="15" /><rect x="208" y="30" width="98" height="56" rx="15" /><rect x="465" y="32" width="151" height="61" rx="15" /><rect x="59" y="188" width="124" height="89" rx="15" /><rect x="294" y="194" width="120" height="86" rx="15" /><rect x="527" y="160" width="106" height="119" rx="15" /></g>
    <g stroke="#fff" strokeWidth="17" strokeLinejoin="round"><path d="m0 144 170-58 181 42 141-37 188 33" /><path d="m34 218 164-61 162 32 145-58 175 40" /><path d="m285 0 24 78-39 92 64 150" /></g>
    {[{ x: 166, y: 75 }, { x: 548, y: 91 }, { x: 403, y: 173 }, { x: 256, y: 241 }].map(({ x, y }) => <g key={x}><circle cx={x} cy={y} r="13" fill="#0b807b" stroke="#f6fbf9" strokeWidth="3" /><path d={`M${x - 4} ${y}h8m-4-4v8`} stroke="#fff" strokeWidth="1.8" strokeLinecap="round" /></g>)}
  </svg>;
}
