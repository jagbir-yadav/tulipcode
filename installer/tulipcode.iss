[Setup]
AppId={{F68C1231-EF95-4CC1-A27B-E55D350AA470}
AppName=tulipcode
AppVersion={#ReleaseVersion}
AppPublisher=tulipcode contributors
DefaultDirName={localappdata}\Programs\tulipcode
PrivilegesRequired=lowest
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
DisableProgramGroupPage=yes
UninstallDisplayIcon={app}\tulipcode.exe
OutputDir=..\dist
OutputBaseFilename={#OutputName}
SetupIconFile={#Staging}\TULIPCODE.ico
WizardStyle=modern
Compression=lzma2/fast
SolidCompression=yes
CloseApplications=yes
RestartApplications=no
SetupLogging=yes
[Tasks]
Name: "desktopicon"; Description: "Create a desktop shortcut"; Flags: unchecked
[Files]
Source: "{#Staging}\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs
[Icons]
Name: "{autoprograms}\tulipcode"; Filename: "{app}\tulipcode.exe"
Name: "{autodesktop}\tulipcode"; Filename: "{app}\tulipcode.exe"; Tasks: desktopicon
[Run]
Filename: "{app}\tulipcode.exe"; Description: "Launch tulipcode"; Flags: nowait postinstall skipifsilent
Filename: "{app}\tulipcode.exe"; Flags: nowait skipifnotsilent; Check: IsUpdate
[Code]
function IsUpdate: Boolean;
begin
  Result := ExpandConstant('{param:TULIPUPDATE|0}') = '1';
end;
