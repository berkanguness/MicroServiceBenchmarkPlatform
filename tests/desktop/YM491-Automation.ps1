param([int]$Choice=-1)
$ErrorActionPreference='Stop'
[Console]::OutputEncoding=[Text.UTF8Encoding]::new($false)
$OutputEncoding=[Console]::OutputEncoding
$items=@('Çıkış','Proje ve kaynak durumu','GitHub kontrolü (fetch)','Yerel Docker kurulum planı / güncelleme','SHA, seed, checksum ve BFF','Seri regresyon ve plan testi','Smoke ve düşük yük hazırlığı','Zorunlu • 96','Önerilen • 204','Tam • 330','Kesinti kaydını uzlaştır','Analiz, CSV ve grafikler','Teslim kontrolü','Güvenli otomatik hazırlık','UI ve E2E Testleri')
$mutex=New-Object Threading.Mutex($false,'Local\YM491-Desktop-QA')
try{$locked=$mutex.WaitOne(0)}catch [Threading.AbandonedMutexException]{$locked=$true}
if(!$locked){Write-Host 'Başka bir YM491 menüsü açık.';exit 2}
try{
while($true){
 $s=$null
 $file=Join-Path $PSScriptRoot 'state/status.json'
 if(Test-Path -LiteralPath $file){$s=Get-Content -Raw -Encoding UTF8 -LiteralPath $file|ConvertFrom-Json}
 Write-Host 'YM491 • Docker Desktop • localhost   |   İlk seçim 13' -ForegroundColor Cyan
 foreach($i in 1..14){
  $flag='Hazır'
  if($i -eq 3){$flag='Plan hazır, değişiklik için onay gerekir'}
  if($i -eq 4 -and $s.deployment.issues){$flag='Son kontrol başarısız'}
  if($i -eq 5 -and $s.tests.count){$flag="Son test tamamlandı ($($s.tests.count))"}
  if($i -eq 14 -and $s.ui){$flag=$s.ui.status}
  if($i -in 6..9){$flag='İzin gerekli';if($s.deployment.issues){$flag='Yük bloklu, ortam eksik'}}
  if($i -eq 10 -and !$s.active){$flag='Yarım seçim yok'}
  Write-Host ("{0,2}. {1} [{2}]" -f $i,$items[$i],$flag)
 }
 Write-Host ' 0. Çıkış'
 $n=$Choice
 if($Choice -lt 0){$answer=Read-Host 'Seçim';if($answer -notmatch '^(?:[0-9]|1[0-4])$'){continue};$n=[int]$answer}
 if($n -eq 0){exit 0}
 $token='PLAN';$scenario='plan'
 if($Choice -lt 0){
 if($n -eq 3){
 Write-Host 'Mevcut ym491local servisleri güncellenecek. Veritabanı korunur. Önce state içinde geri dönüş kaydı hazırlanır.'
 if((Read-Host 'Yalnız plan için Enter, Docker değişikliği için KUR') -ceq 'KUR'){$token='KUR'}
 }
 if($n -eq 6 -and (Read-Host 'Yerel doğrulama için YEREL, resmî hazırlık için Enter') -ceq 'YEREL'){$token='YEREL'}
 elseif($n -eq 6){if((Read-Host 'Smoke ve 3 kısa yük için HAZIRLA') -cne 'HAZIRLA'){continue};$token='HAZIRLA'}
 if($n -in 7..9){
 $scenario=Read-Host 'Plan için Enter veya izinli tek etiket (S2, S2b, S4, spike vb.)'
 if(!$scenario){$scenario='plan'}elseif($scenario -cmatch '^(S[1-9]|S10|S2b|spike|soak)$'){
 if((Read-Host "Resmî yük $scenario için OLC") -cne 'OLC'){continue};$token='OLC'
 }else{continue}
 }
 if($n -eq 10){if((Read-Host 'İlgili süreçler bittiyse KURTAR') -cne 'KURTAR'){continue};$token='KURTAR'}
 }
  if (($n -eq 6 -and $token -in @('YEREL','HAZIRLA')) -or
      ($n -in 7..9 -and $token -eq 'OLC')) {
      if ($token -ne 'YEREL') {
          $cfg=Get-Content -Raw -Encoding UTF8 -LiteralPath (Join-Path $PSScriptRoot 'config/local.json') | ConvertFrom-Json
          if (!(Test-Path -LiteralPath (Join-Path $cfg.repo 'tests/k6/results/approval.json') -PathType Leaf)) {
              Write-Host 'approval.json eksik. Kaynaklar ve Docker degistirilmedi.'
              continue
          }
      }
      & powershell.exe -NoProfile -ExecutionPolicy Bypass -File (Join-Path $PSScriptRoot 'test-resources.ps1')
      if ($LASTEXITCODE -ne 0) {
          Write-Host 'Kaynak hazirligi iptal edildi.'
          if ($Choice -ge 0) { exit 2 }
          continue
      }
  }
 & node (Join-Path $PSScriptRoot 'manager.mjs') $n $token $scenario
 $code=$LASTEXITCODE
 if($Choice -ge 0){exit $code}
 Write-Host "Çıkış kodu $code • SON-DURUM.txt"
 [void](Read-Host 'Menü için Enter')
}
}finally{$mutex.ReleaseMutex();$mutex.Dispose()}
