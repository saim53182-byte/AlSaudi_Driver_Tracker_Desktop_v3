Option Explicit

Dim shell, wasRunning, portBusyBefore, i, killCmd
Set shell = CreateObject("WScript.Shell")

Function IsServerUp()
    On Error Resume Next
    Dim req
    Set req = CreateObject("MSXML2.ServerXMLHTTP")
    req.setTimeouts 400, 400, 400, 400
    req.Open "GET", "http://localhost:3000/api/system/status", False
    req.Send
    IsServerUp = (Err.Number = 0 And req.Status >= 200 And req.Status < 500)
    Err.Clear
    On Error GoTo 0
End Function

Function TryGracefulShutdown()
    On Error Resume Next
    Dim req
    Set req = CreateObject("MSXML2.ServerXMLHTTP")
    req.setTimeouts 600, 600, 600, 600
    req.Open "POST", "http://localhost:3000/api/system/shutdown", False
    req.Send "{}"
    TryGracefulShutdown = (Err.Number = 0 And req.Status >= 200 And req.Status < 500)
    Err.Clear
    On Error GoTo 0
End Function

Function IsPortListening()
    IsPortListening = (shell.Run("cmd /c ""netstat -ano | findstr "":3000"" | findstr ""LISTENING"" >nul 2>nul""", 0, True) = 0)
End Function

wasRunning = IsServerUp()
portBusyBefore = IsPortListening()

If Not wasRunning And Not portBusyBefore Then
    MsgBox ChrW(1575) & ChrW(1604) & ChrW(1606) & ChrW(1592) & ChrW(1575) & ChrW(1605) & " " & ChrW(1605) & ChrW(1578) & ChrW(1608) & ChrW(1602) & ChrW(1601) & " " & ChrW(1576) & ChrW(1575) & ChrW(1604) & ChrW(1601) & ChrW(1593) & ChrW(1604) & " " & ChrW(1608) & ChrW(1604) & ChrW(1575) & " " & ChrW(1610) & ChrW(1593) & ChrW(1605) & ChrW(1604) & " " & ChrW(1601) & ChrW(1610) & " " & ChrW(1575) & ChrW(1604) & ChrW(1582) & ChrW(1604) & ChrW(1601) & ChrW(1610) & ChrW(1577) & ".", 64, "Al Saudi Tracker"
    WScript.Quit 0
End If

If wasRunning Then
    If TryGracefulShutdown() Then
        For i = 1 To 12
            WScript.Sleep 200
            If Not IsPortListening() Then Exit For
        Next
    End If
End If

If IsPortListening() Then
    killCmd = "cmd /c ""for /f ""tokens=5"" %p in ('netstat -ano ^| findstr "":3000"" ^| findstr ""LISTENING""') do @if not ""%p""==""0"" taskkill /F /PID %p /T >nul 2>nul"""
    shell.Run killCmd, 0, True
    WScript.Sleep 300
End If

MsgBox ChrW(1578) & ChrW(1605) & " " & ChrW(1573) & ChrW(1610) & ChrW(1602) & ChrW(1575) & ChrW(1601) & " " & ChrW(1575) & ChrW(1604) & ChrW(1606) & ChrW(1592) & ChrW(1575) & ChrW(1605) & " " & ChrW(1608) & ChrW(1573) & ChrW(1594) & ChrW(1604) & ChrW(1575) & ChrW(1602) & " " & ChrW(1575) & ChrW(1604) & ChrW(1582) & ChrW(1575) & ChrW(1583) & ChrW(1605) & " " & ChrW(1605) & ChrW(1606) & " " & ChrW(1575) & ChrW(1604) & ChrW(1582) & ChrW(1604) & ChrW(1601) & ChrW(1610) & ChrW(1577) & " " & ChrW(1576) & ChrW(1606) & ChrW(1580) & ChrW(1575) & ChrW(1581) & ".", 64, "Al Saudi Tracker"
