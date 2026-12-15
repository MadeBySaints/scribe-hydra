; Optional Inno Setup installer for ScribeHydra.
;
; The portable exe needs no installer. Build one when you want Start Menu and
; desktop shortcuts, an entry in Apps & features, and a clean uninstaller.
;
;   1. npm run desktop:build          (writes release\win-unpacked\)
;   2. iscc installer\scribehydra.iss (Inno Setup 6, free: jrsoftware.org)
;
; The output lands in release\ScribeHydra-1.1.0-setup.exe.

#define AppName "ScribeHydra"
; The release workflow passes the real version with /DAppVersion=<version>.
#ifndef AppVersion
  #define AppVersion "1.1.0"
#endif
#define AppPublisher "Hydra Software"
#define AppExe "ScribeHydra.exe"
#define AppUrl "https://hydrasoftware.dev/scribehydra"

[Setup]
AppId={{D2A8F4C1-5B97-4E36-A0C3-8E71F9B2D64A}
AppName={#AppName}
AppVersion={#AppVersion}
AppVerName={#AppName} {#AppVersion}
AppPublisher={#AppPublisher}
AppPublisherURL={#AppUrl}
; Per-user install: no administrator prompt, and the app lands next to the
; portable build's data instead of Program Files.
DefaultDirName={localappdata}\Programs\{#AppName}
DefaultGroupName={#AppName}
PrivilegesRequired=lowest
PrivilegesRequiredOverridesAllowed=dialog
UninstallDisplayIcon={app}\{#AppExe}
UninstallDisplayName={#AppName}
OutputDir=..\release
OutputBaseFilename=ScribeHydra-{#AppVersion}-setup
Compression=lzma2/max
SolidCompression=yes
WizardStyle=modern
DisableProgramGroupPage=yes
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
; The exe is unsigned, so Windows SmartScreen may still warn on first run.
MinVersion=10.0

[Tasks]
Name: "desktopicon"; Description: "Create a desktop shortcut"; GroupDescription: "Shortcuts:"
Name: "startupicon"; Description: "Start ScribeHydra in the tray when I sign in"; GroupDescription: "Startup:"; Flags: unchecked

[Files]
; Everything electron-builder produced, including resources\app.asar.
Source: "..\release\win-unpacked\*"; DestDir: "{app}"; Flags: recursesubdirs createallsubdirs ignoreversion

[Icons]
Name: "{group}\{#AppName}"; Filename: "{app}\{#AppExe}"
Name: "{group}\{#AppName} dictation settings"; Filename: "{app}\{#AppExe}"; Parameters: "--tray"
Name: "{group}\Uninstall {#AppName}"; Filename: "{uninstallexe}"
Name: "{autodesktop}\{#AppName}"; Filename: "{app}\{#AppExe}"; Tasks: desktopicon
Name: "{userstartup}\{#AppName} (tray)"; Filename: "{app}\{#AppExe}"; Parameters: "--tray"; Tasks: startupicon

[Run]
Filename: "{app}\{#AppExe}"; Description: "Launch {#AppName}"; Flags: nowait postinstall skipifsilent
