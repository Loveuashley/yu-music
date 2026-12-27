param([string]$Output = (Join-Path $PSScriptRoot '..\发布\屿音乐-Windows-x64.zip'))
$ErrorActionPreference = 'Stop'
$zip = [IO.Path]::GetFullPath($Output)
if (Test-Path -LiteralPath $zip) { throw '目标文件已存在，请用 -Output 指定新文件名。' }
$work = Join-Path $env:TEMP ('yu-dist-' + [guid]::NewGuid().ToString('N'))
$stage = Join-Path $work '屿音乐'
node (Join-Path $PSScriptRoot 'build.cjs') $stage
if ($LASTEXITCODE -ne 0) { throw '运行目录生成失败' }

# 只改新生成的副本，使用项目原来的多尺寸图标。
Add-Type -TypeDefinition @'
using System;
using System.IO;
using System.ComponentModel;
using System.Runtime.InteropServices;
public static class YuAppIcon {
    [DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
    static extern IntPtr BeginUpdateResource(string file, bool deleteExisting);
    [DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
    static extern bool UpdateResource(IntPtr handle, IntPtr type, IntPtr id, ushort lang, byte[] buffer, int length);
    [DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
    static extern bool EndUpdateResource(IntPtr handle, bool discard);
    static void Put(IntPtr handle, int type, int id, byte[] bytes) {
        if (!UpdateResource(handle, (IntPtr)type, (IntPtr)id, 1033, bytes, bytes.Length))
            throw new Win32Exception();
    }
    public static void Apply(string file, string icon) {
        byte[] ico = File.ReadAllBytes(icon);
        int count = BitConverter.ToUInt16(ico, 4);
        byte[] group = new byte[6 + 14 * count];
        Array.Copy(ico, group, 6);
        IntPtr handle = BeginUpdateResource(file, false);
        if (handle == IntPtr.Zero) throw new Win32Exception();
        try {
            for (int i = 0; i < count; i++) {
                int off = 6 + 16 * i;
                byte[] frame = new byte[BitConverter.ToInt32(ico, off + 8)];
                Array.Copy(ico, BitConverter.ToInt32(ico, off + 12), frame, 0, frame.Length);
                Put(handle, 3, i + 1, frame);
                Array.Copy(ico, off, group, 6 + 14 * i, 12);
                Array.Copy(BitConverter.GetBytes((ushort)(i + 1)), 0, group, 18 + 14 * i, 2);
            }
            Put(handle, 14, 1, group);
        } catch { EndUpdateResource(handle, true); throw; }
        if (!EndUpdateResource(handle, false)) throw new Win32Exception();
    }
}
'@
[YuAppIcon]::Apply((Join-Path $stage '屿音乐.exe'), (Join-Path $stage 'resources\app\desktop\yu.ico'))

$null = [IO.Directory]::CreateDirectory([IO.Path]::GetDirectoryName($zip))
$archive = [IO.Compression.ZipFile]::Open($zip, 'Create', [Text.Encoding]::UTF8)
try {
    foreach ($file in [IO.Directory]::EnumerateFiles($stage, '*', 'AllDirectories')) {
        $entry = [IO.Path]::GetRelativePath($stage, $file).Replace('\','/')
        if ($entry.StartsWith('resources/app/node_modules/node-windows/bin/') -and !$entry.EndsWith('LICENSE.txt')) { continue }
        if ($entry -match '^resources/app/(data/|备份/)|\.(key|pem|pfx|crt|session|log|jsonl|lnk|cmd|vbs|bat|ps1)$' -or
            ($entry.EndsWith('.exe') -and $entry -ne '屿音乐.exe')) { throw "请核对打包内容 $entry" }
        $null = [IO.Compression.ZipFileExtensions]::CreateEntryFromFile($archive, $file, "屿音乐/$entry", 'Optimal')
    }
}
finally { $archive.Dispose() }
Get-Item -LiteralPath $zip | Select-Object FullName, Length
