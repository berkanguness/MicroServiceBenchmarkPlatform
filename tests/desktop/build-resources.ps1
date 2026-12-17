param([int]$Target=768)
$ErrorActionPreference='Stop'
function Get-FreeMiB { (Get-CimInstance Win32_PerfFormattedData_PerfOS_Memory).AvailableMBytes }
$before=Get-FreeMiB
$usage=Get-CimInstance Win32_PerfFormattedData_PerfProc_Process | Where-Object {$_.IDProcess -gt 0} | Group-Object {$_.Name -replace '#\d+$',''} | ForEach-Object {
 [pscustomobject]@{name=$_.Name;MiB=[int](($_.Group|Measure-Object WorkingSetPrivate -Sum).Sum/1MB);cpu=[int](($_.Group|Measure-Object PercentProcessorTime -Sum).Sum/[Environment]::ProcessorCount)}
}
$closed=@()
$download='not active'
if(Get-Process BackgroundDownload -ErrorAction SilentlyContinue){
 try {
  $task=Get-ScheduledTask -TaskPath '\Microsoft\VisualStudio\Updates\' -TaskName BackgroundDownload
  if($task.State -eq 'Running' -and $task.Actions.Count -eq 1 -and $task.Actions[0].Execute -like '*\Microsoft.VisualStudio.Setup.Service\BackgroundDownload.exe' -and !$task.Actions[0].Arguments -and !(Get-Process devenv,vs_installer -ErrorAction SilentlyContinue)){
   Stop-ScheduledTask -InputObject $task -ErrorAction Stop
   Start-Sleep 2
   $download='stop requested'
   if(!(Get-Process BackgroundDownload -ErrorAction SilentlyContinue)){$closed+='VS BackgroundDownload'}
  }
 }catch{$download='unavailable'}
}
if($before -lt $Target){
 foreach($app in 'Spotify','Docker Desktop'){
  foreach($proc in Get-Process -Name $app -ErrorAction SilentlyContinue){
   if($proc.MainWindowHandle -eq 0 -or $proc.SessionId -ne (Get-Process -Id $PID).SessionId){continue}
   if($app -eq 'Docker Desktop' -and $proc.MainWindowTitle -notmatch 'Docker Desktop'){continue}
   if($proc.CloseMainWindow()){
    Start-Sleep 2
    $proc.Refresh()
    if($proc.HasExited -or $proc.MainWindowHandle -eq 0){$closed+=$app}
   }
  }
  if((Get-FreeMiB) -ge $Target){break}
 }
}
@{download=$download;before=$before;after=(Get-FreeMiB);closed=$closed;ram=@($usage|Sort-Object MiB -Descending|Select-Object -First 6);cpu=@($usage|Sort-Object cpu -Descending|Select-Object -First 5)}|ConvertTo-Json -Compress -Depth 4
