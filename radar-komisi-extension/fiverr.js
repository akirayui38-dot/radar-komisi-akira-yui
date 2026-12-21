// Halaman Radar SEO Fiverr. Data diubah lewat background (fiverr-bg.js) supaya tidak bentrok.
(function () {
  'use strict';
  const $ = (s) => document.querySelector(s);
  const send = (m) => chrome.runtime.sendMessage(m);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const F = FiverrCore;
  const key = (q) => F.norm(q);
  const ago = (ms) => {
    if (!ms) return 'belum pernah';
    const m = Math.floor((Date.now() - ms) / 60000);
    if (m < 1) return 'baru saja';
    if (m < 60) return `${m} menit lalu`;
    if (m < 1440) return `${Math.floor(m / 60)} jam lalu`;
    return `${Math.floor(m / 1440)} hari lalu`;
  };
  const pct = (x) => Math.round((x || 0) * 100) + '%';
  function toast(msg) { const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg; document.body.appendChild(t); setTimeout(() => t.remove(), 2600); }

  let v = null;
  let open = null;
  let svc = 'all';

  const services = () => {
    const list = F.SERVICES.slice();
    if (v.keywords.some((k) => k.svc === 'lain')) list.push(F.OTHER);
    return list;
  };
  // Jasa ikut gig yang dipasangkan; tanpa gig ditebak dari kata kuncinya.
  const svcFor = (q, gig) => (F.SERVICES.find((s) => gig && s.gig === gig) || {}).key || F.serviceOf(q);
  const inSvc = (k) => svc === 'all' || k.svc === svc;
  const bestRank = (s) => s && (s.target ? (s.rank ? s.rank : null) : s.best && s.best.rank);
  // Tiga keadaan titik di peta peluang (warna seri 1 sampai 3 yang aman untuk buta warna).
  const STATUS = {
    p1: { name: 'Gig kamu di halaman 1', cls: 's1' },
    gig: { name: 'Punya gig, belum di halaman 1', cls: 's2' },
    riset: { name: 'Belum dipasangkan ke gig', cls: 's3' },
  };
  const statusOf = (k, s) => (!k.gig ? 'riset' : (bestRank(s) || 999) <= 48 ? 'p1' : 'gig');

  /* ---------- pilihan jasa ---------- */
  function paintFilter() {
    const chip = (key, label, n) => `<button class="fchip ${svc === key ? 'on' : ''}" data-svc="${key}">${label}<span>${n}</span></button>`;
    $('#svcFilter').innerHTML = chip('all', 'Semua jasa', v.keywords.length) +
      services().map((s) => chip(s.key, `${s.icon} ${esc(s.name)}`, v.keywords.filter((k) => k.svc === s.key).length)).join('');
    $('#svcFilter').querySelectorAll('[data-svc]').forEach((b) => b.addEventListener('click', () => setSvc(b.dataset.svc)));
  }
  function setSvc(key) { svc = key; open = null; if (key !== 'all' && F.service(key).gig) seoSvc = key; paintFilter(); paintCards(); paintSeo(); paintOpp(); paintMap(); paintDetail(); }

  /* ---------- kartu per jasa ---------- */
  function serviceSummary(s) {
    const ks = v.keywords.filter((k) => k.svc === s.key && k.on);
    const rows = ks.map((k) => ({ k, s: latest(k.q) })).filter((x) => x.s);
    const dem = rows.map((x) => x.s.stats.demand);
    const comp = rows.map((x) => x.s.stats.competition);
    const ranked = rows.map((x) => ({ q: x.k.q, r: bestRank(x.s) })).filter((x) => x.r).sort((a, b) => a.r - b.r);
    const audits = rows.map((x) => auditFor(x.k, x.s)).filter(Boolean);
    const best = rows.slice().sort((a, b) => F.opportunity(b.s.stats) - F.opportunity(a.s.stats))[0];
    const hasGig = !!(s.gig || ks.some((k) => k.gig));
    const out = {
      total: ks.length, checked: rows.length, hasGig,
      demand: dem.length ? Math.max(...dem) : null,
      comp: comp.length ? Math.round(F.median(comp)) : null,
      top: ranked[0] || null,
      onP1: ranked.filter((x) => x.r <= 48).length,
      seo: audits.length ? Math.round(audits.reduce((a, b) => a + b.score, 0) / audits.length) : null,
      best: best ? { q: best.k.q, opp: F.opportunity(best.s.stats), label: best.s.stats.demandLabel } : null,
    };
    const dl = out.demand == null ? null : out.demand >= 60 ? 'Ramai' : out.demand >= 35 ? 'Sedang' : 'Sepi';
    out.demandLabel = dl;
    if (!rows.length) out.verdict = `Menunggu giliran dicek (${ks.length} kata kunci).`;
    else if (!hasGig) out.verdict = 'Pasangkan kata kunci ini ke salah satu gig (klik barisnya di tabel) supaya posisinya diukur.';
    else if (!out.onP1) out.verdict = `Gig belum muncul di halaman 1. Pakai "${out.best.q}" di judul dan tag.`;
    else if (out.seo != null && out.seo < 60) out.verdict = 'Sudah muncul, tapi SEO gig masih bisa dirapikan.';
    else out.verdict = 'Sudah bagus. Jaga ulasan dan kecepatan membalas.';
    out.tone = !rows.length ? 'wait' : !hasGig ? (dl === 'Ramai' ? 'hot' : 'muted') : !out.onP1 ? 'bad' : out.seo != null && out.seo < 60 ? 'mid' : 'good';
    return out;
  }
  function meter(val, label) {
    if (val == null) return `<div class="meter"><span>${label}</span><i><b style="width:0"></b></i><em>–</em></div>`;
    return `<div class="meter"><span>${label}</span><i><b style="width:${val}%"></b></i><em>${val}</em></div>`;
  }
  function paintCards() {
    $('#svcCards').innerHTML = services().map((s) => {
      const x = serviceSummary(s);
      return `<button class="panel svc ${svc === s.key ? 'on' : ''} t-${x.tone}" data-svc="${s.key}">
        <div class="svc-head"><span class="svc-ico">${s.icon}</span><b>${esc(s.name)}</b><span class="badge ${x.hasGig ? 'g' : 'r'}">${x.hasGig ? 'Gig aktif' : 'Tanpa gig'}</span></div>
        ${s.gig ? `<a class="svc-gig" href="https://www.fiverr.com/${esc(v.cfg.me)}/${esc(s.gig)}" target="_blank" title="Buka gig di Fiverr">${esc(gigName(s.gig))} ↗</a>` : '<span class="svc-gig">Kata kunci tambahan yang belum dipasangkan ke gig</span>'}
        <div class="svc-main">
          <div><small>Ramai?</small><strong>${x.demandLabel ? `<span class="tag ${x.demandLabel}">${x.demandLabel}</span>` : '–'}</strong></div>
          <div><small>Posisi terbaik</small><strong>${x.top ? '#' + x.top.r : x.hasGig && x.checked ? 'tidak ada' : '–'}</strong>${x.top ? `<em>${esc(x.top.q)}</em>` : ''}</div>
          <div><small>Halaman 1</small><strong>${x.hasGig ? `${x.onP1}/${x.checked}` : '–'}</strong><em>kata kunci</em></div>
        </div>
        ${meter(x.demand, 'Ramai')}${meter(x.comp, 'Persaingan')}${x.hasGig ? meter(x.seo, 'SEO gig') : ''}
        <p class="svc-verdict">${esc(x.verdict)}</p>
        <div class="svc-foot"><span>${x.best ? `Kata terbaik: <b>${esc(x.best.q)}</b>` : ''}</span><span>${x.checked}/${x.total} dicek</span></div>
      </button>`;
    }).join('');
    $('#svcCards').querySelectorAll('[data-svc]').forEach((b) => b.addEventListener('click', () => setSvc(svc === b.dataset.svc ? 'all' : b.dataset.svc)));
  }

  /* ---------- peta peluang: ramai (atas) lawan persaingan (kanan) ---------- */
  function paintOpp() {
    const pts = v.keywords.filter((k) => k.on && inSvc(k)).map((k) => ({ k, s: latest(k.q) })).filter((x) => x.s)
      .map((x) => ({ q: x.k.q, svc: F.service(x.k.svc), st: x.s.stats, r: bestRank(x.s), status: statusOf(x.k, x.s), opp: F.opportunity(x.s.stats) }));
    $('#oppLegend').innerHTML = Object.entries(STATUS).filter(([key]) => key !== 'riset' || pts.some((p) => p.status === 'riset')).map(([key, s]) => `<span class="lg"><i class="${s.cls}"></i>${s.name} <b>${pts.filter((p) => p.status === key).length}</b></span>`).join('');
    const ranked = pts.slice().sort((a, b) => b.opp - a.opp);
    $('#oppTop').innerHTML = ranked.slice(0, 8).map((p) => `<li data-q="${esc(p.q)}"><b>${esc(p.q)}</b><small>${p.svc.icon} ${esc(p.svc.name)} · peluang ${p.opp} · ${p.r ? 'posisi #' + p.r : p.status === 'riset' ? 'belum dipasangkan ke gig' : 'gig belum muncul'}</small></li>`).join('') || '<li class="note">Belum ada kata kunci yang dicek.</li>';
    $('#oppTop').querySelectorAll('[data-q]').forEach((li) => li.addEventListener('click', () => focusKeyword(li.dataset.q)));

    const W = 900, H = 420, L = 44, R = 16, T = 16, B = 40;
    const x = (c) => L + (c / 100) * (W - L - R);
    const y = (d) => T + (1 - d / 100) * (H - T - B);
    if (!pts.length) { $('#oppChart').innerHTML = '<p class="note opp-empty">Peta muncul setelah kata kunci pertama dicek.</p>'; return; }
    // Label langsung hanya untuk 5 peluang teratas, dan dilewati kalau menabrak label lain.
    const placed = [];
    const labels = [];
    ranked.slice(0, 5).forEach((p) => {
      const w = p.q.length * 6.6 + 4;
      const right = p.st.competition <= 78;
      let lx = right ? x(p.st.competition) + 10 : x(p.st.competition) - 10 - w;
      let ly = y(p.st.demand) - 8;
      const hits = (bx, by) => placed.some((b) => bx < b.x + b.w && bx + w > b.x && Math.abs(by - b.y) < 14);
      if (hits(lx, ly)) ly = y(p.st.demand) + 18;
      if (hits(lx, ly)) return;
      placed.push({ x: lx, y: ly, w });
      labels.push(`<text x="${lx.toFixed(1)}" y="${ly.toFixed(1)}" class="dl">${esc(p.q)}</text>`);
    });
    const grid = [0, 25, 50, 75, 100];
    const svg = `<svg viewBox="0 0 ${W} ${H}" class="opp" role="img" aria-label="Peta peluang kata kunci">
      <rect x="${x(0)}" y="${y(100)}" width="${x(50) - x(0)}" height="${y(50) - y(100)}" class="q-best"/>
      ${grid.map((g) => `<line x1="${x(g)}" x2="${x(g)}" y1="${y(0)}" y2="${y(100)}" class="gl"/><line x1="${x(0)}" x2="${x(100)}" y1="${y(g)}" y2="${y(g)}" class="gl"/>`).join('')}
      <line x1="${x(50)}" x2="${x(50)}" y1="${y(0)}" y2="${y(100)}" class="mid"/><line x1="${x(0)}" x2="${x(100)}" y1="${y(50)}" y2="${y(50)}" class="mid"/>
      <text x="${x(2)}" y="${y(96)}" class="ql">Kejar dulu</text><text x="${x(98)}" y="${y(96)}" class="ql end">Ramai tapi ketat</text>
      <text x="${x(2)}" y="${y(3)}" class="ql">Ceruk sepi</text><text x="${x(98)}" y="${y(3)}" class="ql end">Hindari</text>
      ${grid.map((g) => `<text x="${x(g)}" y="${H - B + 16}" class="ax mid-t">${g}</text><text x="${L - 8}" y="${y(g) + 4}" class="ax end">${g}</text>`).join('')}
      <text x="${(L + W - R) / 2}" y="${H - 4}" class="ax-t mid-t">Persaingan →</text>
      <text transform="translate(12 ${(T + H - B) / 2}) rotate(-90)" class="ax-t mid-t">Ramai →</text>
      ${pts.map((p, i) => `<g class="pt" data-i="${i}"><circle cx="${x(p.st.competition)}" cy="${y(p.st.demand)}" r="13" class="hit"/><circle cx="${x(p.st.competition)}" cy="${y(p.st.demand)}" r="6" class="dot ${STATUS[p.status].cls}"/></g>`).join('')}
      ${labels.join('')}
    </svg><div class="tip" id="oppTip" hidden></div>`;
    $('#oppChart').innerHTML = svg;
    const tip = $('#oppTip');
    $('#oppChart').querySelectorAll('.pt').forEach((g) => {
      const p = pts[+g.dataset.i];
      g.addEventListener('mouseenter', () => {
        tip.innerHTML = `<b>${esc(p.q)}</b><span>${p.svc.icon} ${esc(p.svc.name)}</span><span>Ramai ${p.st.demand} (${p.st.demandLabel}) · Persaingan ${p.st.competition} (${p.st.compLabel})</span><span>${p.st.total.toLocaleString('id-ID')} gig · ${p.r ? 'gigmu #' + p.r : STATUS[p.status].name}</span><span>Peluang ${p.opp}/100</span>`;
        tip.hidden = false;
        const box = $('#oppChart').getBoundingClientRect(); const c = g.querySelector('.dot').getBoundingClientRect();
        const left = c.left - box.left + 14; tip.style.left = Math.min(left, box.width - 240) + 'px'; tip.style.top = Math.max(0, c.top - box.top - 10) + 'px';
      });
      g.addEventListener('mouseleave', () => { tip.hidden = true; });
      g.addEventListener('click', () => focusKeyword(p.q));
    });
  }
  /* ---------- saran judul, tag, dan deskripsi per gig ---------- */
  let seoSvc = null;
  function paintSeo() {
    const list = F.SERVICES.filter((s) => s.gig);
    if (!seoSvc || !list.some((s) => s.key === seoSvc)) seoSvc = (list.find((s) => s.key === svc) || list[0]).key;
    $('#seoTabs').innerHTML = list.map((s) => `<button class="fchip ${s.key === seoSvc ? 'on' : ''}" data-seo="${s.key}">${s.icon} ${esc(s.name)}</button>`).join('');
    $('#seoTabs').querySelectorAll('[data-seo]').forEach((b) => b.addEventListener('click', () => { seoSvc = b.dataset.seo; paintSeo(); }));
    const s = F.service(seoSvc);
    const gig = v.gigs[s.gig] || {};
    const rows = v.keywords.filter((k) => k.gig === s.gig).map((k) => ({ k, s: latest(k.q) })).filter((x) => x.s)
      .map((x) => ({ q: x.k.q, stats: x.s.stats, top: x.s.top }));
    const r = F.suggestSeo(s.key, gig, rows, v.keywords.filter((k) => k.gig === s.gig).map((k) => k.q));
    const why = rows.slice().sort((a, b) => b.stats.demand - a.stats.demand).slice(0, 5)
      .map((x) => `<li><b>${esc(x.q)}</b> <span class="tag ${x.stats.demandLabel}">${x.stats.demandLabel}</span> <small>${x.stats.total.toLocaleString('id-ID')} gig · persaingan ${x.stats.compLabel.toLowerCase()} · peluang ${F.opportunity(x.stats)}</small></li>`).join('');
    const copyBtn = (text) => `<button class="btn sm" data-copy="${esc(text)}">Salin</button>`;
    $('#seoBody').innerHTML = `
      ${r.basedOn ? '' : '<p class="warnline">Belum ada kata kunci gig ini yang dicek, jadi saran di bawah masih dari daftar kata kunci bawaan. Tekan ⟳ di tabel posisi untuk mengecek sekarang.</p>'}
      <div class="fv-cols">
        <div>
          <h4>Judul sekarang</h4>
          <p class="cur">I will ${esc(gig.title || F.slugTitle(s.gig))} <small>(${('I will ' + (gig.title || '')).length}/80)</small></p>
          <h4>Saran judul</h4>
          <ol class="sug">${r.titles.map((t) => `<li><span>I will ${esc(t)}</span><small>${('I will ' + t).length}/80</small>${copyBtn('I will ' + t)}</li>`).join('')}</ol>
          <h4>Saran 5 tag</h4>
          <div class="tagrow">${r.tags.map((t) => `<span class="chip-tag ${(gig.tags || []).some((x) => F.squash(x) === F.squash(t)) ? 'have' : ''}">${esc(t)}</span>`).join('')} ${copyBtn(r.tags.join(', '))}</div>
          <p class="note">Tag bergaris hijau sudah kamu pakai. Tag sekarang: ${(gig.tags || []).length ? esc(gig.tags.join(', ')) : 'belum terbaca'}.</p>
          <h4>Kalimat pembuka deskripsi</h4>
          <div class="opener"><p>${esc(r.opener)}</p>${copyBtn(r.opener)}</div>
        </div>
        <div>
          <h4>Yang perlu dibenahi</h4>
          ${r.notes.length ? `<ul class="todo">${r.notes.map((n) => `<li>${esc(n)}</li>`).join('')}</ul>` : '<p class="note">Tidak ada catatan besar. Judul dan tag sudah memuat kata yang ramai.</p>'}
          <h4>Dasar saran (kata paling ramai)</h4>
          ${why ? `<ul class="why">${why}</ul>` : '<p class="note">Muncul setelah kata kunci gig ini dicek.</p>'}
          <p class="note">Ganti judul satu kali lalu tunggu beberapa hari sebelum menilai hasilnya di kolom Riwayat. Mengganti judul terlalu sering bisa membuat posisi turun-naik.</p>
        </div>
      </div>`;
    $('#seoBody').querySelectorAll('[data-copy]').forEach((b) => b.addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(b.dataset.copy); toast('Disalin'); } catch (e) { toast('Gagal menyalin, pilih teksnya lalu salin manual'); }
    }));
  }

  function focusKeyword(q) {
    open = key(q); paintMap(); paintDetail();
    $('#detail').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  const gigName = (slug) => {
    if (!slug) return 'Riset saja';
    const g = v.gigs[slug];
    const t = (g && g.title) || F.slugTitle(slug);
    return t.length > 42 ? t.slice(0, 40) + '…' : t;
  };
  const latest = (q) => (v.snaps[key(q)] || [])[0] || null;
  function auditFor(k, s) {
    if (!k.gig || !s) return null;
    const gig = v.gigs[k.gig] || { title: F.slugTitle(k.gig), tags: [], desc: '' };
    const mySub = gig.sub || (s.best && s.best.slug === k.gig ? s.best.sub : null);
    return F.audit(gig, k.q, s.top || [], mySub, s.stats && s.stats.mainSub);
  }

  /* ---------- grafik kecil posisi dari waktu ke waktu ---------- */
  function spark(list) {
    const pts = list.slice(0, 14).reverse();
    if (pts.length < 2) return '<span class="note">perlu 2 kali cek</span>';
    const W = 120, H = 34, P = 5;
    const maxR = Math.max(48, ...pts.map((p) => (p.rank || 0)), v.cfg.maxPages * 48);
    const x = (i) => P + (i * (W - 2 * P)) / (pts.length - 1);
    const y = (r) => P + ((r - 1) / (maxR - 1)) * (H - 2 * P);
    let d = ''; let pen = false;
    pts.forEach((p, i) => { if (p.rank) { d += (pen ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(p.rank).toFixed(1); pen = true; } else pen = false; });
    const dots = pts.map((p, i) => {
      const when = new Date(p.at).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' });
      return p.rank
        ? `<circle cx="${x(i)}" cy="${y(p.rank)}" r="4" class="sp-dot"><title>${when}: posisi ${p.rank}</title></circle>`
        : `<circle cx="${x(i)}" cy="${H - P}" r="3" class="sp-miss"><title>${when}: tidak muncul</title></circle>`;
    }).join('');
    return `<svg class="spark" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Riwayat posisi"><line x1="${P}" x2="${W - P}" y1="${y(48)}" y2="${y(48)}" class="sp-p1"/><path d="${d}" class="sp-line"/>${dots}</svg>`;
  }

  /* ---------- ringkasan ---------- */
  function paintSummary() {
    const ks = v.keywords.filter((k) => k.on);
    const snaps = ks.map((k) => ({ k, s: latest(k.q) })).filter((x) => x.s);
    const onP1 = snaps.filter((x) => x.s.best && x.s.best.rank <= 48).length;
    const ranks = snaps.map((x) => x.s.best && x.s.best.rank).filter(Boolean);
    const chance = snaps.filter((x) => x.s.stats.demandLabel !== 'Sepi' && !(x.s.best && x.s.best.rank <= 48)).length;
    const audits = snaps.map((x) => auditFor(x.k, x.s)).filter(Boolean);
    const okSeo = audits.filter((a) => a.score >= 80).length;
    const tile = (n, t, s) => `<div class="panel tile"><b>${n}</b><span>${t}</span><small>${s}</small></div>`;
    $('#summary').innerHTML =
      tile(`${snaps.length}/${ks.length}`, 'kata kunci sudah dicek', ks.length - snaps.length ? `${ks.length - snaps.length} menunggu giliran` : 'semua sudah punya data') +
      tile(onP1, 'muncul di halaman 1', 'dari kata kunci yang sudah dicek') +
      tile(ranks.length ? Math.round(F.median(ranks)) : '–', 'posisi tengah', 'median posisi gig terbaikmu') +
      tile(chance, 'peluang belum tergarap', 'kata ramai/sedang tapi gigmu belum di halaman 1') +
      tile(audits.length ? `${okSeo}/${audits.length}` : '–', 'pasangan gig & kata kunci sesuai SEO', 'skor audit 80 ke atas');
  }

  /* ---------- tabel peta posisi ---------- */
  function paintMap() {
    const row = (k, i) => {
      const list = v.snaps[key(k.q)] || [];
      const s = list[0];
      const prev = list[1];
      let pos = '<span class="note">belum dicek</span>'; let move = '';
      if (s) {
        const r = s.target ? (s.rank ? { rank: s.rank } : null) : s.best;
        const lab = F.rankLabel(r, s.pages);
        pos = r ? `<b class="rk ${lab.tone}">#${r.rank}</b><small>${esc(lab.text)}</small>` : `<b class="rk bad">–</b><small>${esc(lab.text)}</small>`;
        if (!s.rank && s.target && s.best) pos += `<small>gig lain kamu di #${s.best.rank}</small>`;
        const now = s.target ? s.rank : s.best && s.best.rank;
        const was = prev && (prev.target ? prev.rank : prev.best && prev.best.rank);
        if (now && was && now !== was) move = now < was ? `<span class="up">▲ ${was - now}</span>` : `<span class="down">▼ ${now - was}</span>`;
        else if (now && prev && !was) move = '<span class="up">baru muncul</span>';
      }
      const st = s && s.stats;
      const a = auditFor(k, s);
      return `<tr data-i="${i}" class="${open === key(k.q) ? 'sel' : ''} ${k.on ? '' : 'off'}">
        <td><b>${esc(k.q)}</b><small>${s ? ago(s.at) + (s.source === 'manual' ? ' · dari pencarianmu' : '') : ''}</small></td>
        <td>${esc(gigName(k.gig))}</td>
        <td class="pos">${pos} ${move}</td>
        <td>${spark(list)}</td>
        <td>${st ? `<span class="tag ${st.demandLabel}">${st.demandLabel}</span><small>${st.total.toLocaleString('id-ID')} gig${st.isHead ? ' · populer' : ''}</small>` : ''}</td>
        <td>${st ? `<span class="tag c-${st.compLabel}">${st.compLabel}</span><small>${pct(st.smallShare)} gig kecil di hal. 1</small>` : ''}</td>
        <td>${a ? `<span class="tag s${a.score >= 80 ? 'ok' : a.score >= 50 ? 'mid' : 'bad'}">${a.score}</span><small>${esc(a.label)}</small>` : k.gig ? '' : '<small>tanpa gig</small>'}</td>
        <td class="act"><button class="btn sm" data-run="${i}" title="Cek sekarang">⟳</button><button class="btn sm" data-tog="${i}" title="${k.on ? 'Jeda' : 'Aktifkan'} kata kunci ini">${k.on ? '⏸' : '▶'}</button><button class="btn sm" data-del="${i}" title="Hapus">✕</button></td>
      </tr>`;
    };
    const rows = services().filter((s) => svc === 'all' || s.key === svc).map((s) => {
      const items = v.keywords.map((k, i) => [k, i]).filter(([k]) => k.svc === s.key);
      if (!items.length) return '';
      return `<tr class="grp"><td colspan="8">${s.icon} ${esc(s.name)} <small>${items.length} kata kunci${s.gig ? '' : ' · belum dipasangkan ke gig'}</small></td></tr>` + items.map(([k, i]) => row(k, i)).join('');
    }).join('');
    $('#map').innerHTML = `<thead><tr><th>Kata kunci</th><th>Gig diukur</th><th>Posisi</th><th>Riwayat</th><th>Ramai?</th><th>Persaingan</th><th>SEO gig</th><th></th></tr></thead><tbody>${rows}</tbody>`;
    $('#map').querySelectorAll('tr[data-i]').forEach((tr) => tr.addEventListener('click', (e) => {
      if (e.target.closest('button')) return;
      const q = key(v.keywords[+tr.dataset.i].q);
      open = open === q ? null : q; paintMap(); paintDetail();
      if (open) $('#detail').scrollIntoView({ behavior: 'smooth', block: 'start' });
    }));
    $('#map').querySelectorAll('[data-run]').forEach((b) => b.addEventListener('click', () => runOne(v.keywords[+b.dataset.run].q)));
    $('#map').querySelectorAll('[data-tog]').forEach((b) => b.addEventListener('click', () => { const k = v.keywords[+b.dataset.tog]; k.on = !k.on; saveKeywords(); }));
    $('#map').querySelectorAll('[data-del]').forEach((b) => b.addEventListener('click', () => {
      const k = v.keywords[+b.dataset.del];
      if (!confirm(`Hapus kata kunci "${k.q}" beserta riwayat posisinya?`)) return;
      v.keywords.splice(+b.dataset.del, 1); send({ type: 'fiverrSave', keywords: v.keywords, dropSnaps: k.q }).then(apply);
    }));
  }

  /* ---------- detail satu kata kunci ---------- */
  function paintDetail() {
    const box = $('#detail');
    const k = open && v.keywords.find((x) => key(x.q) === open);
    const s = k && latest(k.q);
    if (!k) { box.hidden = true; return; }
    box.hidden = false;
    if (!s) { box.innerHTML = `<h3>${esc(k.q)}</h3><p class="note">Belum ada data. Tekan ⟳ di barisnya untuk mengecek sekarang.</p>`; return; }
    const st = s.stats;
    const a = auditFor(k, s);
    const ideas = F.keywordIdeas({ suggestions: s.suggestions, gigs: s.top }, v.keywords.map((x) => x.q));
    const stat = (n, t) => `<div class="mini"><b>${n}</b><span>${t}</span></div>`;
    const lv = (l) => F.LEVELS[l] || 'Baru';
    box.innerHTML = `
      <div class="sec-head"><h3>"${esc(k.q)}"</h3><span class="note">dicek ${ago(s.at)}, ${s.pages} halaman · <a href="https://www.fiverr.com/search/gigs?query=${encodeURIComponent(k.q)}" target="_blank">buka di Fiverr</a></span></div>
      <div class="minis">
        ${stat(st.total.toLocaleString('id-ID'), 'gig bersaing')}
        ${stat(st.isHead ? 'Ya' : 'Tidak', 'kata populer menurut Fiverr')}
        ${stat(s.promoted, 'gig iklan di halaman 1')}
        ${stat(Math.round(st.medReviews), 'ulasan tengah 20 gig teratas')}
        ${stat('$' + Math.round(st.medPrice), 'harga mulai tengah')}
        ${stat(pct(st.smallShare), 'gig ulasan &lt;20 di hal. 1')}
      </div>
      <p class="verdict"><b>Ramai? ${esc(st.demandLabel)} (${st.demand}/100)</b> · <b>Persaingan ${esc(st.compLabel)} (${st.competition}/100)</b><br>${esc(st.verdict)}</p>
      ${s.mine.length ? `<p class="note">Gig kamu di hasil ini: ${s.mine.map((g) => `${esc(gigName(g.slug))} di #${g.rank}${g.organic ? ` (#${g.organic} tanpa iklan)` : ''}`).join(' · ')}</p>` : ''}
      <div class="fv-cols">
        <div>
          <h4>Audit SEO: ${esc(gigName(k.gig))}</h4>
          ${a ? `<p><span class="tag s${a.score >= 80 ? 'ok' : a.score >= 50 ? 'mid' : 'bad'}">${a.score}/100</span> ${esc(a.label)}</p>
          <ul class="checks">${a.checks.map((c) => `<li class="${c.ok === true ? 'ok' : c.ok === null ? 'unk' : c.ok === 'half' ? 'half' : 'no'}"><span>${c.ok === true ? '✓' : c.ok === null ? '?' : c.ok === 'half' ? '½' : '✗'}</span><div><b>${esc(c.label)}</b>${c.fix ? `<small>${esc(c.fix)}</small>` : ''}</div></li>`).join('')}</ul>`
          : '<p class="note">Kata kunci ini hanya untuk riset. Pilih gig di bawah untuk mengaudit.</p>'}
          <label class="f">Ukur gig</label>
          <select id="dGig">${gigOptions(k.gig)}</select>
          <h4 style="margin-top:16px">Ide kata kunci</h4>
          ${ideas.length ? `<div class="ideas">${ideas.map((x) => `<button class="btn sm" data-idea="${esc(x.q)}" title="${esc(x.from)}">+ ${esc(x.q)}</button>`).join('')}</div><p class="note">Klik untuk menambah ke riset. Saran Fiverr diambil dari kotak saran pencarian, frasa lain dari judul gig teratas.</p>` : '<p class="note">Belum ada ide baru dari hasil ini.</p>'}
        </div>
        <div>
          <h4>15 gig teratas tanpa iklan</h4>
          <table class="fv-table small"><thead><tr><th>#</th><th>Judul</th><th>Penjual</th><th>Ulasan</th><th>Mulai</th></tr></thead><tbody>
          ${s.top.map((g) => `<tr class="${g.seller === v.cfg.me.toLowerCase() ? 'me' : ''}"><td>${g.rank}</td><td><a href="https://www.fiverr.com${esc(g.url)}" target="_blank">${esc(g.title)}</a></td><td>${esc(g.seller)}<small>${lv(g.level)}</small></td><td>${g.reviews}${g.rating ? ` <small>★${g.rating.toFixed(1)}</small>` : ''}</td><td>$${g.price}</td></tr>`).join('')}
          </tbody></table>
        </div>
      </div>`;
    box.querySelector('#dGig').addEventListener('change', (e) => { k.gig = e.target.value; k.svc = svcFor(k.q, k.gig); svc = 'all'; saveKeywords(); });
    box.querySelectorAll('[data-idea]').forEach((b) => b.addEventListener('click', () => addKeyword(b.dataset.idea, k.gig, k.svc)));
  }

  function gigOptions(sel) {
    const slugs = Object.keys(v.gigs);
    return `<option value="">Riset saja (tanpa gig)</option>` + slugs.map((s) => `<option value="${esc(s)}" ${s === sel ? 'selected' : ''}>${esc(gigName(s))}</option>`).join('');
  }

  /* ---------- gig saya ---------- */
  function paintGigs() {
    $('#gigs').innerHTML = Object.entries(v.gigs).map(([slug, g]) => `
      <details class="gig"><summary><b>${esc(g.title || F.slugTitle(slug))}</b><small>${({ slug: 'baru tebakan dari link, belum dibaca', seed: 'data Fiverr 18 Desember, menunggu dibaca ulang', manual: 'diisi manual', pencarian: 'judul dari hasil pencarian' })[g.src] || 'dibaca dari halaman gig ' + ago(g.at)} · ${(g.tags || []).length} tag</small></summary>
        <label class="f">Judul (tanpa "I will")</label><input type="text" data-f="title" value="${esc(g.title)}">
        <label class="f">Tag, pisahkan dengan koma (Fiverr membolehkan 5)</label><input type="text" data-f="tags" value="${esc((g.tags || []).join(', '))}">
        <label class="f">Deskripsi</label><textarea rows="4" data-f="desc">${esc(g.desc)}</textarea>
        <div class="row"><button class="btn sm pri" data-save="${esc(slug)}">Simpan manual</button><a class="btn sm" href="https://www.fiverr.com/${esc(v.cfg.me)}/${esc(slug)}" target="_blank">Buka gig (dibaca otomatis)</a></div>
      </details>`).join('');
    $('#gigs').querySelectorAll('[data-save]').forEach((b) => b.addEventListener('click', () => {
      const box = b.closest('details');
      const val = (f) => box.querySelector(`[data-f="${f}"]`).value;
      const tags = val('tags').split(',').map((t) => t.trim()).filter(Boolean).slice(0, 5);
      send({ type: 'fiverrSave', gig: { slug: b.dataset.save, data: { title: val('title').replace(/^i will\s+/i, '').trim(), tags, desc: val('desc'), src: 'manual' } } }).then((x) => { apply(x); toast('Data gig disimpan'); });
    }));
    $('#kwGig').innerHTML = gigOptions('');
    $('#kwSvc').innerHTML = F.SERVICES.concat([F.OTHER]).map((s) => `<option value="${s.key}">${s.icon} ${esc(s.name)}</option>`).join('');
    $('#kwSvc').value = 'lain';
  }

  function paintStatus() {
    const busy = v.job ? `Memeriksa "${v.job.q || gigName(v.job.slug)}"${v.job.page > 1 ? ' halaman ' + v.job.page : ''}` : null;
    $('#statusTxt').textContent = v.blocked ? 'Berhenti: Fiverr minta verifikasi' : busy || (v.cfg.on ? `Aktif, 1 halaman tiap ${v.cfg.everyMin} menit` : 'Dijeda');
    $('#dot').className = 'dot' + (v.blocked ? ' err' : v.cfg.on ? '' : ' off');
    $('#toggle').textContent = v.cfg.on ? 'Jeda' : 'Aktifkan';
    $('#blocked').hidden = !v.blocked;
    $('#meName').textContent = v.cfg.me;
    $('#log').innerHTML = (v.log || []).slice(0, 12).map((l) => `<div>${ago(l.at)}: ${esc(l.text)}</div>`).join('') || 'Belum ada catatan.';
  }
  function paintCfg() { $('#cEvery').value = v.cfg.everyMin; $('#cPages').value = v.cfg.maxPages; $('#cStale').value = v.cfg.staleHours; $('#cMe').value = v.cfg.me; }

  function apply(next) {
    if (!next) return;
    v = next;
    paintStatus(); paintSummary(); paintFilter(); paintCards(); paintSeo(); paintOpp(); paintMap(); paintDetail();
  }
  function saveKeywords() { return send({ type: 'fiverrSave', keywords: v.keywords }).then(apply); }
  async function addKeyword(q, gig, service) {
    q = F.norm(q);
    if (!q) return;
    if (v.keywords.some((k) => key(k.q) === key(q))) { toast('Kata kunci ini sudah ada'); return; }
    v.keywords.push({ q, gig: gig || '', svc: gig ? svcFor(q, gig) : service || F.serviceOf(q), on: true });
    await saveKeywords();
    toast(`"${q}" ditambahkan dan akan dicek`);
    runOne(q);
  }
  async function runOne(q) {
    const r = await send({ type: 'fiverrTick', q });
    toast(r && r.started ? `Membuka pencarian "${r.started}" di jendela kecil` : 'Belum bisa: ' + ((r && r.skipped) || 'coba lagi'));
  }

  $('#runNow').addEventListener('click', async () => { const r = await send({ type: 'fiverrTick' }); toast(r && r.started ? `Memeriksa "${r.started}"` : (r && r.skipped) || 'Tidak ada yang perlu dicek'); });
  $('#toggle').addEventListener('click', () => send({ type: 'fiverrSave', cfg: { on: !v.cfg.on } }).then(apply));
  $('#showBlocked').addEventListener('click', () => send({ type: 'fiverrShowBlocked' }));
  $('#resume').addEventListener('click', async () => { const r = await send({ type: 'fiverrResume' }); toast(r && r.started ? 'Radar Fiverr lanjut' : (r && r.skipped) || 'Lanjut'); });
  $('#kwAdd').addEventListener('click', () => { addKeyword($('#kwQ').value, $('#kwGig').value, $('#kwSvc').value); $('#kwQ').value = ''; });
  // Jasa ditebak dari kata kuncinya; gig ikut jasa yang dipilih.
  const pickSvc = (key) => { $('#kwSvc').value = key; const s = F.service(key); $('#kwGig').value = s.gig && v.gigs[s.gig] ? s.gig : ''; };
  $('#kwQ').addEventListener('input', () => pickSvc(F.serviceOf($('#kwQ').value)));
  $('#kwSvc').addEventListener('change', () => pickSvc($('#kwSvc').value));
  $('#cSave').addEventListener('click', () => {
    const cfg = { everyMin: Math.max(5, +$('#cEvery').value || 20), maxPages: Math.min(5, Math.max(1, +$('#cPages').value || 3)), staleHours: Math.max(6, +$('#cStale').value || 24), me: $('#cMe').value.trim() || F.ME };
    send({ type: 'fiverrSave', cfg }).then((x) => { apply(x); toast('Pengaturan disimpan'); });
  });
  chrome.storage.onChanged.addListener((ch, area) => {
    if (area !== 'local' || !ch.fv || !ch.fv.newValue) return;
    const gigsChanged = JSON.stringify(ch.fv.newValue.gigs) !== JSON.stringify(v && v.gigs);
    apply(Object.assign({}, v, ch.fv.newValue));
    if (gigsChanged) paintGigs();
  });
  setInterval(() => v && paintStatus(), 30000);

  send({ type: 'fiverrState' }).then((x) => { v = x; paintCfg(); paintGigs(); apply(x); });
})();
