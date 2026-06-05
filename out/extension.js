"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.deactivate = exports.activate = void 0;

const vscode = require("vscode");
const path = require("path");
const fs = require("fs");

const TYPES_DIR = ".openjs-types";

function activate(context) {
    // Command: Apply Types
    context.subscriptions.push(
        vscode.commands.registerCommand("openjs.applyTypes", async () => {
            const ok = await applyTypes(context);
            if (ok) {
                const btn = await vscode.window.showInformationMessage(
                    "[OpenJS] Types applied successfully.",
                    "Restart TS Server"
                );
                if (btn === "Restart TS Server") {
                    vscode.commands.executeCommand("typescript.restartTsServer");
                }
            } else {
                vscode.window.showWarningMessage("[OpenJS] No workspace folder open.");
            }
        })
    );

    // Command: Import Generated (folder picker)
    context.subscriptions.push(
        vscode.commands.registerCommand("openjs.importGenerated", async () => {
            const picked = await vscode.window.showOpenDialog({
                canSelectFiles: false,
                canSelectFolders: true,
                canSelectMany: false,
                openLabel: "Select OpenJS-VSCode-Types folder",
                title: "Select the folder output by /oj genvsextension on your server"
            });
            if (!picked || picked.length === 0) return;

            const folderPath = picked[0].fsPath;
            const cfg = vscode.workspace.getConfiguration("openjs");
            await cfg.update("generatedTypesPath", folderPath, vscode.ConfigurationTarget.Workspace);

            const ok = await applyTypes(context);
            if (ok) {
                const btn = await vscode.window.showInformationMessage(
                    "[OpenJS] Generated types imported! Restart TS Server to activate.",
                    "Restart TS Server"
                );
                if (btn === "Restart TS Server") {
                    vscode.commands.executeCommand("typescript.restartTsServer");
                }
            }
        })
    );

    // FileManager path autocomplete
    context.subscriptions.push(
        vscode.languages.registerCompletionItemProvider(
            { language: "javascript" },
            {
                provideCompletionItems(document, position) {
                    const lineText = document.getText(
                        new vscode.Range(position.with(undefined, 0), position)
                    );
                
                    // Match FileManager method calls with an open string argument
                    const match = lineText.match(/\bFileManager\.\w+\(\s*(["'])([^"']*)$/);
                    if (!match) return undefined;
                
                    const quoteChar = match[1];
                    const typedPath = match[2];
                
                    // Get the script's directory
                    const scriptDir = path.dirname(document.uri.fsPath);
                
                    // Resolve relative to what's been typed so far
                    const searchDir = typedPath.includes("/")
                        ? path.join(scriptDir, path.dirname(typedPath))
                        : scriptDir;
                
                    if (!fs.existsSync(searchDir)) return undefined;
                
                    const entries = fs.readdirSync(searchDir, { withFileTypes: true });
                    return entries
                        .filter(e => e.name !== path.basename(document.uri.fsPath)) // exclude self
                        .map(e => {
                            const item = new vscode.CompletionItem(
                                e.name,
                                e.isDirectory()
                                    ? vscode.CompletionItemKind.Folder
                                    : vscode.CompletionItemKind.File
                            );
                            item.detail = e.isDirectory() ? "directory" : "file";
                            // If directory, add trailing slash and re-trigger
                            if (e.isDirectory()) {
                                item.insertText = e.name + "/";
                                item.command = {
                                    command: "editor.action.triggerSuggest",
                                    title: "Re-trigger suggestions"
                                };
                            }
                            return item;
                        });
                }
            },
            "'", '"', "/" // trigger on these characters
        )
    );

    // Auto apply on activation
    if (vscode.workspace.getConfiguration("openjs").get("autoApply", true)) {
        applyTypes(context);
    }
}
exports.activate = activate;

async function applyTypes(context) {
    const folders = vscode.workspace.workspaceFolders;
    if (!folders || folders.length === 0) return false;

    const root = folders[0].uri.fsPath;
    const typesDir = path.join(root, TYPES_DIR);

    fs.mkdirSync(typesDir, { recursive: true });

    // Copy bundled types from extension
    const bundledSrc = path.join(context.extensionPath, "types");
    if (fs.existsSync(bundledSrc)) {
        copyDir(bundledSrc, path.join(typesDir, "bundled"));
    }

    // Copy generated types if configured
    const generatedSrc = vscode.workspace.getConfiguration("openjs").get("generatedTypesPath", "");
    if (generatedSrc && fs.existsSync(generatedSrc)) {
        copyDir(generatedSrc, path.join(typesDir, "generated"));
    }

    writeJsConfig(root, typesDir);
    addToGitignore(root);
    return true;
}

function writeJsConfig(root, typesDir) {
    const jsconfigPath = path.join(root, "jsconfig.json");
    let cfg = {};
    if (fs.existsSync(jsconfigPath)) {
        try { cfg = JSON.parse(fs.readFileSync(jsconfigPath, "utf8")); } catch {}
    }

    const rel = path.relative(root, typesDir).replace(/\\/g, "/");
    const compOpts = cfg.compilerOptions || {};
    const typeRoots = compOpts.typeRoots || [];
    if (!typeRoots.includes(rel)) typeRoots.push(rel);

    const include = cfg.include || [];
    const newIncludes = ["**/*.js", rel + "/**/*.d.ts"];
    newIncludes.forEach(e => { if (!include.includes(e)) include.push(e); });

    const exclude = cfg.exclude || [];
    if (!exclude.includes("node_modules")) exclude.push("node_modules");

    cfg.compilerOptions = {
        target: "ES2020",
        lib: ["ES2020"],
        ...compOpts,
        typeRoots,
        checkJs: false,
        allowJs: true,
        noEmit: true
    };
    cfg.include = include;
    cfg.exclude = exclude;

    fs.writeFileSync(jsconfigPath, JSON.stringify(cfg, null, 2));
}

function copyDir(src, dest) {
    fs.mkdirSync(dest, { recursive: true });
    for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
        const s = path.join(src, entry.name);
        const d = path.join(dest, entry.name);
        if (entry.isDirectory()) copyDir(s, d);
        else fs.copyFileSync(s, d);
    }
}

function addToGitignore(root) {
    const p = path.join(root, ".gitignore");
    const entry = ".openjs-types/";
    if (fs.existsSync(p) && !fs.readFileSync(p, "utf8").includes(entry)) {
        fs.appendFileSync(p, "\n# OpenJS type definitions\n" + entry + "\n");
    }
}

function deactivate() {}
exports.deactivate = deactivate;
