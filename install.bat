@echo off
chcp 65001 >nul
setlocal
set "SRC=%~dp0"
if "%SRC:~-1%"=="\" set "SRC=%SRC:~0,-1%"
set "INSTALL_DIR=%LOCALAPPDATA%\AntigravityZeroGSplash"
set "AGY=%LOCALAPPDATA%\Programs\antigravity\Antigravity.exe"

echo.
echo  ================================================================
echo   Antigravity Zero-G Splash v2.2 - Native Installer
echo  ================================================================
echo.

powershell -NoProfile -ExecutionPolicy Bypass -Command ^
  "$ErrorActionPreference = 'Stop'; " ^
  "$src = '%SRC%'; " ^
  "$dst = '%INSTALL_DIR%'; " ^
  "$agy = '%AGY%'; " ^
  "if ([System.IO.Path]::GetFullPath($src).TrimEnd('\') -ne [System.IO.Path]::GetFullPath($dst).TrimEnd('\')) { " ^
  "  New-Item -ItemType Directory -Force -Path $dst | Out-Null; " ^
  "  robocopy $src $dst /E /XD .git backup /XF .state.json | Out-Null; " ^
  "}; " ^
  "$backupDir = Join-Path $dst 'backup'; " ^
  "New-Item -ItemType Directory -Force -Path $backupDir | Out-Null; " ^
  "$ws = New-Object -ComObject WScript.Shell; " ^
  "$desk = [Environment]::GetFolderPath('Desktop'); " ^
  "$startMenu = Join-Path $env:APPDATA 'Microsoft\Windows\Start Menu\Programs'; " ^
  "$targets = @( " ^
  "  @{ name='Desktop'; path=(Join-Path $desk 'Antigravity.lnk'); bak=(Join-Path $backupDir 'Desktop_Antigravity.lnk') }, " ^
  "  @{ name='StartMenu'; path=(Join-Path $startMenu 'Antigravity.lnk'); bak=(Join-Path $backupDir 'StartMenu_Antigravity.lnk') } " ^
  "); " ^
  "$vbs = Join-Path $dst 'launch-antigravity.vbs'; " ^
  "foreach ($t in $targets) { " ^
  "  if ((Test-Path $t.path) -and -not (Test-Path $t.bak)) { " ^
  "    $cur = $ws.CreateShortcut($t.path); " ^
  "    if ($cur.TargetPath -notlike '*wscript*') { Copy-Item -Force $t.path $t.bak; } " ^
  "  }; " ^
  "  if (Test-Path (Split-Path -Parent $t.path)) { " ^
  "    $lnk = $ws.CreateShortcut($t.path); " ^
  "    $lnk.TargetPath = 'wscript.exe'; " ^
  "    $lnk.Arguments = '\"' + $vbs + '\"'; " ^
  "    $lnk.WorkingDirectory = $dst; " ^
  "    if (Test-Path $agy) { $lnk.IconLocation = \"$agy,0\"; }; " ^
  "    $lnk.Description = 'Antigravity (Zero-G Awakening Splash Enabled)'; " ^
  "    $lnk.Save(); " ^
  "    Write-Host (' [OK] Bound real ' + $t.name + ' Antigravity shortcut -> Zero-G Splash'); " ^
  "  } " ^
  "}; " ^
  "$studioLnk = $ws.CreateShortcut((Join-Path $desk 'Zero-G Studio.lnk')); " ^
  "$studioLnk.TargetPath = (Join-Path $dst 'studio.bat'); " ^
  "$studioLnk.WorkingDirectory = $dst; " ^
  "if (Test-Path $agy) { $studioLnk.IconLocation = \"$agy,0\"; }; " ^
  "$studioLnk.Description = 'Antigravity Zero-G Studio Customizer'; " ^
  "$studioLnk.Save(); " ^
  "$plugSrc = Join-Path $dst 'antigravity-plugin'; " ^
  "$plugDst = Join-Path $env:USERPROFILE '.gemini\config\plugins\antigravity-splash'; " ^
  "if (Test-Path $plugSrc) { " ^
  "  if (Test-Path $plugDst) { Remove-Item -Recurse -Force $plugDst }; " ^
  "  Copy-Item -Recurse -Force $plugSrc $plugDst; " ^
  "  $mcpFile = Join-Path $plugDst 'mcp-server.mjs'; " ^
  "  $mcpCfg = @{ mcpServers = @{ 'antigravity-splash' = @{ command='node'; args=@($mcpFile); env=@{ AGY_SPLASH_HOME=$dst } } } }; " ^
  "  [System.IO.File]::WriteAllText((Join-Path $plugDst 'mcp_config.json'), ($mcpCfg | ConvertTo-Json -Depth 6), [System.Text.UTF8Encoding]::new($false)); " ^
  "  Write-Host (' [OK] Installed Antigravity plugin + MCP server -> ' + $plugDst); " ^
  "}"

if %errorlevel% equ 0 (
  echo.
  echo  Done! Just double-click your normal "Antigravity" desktop icon to launch with animation!
  echo  Double-click "Zero-G Studio" or ask Antigravity in chat to switch themes/characters anytime.
) else (
  echo.
  echo  [ERROR] Installation encountered an error.
)
echo.
pause
