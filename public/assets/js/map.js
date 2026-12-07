'use strict';

(() => {
    const container = document.getElementById('facility-map');
    const button = document.getElementById('load-map');
    const status = document.getElementById('map-status');
    const list = document.getElementById('mapped-facilities');
    if (!container || !button || !status || !list) return;
    let map;
    let group;
    let tiles;
    const schematic = document.getElementById('map-schematic');
    const back = document.getElementById('show-schematic');
    const selected = document.getElementById('selected-facility');
    const markerIndex = new Map();
    const colors = {puskesmas: '#177348', klinik: '#225eaa', rumah_sakit: '#a55412'};
    const labels = {puskesmas: 'Puskesmas', klinik: 'Klinik', rumah_sakit: 'Rumah sakit'};
    const tileStatus = document.createElement('p');
    tileStatus.id = 'map-tile-status';
    tileStatus.setAttribute('role', 'status');
    container.after(tileStatus);

    function selectFacility(id, row = null, pan = true) {
        if (!selected) return;
        const template = document.getElementById('facility-preview-' + id);
        if (template instanceof HTMLTemplateElement) {
            selected.replaceChildren(template.content.cloneNode(true));
        } else if (row) {
            const heading = document.createElement('h2');
            heading.textContent = row.name;
            const description = document.createElement('p');
            description.textContent = (labels[row.type] || row.type) + ' · ' + row.district + '. ' + (row.address || 'Alamat belum tersedia.');
            const link = document.createElement('a');
            const destination = new URL(row.detail_url, location.origin);
            if (destination.origin !== location.origin) return;
            link.href = destination.href;
            link.className = 'button primary';
            link.textContent = 'Lihat detail & layanan →';
            selected.replaceChildren(heading, description, link);
        } else { return; }
        document.querySelectorAll('[data-select-facility]').forEach((control) => {
            const active = control.dataset.selectFacility === String(id);
            control.classList.toggle('is-selected', active);
            if (control.tagName === 'BUTTON') control.setAttribute('aria-pressed', String(active));
            else if (active) control.setAttribute('aria-current', 'true');
            else control.removeAttribute('aria-current');
        });
        document.querySelectorAll('[data-facility-id]').forEach((card) => card.classList.toggle('is-selected', card.dataset.facilityId === String(id)));
        if (pan && markerIndex.has(String(id)) && !container.hidden) {
            const marker = markerIndex.get(String(id));
            map.setView(marker.getLatLng(), 15);
            marker.openPopup();
        }
    }

    document.querySelectorAll('[data-select-facility]').forEach((control) => {
        if (control.tagName === 'BUTTON') control.hidden = false;
        control.addEventListener('click', (event) => {
            event.preventDefault();
            selectFacility(control.dataset.selectFacility);
        });
    });
    if (back && schematic) back.addEventListener('click', () => {
        container.hidden = true;
        schematic.hidden = false;
        tileStatus.hidden = true;
        back.hidden = true;
        status.textContent = 'Skema DEMO aktif. Posisi hanya ilustrasi, bukan koordinat geografis. Ubin yang telah dimuat tidak diminta ulang oleh skema.';
    });

    function addMarker(row) {
        if (!Number.isFinite(row.latitude) || !Number.isFinite(row.longitude)
            || Math.abs(row.latitude) > 90 || Math.abs(row.longitude) > 180) return;
        const title = row.is_demo && !/^DEMO\b/i.test(row.name) ? 'DEMO — ' + row.name : row.name;
        const popup = document.createElement('div');
        const heading = document.createElement('strong');
        heading.textContent = title;
        const detail = document.createElement('p');
        detail.textContent = (labels[row.type] || row.type) + ' · ' + row.district + '. ' + row.address;
        const link = document.createElement('a');
        const destination = new URL(row.detail_url, location.origin);
        if (destination.origin !== location.origin) return;
        link.href = destination.href;
        link.textContent = 'Detail fasilitas & layanan →';
        popup.append(heading, detail, link);
        const marker = L.circleMarker([row.latitude, row.longitude], {
            radius: row.is_demo ? 12 : 10, color: colors[row.type] || '#37483a',
            weight: 3, fillOpacity: 0.7, dashArray: row.is_demo ? '4 3' : null,
        }).addTo(group).bindPopup(popup).bindTooltip(title);
        markerIndex.set(String(row.id), marker);
        marker.on('popupopen', () => selectFacility(row.id, row, false));
        const shape = marker.getElement();
        if (shape) {
            shape.setAttribute('tabindex', '0');
            shape.setAttribute('role', 'button');
            shape.setAttribute('aria-label', title + '. Buka informasi fasilitas.');
            shape.addEventListener('keydown', (event) => {
                if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); marker.openPopup(); }
            });
        }
        const item = document.createElement('li');
        const itemLink = link.cloneNode(true);
        itemLink.textContent = title + ' · ' + (labels[row.type] || row.type) + ' · ' + row.district;
        const show = document.createElement('button');
        show.type = 'button';
        show.textContent = 'Tampilkan di peta';
        show.setAttribute('aria-label', 'Tampilkan ' + title + ' di peta');
        show.addEventListener('click', () => { container.hidden = false; if (schematic) schematic.hidden = true; if (back) back.hidden = false; tileStatus.hidden = false; map.invalidateSize(); selectFacility(row.id, row); container.focus(); });
        item.append(itemLink, show);
        list.append(item);
    }

    button.addEventListener('click', async () => {
        if (!window.L) { status.textContent = 'Pustaka peta lokal gagal dimuat. Gunakan direktori fasilitas.'; return; }
        button.disabled = true;
        container.setAttribute('aria-busy', 'true');
        container.hidden = false;
        if (schematic) schematic.hidden = true;
        if (back) back.hidden = false;
        tileStatus.hidden = false;
        tileStatus.textContent = '';
        status.textContent = 'Memuat data fasilitas…';
        if (!map) {
            // Titik tengah konteks wilayah, BUKAN koordinat suatu fasilitas.
            map = L.map(container, {scrollWheelZoom: false}).setView([-7.45, 112.70], 11);
            tiles = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
                maxZoom: 19,
                attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
            }).on('tileerror', () => { tileStatus.textContent = 'Sebagian ubin peta tidak dapat dimuat. Gunakan daftar fasilitas atau kembali ke skema DEMO. Tombol muat ulang mencoba ubin kembali.'; }).addTo(map);
            group = L.featureGroup().addTo(map);
        } else { map.invalidateSize(); tiles.redraw(); }
        const abort = new AbortController();
        const timeout = setTimeout(() => abort.abort(), 15000);
        try {
            const response = await fetch(container.dataset.endpoint, {headers: {Accept: 'application/json'}, signal: abort.signal});
            const data = await response.json();
            if (!response.ok || !Array.isArray(data.markers)) throw new Error('Data peta tidak tersedia');
            group.clearLayers();
            markerIndex.clear();
            list.replaceChildren();
            data.markers.forEach(addMarker);
            if (group.getLayers().length) {
                map.fitBounds(group.getBounds(), {padding: [35, 35], maxZoom: 15});
                status.textContent = group.getLayers().length + ' fasilitas dengan sumber koordinat ditampilkan.'
                    + (data.total > data.limit ? ' Hasil dibatasi ' + data.limit + ' marker; persempit filter.' : '');
            } else {
                status.textContent = 'Belum ada fasilitas sesuai filter dengan koordinat yang memiliki bukti pemeriksaan. Tidak ada marker buatan.';
                const empty = document.createElement('li');
                empty.textContent = 'Tidak ada fasilitas yang memenuhi syarat marker. Lihat direktori untuk fasilitas tanpa koordinat.';
                list.append(empty);
            }
            button.textContent = 'Muat ulang data peta';
        } catch (error) {
            status.textContent = 'Data peta gagal dimuat. Periksa koneksi, coba lagi, atau gunakan direktori fasilitas.'
                + (group.getLayers().length ? ' Data yang masih tampil mungkin belum terbaru.' : '');
            button.textContent = 'Coba muat data lagi';
        } finally {
            clearTimeout(timeout);
            button.disabled = false;
            container.removeAttribute('aria-busy');
        }
    });
})();
