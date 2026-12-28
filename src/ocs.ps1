param([string]$Cmd,[string]$Out='',[string]$Res,[int]$X=0,[int]$Y=0,[int]$Delta=0,[int]$MaxW=1280,[string]$Pdf='',[string]$Proc='Ocs_app')
$ErrorActionPreference='Stop'
function W($o){ $o | ConvertTo-Json -Compress -Depth 4 | Out-File -Encoding utf8 -FilePath $Res }
try {
Add-Type -AssemblyName System.Drawing
if (-not ('OcsApi' -as [type])) {
Add-Type @"
using System; using System.Runtime.InteropServices;
public class OcsApi {
  [StructLayout(LayoutKind.Sequential)] public struct RECT { public int Left, Top, Right, Bottom; }
  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h, out RECT r);
  [DllImport("user32.dll")] public static extern bool PrintWindow(IntPtr h, IntPtr hdc, uint f);
  [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr h);
  [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr h, int n);
  [DllImport("user32.dll")] public static extern bool IsIconic(IntPtr h);
  [DllImport("user32.dll")] public static extern bool SetCursorPos(int x, int y);
  [DllImport("user32.dll")] public static extern void mouse_event(uint f, int dx, int dy, int d, IntPtr e);
  [DllImport("user32.dll")] public static extern void keybd_event(byte k, byte s, uint f, IntPtr e);
  [DllImport("user32.dll")] public static extern bool SetProcessDPIAware();
  public delegate bool EP(IntPtr h, IntPtr l);
  [DllImport("user32.dll")] public static extern bool EnumWindows(EP cb, IntPtr l);
  [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll")] public static extern int GetWindowTextLength(IntPtr h);
  [DllImport("user32.dll", CharSet=CharSet.Unicode)] public static extern int GetWindowText(IntPtr h, System.Text.StringBuilder s, int n);
  [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
  public static IntPtr Top(uint[] pids) {
    IntPtr found = IntPtr.Zero;
    EnumWindows(delegate(IntPtr h, IntPtr l) {
      if (!IsWindowVisible(h) || GetWindowTextLength(h) == 0) return true;
      uint pid; GetWindowThreadProcessId(h, out pid);
      if (Array.IndexOf(pids, pid) < 0) return true;
      RECT r; GetWindowRect(h, out r);
      if (r.Right - r.Left < 200 || r.Bottom - r.Top < 150) return true;
      found = h; return false;
    }, IntPtr.Zero);
    return found;
  }
  public static string Title(IntPtr h) { var sb = new System.Text.StringBuilder(512); GetWindowText(h, sb, 512); return sb.ToString(); }
}
"@
}
[OcsApi]::SetProcessDPIAware() | Out-Null
$pids = [uint32[]]@(Get-Process -Name $Proc -ErrorAction SilentlyContinue | ForEach-Object { [uint32]$_.Id })
$h = if ($pids.Count) { [OcsApi]::Top($pids) } else { [IntPtr]::Zero }
if ($h -eq [IntPtr]::Zero -and $Cmd -ne 'pdf') { W @{ok=$false; err='nowin'}; exit }
function Front { if ([OcsApi]::IsIconic($h)) { [OcsApi]::ShowWindow($h, 9) | Out-Null }
  [OcsApi]::keybd_event(0x12,0,0,[IntPtr]::Zero); [OcsApi]::keybd_event(0x12,0,2,[IntPtr]::Zero)
  [OcsApi]::SetForegroundWindow($h) | Out-Null; Start-Sleep -Milliseconds 200 }
switch ($Cmd) {
 'capture' {
  if ([OcsApi]::IsIconic($h)) { [OcsApi]::ShowWindow($h, 9) | Out-Null; Start-Sleep -Milliseconds 400 }
  $r = New-Object OcsApi+RECT; [OcsApi]::GetWindowRect($h, [ref]$r) | Out-Null
  $w = $r.Right - $r.Left; $ht = $r.Bottom - $r.Top
  $bmp = New-Object System.Drawing.Bitmap $w, $ht
  $g = [System.Drawing.Graphics]::FromImage($bmp); $dc = $g.GetHdc()
  $okp = [OcsApi]::PrintWindow($h, $dc, 2); $g.ReleaseHdc($dc); $g.Dispose()
  if (-not $okp) { $g = [System.Drawing.Graphics]::FromImage($bmp); $g.CopyFromScreen($r.Left, $r.Top, 0, 0, $bmp.Size); $g.Dispose() }
  $s = [Math]::Min(1.0, $MaxW / $w); $sw = [int]($w * $s); $sh = [int]($ht * $s)
  $sb = New-Object System.Drawing.Bitmap $sw, $sh; $g2 = [System.Drawing.Graphics]::FromImage($sb)
  $g2.InterpolationMode = 'HighQualityBicubic'; $g2.DrawImage($bmp, 0, 0, $sw, $sh); $g2.Dispose()
  $sb.Save($Out, [System.Drawing.Imaging.ImageFormat]::Png); $sb.Dispose(); $bmp.Dispose()
  W @{ok=$true; left=$r.Left; top=$r.Top; w=$w; h=$ht; sw=$sw; sh=$sh; scale=$s; title=[OcsApi]::Title($h)}
 }
 'uia' {
  Add-Type -AssemblyName UIAutomationClient, UIAutomationTypes
  $root = [System.Windows.Automation.AutomationElement]::FromHandle($h)
  $all = $root.FindAll([System.Windows.Automation.TreeScope]::Descendants, [System.Windows.Automation.Condition]::TrueCondition)
  $seen = @{}; $sb = New-Object System.Text.StringBuilder
  foreach ($e in $all) {
    if ($sb.Length -gt 12000) { break }
    $t = $e.Current.Name
    try { $vp = $e.GetCurrentPattern([System.Windows.Automation.ValuePattern]::Pattern); if ($vp.Current.Value) { $t = $vp.Current.Value } } catch {}
    if ($t -and $t.Trim().Length -gt 0 -and -not $seen.ContainsKey($t)) { $seen[$t] = 1; [void]$sb.AppendLine($t.Trim()) }
  }
  W @{ok=$true; text=$sb.ToString()}
 }
 'click' { Front; [OcsApi]::SetCursorPos($X, $Y) | Out-Null; Start-Sleep -Milliseconds 80
  [OcsApi]::mouse_event(2,0,0,0,[IntPtr]::Zero); [OcsApi]::mouse_event(4,0,0,0,[IntPtr]::Zero); W @{ok=$true} }
 'dclick' { Front; [OcsApi]::SetCursorPos($X, $Y) | Out-Null; Start-Sleep -Milliseconds 80
  1..2 | ForEach-Object { [OcsApi]::mouse_event(2,0,0,0,[IntPtr]::Zero); [OcsApi]::mouse_event(4,0,0,0,[IntPtr]::Zero); Start-Sleep -Milliseconds 70 }; W @{ok=$true} }
 'scroll' { Front; [OcsApi]::SetCursorPos($X, $Y) | Out-Null; Start-Sleep -Milliseconds 80
  [OcsApi]::mouse_event(0x0800,0,0,$Delta,[IntPtr]::Zero); W @{ok=$true} }
 'pdf' {
  $c = @("${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe","$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe","$env:ProgramFiles\Google\Chrome\Application\chrome.exe","${env:ProgramFiles(x86)}\Google\Chrome\Application\chrome.exe")
  $b = $c | Where-Object { Test-Path $_ } | Select-Object -First 1
  if (-not $b) { W @{ok=$false; err='nobrowser'}; exit }
  $u = ([System.Uri]$Out).AbsoluteUri; $tmp = Join-Path $env:TEMP ('ocs-pdf-' + [guid]::NewGuid())
  & $b --headless=new --disable-gpu --no-pdf-header-footer "--user-data-dir=$tmp" "--print-to-pdf=$Pdf" $u | Out-Null
  Start-Sleep -Milliseconds 500; Remove-Item -Recurse -Force $tmp -ErrorAction SilentlyContinue
  W @{ok=(Test-Path $Pdf)}
 }
 default { W @{ok=$false; err='badcmd'} }
}
} catch { W @{ok=$false; err=$_.Exception.Message} }
