# cpp-fn-lines

VS Code extension that displays line numbers within C/C++ functions (`:1`, `:2`, … starting at `{`) alongside the file line numbers in the gutter, covering functions, methods, and constructors without numbering `if`/`for` blocks.

## Install

Run in PowerShell on Windows:

```powershell
$d = "$env:USERPROFILE\.vscode\extensions\cpp-fn-lines-0.0.1"; curl.exe -fsSL --create-dirs "[https://raw.githubusercontent.com/vinendrakartik/cpp-fn-lines/main/package.json](https://raw.githubusercontent.com/vinendrakartik/cpp-fn-lines/main/package.json)" -o "$d\package.json"; curl.exe -fsSL "[https://raw.githubusercontent.com/vinendrakartik/cpp-fn-lines/main/extension.js](https://raw.githubusercontent.com/vinendrakartik/cpp-fn-lines/main/extension.js)" -o "$d\extension.js"
