'use strict';

// Navigasi tetap terlihat tanpa JavaScript; kedua menu memakai perilaku yang sama.
document.querySelectorAll('.nav-toggle, .dashboard-nav-toggle').forEach((toggle) => {
    const navigation = document.getElementById(toggle.getAttribute('aria-controls'));
    if (!navigation) return;
    if (toggle.classList.contains('nav-toggle')) document.documentElement.classList.add('js-enabled');
    else toggle.closest('.dashboard-sidebar').classList.add('nav-ready');
    toggle.addEventListener('click', () => {
        const expanded = toggle.getAttribute('aria-expanded') === 'true';
        toggle.setAttribute('aria-expanded', String(!expanded));
        navigation.classList.toggle('is-open', !expanded);
    });
    document.addEventListener('keydown', (event) => {
        if (event.key === 'Escape' && toggle.getAttribute('aria-expanded') === 'true') {
            toggle.setAttribute('aria-expanded', 'false');
            navigation.classList.remove('is-open');
            toggle.focus();
        }
    });
});

// Ringkasan error dapat dicapai pembaca layar dan keyboard setelah submit gagal.
const errorSummary = document.querySelector('#form-errors');
if (errorSummary) errorSummary.focus();

document.querySelectorAll('.password-toggle').forEach((button) => {
    const input = document.getElementById(button.getAttribute('aria-controls'));
    if (!input) return;
    button.hidden = false;
    button.addEventListener('click', () => {
        const show = input.type === 'password';
        input.type = show ? 'text' : 'password';
        button.setAttribute('aria-pressed', String(show));
        button.textContent = show ? 'Sembunyikan' : 'Tampilkan';
    });
});
