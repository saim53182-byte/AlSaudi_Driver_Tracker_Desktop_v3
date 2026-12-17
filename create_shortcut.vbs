Option Explicit

Dim shell, fso, appDir, desktopDir, iconPath, targetArgs, descText
Set shell = CreateObject("WScript.Shell")
Set fso = CreateObject("Scripting.FileSystemObject")

appDir = fso.GetParentFolderName(WScript.ScriptFullName)
desktopDir = shell.SpecialFolders("Desktop")
iconPath = appDir & "\app-icon.ico"
targetArgs = "//nologo """ & appDir & "\launch_hidden.vbs"""
descText = ChrW(1578) & ChrW(1588) & ChrW(1594) & ChrW(1610) & ChrW(1604) & " " & ChrW(1606) & ChrW(1592) & ChrW(1575) & ChrW(1605) & " " & ChrW(1605) & ChrW(1578) & ChrW(1575) & ChrW(1576) & ChrW(1593) & ChrW(1577) & " " & ChrW(1575) & ChrW(1604) & ChrW(1587) & ChrW(1575) & ChrW(1574) & ChrW(1602) & ChrW(1610) & ChrW(1606) & " " & ChrW(1608) & ChrW(1575) & ChrW(1604) & ChrW(1601) & ChrW(1585) & ChrW(1608) & ChrW(1593) & " - " & ChrW(1588) & ChrW(1585) & ChrW(1603) & ChrW(1577) & " " & ChrW(1575) & ChrW(1604) & ChrW(1605) & ChrW(1591) & ChrW(1593) & ChrW(1605) & " " & ChrW(1575) & ChrW(1604) & ChrW(1587) & ChrW(1593) & ChrW(1608) & ChrW(1583) & ChrW(1610)

Sub MakeShortcut(lnkPath)
    Dim sc
    Set sc = shell.CreateShortcut(lnkPath)
    sc.TargetPath = "wscript.exe"
    sc.Arguments = targetArgs
    sc.WorkingDirectory = appDir
    sc.Description = descText
    If fso.FileExists(iconPath) Then
        sc.IconLocation = iconPath & ",0"
    End If
    sc.Save
End Sub

MakeShortcut desktopDir & "\" & ChrW(1588) & ChrW(1585) & ChrW(1603) & ChrW(1577) & " " & ChrW(1575) & ChrW(1604) & ChrW(1605) & ChrW(1591) & ChrW(1593) & ChrW(1605) & " " & ChrW(1575) & ChrW(1604) & ChrW(1587) & ChrW(1593) & ChrW(1608) & ChrW(1583) & ChrW(1610) & ".lnk"
MakeShortcut appDir & "\" & ChrW(1578) & ChrW(1588) & ChrW(1594) & ChrW(1610) & ChrW(1604) & "_" & ChrW(1588) & ChrW(1585) & ChrW(1603) & ChrW(1577) & "_" & ChrW(1575) & ChrW(1604) & ChrW(1605) & ChrW(1591) & ChrW(1593) & ChrW(1605) & "_" & ChrW(1575) & ChrW(1604) & ChrW(1587) & ChrW(1593) & ChrW(1608) & ChrW(1583) & ChrW(1610) & ".lnk"

MsgBox ChrW(1578) & ChrW(1605) & " " & ChrW(1573) & ChrW(1606) & ChrW(1588) & ChrW(1575) & ChrW(1569) & " " & ChrW(1571) & ChrW(1610) & ChrW(1602) & ChrW(1608) & ChrW(1606) & ChrW(1577) & " " & ChrW(1578) & ChrW(1588) & ChrW(1594) & ChrW(1610) & ChrW(1604) & " " & ChrW(1575) & ChrW(1604) & ChrW(1576) & ChrW(1585) & ChrW(1606) & ChrW(1575) & ChrW(1605) & ChrW(1580) & " " & ChrW(1576) & ChrW(1575) & ChrW(1604) & ChrW(1588) & ChrW(1593) & ChrW(1575) & ChrW(1585) & " " & ChrW(1593) & ChrW(1604) & ChrW(1609) & " " & ChrW(1587) & ChrW(1591) & ChrW(1581) & " " & ChrW(1575) & ChrW(1604) & ChrW(1605) & ChrW(1603) & ChrW(1578) & ChrW(1576) & " " & ChrW(1608) & ChrW(1601) & ChrW(1610) & " " & ChrW(1605) & ChrW(1580) & ChrW(1604) & ChrW(1583) & " " & ChrW(1575) & ChrW(1604) & ChrW(1576) & ChrW(1585) & ChrW(1606) & ChrW(1575) & ChrW(1605) & ChrW(1580) & " " & ChrW(1576) & ChrW(1606) & ChrW(1580) & ChrW(1575) & ChrW(1581) & ".", 64, "Al Saudi Tracker"
