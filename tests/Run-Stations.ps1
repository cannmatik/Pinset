param(
    [string]$Engine = "$HOME/Desktop/Godot_v4.8-stable_win64.exe",
    [string[]]$Sizes = @("360x740","390x844","768x1024","844x390","1280x720")
)
$ErrorActionPreference = 'Stop'
$oldAppData = $env:APPDATA
$oldProfile = $env:PINSET_QA_PROFILE
Push-Location (Split-Path $PSScriptRoot -Parent)
try {
    $out = Join-Path $PWD (".godot/stations-" + [guid]::NewGuid())
    Write-Output $out
    $failed = 0
    foreach ($size in $Sizes) {
        if ($size -notmatch '^[1-9]\d{2,3}x[1-9]\d{2,3}$') { throw 'Invalid dimensions' }
        $env:APPDATA = (New-Item -ItemType Directory -Path (Join-Path $out $size)).FullName
        $env:PINSET_QA_PROFILE = $env:APPDATA
        $log = Join-Path $env:APPDATA 'station.log'
        $opts = @('--path','.', '--log-file',('"' + $log + '"'),'--audio-driver','Dummy','--resolution',$size,'--fixed-fps','60','--script','res://tests/station_paths.gd','--','--isolated-test',"--size=$size")
        $proc = Start-Process -WindowStyle Hidden -FilePath $Engine -ArgumentList $opts -PassThru
        if (!$proc.WaitForExit(60000)) { $proc.Kill(); throw "Timeout $size" }
        $lines = Get-Content -LiteralPath $log -Encoding utf8
        Write-Output "$size code=$($proc.ExitCode)"
        $lines | Select-String '^STATION_OK|^BLOCK|^REFUSED|^ERROR:|SCRIPT ERROR' | Select-Object -First 4
        if ($proc.ExitCode -ne 0 -or !($lines -match '^STATION_OK') -or ($lines -match '^BLOCK|^ERROR:|SCRIPT ERROR|^REFUSED')) { $failed++ }
    }
    if ($failed) { throw "$failed failing sizes" }
} finally {
    $env:APPDATA = $oldAppData
    $env:PINSET_QA_PROFILE = $oldProfile
    Pop-Location
}
