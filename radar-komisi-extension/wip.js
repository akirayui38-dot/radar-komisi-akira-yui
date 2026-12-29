// Folder WIP di halaman Portofolio, dipakai dashboard ekstensi dan online.
// Tambah karya: taruh filenya di img/wip/, lalu tulis nama file dan tahapnya di sini.
// Gambar .webp ditulis tanpa akhiran. Video ditulis dengan .mp4 dan butuh sampul .jpg bernama sama.
(function () {
  'use strict';
  const WIP = [
    ['Rubah biru', [['rubah-1-lineart', 'Lineart'], ['rubah-2-warna', 'Warna dasar']]],
    ['Tanduk merah', [['tanduk-1-lineart', 'Lineart'], ['tanduk-2-warna', 'Warna dasar']]],
    ['Takhta ungu', [['takhta-1-lineart', 'Lineart'], ['takhta-2-warna', 'Warna dasar']]],
    ['Kucing stroberi', [['kucing-1-lineart', 'Lineart'], ['kucing-2-warna', 'Warna dasar'], ['kucing-3-proses.mp4', 'Video proses']]],
    ['Max', [['max-1-sketsa', 'Sketsa'], ['max-2-proses.mp4', 'Video proses']]],
    ['Tanduk berkacamata', [['kacamata-1-proses.mp4', 'Video proses']]],
    ['Tanduk pelangi', [['pelangi-1-proses.mp4', 'Video proses']]],
    ['Naga di sungai', [['naga-1-lineart', 'Lineart']]],
  ];
  const box = document.getElementById('wipBox');
  if (!box) return;
  const base = box.dataset.img;
  const isVid = (f) => f.endsWith('.mp4');
  const files = WIP.flatMap((w) => w[1]);
  const vids = files.filter((s) => isVid(s[0])).length;
  const item = (name, [f, step]) => isVid(f)
    ? `<div class="wip-item"><div class="wip-vid"><video src="${base}${f}" poster="${base}${f.replace('.mp4', '.jpg')}" muted playsinline preload="none"></video><button type="button" aria-label="Putar video ${name}">▶</button></div><span>${step}</span></div>`
    : `<a class="wip-item" href="${base}${f}.webp" target="_blank" rel="noopener"><img src="${base}${f}.webp" alt="${name}, ${step}" loading="lazy"><span>${step}</span></a>`;
  box.innerHTML = `<summary><span class="wip-ico">📁</span><b>WIP</b><small>${WIP.length} karakter, ${files.length - vids} gambar, ${vids} video</small></summary><div class="wip-list">`
    + WIP.map(([name, steps]) => `<section><h3>${name}</h3><div class="wip-row">${steps.map((s) => item(name, s)).join('')}</div></section>`).join('') + '</div>';
  // Video baru dimuat saat tombol putar ditekan. Kontrolnya muncul setelah itu.
  box.addEventListener('click', (e) => {
    const b = e.target.closest('.wip-vid button'); if (!b) return;
    const v = b.previousElementSibling; b.remove(); v.controls = true; v.play().catch(() => {});
  });
})();
