# Importa retratos a assets/ con el formato que espera la app (ver GENERAR_CARAS.md).
# Entrada: <tipo>_<NN>.png|jpg  (p. ej. neutro_01.png, ira-falsa_03.jpg)
param(
  [string]$Origen = (Join-Path $PSScriptRoot 'entrada'),
  [string]$Destino = (Join-Path $PSScriptRoot '..\assets'),
  [int]$Ancho = 600,
  [int]$Alto = 720,
  [double]$Zoom = 1.2,      # >1 acerca la cara; el mismo valor para todas mantiene la alineacion
  [double]$CentroY = 0.45   # altura (0 = arriba, 1 = abajo) en la que se centra el recorte
)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
Add-Type -ReferencedAssemblies System.Drawing -TypeDefinition @"
using System; using System.Drawing; using System.Drawing.Imaging; using System.Drawing.Drawing2D; using System.Runtime.InteropServices;
public static class Alinear {
  public static Bitmap Render(Image src, RectangleF r, int w, int h) {
    var b = new Bitmap(w, h, PixelFormat.Format24bppRgb);
    using (var g = Graphics.FromImage(b)) using (var at = new ImageAttributes()) {
      g.InterpolationMode = InterpolationMode.HighQualityBicubic; g.PixelOffsetMode = PixelOffsetMode.HighQuality;
      at.SetWrapMode(WrapMode.TileFlipXY);
      g.DrawImage(src, new[] { new PointF(0, 0), new PointF(w, 0), new PointF(0, h) }, r, GraphicsUnit.Pixel, at);
    }
    return b;
  }
  static int[] Gray(Image src, RectangleF r) {
    using (var b = Render(src, r, 150, 180)) {
      var d = b.LockBits(new Rectangle(0,0,150,180), ImageLockMode.ReadOnly, PixelFormat.Format24bppRgb);
      var by = new byte[d.Stride*180]; Marshal.Copy(d.Scan0, by, 0, by.Length); int s = d.Stride; b.UnlockBits(d);
      var o = new int[150*180];
      for (int y=0;y<180;y++) for (int x=0;x<150;x++) { int i=y*s+x*3; o[y*150+x]=(by[i]+by[i+1]+by[i+2])/3; }
      return o; }
  }
  // zonas que la expresion no mueve: pelo y laterales (orejas, sienes)
  static double Diff(int[] a, int[] b, bool ojos) {
    int[][] z = ojos ? new int[][] { new[]{38,70,74,22}, new[]{62,92,26,22} } : new int[][] { new[]{20,0,110,38}, new[]{12,50,30,70}, new[]{108,50,30,70} };
    double s = 0; int c = 0;
    foreach (var q in z) for (int y=q[1];y<q[1]+q[3];y++) for (int x=q[0];x<q[0]+q[2];x++) { s += Math.Abs(a[y*150+x]-b[y*150+x]); c++; }
    return s / c;
  }
  public static RectangleF Buscar(Image refImg, RectangleF refRect, Image img, RectangleF start, bool ojos) {
    var target = Gray(refImg, refRect);
    RectangleF best = start; double bestD = Diff(target, Gray(img, start), ojos);
    float stepS = 0.03f, stepT = 0.03f;
    for (int round = 0; round < 40 && stepS > 0.002f; round++) {
      bool moved = false;
      float[][] moves = { new[]{stepS,0f,0f}, new[]{-stepS,0f,0f}, new[]{0f,stepT,0f}, new[]{0f,-stepT,0f}, new[]{0f,0f,stepT}, new[]{0f,0f,-stepT} };
      foreach (var m in moves) {
        float w = best.Width*(1+m[0]), h = best.Height*(1+m[0]);
        float cx = best.X + best.Width/2 + m[1]*best.Width, cy = best.Y + best.Height/2 + m[2]*best.Height;
        var r = new RectangleF(cx - w/2, cy - h/2, w, h);
        double d = Diff(target, Gray(img, r), ojos);
        if (d < bestD - 0.01) { bestD = d; best = r; moved = true; }
      }
      if (!moved) { stepS /= 2; stepT /= 2; }
    }
    return best;
  }
}
"@

if (-not (Test-Path $Origen)) { Write-Host "No existe la carpeta de entrada: $Origen"; exit 1 }
New-Item -ItemType Directory -Force $Destino | Out-Null

$emociones = 'alegria', 'tristeza', 'ira', 'miedo', 'sorpresa', 'asco'
$patron = '^(neutro|(?:' + ($emociones -join '|') + ')(?:-genuina|-falsa)?)_(\d{2})\.(png|jpe?g)$'

$jpg = [System.Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() | Where-Object { $_.MimeType -eq 'image/jpeg' }
$calidad = New-Object System.Drawing.Imaging.EncoderParameters(1)
$calidad.Param[0] = New-Object System.Drawing.Imaging.EncoderParameter([System.Drawing.Imaging.Encoder]::Quality, [long]90)

$hechas = @{}   # tipo -> lista de numeros importados

# Ajustes de recorte propios de una persona (los mismos para todas sus imagenes, para no desalinear).
# 04: recorte mas corto por abajo, porque en algunas de sus fotos aparece una camiseta y en otras no.
$ajustes = @{ '04' = @{ Zoom = 1.22; CentroY = 0.41 } }
function RectBase($src, $nn) {
  $ratio = $Ancho / $Alto
  if (($src.Width / $src.Height) -gt $ratio) { $h = $src.Height; $w = $h * $ratio } else { $w = $src.Width; $h = $w / $ratio }
  $z = $Zoom; $cy = $CentroY
  if ($ajustes.ContainsKey($nn)) { $z = $ajustes[$nn].Zoom; $cy = $ajustes[$nn].CentroY }
  $w = $w / $z; $h = $h / $z
  $y = [Math]::Max(0, [Math]::Min($src.Height - $h, $src.Height * $cy - $h / 2))
  return New-Object System.Drawing.RectangleF((($src.Width - $w) / 2), $y, $w, $h)
}
# fotos con la cabeza inclinada: se alinean por los ojos y la nariz en vez de por el pelo
$porOjos = @('ira_04')
$neutras = @{}   # persona -> ruta y recorte de su neutra
foreach ($archivo in (Get-ChildItem $Origen -File | Sort-Object { if ($_.Name -like 'neutro_*') { 0 } else { 1 } }, Name)) {
  if ($archivo.Name.ToLower() -notmatch $patron) { Write-Host "Ignorado (nombre no valido): $($archivo.Name)"; continue }
  $tipo = $Matches[1]; $nn = $Matches[2]

  $src = [System.Drawing.Image]::FromFile($archivo.FullName)
  try {
    if ($src.Height -lt $Alto) { Write-Host "Aviso: $($archivo.Name) tiene poca resolucion ($($src.Width)x$($src.Height)); se vera borrosa" }
    $rect = RectBase $src $nn
    if ($tipo -eq 'neutro') { $neutras[$nn] = @{ Ruta = $archivo.FullName; Rect = $rect } }
    elseif ($neutras.ContainsKey($nn)) {
      # alinea con la neutra de la misma persona (si no, al fundirlas se veria imagen doble)
      $ref = [System.Drawing.Image]::FromFile($neutras[$nn].Ruta)
      $rect = [Alinear]::Buscar($ref, $neutras[$nn].Rect, $src, $rect, ($porOjos -contains "${tipo}_$nn"))
      $ref.Dispose()
    }
    $dst = [Alinear]::Render($src, $rect, $Ancho, $Alto)
    $dst.Save((Join-Path $Destino "${tipo}_$nn.jpg"), $jpg, $calidad)
    $dst.Dispose()
  } finally { $src.Dispose() }

  if (-not $hechas.ContainsKey($tipo)) { $hechas[$tipo] = @() }
  $hechas[$tipo] += [int]$nn
}

if ($hechas.Count -eq 0) { Write-Host "No se ha importado ninguna imagen."; exit 1 }

# La version "genuina" de la Actividad 5 es la propia expresion completa
foreach ($e in $emociones) {
  if ($hechas.ContainsKey($e) -and -not $hechas.ContainsKey("$e-genuina")) {
    foreach ($n in $hechas[$e]) {
      $nn = '{0:D2}' -f $n
      Copy-Item (Join-Path $Destino "${e}_$nn.jpg") (Join-Path $Destino "$e-genuina_$nn.jpg") -Force
    }
    $hechas["$e-genuina"] = $hechas[$e]
  }
}

# Solo se declaran los tipos que estan completos para todas las personas 01..N
$total = ($hechas.Values | ForEach-Object { $_ } | Measure-Object -Maximum).Maximum
$completos = @(); $incompletos = @()
foreach ($tipo in ($hechas.Keys | Sort-Object)) {
  $faltan = @(1..$total | Where-Object { $hechas[$tipo] -notcontains $_ })
  if ($faltan.Count -eq 0) { $completos += "'$tipo'" } else { $incompletos += "$tipo (faltan: $($faltan -join ', '))" }
}

Write-Host ""
Write-Host "Personas: $total"
if ($incompletos.Count) { Write-Host "Incompletos, no se activan: $($incompletos -join ' | ')" }
Write-Host ""
Write-Host "Pega este bloque en js/config.js (sustituye al bloque 'photos'):"
Write-Host ""
Write-Host "  photos: Object.freeze({"
Write-Host "    actors: $total,"
Write-Host "    kinds: Object.freeze([$($completos -join ', ')]),"
Write-Host "    ratio: '5 / 6',"
Write-Host "  }),"
