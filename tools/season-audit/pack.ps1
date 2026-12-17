$ErrorActionPreference = 'Stop'
$folder = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot '../../.local/season-audit19')).Path
$report = Join-Path $folder 'Tilth-three-years.html'
$archive = Join-Path $folder 'Tilth-v0.19-results.zip'
$paths = @($report, (Join-Path $PSScriptRoot 'README.md'))
$paths += Get-ChildItem -LiteralPath $folder -File |
  Where-Object { $_.Extension -in '.csv', '.json', '.jsonl' } |
  Select-Object -ExpandProperty FullName
Compress-Archive -LiteralPath $paths -DestinationPath $archive -Force
Add-Type -AssemblyName System.IO.Compression.FileSystem
$zip = [System.IO.Compression.ZipFile]::OpenRead($archive)
try {
  foreach ($path in $paths) {
    $entry = $zip.GetEntry([System.IO.Path]::GetFileName($path))
    if (!$entry -or ($entry.Length -ne (Get-Item -LiteralPath $path).Length)) {
      throw "Invalid archive member $path"
    }
  }
  Write-Output "Verified $($zip.Entries.Count) files in $archive"
} finally {
  $zip.Dispose()
}
