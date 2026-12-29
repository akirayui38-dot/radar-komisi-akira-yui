// Folder WIP di halaman Portofolio, dipakai dashboard ekstensi dan online.
// Tambah karya: taruh gambarnya di img/wip/, lalu tulis nama file dan tahapnya di sini.
(function () {
  'use strict';
  const WIP = [
    ['Rubah biru', [['rubah-1-lineart', 'Lineart'], ['rubah-2-warna', 'Warna dasar']]],
    ['Tanduk merah', [['tanduk-1-lineart', 'Lineart'], ['tanduk-2-warna', 'Warna dasar']]],
    ['Takhta ungu', [['takhta-1-lineart', 'Lineart'], ['takhta-2-warna', 'Warna dasar']]],
    ['Kucing stroberi', [['kucing-1-lineart', 'Lineart'], ['kucing-2-warna', 'Warna dasar']]],
    ['Naga di sungai', [['naga-1-lineart', 'Lineart']]],
    ['Max', [['max-1-sketsa', 'Sketsa']]],
  ];
  const box = document.getElementById('wipBox');
  if (!box) return;
  const base = box.dataset.img;
  const total = WIP.reduce((n, w) => n + w[1].length, 0);
  box.innerHTML = `<summary><span class="wip-ico">📁</span><b>WIP</b><small>${WIP.length} karakter, ${total} gambar</small></summary><div class="wip-list">`
    + WIP.map(([name, steps]) => `<section><h3>${name}</h3><div class="wip-row">`
      + steps.map(([f, step]) => `<a href="${base}${f}.webp" target="_blank" rel="noopener"><img src="${base}${f}.webp" alt="${name}, ${step}" loading="lazy"><span>${step}</span></a>`).join('')
      + '</div></section>').join('') + '</div>';
})();
