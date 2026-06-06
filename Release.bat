@echo off
set /p version="Version (e.g. 2.0.1): "
echo Building...
call vsce package
for %%f in (*.vsix) do set vsix=%%f
echo Creating GitHub release...
gh release create v%version% "%vsix%" --title "v%version%" --notes "Release v%version%"
echo Done.
pause