"use client";

import { useEffect, useRef, useState } from "react";
import type { Map as LeafletMap, Marker as LeafletMarker } from "leaflet";
import Link from "next/link";
import { mapTypes, type FacilityMarker } from "@/domain/map";

export function FacilityMap({ markers }: { markers: FacilityMarker[] }) {
  const element = useRef<HTMLDivElement>(null);
  const map = useRef<LeafletMap | null>(null);
  const pins = useRef(new Map<string, LeafletMarker>());
  const [failed, setFailed] = useState(false);
  const [ready, setReady] = useState(false);
  const [activeId, setActiveId] = useState<string | null>(null);
  function showAll() {
    map.current?.closePopup(); setActiveId(null);
    if (markers.length) map.current?.fitBounds(markers.map(marker => [marker.latitude, marker.longitude] as [number, number]), { padding: [52, 52], maxZoom: 15, animate: false });
  }
  function showPin(marker: FacilityMarker) {
    setActiveId(marker.id);
    // A card can be activated before Leaflet's debounced window-resize handler.
    // Synchronize its viewport before panning/opening a popup on narrow screens.
    map.current?.invalidateSize({ animate: false, pan: false });
    map.current?.closePopup();
    map.current?.setView([marker.latitude, marker.longitude], 16, { animate: !window.matchMedia("(prefers-reduced-motion: reduce)").matches });
    pins.current.get(marker.id)?.openPopup();
  }
  useEffect(() => {
    if (!element.current) return;
    let cancelled = false;
    setFailed(false);
    import("leaflet").then(L => {
      if (cancelled || !element.current) return;
      const instance = L.map(element.current).setView([-7.45, 112.7], 11);
      // Regional viewport only, not a facility position or claim of nearest service.
      map.current = instance;
      instance.on("resize", () => {
        for (const pin of pins.current.values()) if (pin.isPopupOpen()) pin.getPopup()?.update();
      });
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' }).addTo(instance);
      for (const marker of markers) {
        const node = document.createElement("div");
        const name = document.createElement("strong"), address = document.createElement("p"), link = document.createElement("a");
        name.textContent = marker.name; address.textContent = `${mapTypes[marker.type].label} · ${marker.address}`;
        link.textContent = "Lihat informasi fasilitas →";
        link.href = `/fasilitas/detail?id=${encodeURIComponent(marker.id)}`;
        node.append(name, address, link);
        // Only fixed type symbols enter icon markup; facility text uses textContent.
        const icon = L.divIcon({ className: `facility-map-pin map-type-${marker.type}`, iconSize: [36, 46], iconAnchor: [18, 44], popupAnchor: [0, -40],
          html: `<span class="map-pin-pulse" aria-hidden="true"></span><span class="map-pin-pulse" aria-hidden="true"></span><svg viewBox="0 0 36 46" width="36" height="46" aria-hidden="true"><path d="M18 1C8.6 1 1 8.6 1 18c0 12 17 27 17 27s17-15 17-27C35 8.6 27.4 1 18 1Z" fill="currentColor" stroke="white" stroke-width="2"/><text x="18" y="23" text-anchor="middle" fill="white" font-family="Arial,sans-serif" font-weight="700" font-size="13">${mapTypes[marker.type].symbol}</text></svg>` });
        const pin = L.marker([marker.latitude, marker.longitude], { icon, title: marker.name, alt: marker.name, keyboard: true }).bindPopup(node, { maxWidth: 280, autoPanPadding: [12, 12], keepInView: true }).addTo(instance);
        pins.current.set(marker.id, pin);
      }
      if (markers.length) instance.fitBounds(markers.map(marker => [marker.latitude, marker.longitude] as [number, number]), { padding: [52, 52], maxZoom: 15, animate: false });
      setReady(true);
    }).catch(() => { if (!cancelled) setFailed(true); });
    return () => { cancelled = true; map.current?.remove(); map.current = null; pins.current.clear(); setReady(false); };
  }, [markers]);
  return <section className="info-card facility-map-section"><h2>Lokasi rumah sakit, klinik &amp; puskesmas</h2>
    <p>{markers.length ? `${markers.length} lokasi tersedia. Klik pin untuk melihat nama, alamat, dan informasi fasilitas.` : "Belum ada koordinat lokasi yang diperiksa. Fasilitas tanpa koordinat tidak diberi pin."}</p>
    <ul className="map-legend" aria-label="Legenda jenis fasilitas">{Object.entries(mapTypes).map(([type, item]) => <li key={type}><span className={`map-type-label map-type-${type}`} aria-hidden="true">{item.symbol}</span>{item.label}</li>)}</ul>
    <div className="migration-map" ref={element} aria-label="Peta lokasi fasilitas kesehatan Sidoarjo" aria-describedby="map-privacy" />
    {!ready && !failed && <p role="status">Menyiapkan peta…</p>}
    <noscript><p>Aktifkan JavaScript untuk melihat peta. Alamat dan sumber lokasi tetap tersedia di bawah.</p></noscript>
    <div className="actions">{markers.length > 0 && <button type="button" className="button primary" onClick={showAll} disabled={!ready}>Lihat semua lokasi</button>}</div>
    {failed && <p role="status">Peta tidak dapat dimuat. Informasi fasilitas tetap tersedia melalui direktori.</p>}
    <p id="map-privacy" className="small-note">Peta dimuat otomatis dari OpenStreetMap, yang menerima alamat IP dan permintaan ubin peta.</p>
    {markers.length > 0 && <div className="map-location-list">{markers.map(marker => <article className="map-location-card" key={marker.id} data-active={activeId === marker.id}><span className={`map-type-label map-type-${marker.type}`} aria-hidden="true">{mapTypes[marker.type].symbol}</span><div><span className="eyebrow">{mapTypes[marker.type].label} · {marker.district}</span><h3><Link href={`/fasilitas/detail?id=${marker.id}`}>{marker.name}</Link></h3><p>{marker.address}</p><p className="small-note"><a href={marker.sourceUrl} target="_blank" rel="noopener noreferrer">Sumber lokasi ↗</a> · Diperiksa {new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeZone: "Asia/Jakarta" }).format(new Date(marker.checkedAt))}</p><button type="button" className="button secondary" onClick={() => showPin(marker)} disabled={!ready}>Lihat pin {marker.name}</button></div></article>)}</div>}
  </section>;
}
