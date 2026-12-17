# Windows authoring-kit export. Only explicit reference paths are packaged.
$ErrorActionPreference = 'Stop'
Push-Location (Split-Path $PSScriptRoot -Parent)
try {
  node tools/check-cards.mjs
  if ($LASTEXITCODE -ne 0) { throw 'The reference cards did not validate.' }
  $stage = Join-Path (Get-Location) ('.local/kit-' + [Guid]::NewGuid().ToString('N'))
  $output = Join-Path (Get-Location) '.local/Tilth-Card-Kit-v2.zip'
  $null = New-Item -ItemType Directory -Path "$stage/tools","$stage/licenses","$stage/library/cards","$stage/library/templates"
  foreach ($name in @('README.md','AUTHORING_PROMPT.md','card.d.ts','card.schema.json')) {
    Copy-Item -LiteralPath "library/$name" -Destination "$stage/library"
  }
  foreach ($name in @('disease','pest','plant','weed')) {
    Copy-Item -LiteralPath "library/templates/$name.json" -Destination "$stage/library/templates"
  }
  Get-ChildItem -Path library/cards -File -Filter '*.json' | Copy-Item -Destination "$stage/library/cards"
  Copy-Item -LiteralPath 'tools/kit-intro.md' -Destination "$stage/START_HERE.md"
  foreach ($name in @('ajv','fast-deep-equal','fast-uri','json-schema-traverse','require-from-string')) {
    Copy-Item -LiteralPath "node_modules/$name/LICENSE" -Destination "$stage/licenses/$name.txt"
  }
  # Bundle the validator so the receiving machine needs only Node.
  & .\node_modules\.bin\esbuild.cmd tools/check-cards.mjs --bundle --platform=node --format=esm "--outfile=$stage/tools/check-cards.mjs"
  if ($LASTEXITCODE -ne 0) { throw 'Could not bundle the validator.' }
  node "$stage/tools/check-cards.mjs"
  if ($LASTEXITCODE -ne 0) { throw 'Bundled validator failed.' }
  Add-Type -AssemblyName System.IO.Compression.FileSystem
  $intermediate = "$stage.zip"
  [IO.Compression.ZipFile]::CreateFromDirectory($stage, $intermediate)
  Copy-Item -LiteralPath $intermediate -Destination $output -Force
  Write-Output $output
} finally {
  Pop-Location
}
