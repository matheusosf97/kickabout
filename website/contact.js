// ÚNICO lugar para configurar o contato de suporte do site.
// Troque pelos seus dados antes de publicar (firebase deploy --only hosting).
window.KICKABOUT = {
  email: 'boraappsau@gmail.com',
  owner: 'Bora Apps',
  updated: '2026-12-08',
};
document.addEventListener('DOMContentLoaded', () => {
  for (const el of document.querySelectorAll('.contact')) {
    el.textContent = window.KICKABOUT.email;
    if (el.tagName === 'A') el.href = 'mailto:' + window.KICKABOUT.email;
  }
  for (const el of document.querySelectorAll('.owner')) el.textContent = window.KICKABOUT.owner;
  for (const el of document.querySelectorAll('.updated')) el.textContent = window.KICKABOUT.updated;
});
