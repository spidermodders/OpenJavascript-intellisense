@echo off
set /p version="Version (e.g. 2.0.1): "
echo Building...
vsce package
echo Creating GitHub release...
gh release create v%version% openjs-intellisense-%version%.vsix --title "v%version%" --notes "Release v%version%"
echo Done.
pause