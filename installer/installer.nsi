; Installs for the current user only, so Windows does not ask for admin rights.
Unicode true
!include "MUI2.nsh"
!include "FileFunc.nsh"
!define APP "Flop & Loot"
!define KEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\FlopAndLoot"
Name "Flop & Loot" "Flop && Loot"
OutFile "${OUTPUT}"
RequestExecutionLevel user
InstallDir "$LOCALAPPDATA\Programs\Flop and Loot"
InstallDirRegKey HKCU "${KEY}" "InstallLocation"
SetCompressor /SOLID lzma
VIProductVersion "${VERSION}.0"
VIAddVersionKey "ProductName" "${APP}"
VIAddVersionKey "FileDescription" "${APP} setup"
VIAddVersionKey "FileVersion" "${VERSION}"
VIAddVersionKey "LegalCopyright" "Copyright (c) 2026 scyp101"
!define MUI_ICON "../src/App/icon.ico"
!define MUI_UNICON "../src/App/icon.ico"
!define MUI_FINISHPAGE_RUN "$INSTDIR\FlopAndLoot.exe"
!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_DIRECTORY
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "English"

; The app cannot be replaced while it runs. A silent update waits up to 20 seconds for it to close by itself.
!macro StopIfRunning
  StrCpy $1 0
  retry:
  ClearErrors
  IfFileExists "$INSTDIR\FlopAndLoot.exe" 0 free
  FileOpen $0 "$INSTDIR\FlopAndLoot.exe" a
  IfErrors 0 closed
    IfSilent 0 ask
    IntOp $1 $1 + 1
    IntCmp $1 40 giveup 0 giveup
    Sleep 500
    Goto retry
    ask:
    MessageBox MB_RETRYCANCEL "Flop & Loot is open. Close it, then press Retry." IDRETRY retry
  giveup:
    Abort
  closed:
  FileClose $0
  free:
!macroend

; After an update from inside the app, open it again, also when the update did not work.
!macro Relaunch
  IfSilent 0 done
  ${GetParameters} $0
  ClearErrors
  ${GetOptions} $0 "/RELAUNCH" $1
  IfErrors done
  Exec '"$INSTDIR\FlopAndLoot.exe"'
  done:
!macroend
Function .onInstSuccess
  !insertmacro Relaunch
FunctionEnd
Function .onInstFailed
  !insertmacro Relaunch
FunctionEnd

Section
  !insertmacro StopIfRunning
  SetOutPath "$INSTDIR"
  File "${SOURCE}\FlopAndLoot.exe"
  File "${SOURCE}\README.md"
  File "${SOURCE}\CHANGELOG.md"
  File "${SOURCE}\LICENSE"
  File "${SOURCE}\THIRD-PARTY-NOTICES.md"
  SetOutPath "$INSTDIR\wwwroot"
  File "${SOURCE}\wwwroot\*.*"
  SetOutPath "$INSTDIR\wwwroot\fonts"
  File "${SOURCE}\wwwroot\fonts\*.*"
  SetOutPath "$INSTDIR"
  WriteUninstaller "$INSTDIR\uninstall.exe"
  CreateShortcut "$SMPROGRAMS\${APP}.lnk" "$INSTDIR\FlopAndLoot.exe"
  WriteRegStr HKCU "${KEY}" "DisplayName" "${APP}"
  WriteRegStr HKCU "${KEY}" "DisplayVersion" "${VERSION}"
  WriteRegStr HKCU "${KEY}" "Publisher" "scyp101"
  WriteRegStr HKCU "${KEY}" "DisplayIcon" "$INSTDIR\FlopAndLoot.exe"
  WriteRegStr HKCU "${KEY}" "InstallLocation" "$INSTDIR"
  WriteRegStr HKCU "${KEY}" "UninstallString" '"$INSTDIR\uninstall.exe"'
  WriteRegDWORD HKCU "${KEY}" "NoModify" 1
  WriteRegDWORD HKCU "${KEY}" "NoRepair" 1
SectionEnd

; Removes only what this installer put there, plus the app's own settings. Saves and backups are never touched.
Section "Uninstall"
  !insertmacro StopIfRunning
  Delete "$INSTDIR\FlopAndLoot.exe"
  Delete "$INSTDIR\README.md"
  Delete "$INSTDIR\CHANGELOG.md"
  Delete "$INSTDIR\LICENSE"
  Delete "$INSTDIR\THIRD-PARTY-NOTICES.md"
  Delete "$INSTDIR\wwwroot\app.css"
  Delete "$INSTDIR\wwwroot\app.js"
  Delete "$INSTDIR\wwwroot\atlas.js"
  Delete "$INSTDIR\wwwroot\bench.js"
  Delete "$INSTDIR\wwwroot\builds.js"
  Delete "$INSTDIR\wwwroot\challenges.js"
  Delete "$INSTDIR\wwwroot\extras.json"
  Delete "$INSTDIR\wwwroot\facts.js"
  Delete "$INSTDIR\wwwroot\guide.js"
  Delete "$INSTDIR\wwwroot\guide.json"
  Delete "$INSTDIR\wwwroot\help.js"
  Delete "$INSTDIR\wwwroot\host-app.js"
  Delete "$INSTDIR\wwwroot\icons.js"
  Delete "$INSTDIR\wwwroot\index.html"
  Delete "$INSTDIR\wwwroot\items.json"
  Delete "$INSTDIR\wwwroot\madman.js"
  Delete "$INSTDIR\wwwroot\madman.json"
  Delete "$INSTDIR\wwwroot\news.js"
  Delete "$INSTDIR\wwwroot\next.js"
  Delete "$INSTDIR\wwwroot\pairs.json"
  Delete "$INSTDIR\wwwroot\party.js"
  Delete "$INSTDIR\wwwroot\prism.js"
  Delete "$INSTDIR\wwwroot\profiles.js"
  Delete "$INSTDIR\wwwroot\saves.js"
  Delete "$INSTDIR\wwwroot\stats.js"
  Delete "$INSTDIR\wwwroot\stats.json"
  Delete "$INSTDIR\wwwroot\theme.js"
  Delete "$INSTDIR\wwwroot\fonts\OFL.txt"
  Delete "$INSTDIR\wwwroot\fonts\barlow-condensed-latin-600-normal.woff2"
  Delete "$INSTDIR\wwwroot\fonts\barlow-condensed-latin-700-normal.woff2"
  Delete "$INSTDIR\wwwroot\fonts\barlow-latin-400-normal.woff2"
  Delete "$INSTDIR\wwwroot\fonts\barlow-latin-500-normal.woff2"
  Delete "$INSTDIR\wwwroot\fonts\barlow-latin-600-normal.woff2"
  Delete "$INSTDIR\wwwroot\fonts\fonts.css"
  RMDir "$INSTDIR\wwwroot\fonts"
  RMDir "$INSTDIR\wwwroot"
  Delete "$INSTDIR\uninstall.exe"
  RMDir "$INSTDIR"
  Delete "$SMPROGRAMS\${APP}.lnk"
  RMDir /r "$LOCALAPPDATA\FlopAndLoot"
  DeleteRegKey HKCU "${KEY}"
SectionEnd
