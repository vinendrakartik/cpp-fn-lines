const vscode = require('vscode');

const CPP_LANGUAGE_IDS = new Set(['cpp', 'c', 'h', 'hpp', 'cc', 'cxx']);
const FUNCTION_KINDS = new Set([
    vscode.SymbolKind.Function,
    vscode.SymbolKind.Method,
    vscode.SymbolKind.Constructor,
]);

let decorationType;
let outputChannel;

function log(msg) {
    if (outputChannel) {
        outputChannel.appendLine(`[${new Date().toISOString()}] ${msg}`);
    }
}

function activate(context) {
    outputChannel = vscode.window.createOutputChannel('CPP Function Lines');
    context.subscriptions.push(outputChannel);
    log('Activating cpp-fn-lines...');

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
    const maxSearchLine = Math.min(doc.lineCount - 1, funcSymbol.range.end.line + 50);

    for (let line = startLine; line <= maxSearchLine; line++) {
        const codeOnly = stripLineComment(doc.lineAt(line).text);
        if (codeOnly.includes('{')) {
            return line;
        }
    }
    return -1;
}

function findFallbackFunctionBlocks(doc) {
    // Fallback when document symbols are empty: match top-level/namespace function signatures followed by '{'
    const blocks = [];
    const nonFuncKeywords = /^(if|else|for|while|switch|catch|return|case|default)\b/;
    const fnSignatureRe = /^\s*(?:[\w:*&<>~\s]+\s+)?(?:[\w~]+::)*[\w~]+\s*\([^;]*\)\s*(?:const)?\s*(?:override|final|noexcept)?\s*$/;

    let depth = 0;
    let pendingSignature = false;
    let activeOpenLine = -1;
    let activeDepth = 0;

    for (let line = 0; line < doc.lineCount; line++) {
        const code = stripLineComment(doc.lineAt(line).text).trim();
        if (!code) {
            continue;
        }

        const prevDepth = depth;
        if (depth === 0 && !nonFuncKeywords.test(code) && fnSignatureRe.test(code)) {
            pendingSignature = true;
        }

        for (let i = 0; i < code.length; i++) {
            const ch = code[i];
            if (ch === '{') {
                depth++;
                if (prevDepth === 0 && pendingSignature && activeOpenLine < 0) {
                    activeOpenLine = line;
                    activeDepth = depth;
                    pendingSignature = false;
                }
            } else if (ch === '}') {
                if (activeOpenLine >= 0 && depth === activeDepth) {
                    blocks.push({ openLine: activeOpenLine, closeLine: line });
                    activeOpenLine = -1;
                    activeDepth = 0;
                }
                depth = Math.max(0, depth - 1);
            }
        }

        if (depth === 0 && !code.endsWith(')') && !code.endsWith(':') && !code.endsWith(',')) {
            pendingSignature = false;
        }
    }

    return blocks;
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

    let blocks = [];
    try {
        const rawSymbols = await vscode.commands.executeCommand(
            'vscode.executeDocumentSymbolProvider',
            doc.uri
        );
        const functions = collectFunctionSymbols(rawSymbols);
        for (const fn of functions) {
            const openBraceLine = findOpeningBraceLine(doc, fn);
            if (openBraceLine >= 0) {
                blocks.push({ openLine: openBraceLine, closeLine: fn.range.end.line });
            }
        }
    } catch (err) {
        log(`Symbol provider error: ${err}`);
    }

    if (blocks.length === 0) {
        blocks = findFallbackFunctionBlocks(doc);
    }

    const decorations = [];
    const seenLines = new Set();

    for (const blk of blocks) {
        for (let line = blk.openLine; line <= blk.closeLine; line++) {
            if (line < 0 || line >= doc.lineCount || seenLines.has(line)) {
                continue;
            }
            seenLines.add(line);
            const fnLineNum = line - blk.openLine + 1;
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

    log(`Rendered ${decorations.length} line decorations across ${blocks.length} functions in ${doc.fileName}`);
    editor.setDecorations(decorationType, decorations);
}

module.exports = {
    activate,
    deactivate,
};
