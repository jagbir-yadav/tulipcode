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
CloseApplications=no
RestartApplications=no
SetupLogging=yes
[Tasks]
Name: "desktopicon"; Description: "Create a desktop shortcut"; Flags: unchecked
[Files]
; Isolate the CLI and version marker from the large dependency stream.
Source: "{#Staging}\desktop-pkg\resources\opencode-cli.version"; DestDir: "{app}\desktop-pkg\resources"; Flags: ignoreversion nocompression
Source: "{#Staging}\desktop-pkg\resources\opencode-cli.exe"; DestDir: "{app}\desktop-pkg\resources"; Flags: ignoreversion solidbreak
Source: "{#Staging}\*"; DestDir: "{app}"; Excludes: "\desktop-pkg\resources\opencode-cli.version,\desktop-pkg\resources\opencode-cli.exe"; Flags: ignoreversion recursesubdirs createallsubdirs solidbreak
[Icons]
Name: "{autoprograms}\tulipcode"; Filename: "{app}\tulipcode.exe"
Name: "{autodesktop}\tulipcode"; Filename: "{app}\tulipcode.exe"; Tasks: desktopicon
[Run]
Filename: "{app}\tulipcode.exe"; Description: "Launch tulipcode"; Flags: nowait postinstall skipifsilent
Filename: "{app}\tulipcode.exe"; Flags: nowait skipifnotsilent; Check: IsUpdate
[Code]
function OpenExisting(Name: String; Access, Share, Security, Disposition, Flags, Template: LongWord): LongWord;
  external 'CreateFileW@kernel32.dll stdcall';
function ReleaseFile(Handle: LongWord): Boolean;
  external 'CloseHandle@kernel32.dll stdcall';

function Unlocked(Path: String): Boolean;
var H: LongWord;
begin
  Result := True;
  if not FileExists(Path) then exit;
  H := OpenExisting(Path, $40000000, 0, 0, 3, 0, 0);
  Result := H <> $FFFFFFFF;
  if Result then ReleaseFile(H);
end;

function InitializeSetup(): Boolean;
var I: Integer; Root: String;
begin
  Result := True;
  if ExpandConstant('{param:TULIPUPDATE|0}') <> '1' then exit;
  Root := '';
  for I := 1 to ParamCount do
    if Uppercase(Copy(ParamStr(I),1,5)) = '/DIR=' then
      Root := AddBackslash(RemoveQuotes(Copy(ParamStr(I),6,Length(ParamStr(I)))));
  Result := False;
  if (Root = '') or not FileExists(Root + 'tulipcode.exe') then begin
    MsgBox('Could not locate this copy of tulipcode. Run setup manually.', mbError, MB_OK);
    exit;
  end;
  Log('Waiting for tulipcode and its engine to exit.');
  for I := 1 to 180 do begin
    Sleep(250);
    if Unlocked(Root+'electron\electron.exe') and
       Unlocked(Root+'desktop-pkg\resources\opencode-cli.exe') and
       Unlocked(Root+'tulipcode.exe') then begin
      Result := True;
      exit;
    end;
  end;
  MsgBox('Tulipcode files are still in use or read-only. Close the app and retry. No files were changed.', mbError, MB_OK);
end;

function PrepareToInstall(var NeedsRestart: Boolean): String;
var Root: String;
begin
  Result := '';
  Root := AddBackslash(ExpandConstant('{app}'));
  if not Unlocked(Root+'electron\electron.exe') or
     not Unlocked(Root+'desktop-pkg\resources\opencode-cli.exe') or
     not Unlocked(Root+'tulipcode.exe') then
    Result := 'Setup cannot replace the existing files. Save your work, quit tulipcode completely and retry. If needed, restart Windows and run setup before opening tulipcode.';
end;

function IsUpdate: Boolean;
begin
  Result := ExpandConstant('{param:TULIPUPDATE|0}') = '1';
end;
