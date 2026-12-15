const vscode = require('vscode');

const CPP_LANGUAGE_IDS = new Set(['cpp', 'c', 'h', 'hpp', 'cc', 'cxx']);
const FUNCTION_KINDS = new Set([
    vscode.SymbolKind.Function,
    vscode.SymbolKind.Method,
    vscode.SymbolKind.Constructor,
]);

let decorationType;

function activate(context) {
    decorationType = vscode.window.createTextEditorDecorationType({
        before: {
            margin: '0 0.8ch 0 0',
            color: new vscode.ThemeColor('editorLineNumber.foreground'),
            fontStyle: 'normal',
        },
    });
    context.subscriptions.push(decorationType);

    const updateForEditor = (editor) => {
        if (editor) {
            void refreshDecorations(editor);
        }
    };

    updateForEditor(vscode.window.activeTextEditor);

    context.subscriptions.push(
        vscode.window.onDidChangeActiveTextEditor(updateForEditor),
        vscode.workspace.onDidChangeTextDocument((event) => {
            const active = vscode.window.activeTextEditor;
            if (active && event.document === active.document) {
                void refreshDecorations(active);
            }
        })
    );
}

function deactivate() {
    if (decorationType) {
        decorationType.dispose();
    }
}

function collectFunctionSymbols(symbols, out = []) {
    if (!symbols) {
        return out;
    }
    for (const sym of symbols) {
        if (FUNCTION_KINDS.has(sym.kind)) {
            out.push(sym);
        }
        if (sym.children && sym.children.length > 0) {
            collectFunctionSymbols(sym.children, out);
        }
    }
    return out;
}

function stripLineComment(lineText) {
    let inString = false;
    let inChar = false;
    let escaped = false;

    for (let i = 0; i < lineText.length; i++) {
        const ch = lineText[i];
        const next = i + 1 < lineText.length ? lineText[i + 1] : '';

        if (escaped) {
            escaped = false;
            continue;
        }
        if (ch === '\\') {
            escaped = true;
            continue;
        }
        if (!inChar && ch === '"') {
            inString = !inString;
            continue;
        }
        if (!inString && ch === "'") {
            inChar = !inChar;
            continue;
        }
        if (!inString && !inChar && ch === '/' && next === '/') {
            return lineText.slice(0, i);
        }
    }
    return lineText;
}

function findOpeningBraceLine(doc, funcSymbol) {
    const startLine = Math.max(funcSymbol.selectionRange.start.line, funcSymbol.range.start.line);
    const endLine = funcSymbol.range.end.line;

    for (let line = startLine; line <= endLine; line++) {
        const codeOnly = stripLineComment(doc.lineAt(line).text);
        if (codeOnly.includes('{')) {
            return line;
        }
    }
    return -1;
}

async function refreshDecorations(editor) {
    if (!decorationType) {
        return;
    }
    const doc = editor.document;
    if (!CPP_LANGUAGE_IDS.has(doc.languageId)) {
        editor.setDecorations(decorationType, []);
        return;
    }

    const rawSymbols = await vscode.commands.executeCommand(
        'vscode.executeDocumentSymbolProvider',
        doc.uri
    );

    const functions = collectFunctionSymbols(rawSymbols);
    const decorations = [];
    const seenLines = new Set();

    for (const fn of functions) {
        const openBraceLine = findOpeningBraceLine(doc, fn);
        if (openBraceLine < 0) {
            continue;
        }
        const closeLine = fn.range.end.line;
        for (let line = openBraceLine; line <= closeLine; line++) {
            if (line < 0 || line >= doc.lineCount || seenLines.has(line)) {
                continue;
            }
            seenLines.add(line);
            const fnLineNum = line - openBraceLine + 1;
            const lineStart = doc.lineAt(line).range.start;

            decorations.push({
                range: new vscode.Range(lineStart, lineStart),
                renderOptions: {
                    before: {
                        contentText: `:${fnLineNum}`,
                    },
                },
            });
        }
    }

    editor.setDecorations(decorationType, decorations);
}

module.exports = {
    activate,
    deactivate,
};