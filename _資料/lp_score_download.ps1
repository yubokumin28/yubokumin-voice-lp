param([string]$Tag = "before", [int]$Repeats = 1)
# Score /download page with lp-score (local server on port 3123)
$lp = "C:\ClaudeCode\260520_grow-voice\lp"
$out = "C:\ClaudeCode\01_web\261208_growvoice_film\2026-12-08\lp_review"
New-Item -ItemType Directory -Force $out | Out-Null
$srv = Start-Process -FilePath "npx.cmd" -ArgumentList "next","start","-p","3123" -WorkingDirectory $lp -PassThru -WindowStyle Hidden
Start-Sleep -Seconds 8
$py = "C:\Users\omele\AppData\Local\Programs\Python\Python311\python.exe"
$env:PYTHONUTF8 = "1"
$env:PYTHONIOENCODING = "utf-8"
for ($i = 1; $i -le $Repeats; $i++) {
  & $py "C:\ClaudeCode\01_web\260708_lp_company\engine\run_panel.py" "http://localhost:3123/download" --industry side_hustle_tools | Out-File -FilePath "$out\$Tag`_$i.txt" -Encoding utf8
}
Get-CimInstance Win32_Process | Where-Object { $_.CommandLine -match "next start -p 3123|next.*start.*3123" } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
Stop-Process -Id $srv.Id -Force -ErrorAction SilentlyContinue
"done $Tag"
