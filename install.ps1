param([Parameter(Mandatory=$true)][string]$PluginsDirectory)
$ErrorActionPreference = 'Stop'
$source = Split-Path -Parent $MyInvocation.MyCommand.Path
$destination = Join-Path $PluginsDirectory 'responses-bridge-plugin'
if (-not (Test-Path $PluginsDirectory -PathType Container)) { throw "插件目录不存在: $PluginsDirectory" }
if (Test-Path $destination) { throw "目标已存在，请先备份并移走: $destination" }
$null = New-Item -ItemType Directory -Path $destination
Copy-Item -LiteralPath (Join-Path $source 'index.js') -Destination $destination
Write-Host "已复制服务端插件到 $destination"
Write-Host '确认 enableServerPlugins: true 并重启 SillyTavern，再检查 /api/plugins/responses-chat-bridge/health'
