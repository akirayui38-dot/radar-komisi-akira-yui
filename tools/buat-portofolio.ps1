# Membuat halaman portofolio per jenis jasa dan per gambar di folder p/.
# Setiap halaman punya kartu gambar X (twitter:card), jadi link-nya tampil sebagai gambar besar di balasan.
# Jalankan ulang setiap kali SAMPLE_SETS di radar-komisi-extension/core.js berubah.
$root = Split-Path $PSScriptRoot -Parent
$base = 'https://akirayui38-dot.github.io/radar-komisi-akira-yui'
$core = [IO.File]::ReadAllText("$root\radar-komisi-extension\core.js")
# Daftar gambar yang ditulis sebagai konstanta (misalnya const DESIGN = [...]) disalin ke tempat pemakaiannya.
foreach ($c in [regex]::Matches($core, "const ([A-Z_]+) = (\[[^\]\n]*\]);")) { $core = $core.Replace("files: $($c.Groups[1].Value) }", "files: $($c.Groups[2].Value) }") }
$out = "$root\p"
if (Test-Path $out) { Get-ChildItem $out -Filter *.html | Where-Object { $_.Name -notmatch '-layout-(5|8)\.html$' } | Remove-Item }
New-Item -ItemType Directory -Force $out | Out-Null

function Esc($t) { [System.Net.WebUtility]::HtmlEncode($t) }
$sets = [ordered]@{}
foreach ($m in [regex]::Matches($core, "\{ key: '(\w+)', label: '([^']+)',[^\n]*?files: \[([^\]]*)\] \}")) {
  $key = $m.Groups[1].Value
  if ($sets.Contains($key)) { continue }
  $files = @()
  foreach ($part in [regex]::Matches($m.Groups[3].Value, "\.\.\.L\(([\d, ]+)\)|'([^']+)'")) {
    if ($part.Groups[1].Success) { $files += ($part.Groups[1].Value -split ',\s*' | ForEach-Object { "layout-$_.jpg" }) }
    else { $files += $part.Groups[2].Value }
  }
  $sets[$key] = @{ label = $m.Groups[2].Value; files = $files }
}

$n = 0
foreach ($key in $sets.Keys) {
  $set = $sets[$key]; $label = $set.label
  # Bagian Carrd yang cocok dengan jenis jasa (sama dengan CARRD_PART di core.js).
  $part = @{ vtuber = 'vtuber'; pngtuber = 'pngtuber'; chibi = 'chibi'; emote = 'chibi'; furry = 'pfp'; pfp = 'pfp'; design = 'anime'; stream = 'stream' }[$key]
  $carrd = 'https://akirayui.carrd.co/' + $(if ($part) { "#$part" } else { '' })
  foreach ($f in $set.files) {
    $name = "$key-" + [IO.Path]::GetFileNameWithoutExtension($f)
    $img = "$base/radar-komisi-extension/img/samples/$f"
    $others = ($set.files | Where-Object { $_ -ne $f } | ForEach-Object { "<img src=""../radar-komisi-extension/img/samples/$_"" alt=""$(Esc $label) oleh Akira Yui"" loading=""lazy"">" }) -join "`n      "
    $html = @"
<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>$(Esc $label) commission by Akira Yui</title>
<meta name="description" content="$(Esc $label) commissions by Akira Yui. VTuber, PNGTuber, chibi, PFP and character design.">
<meta property="og:type" content="website">
<meta property="og:title" content="$(Esc $label) commission by Akira Yui">
<meta property="og:description" content="Portfolio and prices: akirayui.carrd.co. Order on Fiverr: fiverr.com/akira_yui12">
<meta property="og:image" content="$img">
<meta property="og:url" content="$base/p/$name.html">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:site" content="@AkiraYui_12">
<meta name="twitter:title" content="$(Esc $label) commission by Akira Yui">
<meta name="twitter:description" content="Portfolio and prices on akirayui.carrd.co">
<meta name="twitter:image" content="$img">
<link rel="icon" href="../radar-komisi-extension/icons/icon48.png">
<style>
body{margin:0;font-family:"Segoe UI",system-ui,sans-serif;color:#2f4258;background:linear-gradient(180deg,#dff0fc,#f7fbff 300px)}
.w{max-width:980px;margin:0 auto;padding:22px 16px 50px}
h1{font-size:24px;margin:6px 0 4px}p{color:#7a8ca1;margin:0 0 16px}
.hero{width:100%;border-radius:18px;box-shadow:0 8px 26px rgba(74,168,232,.2)}
.btns{display:flex;flex-wrap:wrap;gap:10px;margin:16px 0 22px}
.btns a{text-decoration:none;font-weight:700;padding:11px 18px;border-radius:12px;color:#fff;background:linear-gradient(90deg,#ff7a45,#ff9a3c)}
.btns a.c{background:linear-gradient(90deg,#1e3a5f,#4aa8e8)}
.btns a.x{background:linear-gradient(90deg,#4aa8e8,#7cc4f2)}
.g{display:grid;grid-template-columns:repeat(auto-fill,minmax(280px,1fr));gap:12px}
.g img{width:100%;border-radius:14px}
</style>
</head>
<body>
  <main class="w">
    <h1>$(Esc $label) commission by Akira Yui</h1>
    <p>VTuber, PNGTuber, chibi, PFP and character design</p>
    <img class="hero" src="../radar-komisi-extension/img/samples/$f" alt="$(Esc $label) oleh Akira Yui">
    <div class="btns"><a class="c" href="$carrd">See portfolio &amp; prices</a><a href="https://www.fiverr.com/akira_yui12">Order on Fiverr</a><a class="x" href="https://x.com/AkiraYui_12">DM on X</a></div>
    <div class="g">
      $others
    </div>
  </main>
</body>
</html>
"@
    [IO.File]::WriteAllText("$out\$name.html", $html, [Text.UTF8Encoding]::new($false))
    $n++
  }
}
"$n halaman dibuat untuk $($sets.Count) jenis: $($sets.Keys -join ', ')"
