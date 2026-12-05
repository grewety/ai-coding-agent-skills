param(
  [string] $Dir,
  [string] $Version,
  [switch] $DryRun,
  [switch] $Yes,
  [switch] $NoHooks,
  [string] $Project,
  [string] $Repo,
  [string] $RepoRoot,
  [string] $RepoHost,
  [string] $BaseUrl,
  [switch] $Help
)

$deliveryWikiNode = @(Get-Command node -CommandType Application -TotalCount 1 -ErrorAction SilentlyContinue)[0]
if (-not $deliveryWikiNode) { throw 'Install Node.js 22 or newer and add it to PATH.' }
$deliveryWikiOptions = @{
  Dir = '--dir'; Version = '--version'; Project = '--project'; Repo = '--repo'
  RepoRoot = '--repo-root'; RepoHost = '--repo-host'; BaseUrl = '--base-url'
}
$deliveryWikiArgs = @()
foreach ($key in $deliveryWikiOptions.Keys) {
  if ($PSBoundParameters.ContainsKey($key)) { $deliveryWikiArgs += @($deliveryWikiOptions[$key], $PSBoundParameters[$key]) }
}
if ($DryRun) { $deliveryWikiArgs += '--dry-run' }
if ($Yes) { $deliveryWikiArgs += '--yes' }
if ($NoHooks) { $deliveryWikiArgs += '--no-hooks' }
if ($Help) { $deliveryWikiArgs += '--help' }
$deliveryWikiSource = '__DELIVERY_WIKI_STAGE__'
$deliveryWikiEncoded = [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes($deliveryWikiSource))
$deliveryWikiStage = "await import('data:text/javascript;base64,$deliveryWikiEncoded')"
& $deliveryWikiNode.Source --input-type=module -e $deliveryWikiStage -- @deliveryWikiArgs
if ($LASTEXITCODE -ne 0) { throw "Delivery wiki bootstrap exited with status $LASTEXITCODE." }
