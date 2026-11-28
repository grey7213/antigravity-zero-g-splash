param(
    [switch]$HeadlessTest
)

$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $MyInvocation.MyCommand.Path
$ConfigPath = Join-Path $Root "config.json"
$PresetsDir = Join-Path $Root "presets"
$CustomDir = Join-Path $Root "custom"
$RuntimeConfigJs = Join-Path $Root "splash\runtime-config.js"

# Ensure base folders exist
New-Item -ItemType Directory -Force -Path $PresetsDir, $CustomDir | Out-Null

function Get-MimeType {
    param([string]$Path)
    switch ([System.IO.Path]::GetExtension($Path).ToLowerInvariant()) {
        ".html" { "text/html; charset=utf-8" }
        ".js"   { "application/javascript; charset=utf-8" }
        ".css"  { "text/css; charset=utf-8" }
        ".json" { "application/json; charset=utf-8" }
        ".png"  { "image/png" }
        ".jpg"  { "image/jpeg" }
        ".jpeg" { "image/jpeg" }
        ".webp" { "image/webp" }
        ".mp3"  { "audio/mpeg" }
        ".wav"  { "audio/wav" }
        ".ogg"  { "audio/ogg" }
        default { "application/octet-stream" }
    }
}

function Get-StateJson {
    $cfgObj = @{}
    if (Test-Path $ConfigPath) {
        $cfgObj = Get-Content -Path $ConfigPath -Raw -Encoding UTF8 | ConvertFrom-Json
    }
    $presets = @()
    foreach ($dir in (Get-ChildItem -Path $PresetsDir -Directory -ErrorAction SilentlyContinue | Sort-Object Name)) {
        $pJson = Join-Path $dir.FullName "preset.json"
        if (Test-Path $pJson) {
            try {
                $pObj = Get-Content -Path $pJson -Raw -Encoding UTF8 | ConvertFrom-Json
                $presets += $pObj
            } catch {}
        }
    }
    $customFiles = @(Get-ChildItem -Path $CustomDir -File -ErrorAction SilentlyContinue | Where-Object { $_.Name -ne "README.txt" } | Select-Object -ExpandProperty Name)
    return ([ordered]@{
        config = $cfgObj
        presets = $presets
        customFiles = $customFiles
        detectedUser = $env:USERNAME
    } | ConvertTo-Json -Depth 6)
}

function Write-RuntimeConfigFromConfig {
    param($CfgObj)
    $user = if ([string]::IsNullOrWhiteSpace($CfgObj.userName)) { $env:USERNAME } else { $CfgObj.userName }
    $artUrls = $null
    if ($CfgObj.activePreset -and [string]::IsNullOrWhiteSpace($CfgObj.customImage)) {
        $pj = Join-Path $PresetsDir "$($CfgObj.activePreset)\preset.json"
        if (Test-Path $pj) {
            try {
                $pObj = Get-Content -Path $pj -Raw -Encoding UTF8 | ConvertFrom-Json
                if ($pObj.blueprint -or $pObj.sketchInk) {
                    $sk = if ($pObj.sketchInk) { $pObj.sketchInk } else { $pObj.blueprint }
                    $inv = if ($pObj.impactInvert) { $pObj.impactInvert } else { $pObj.impactBw }
                    $crim = if ($pObj.impactCrimson) { $pObj.impactCrimson } else { $pObj.impactGold }
                    $artUrls = [ordered]@{
                        closed = if ($pObj.closed) { "../" + ($pObj.closed -replace "\\","/") } else { "" }
                        awake = if ($pObj.awake) { "../" + ($pObj.awake -replace "\\","/") } else { "" }
                        sketchInk = if ($sk) { "../" + ($sk -replace "\\","/") } else { "" }
                        impactInvert = if ($inv) { "../" + ($inv -replace "\\","/") } else { "" }
                        impactCrimson = if ($crim) { "../" + ($crim -replace "\\","/") } else { "" }
                    }
                }
            } catch {}
        }
    }
    $payload = [ordered]@{
        userName = $user
        playMode = $CfgObj.playMode
        activePreset = $CfgObj.activePreset
        theme = $CfgObj.theme
        customColors = $CfgObj.customColors
        fxStyle = $CfgObj.fxStyle
        astrolabeStyle = $CfgObj.astrolabeStyle
        revealStyle = $CfgObj.revealStyle
        particleDensity = $CfgObj.particleDensity
        shakeIntensity = $CfgObj.shakeIntensity
        mouseParallax = [bool]$CfgObj.mouseParallax
        durationSec = [double]$CfgObj.durationSec
        tagline = $CfgObj.tagline
        subtitleCn = $CfgObj.subtitleCn
        rarityTag = $CfgObj.rarityTag
        lateNightGreeting = [bool]$CfgObj.lateNightGreeting
        showRarityBadge = [bool]$CfgObj.showRarityBadge
        enableSound = [bool]$CfgObj.enableSound
        artUrls = $artUrls
        customImageUrl = if ($CfgObj.customImage) { "../" + ($CfgObj.customImage -replace "\\","/") } else { "" }
        customClosedImageUrl = if ($CfgObj.customClosedImage) { "../" + ($CfgObj.customClosedImage -replace "\\","/") } else { "" }
        customAudioUrl = if ($CfgObj.customAudio) { "../" + ($CfgObj.customAudio -replace "\\","/") } else { "" }
        customVoiceUrl = if ($CfgObj.customVoice) { "../" + ($CfgObj.customVoice -replace "\\","/") } else { "" }
    }
    $js = "window.__AGY_SPLASH_CONFIG = " + ($payload | ConvertTo-Json -Depth 6 -Compress) + ";"
    [System.IO.File]::WriteAllText($RuntimeConfigJs, $js, [System.Text.UTF8Encoding]::new($false))
}

# Pick free TCP port
$tcp = [System.Net.Sockets.TcpListener]::new([System.Net.IPAddress]::Loopback, 0)
$tcp.Start()
$port = $tcp.LocalEndpoint.Port
$tcp.Stop()

$prefix = "http://localhost:$port/"
$listener = [System.Net.HttpListener]::new()
$listener.Prefixes.Add($prefix)
$listener.Start()

$browserProc = $null
$tempProfile = $null

if (-not $HeadlessTest) {
    $chromeFirst = @(
        "C:\Program Files\Google\Chrome\Application\chrome.exe",
        "C:\Program Files (x86)\Google\Chrome\Application\chrome.exe",
        (Join-Path $env:LOCALAPPDATA "Google\Chrome\Application\chrome.exe")
    )
    $edgeFallback = @(
        "C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
        "C:\Program Files\Microsoft\Edge\Application\msedge.exe"
    )
    $browserExe = ($chromeFirst + $edgeFallback) | Where-Object { Test-Path $_ } | Select-Object -First 1
    if ($browserExe) {
        $tempProfile = Join-Path $env:TEMP ("agy_studio_" + [System.Guid]::NewGuid().ToString("N").Substring(0, 8))
        New-Item -ItemType Directory -Force -Path $tempProfile | Out-Null
        $studioUrl = "${prefix}studio/index.html"
        $browserProc = Start-Process -FilePath $browserExe -ArgumentList @(
            "--app=$studioUrl",
            "--window-size=1420,880",
            "--guest",
            "--no-first-run",
            "--no-default-browser-check",
            "--disable-sync",
            "--disable-features=msImplicitSignIn,msEdgeAccountConsistency,msEdgeFRE,msFre",
            "--user-data-dir=`"$tempProfile`""
        ) -PassThru
    }
} else {
    Write-Host "STUDIO_PORT=$port"
}

function Send-Json {
    param($Resp, [string]$Json, [int]$Status = 200)
    $bytes = [System.Text.Encoding]::UTF8.GetBytes($Json)
    $Resp.StatusCode = $Status
    $Resp.ContentType = "application/json; charset=utf-8"
    $Resp.ContentLength64 = $bytes.Length
    $Resp.OutputStream.Write($bytes, 0, $bytes.Length)
    $Resp.OutputStream.Close()
}

try {
    $running = $true
    while ($running) {
        if ($browserProc -and $browserProc.HasExited) {
            break
        }
        $ctxTask = $listener.GetContextAsync()
        while (-not $ctxTask.Wait(250)) {
            if ($browserProc -and $browserProc.HasExited) {
                $running = $false
                break
            }
        }
        if (-not $running) { break }
        $ctx = $ctxTask.Result
        $req = $ctx.Request
        $resp = $ctx.Response
        $path = $req.Url.AbsolutePath

        try {
            if ($req.HttpMethod -eq "GET" -and $path -eq "/favicon.ico") {
                $resp.StatusCode = 204
                $resp.OutputStream.Close()
            }
            elseif ($req.HttpMethod -eq "GET" -and $path -eq "/api/state") {
                Send-Json $resp (Get-StateJson)
            }
            elseif ($req.HttpMethod -eq "POST" -and $path -eq "/api/save-config") {
                $reader = [System.IO.StreamReader]::new($req.InputStream, [System.Text.Encoding]::UTF8)
                $body = $reader.ReadToEnd()
                $obj = $body | ConvertFrom-Json
                $pretty = $obj | ConvertTo-Json -Depth 6
                [System.IO.File]::WriteAllText($ConfigPath, $pretty, [System.Text.UTF8Encoding]::new($false))
                Write-RuntimeConfigFromConfig $obj
                Send-Json $resp '{"ok":true}'
            }
            elseif ($req.HttpMethod -eq "POST" -and $path -eq "/api/upload") {
                $reader = [System.IO.StreamReader]::new($req.InputStream, [System.Text.Encoding]::UTF8)
                $body = $reader.ReadToEnd()
                $data = $body | ConvertFrom-Json
                $ext = [System.IO.Path]::GetExtension([string]$data.filename).ToLowerInvariant()
                if ($ext -notin @(".png", ".jpg", ".jpeg", ".webp", ".mp3", ".wav", ".ogg")) {
                    Send-Json $resp '{"ok":false,"error":"Unsupported file extension"}' 400
                    continue
                }
                $presetId = ([string]$data.preset) -replace "[^a-zA-Z0-9_-]", ""
                if ([string]::IsNullOrWhiteSpace($presetId)) { $presetId = "custom-pack" }
                $slot = ([string]$data.slot) -replace "[^a-zA-Z0-9_-]", ""
                $targetDir = Join-Path $PresetsDir $presetId
                New-Item -ItemType Directory -Force -Path $targetDir | Out-Null

                $saveName = "${slot}${ext}"
                $savePath = Join-Path $targetDir $saveName
                $b64 = [string]$data.base64
                if ($b64 -match "^data:[^;]+;base64,(.+)$") { $b64 = $Matches[1] }
                $rawBytes = [System.Convert]::FromBase64String($b64)
                [System.IO.File]::WriteAllBytes($savePath, $rawBytes)

                # Update or create preset.json
                $pJson = Join-Path $targetDir "preset.json"
                if (Test-Path $pJson) {
                    $pObj = Get-Content -Path $pJson -Raw -Encoding UTF8 | ConvertFrom-Json
                } else {
                    $pObj = [pscustomobject]@{
                        id = $presetId
                        name = if ($data.presetName) { [string]$data.presetName } else { $presetId }
                        theme = "eclipse-gold"
                        fxStyle = "sakuga-slash"
                        astrolabeStyle = "armillary"
                        revealStyle = "laser-vertical"
                        tagline = "Beyond the stars, gravity lets go."
                        subtitleCn = "自定义星骸 · 协议觉醒"
                        rarityTag = "CUSTOM // MJ"
                        closed = ""
                        awake = ""
                        blueprint = ""
                        impactBw = ""
                        impactGold = ""
                        audio = "splash/assets/sfx_ignition.mp3"
                        voice = ""
                    }
                }
                $relPath = "presets/$presetId/$saveName"
                if ($slot -eq "awake") { $pObj.awake = $relPath }
                elseif ($slot -eq "closed") { $pObj.closed = $relPath }
                elseif ($slot -eq "audio") { $pObj.audio = $relPath }
                elseif ($slot -eq "voice") { $pObj.voice = $relPath }

                [System.IO.File]::WriteAllText($pJson, ($pObj | ConvertTo-Json -Depth 6), [System.Text.UTF8Encoding]::new($false))
                Send-Json $resp ([ordered]@{ ok = $true; relPath = $relPath; preset = $pObj } | ConvertTo-Json -Depth 6)
            }
            elseif ($req.HttpMethod -eq "POST" -and $path -eq "/api/preview") {
                $launchPs1 = Join-Path $Root "launch.ps1"
                Start-Process -FilePath "powershell.exe" -ArgumentList @("-NoProfile", "-WindowStyle", "Hidden", "-ExecutionPolicy", "Bypass", "-File", "`"$launchPs1`"", "-PreviewOnly") | Out-Null
                Send-Json $resp '{"ok":true}'
            }
            elseif ($req.HttpMethod -eq "POST" -and $path -eq "/api/shutdown") {
                Send-Json $resp '{"ok":true}'
                $running = $false
            }
            else {
                # Static file server locked inside $Root
                $rel = $path.TrimStart("/") -replace "/", "\"
                if ([string]::IsNullOrWhiteSpace($rel)) { $rel = "studio\index.html" }
                $full = [System.IO.Path]::GetFullPath((Join-Path $Root $rel))
                $rootFull = [System.IO.Path]::GetFullPath($Root)
                if (-not $full.StartsWith($rootFull, [System.StringComparison]::OrdinalIgnoreCase) -or -not (Test-Path $full -PathType Leaf)) {
                    $resp.StatusCode = 404
                    $resp.OutputStream.Close()
                    continue
                }
                $bytes = [System.IO.File]::ReadAllBytes($full)
                $resp.StatusCode = 200
                $resp.ContentType = Get-MimeType $full
                $resp.ContentLength64 = $bytes.Length
                $resp.OutputStream.Write($bytes, 0, $bytes.Length)
                $resp.OutputStream.Close()
            }
        } catch {
            try {
                Send-Json $resp ([ordered]@{ ok = $false; error = $_.Exception.Message } | ConvertTo-Json) 500
            } catch {}
        }
    }
}
finally {
    $listener.Stop()
    $listener.Close()
    if ($tempProfile) {
        Remove-Item -Path $tempProfile -Recurse -Force -ErrorAction SilentlyContinue
    }
}
