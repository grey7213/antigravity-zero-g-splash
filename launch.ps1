param(
    [switch]$PreviewOnly
)

$ErrorActionPreference = "SilentlyContinue"
$Root = Split-Path -Parent $MyInvocation.MyCommand.Path
$ConfigPath = Join-Path $Root "config.json"
$PresetsDir = Join-Path $Root "presets"
$StatePath = Join-Path $Root ".state.json"
$SplashDir = Join-Path $Root "splash"
$SplashHtml = Join-Path $SplashDir "index.html"
$RuntimeConfigJs = Join-Path $SplashDir "runtime-config.js"

# 1. Load user config.json with safe defaults
$cfg = [ordered]@{
    userName = ""
    playMode = "fixed"
    activePreset = "01-eclipse-sovereign"
    theme = "eclipse-gold"
    customColors = @{ enabled = $false; primary = "#F5B73B"; secondary = "#5CE1E6"; bg = "#07080D" }
    fxStyle = "sakuga-slash"
    astrolabeStyle = "armillary"
    revealStyle = "laser-vertical"
    particleDensity = "high"
    shakeIntensity = 1.0
    mouseParallax = $true
    durationSec = 6.5
    tagline = "Beyond the stars, gravity lets go."
    subtitleCn = "引力失重 · 异瞳觉醒"
    rarityTag = "01 // ECLIPSE SOVEREIGN"
    lateNightGreeting = $true
    showRarityBadge = $true
    enableSound = $true
    customAudio = ""
    customVoice = ""
    customImage = ""
    customClosedImage = ""
    antigravityPath = ""
}

if (Test-Path $ConfigPath) {
    try {
        $raw = Get-Content -Path $ConfigPath -Raw -Encoding UTF8 | ConvertFrom-Json
        foreach ($prop in $raw.PSObject.Properties) {
            if ($null -ne $prop.Value) {
                $cfg[$prop.Name] = $prop.Value
            }
        }
    } catch {}
}

if ([string]::IsNullOrWhiteSpace($cfg.userName)) {
    $cfg.userName = $env:USERNAME
}
if ([string]::IsNullOrWhiteSpace($cfg.userName)) {
    $cfg.userName = "Pilot"
}

# 2. Resolve playMode (fixed / random / sequential) & merge preset
$allPresets = @()
foreach ($d in (Get-ChildItem -Path $PresetsDir -Directory -ErrorAction SilentlyContinue | Sort-Object Name)) {
    $pj = Join-Path $d.FullName "preset.json"
    if (Test-Path $pj) {
        try {
            $allPresets += (Get-Content -Path $pj -Raw -Encoding UTF8 | ConvertFrom-Json)
        } catch {}
    }
}

$chosenPreset = $null
if ($allPresets.Count -gt 0) {
    if ($cfg.playMode -eq "random") {
        $chosenPreset = $allPresets | Get-Random
    } elseif ($cfg.playMode -eq "sequential") {
        $idx = 0
        if (Test-Path $StatePath) {
            try {
                $st = Get-Content -Path $StatePath -Raw -Encoding UTF8 | ConvertFrom-Json
                $idx = ([int]$st.seqIndex + 1) % $allPresets.Count
            } catch {}
        }
        $chosenPreset = $allPresets[$idx]
        [System.IO.File]::WriteAllText($StatePath, (@{ seqIndex = $idx } | ConvertTo-Json -Compress), [System.Text.UTF8Encoding]::new($false))
    } else {
        $chosenPreset = $allPresets | Where-Object { $_.id -eq $cfg.activePreset } | Select-Object -First 1
    }
}

if ($chosenPreset -and $cfg.playMode -ne "fixed") {
    if ($chosenPreset.theme) { $cfg.theme = $chosenPreset.theme }
    if ($chosenPreset.fxStyle) { $cfg.fxStyle = $chosenPreset.fxStyle }
    if ($chosenPreset.astrolabeStyle) { $cfg.astrolabeStyle = $chosenPreset.astrolabeStyle }
    if ($chosenPreset.revealStyle) { $cfg.revealStyle = $chosenPreset.revealStyle }
    if ($chosenPreset.tagline) { $cfg.tagline = $chosenPreset.tagline }
    if ($chosenPreset.subtitleCn) { $cfg.subtitleCn = $chosenPreset.subtitleCn }
    if ($chosenPreset.rarityTag) { $cfg.rarityTag = $chosenPreset.rarityTag }
    $cfg.customAudio = if ($chosenPreset.audio -and -not $chosenPreset.audio.StartsWith("splash/")) { $chosenPreset.audio } else { "" }
    $cfg.customVoice = if ($chosenPreset.voice) { $chosenPreset.voice } else { "" }
    $cfg.customImage = ""
    $cfg.customClosedImage = ""
} elseif ($chosenPreset) {
    if ($chosenPreset.rarityTag) { $cfg.rarityTag = $chosenPreset.rarityTag }
}

function Resolve-RelUri {
    param([string]$RelPath)
    if ([string]::IsNullOrWhiteSpace($RelPath)) { return "" }
    $cand = $RelPath
    if (-not [System.IO.Path]::IsPathRooted($cand)) {
        $cand = Join-Path $Root $cand
    }
    if (Test-Path $cand) {
        return ([System.Uri](Resolve-Path $cand).Path).AbsoluteUri
    }
    return ""
}

$artUrlsPayload = $null
if ($chosenPreset -and [string]::IsNullOrWhiteSpace($cfg.customImage)) {
    $sketchRel = if ($chosenPreset.sketchInk) { $chosenPreset.sketchInk } else { $chosenPreset.blueprint }
    $invRel = if ($chosenPreset.impactInvert) { $chosenPreset.impactInvert } else { $chosenPreset.impactBw }
    $crimRel = if ($chosenPreset.impactCrimson) { $chosenPreset.impactCrimson } else { $chosenPreset.impactGold }
    $artUrlsPayload = [ordered]@{
        closed = Resolve-RelUri $chosenPreset.closed
        awake = Resolve-RelUri $chosenPreset.awake
        sketchInk = Resolve-RelUri $sketchRel
        impactInvert = Resolve-RelUri $invRel
        impactCrimson = Resolve-RelUri $crimRel
    }
}

# 3. Write splash/runtime-config.js
$runtimePayload = [ordered]@{
    userName = $cfg.userName
    playMode = $cfg.playMode
    activePreset = if ($chosenPreset) { $chosenPreset.id } else { $cfg.activePreset }
    theme = $cfg.theme
    customColors = $cfg.customColors
    fxStyle = $cfg.fxStyle
    astrolabeStyle = $cfg.astrolabeStyle
    revealStyle = $cfg.revealStyle
    particleDensity = $cfg.particleDensity
    shakeIntensity = [double]$cfg.shakeIntensity
    mouseParallax = [bool]$cfg.mouseParallax
    durationSec = [double]$cfg.durationSec
    tagline = $cfg.tagline
    subtitleCn = $cfg.subtitleCn
    rarityTag = $cfg.rarityTag
    lateNightGreeting = [bool]$cfg.lateNightGreeting
    showRarityBadge = [bool]$cfg.showRarityBadge
    enableSound = [bool]$cfg.enableSound
    artUrls = $artUrlsPayload
    customImageUrl = Resolve-RelUri $cfg.customImage
    customClosedImageUrl = Resolve-RelUri $cfg.customClosedImage
    customAudioUrl = Resolve-RelUri $cfg.customAudio
    customVoiceUrl = Resolve-RelUri $cfg.customVoice
    previewOnly = [bool]$PreviewOnly
}
$jsonStr = $runtimePayload | ConvertTo-Json -Depth 6 -Compress
[System.IO.File]::WriteAllText($RuntimeConfigJs, "window.__AGY_SPLASH_CONFIG = $jsonStr;", [System.Text.UTF8Encoding]::new($false))

# 4. Locate Antigravity.exe (never modified or patched)
function Find-AntigravityExe {
    param([string]$ConfiguredPath)
    $candidates = @()
    if (-not [string]::IsNullOrWhiteSpace($ConfiguredPath)) { $candidates += $ConfiguredPath }
    $candidates += @(
        (Join-Path $env:LOCALAPPDATA "Programs\antigravity\Antigravity.exe"),
        (Join-Path $env:ProgramFiles "Antigravity\Antigravity.exe"),
        (Join-Path ${env:ProgramFiles(x86)} "Antigravity\Antigravity.exe")
    )
    foreach ($p in $candidates) {
        if ($p -and (Test-Path $p)) { return $p }
    }
    return $null
}

if (-not $PreviewOnly) {
    $agyExe = Find-AntigravityExe -ConfiguredPath $cfg.antigravityPath
    if ($agyExe) {
        Start-Process -FilePath $agyExe | Out-Null
    }
}

# 5. Prefer Google Chrome FIRST (zero MS sync modal!), fallback to Edge with sync/FRE disabled
$chromeCandidates = @(
    "C:\Program Files\Google\Chrome\Application\chrome.exe",
    "C:\Program Files (x86)\Google\Chrome\Application\chrome.exe",
    (Join-Path $env:LOCALAPPDATA "Google\Chrome\Application\chrome.exe")
)
$edgeCandidates = @(
    "C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
    "C:\Program Files\Microsoft\Edge\Application\msedge.exe"
)

$chromeExe = $chromeCandidates | Where-Object { Test-Path $_ } | Select-Object -First 1
$edgeExe = $edgeCandidates | Where-Object { Test-Path $_ } | Select-Object -First 1
$browser = if ($chromeExe) { $chromeExe } else { $edgeExe }

if (-not $browser -or -not (Test-Path $SplashHtml)) {
    exit 0
}

$splashUri = ([System.Uri](Resolve-Path $SplashHtml).Path).AbsoluteUri
$tempProfile = Join-Path $env:TEMP ("agy_splash_" + [System.Guid]::NewGuid().ToString("N").Substring(0, 8))
New-Item -ItemType Directory -Force -Path $tempProfile | Out-Null

# True borderless --kiosk covers 100% of screen including Windows Taskbar
if ($chromeExe) {
    $argsList = @(
        "--kiosk",
        "`"$splashUri`"",
        "--guest",
        "--no-first-run",
        "--no-default-browser-check",
        "--disable-sync",
        "--disable-features=TranslateUI",
        "--autoplay-policy=no-user-gesture-required",
        "--user-data-dir=`"$tempProfile`""
    )
} else {
    $argsList = @(
        "--kiosk",
        "`"$splashUri`"",
        "--edge-kiosk-type=fullscreen",
        "--guest",
        "--no-first-run",
        "--no-default-browser-check",
        "--disable-sync",
        "--disable-features=msImplicitSignIn,msEdgeAccountConsistency,msEdgeFRE,msFre,msEdgeOnRamp,msEdgeSync,TranslateUI",
        "--autoplay-policy=no-user-gesture-required",
        "--user-data-dir=`"$tempProfile`""
    )
}

Add-Type @"
using System;
using System.Runtime.InteropServices;
public class AgyWin32 {
    [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr hWnd);
    [DllImport("user32.dll")] public static extern bool ShowWindowAsync(IntPtr hWnd, int nCmdShow);
    [DllImport("user32.dll")] public static extern bool SetWindowPos(IntPtr hWnd, IntPtr hWndInsertAfter, int X, int Y, int cx, int cy, uint uFlags);
}
"@

$splashProc = Start-Process -FilePath $browser -ArgumentList $argsList -PassThru
$maxWaitMs = [int](([double]$cfg.durationSec + 3.5) * 1000)
$sw = [System.Diagnostics.Stopwatch]::StartNew()
$pinnedTopmost = $false
$HWND_TOPMOST = [IntPtr](-1)

while ($splashProc -and -not $splashProc.HasExited -and $sw.ElapsedMilliseconds -lt $maxWaitMs) {
    $splashProc.Refresh()
    if (-not $pinnedTopmost -and $splashProc.MainWindowHandle -ne 0) {
        [AgyWin32]::SetWindowPos($splashProc.MainWindowHandle, $HWND_TOPMOST, 0, 0, 0, 0, 0x0003) | Out-Null
        [AgyWin32]::SetForegroundWindow($splashProc.MainWindowHandle) | Out-Null
        $pinnedTopmost = $true
    }
    if ($splashProc.MainWindowTitle -like "*__AGY_DONE__*") {
        break
    }
    Start-Sleep -Milliseconds 50
}

if ($splashProc -and -not $splashProc.HasExited) {
    try { $splashProc.CloseMainWindow() | Out-Null } catch {}
    Start-Sleep -Milliseconds 80
    if (-not $splashProc.HasExited) {
        Stop-Process -Id $splashProc.Id -Force -ErrorAction SilentlyContinue
    }
}

Remove-Item -Path $tempProfile -Recurse -Force -ErrorAction SilentlyContinue

# 6. Bring Antigravity window cleanly to foreground
if (-not $PreviewOnly) {
    $target = Get-Process -Name "Antigravity" -ErrorAction SilentlyContinue | Where-Object { $_.MainWindowHandle -ne 0 } | Select-Object -First 1
    if ($target) {
        [AgyWin32]::ShowWindowAsync($target.MainWindowHandle, 9) | Out-Null
        [AgyWin32]::SetForegroundWindow($target.MainWindowHandle) | Out-Null
    }
}
