Option Explicit

Dim shell, fso, appDir, i, nodeCheck
Set shell = CreateObject("WScript.Shell")
Set fso = CreateObject("Scripting.FileSystemObject")
appDir = fso.GetParentFolderName(WScript.ScriptFullName)

Function IsServerUp()
    On Error Resume Next
    Dim req
    Set req = CreateObject("MSXML2.ServerXMLHTTP")
    req.setTimeouts 500, 500, 500, 500
    req.Open "GET", "http://localhost:3000/api/system/status", False
    req.Send
    IsServerUp = (Err.Number = 0 And req.Status >= 200 And req.Status < 500)
    Err.Clear
    On Error GoTo 0
End Function

nodeCheck = shell.Run("cmd /c where node >nul 2>nul", 0, True)
If nodeCheck <> 0 Then
    MsgBox "Node.js is not installed. Please install Node.js LTS from https://nodejs.org", 16, "Al Saudi Tracker"
    WScript.Quit 1
End If

If Not IsServerUp() Then
    If Not fso.FolderExists(appDir & "\node_modules\@google\genai") Then
        shell.Run "cmd /c cd /d """ & appDir & """ && npm install", 1, True
    End If

    shell.Run "cmd /c cd /d """ & appDir & """ && set ""ALSAUDI_AUTO_STOP=1"" && npm run dev", 0, False

    For i = 1 To 40
        WScript.Sleep 500
        If IsServerUp() Then
            Exit For
        End If
    Next
End If

On Error Resume Next
If fso.FileExists(appDir & "\app-icon.ico") Then
    Dim localLnkPath, sc
    localLnkPath = appDir & "\Al Saudi Tracker.lnk"
    If Not fso.FileExists(localLnkPath) Then
        Set sc = shell.CreateShortcut(localLnkPath)
        sc.TargetPath = "wscript.exe"
        sc.Arguments = "//nologo """ & appDir & "\launch_hidden.vbs"""
        sc.WorkingDirectory = appDir
        sc.Description = "Al Saudi Driver & Branch Tracker"
        sc.IconLocation = appDir & "\app-icon.ico,0"
        sc.Save
    End If
End If
Err.Clear
On Error GoTo 0

shell.Run "http://localhost:3000", 1, False
