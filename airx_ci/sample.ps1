# Resource sampler (test infrastructure only). Appends one CSV row every 20 s: time, free RAM GB, CPU %, ollama/python working set GB, page-file use %.
$out = $args[0]; New-Item -ItemType Directory -Force (Split-Path $out) | Out-Null
"time,free_ram_gb,cpu_pct,ollama_gb,python_gb,pagefile_pct" | Out-File $out -Encoding ascii
while ($true) {
  try {
    $os = Get-CimInstance Win32_OperatingSystem
    $cpu = (Get-Counter '\Processor(_Total)\% Processor Time' -ErrorAction Stop).CounterSamples[0].CookedValue
    $pf = (Get-Counter '\Paging File(_Total)\% Usage' -ErrorAction SilentlyContinue).CounterSamples[0].CookedValue
    $o = [math]::Round(((Get-Process ollama* -ErrorAction SilentlyContinue | Measure-Object WorkingSet64 -Sum).Sum)/1GB,2)
    $p = [math]::Round(((Get-Process python* -ErrorAction SilentlyContinue | Measure-Object WorkingSet64 -Sum).Sum)/1GB,2)
    ("{0},{1},{2},{3},{4},{5}" -f (Get-Date -Format HH:mm:ss), [math]::Round($os.FreePhysicalMemory/1MB,2), [math]::Round($cpu,0), $o, $p, [math]::Round($pf,0)) | Out-File $out -Append -Encoding ascii
  } catch {}
  Start-Sleep 20
}
