$D = Split-Path -Parent $MyInvocation.MyCommand.Path
$log = Join-Path $D 'timeline.txt'; '' | Set-Content $log
function T($m) { "{0} {1}" -f (Get-Date).ToUniversalTime().ToString('o'), $m | Add-Content $log }
$before = docker inspect -f '{{.Name}} restarts={{.RestartCount}} started={{.State.StartedAt}}' lab-result-service patient-service lab-postgres
$before | % { T "before $_" }
$p = Start-Process -FilePath 'C:\Program Files\k6\k6.exe' -ArgumentList @('run','--quiet','--out',"json=$D\raw.json",'--summary-export',"$D\summary.json","$D\db-outage.js") -NoNewWindow -PassThru -RedirectStandardError "$D\k6.err" -RedirectStandardOutput "$D\k6.out"
T 'k6 started'; Start-Sleep 30
T 'docker stop lab-postgres'; docker stop -t 10 lab-postgres | Out-Null; T 'lab-postgres stopped'
Start-Sleep 20
T 'docker start lab-postgres'; docker start lab-postgres | Out-Null; T 'lab-postgres start returned'
for ($i=0; $i -lt 60; $i++) { if ((docker inspect -f '{{.State.Health.Status}}' lab-postgres) -eq 'healthy') { T 'lab-postgres healthy'; break }; Start-Sleep 1 }
$p.WaitForExit(); T "k6 exit $($p.ExitCode)"
docker inspect -f '{{.Name}} restarts={{.RestartCount}} started={{.State.StartedAt}} health={{if .State.Health}}{{.State.Health.Status}}{{end}}' lab-result-service patient-service lab-postgres | % { T "after $_" }
