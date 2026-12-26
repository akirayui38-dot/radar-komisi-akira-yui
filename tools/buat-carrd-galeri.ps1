# Membuat kode embed galeri Carrd (carrd/site/gallery-*.html), satu file per bagian.
# Gambar tampil utuh tanpa terpotong. Karya hasil orderan klien diberi centang biru "Client order".
# Jalankan ulang setelah mengubah daftar $orders atau menambah gambar di carrd/site/img.
param(
  # Nama gambar (tanpa .jpg) yang memang hasil orderan klien, misalnya 'vtuber-01','pfp-03'.
  [string[]]$orders = @()
)
$root = Split-Path $PSScriptRoot -Parent
$img = "$root\carrd\site\img"
$base = 'https://akirayui38-dot.github.io/radar-komisi-akira-yui/carrd/site/img'
$badge = '<span class="ay-badge"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="11" fill="#1D9BF0"/><path d="M7 12.5l3.2 3.2L17 9" stroke="#fff" stroke-width="2.4" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>Client order</span>'
$alt = @{ vtuber = 'VTuber model art'; pngtuber = 'PNGTuber art'; pfp = 'PFP and furry art'; chibi = 'Chibi and emote art' }
# Video showcase VTuber ikut di galeri VTuber.
$videos = @('c3PEdOCODh8', 'UmCQoxbdYKU', 'CPm8N9cPH30')

foreach ($set in $alt.Keys) {
  $files = Get-ChildItem $img -Filter "$set-*.jpg" | Sort-Object Name
  $figs = foreach ($f in $files) {
    $name = $f.BaseName
    $b = if ($orders -contains $name) { $badge } else { '' }
    "    <figure>$b<img src=""$base/$($f.Name)"" alt=""$($alt[$set]) by Akira Yui"" loading=""lazy""></figure>"
  }
  $vid = ''
  if ($set -eq 'vtuber') {
    $vid = "`n  <div class=""ay-vids"">`n" + (($videos | ForEach-Object { "    <div class=""ay-vid""><iframe src=""https://www.youtube-nocookie.com/embed/$_?rel=0"" title=""VTuber showcase by Akira Yui"" loading=""lazy"" allow=""accelerometer; encrypted-media; picture-in-picture; fullscreen"" allowfullscreen></iframe></div>" }) -join "`n") + "`n  </div>"
  }
  $html = "<!-- Embed galeri $set (Inline). Dibuat oleh tools/buat-carrd-galeri.ps1. -->`n<div class=""ay"">`n  <div class=""ay-gal"">`n$($figs -join "`n")`n  </div>$vid`n</div>`n"
  [IO.File]::WriteAllText("$root\carrd\site\gallery-$set.html", $html, [Text.UTF8Encoding]::new($false))
  "$set : $($files.Count) gambar, $(@($files | Where-Object { $orders -contains $_.BaseName }).Count) bercentang"
}
