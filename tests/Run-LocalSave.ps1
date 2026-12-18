param([string]$Engine = "$HOME/Desktop/Godot_v4.8-stable_win64.exe")
$ErrorActionPreference = 'Stop'
$oldAppData = $env:APPDATA
$oldProfile = $env:PINSET_QA_PROFILE
Push-Location (Split-Path $PSScriptRoot -Parent)
try {
    $env:APPDATA = (New-Item -ItemType Directory -Path (Join-Path $PWD (".godot/local-save-" + [guid]::NewGuid()))).FullName
    $env:PINSET_QA_PROFILE = $env:APPDATA
    foreach ($phase in 'write','read') {
        $log = Join-Path $env:APPDATA "$phase.log"
        $opts = @('--path','.', '--log-file',('"' + $log + '"'),'--headless','--fixed-fps','60','--script','res://tests/local_save_paths.gd','--','--isolated-test',"--$phase")
        $proc = Start-Process -WindowStyle Hidden -FilePath $Engine -ArgumentList $opts -PassThru
        if (!$proc.WaitForExit(30000)) { $proc.Kill(); throw "Timeout $phase" }
        $lines = Get-Content -LiteralPath $log -Encoding utf8
        $lines | Select-String '^PASS|^ERROR:|SCRIPT ERROR|^QA |^Unable'
        if ($proc.ExitCode -ne 0 -or !($lines -match '^PASS') -or ($lines -match '^ERROR:|SCRIPT ERROR')) { throw "Failed $log" }
    }
} finally {
    $env:APPDATA = $oldAppData
    $env:PINSET_QA_PROFILE = $oldProfile
    Pop-Location
}
