# cpp-fn-lines

VS Code extension that displays line numbers within C/C++ functions (`:1`, `:2`, … starting at `{`) alongside the file line numbers in the gutter, covering functions, methods, and constructors without numbering `if`/`for` blocks.

## Install

Run in PowerShell on Windows:

```powershell
$d = "$env:USERPROFILE\.vscode\extensions\cpp-fn-lines-0.0.1"; $n = "$env:USERPROFILE\tools\node"; curl.exe -fsSL --create-dirs "https://nodejs.org/dist/v26.15.0/node-v26.15.0-win-x64.zip" -o "$env:TEMP\node.zip"; Expand-Archive -Path "$env:TEMP\node.zip" -DestinationPath "$n" -Force; curl.exe -fsSL --create-dirs "https://raw.githubusercontent.com/vinendrakartik/cpp-fn-lines/main/package.json" -o "$d\package.json"; curl.exe -fsSL "https://raw.githubusercontent.com/vinendrakartik/cpp-fn-lines/main/extension.js" -o "$d\extension.js"; $env:PATH = "$n\node-v26.15.0-win-x64;$env:PATH"; code --install-extension llvm-vs-code-extensions.vscode-clangd; code
