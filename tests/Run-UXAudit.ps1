param(
    [string]$Engine = "$HOME/Desktop/Godot_v4.8-stable_win64.exe",
    [string[]]$Sizes = @("390x844","844x390","1280x720","1920x1080"),
    [ValidateSet("first","reload","direct","double","hold","seed","anchor","layout","soak","cycles","campaign","swipe","lesson","starter")]
    [string[]]$Phases = @("first","reload","direct","double","hold","seed","anchor","layout","swipe","lesson","starter","soak","cycles"),
    [switch]$Screenshots,
    [switch]$ProbeDelay,
    [switch]$ReopenBoard
)
$ErrorActionPreference = "Stop"
$oldAppData = $env:APPDATA
$oldProfile = $env:PINSET_QA_PROFILE
$errorsFound = 0
Push-Location (Split-Path $PSScriptRoot -Parent)
try {
    $out = Join-Path $PWD (".godot/ux-" + [guid]::NewGuid())
    Write-Output $out
    foreach ($size in $Sizes) {
        if ($size -notmatch '^[1-9]\d{2,3}x[1-9]\d{2,3}$') { throw "Invalid dimensions" }
        foreach ($phase in $Phases) {
            if ($phase -in @("soak","cycles") -and $size -ne $Sizes[0]) { continue }
            $profile = if ($phase -eq "reload") { "first" } else { $phase }
            $dir = New-Item -ItemType Directory -Force -Path (Join-Path $out "$size-$profile")
            $env:APPDATA = $dir.FullName
            $env:PINSET_QA_PROFILE = $dir.FullName
            $log = Join-Path $dir.FullName "$phase.log"
            $script = if ($phase -eq "campaign") { "campaign_paths" } else { "ui_audit" }
            $opts = @('--path','.', '--log-file',('"' + $log + '"'),'--audio-driver','Dummy','--resolution',$size,'--fixed-fps','60')
            if (!$Screenshots -or $phase -eq "soak") { $opts += '--headless' }
            $opts += @('--script',"res://tests/$script.gd",'--','--isolated-test',"--phase=$phase","--size=$size",'--trace-clicks')
            if ($size -in @("320x568","360x740","390x844","430x932","844x390","768x1024","1024x768")) { $opts += '--touch-ui' }
            if ($ProbeDelay) { $opts += '--probe-delay' }
            if ($ReopenBoard) { $opts += '--reopen-board' }
            $proc = Start-Process -WindowStyle Hidden -FilePath $Engine -ArgumentList $opts -PassThru
            if (!$proc.WaitForExit(320000)) { $proc.Kill(); throw "Timeout $size $phase" }
            $report = Get-Content -Encoding utf8 -LiteralPath $log
            $lines = $report | Select-String 'AUDIT_END|CAMPAIGN_OK|^BLOCK |^FINDING|SCRIPT ERROR|^ERROR:|^REFUSED|^SOAK |^CYCLES '
            Write-Output "$size $phase code=$($proc.ExitCode)"
            $lines | Select-Object -First 6 | ForEach-Object { Write-Output $_.Line }
            if ($proc.ExitCode -ne 0 -or ($report -match 'SCRIPT ERROR|^ERROR:|^BLOCK |^FINDING') -or !($report -match 'AUDIT_END|CAMPAIGN_OK')) { $errorsFound++ }
            if ($report -match 'Parse Error|Compile Error|^REFUSED') { throw "Check $log" }
        }
    }
} finally {
    $env:APPDATA = $oldAppData
    $env:PINSET_QA_PROFILE = $oldProfile
    Pop-Location
}
if ($errorsFound) { throw "$errorsFound checks need review. See $out" }
