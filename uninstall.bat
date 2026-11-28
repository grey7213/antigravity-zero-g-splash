@echo off
chcp 65001 >nul
setlocal
set "INSTALL_DIR=%LOCALAPPDATA%\AntigravityZeroGSplash"
set "AGY=%LOCALAPPDATA%\Programs\antigravity\Antigravity.exe"

echo.
echo  [Antigravity Zero-G Splash] Restoring original Antigravity shortcuts...
echo.

powershell -NoProfile -ExecutionPolicy Bypass -Command ^
  "$dst = '%INSTALL_DIR%'; " ^
  "$agy = '%AGY%'; " ^
  "$backupDir = Join-Path $dst 'backup'; " ^
  "$ws = New-Object -ComObject WScript.Shell; " ^
  "$desk = [Environment]::GetFolderPath('Desktop'); " ^
  "$startMenu = Join-Path $env:APPDATA 'Microsoft\Windows\Start Menu\Programs'; " ^
  "$targets = @( " ^
  "  @{ name='Desktop'; path=(Join-Path $desk 'Antigravity.lnk'); bak=(Join-Path $backupDir 'Desktop_Antigravity.lnk') }, " ^
  "  @{ name='StartMenu'; path=(Join-Path $startMenu 'Antigravity.lnk'); bak=(Join-Path $backupDir 'StartMenu_Antigravity.lnk') } " ^
  "); " ^
  "foreach ($t in $targets) { " ^
  "  if (Test-Path $t.bak) { Copy-Item -Force $t.bak $t.path; Write-Host (' [OK] Restored ' + $t.name + ' shortcut from backup.'); } " ^
  "  elseif ((Test-Path $t.path) -and (Test-Path $agy)) { " ^
  "    $lnk = $ws.CreateShortcut($t.path); $lnk.TargetPath = $agy; $lnk.Arguments = ''; $lnk.WorkingDirectory = (Split-Path -Parent $agy); $lnk.IconLocation = \"$agy,0\"; $lnk.Save(); " ^
  "    Write-Host (' [OK] Reset ' + $t.name + ' shortcut to Antigravity.exe.'); " ^
  "  } " ^
  "}; " ^
  "foreach ($extra in @('Zero-G Studio.lnk', 'Antigravity Zero-G.lnk')) { " ^
  "  $ep = Join-Path $desk $extra; if (Test-Path $ep) { Remove-Item -Force $ep }; " ^
  "}; " ^
  "$plugDst = Join-Path $env:USERPROFILE '.gemini\config\plugins\antigravity-splash'; " ^
  "if (Test-Path $plugDst) { Remove-Item -Recurse -Force $plugDst; Write-Host ' [OK] Removed Antigravity companion plugin.'; }"

echo.
pause
