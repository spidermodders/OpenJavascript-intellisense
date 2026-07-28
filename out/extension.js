"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.deactivate = exports.activate = void 0;

const vscode = require("vscode");
const path = require("path");
const fs = require("fs");

const TYPES_DIR = ".openjs-types";
const MAX_WALK_UP = 10;

async function isFileManagerVar(document, position, varName) {
    const lineText = document.lineAt(position.line).text;
    const varIndex = lineText.lastIndexOf(varName, position.character);
    if (varIndex === -1) return false;

    const varPos = new vscode.Position(position.line, varIndex);
    const hovers = await vscode.commands.executeCommand("vscode.executeHoverProvider", document.uri, varPos);
    if (!hovers || hovers.length === 0) return false;

    const hoverText = hovers.map(h => h.contents.map(c => c.value || c).join("\n")).join("\n");
    return hoverText.includes("FileManagerService");
}

function activate(context) {
    // Command: Apply Types (manual, workspace-folder based)
    context.subscriptions.push(
        vscode.commands.registerCommand("openjs.applyTypes", async () => {
            const ok = await applyTypesToWorkspaceRoot(context);
            if (ok) {
                const btn = await vscode.window.showInformationMessage(
                    "[OpenJS] Types applied successfully.",
                    "Restart TS Server"
                );
                if (btn === "Restart TS Server") {
                    vscode.commands.executeCommand("typescript.restartTsServer");
                }
            } else {
                vscode.window.showWarningMessage(
                    "[OpenJS] No workspace open, or the open workspace isn't an \"openjs/scripts\" folder."
                );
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

            const ok = await applyTypesToWorkspaceRoot(context);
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

    // Command: Automatically apply generated types (walks up from active file
    // looking for a "scripts" folder whose parent is "openjs", then applies types there)
    context.subscriptions.push(
        vscode.commands.registerCommand("openjs.autoApplyTypes", async () => {
            const editor = vscode.window.activeTextEditor;
            if (!editor || editor.document.languageId !== "javascript") {
                vscode.window.showWarningMessage("[OpenJS] Open a .js script file first, then run this command.");
                return;
            }

            const root = findScriptsRoot(editor.document.uri.fsPath);
            if (!root) {
                vscode.window.showWarningMessage(
                    "[OpenJS] Couldn't locate an \"openjs/scripts\" folder above the current file (searched up to "
                    + MAX_WALK_UP + " parent directories)."
                );
                return;
            }

            const ok = await applyTypes(context, root);
            if (ok) {
                const btn = await vscode.window.showInformationMessage(
                    "[OpenJS] Types automatically applied at " + root,
                    "Restart TS Server"
                );
                if (btn === "Restart TS Server") {
                    vscode.commands.executeCommand("typescript.restartTsServer");
                }
            } else {
                vscode.window.showWarningMessage("[OpenJS] Failed to apply types at " + root);
            }
        })
    );

    // FileManager path autocomplete
    context.subscriptions.push(
        vscode.languages.registerCompletionItemProvider(
            { language: "javascript" },
            {
                async provideCompletionItems(document, position) {
                        const lineText = document.getText(
                        new vscode.Range(position.with(undefined, 0), position)
                    );
                
                    const match = lineText.match(/\b(\w+)\.\w+\(\s*(["'])([^"']*)$/);
                    if (!match) return undefined;
                
                    const ok = await isFileManagerVar(document, position, match[1]);
                    if (!ok) return undefined;
                
                    const typedPath = match[3];
                    const scriptDir = path.dirname(document.uri.fsPath);
                    const searchDir = typedPath.endsWith("/")
                        ? path.join(scriptDir, typedPath)
                        : typedPath.includes("/")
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

    context.subscriptions.push(
        vscode.window.onDidChangeTextEditorSelection((e) => {
            const editor = e.textEditor;
            if (editor.document.languageId !== "javascript") return;
            const pos = editor.selection.active;
            const lineText = editor.document.getText(new vscode.Range(pos.with(undefined, 0), pos));
            if (/\bimportClass\(\s*(["'])[^"']*$/.test(lineText) || /\.\w+\(\s*(["'])[^"']*$/.test(lineText)) {
                vscode.commands.executeCommand("editor.action.triggerSuggest");
            }
        })
    );

    // Auto apply on activation (workspace-folder based, unchanged legacy behavior)
    if (vscode.workspace.getConfiguration("openjs").get("autoApply", true)) {
        applyTypesToWorkspaceRoot(context);
    }
}
exports.activate = activate;

/**
 * Walks up from `startPath` looking for a directory named "scripts" whose
 * parent directory (lowercased) is "openjs". Gives up after MAX_WALK_UP hops
 * or upon reaching the filesystem root.
 */
function findScriptsRoot(startPath) {
    let current = path.dirname(startPath);

    for (let i = 0; i < MAX_WALK_UP; i++) {
        const folderName = path.basename(current);
        const parentDir = path.dirname(current);
        const parentName = path.basename(parentDir).toLowerCase();

        if (folderName === "scripts" && parentName === "openjs") {
            return current;
        }

        if (parentDir === current) {
            // reached filesystem root, can't go further
            return null;
        }

        current = parentDir;
    }

    return null; // exhausted max hops without finding it
}

/**
 * Checks whether the given directory itself qualifies as an OpenJS scripts
 * folder: its own name is "scripts" and its parent directory's name
 * (lowercased) is "openjs".
 */
function isOpenJsScriptsFolder(dirPath) {
    const folderName = path.basename(dirPath);
    const parentName = path.basename(path.dirname(dirPath)).toLowerCase();
    return folderName === "scripts" && parentName === "openjs";
}

/**
 * Legacy path: applies types using the first workspace folder as root, but
 * only if that workspace folder is actually an "openjs/scripts" folder.
 * Prevents types being applied to unrelated workspaces.
 */
async function applyTypesToWorkspaceRoot(context) {
    const folders = vscode.workspace.workspaceFolders;
    if (!folders || folders.length === 0) return false;

    const root = folders[0].uri.fsPath;
    if (!isOpenJsScriptsFolder(root)) return false;

    return applyTypes(context, root);
}

/**
 * Applies bundled + generated types at the given root directory.
 */
async function applyTypes(context, root) {
    if (!root) return false;

    const typesDir = path.join(root, TYPES_DIR);
    fs.mkdirSync(typesDir, { recursive: true });

    // Copy bundled types from extension into the workspace
    const bundledSrc = path.join(context.extensionPath, "types");
    if (fs.existsSync(bundledSrc)) {
        copyDir(bundledSrc, path.join(typesDir, "bundled"));
    }

    // Generated types: only copy if configured explicitly (e.g. via importGenerated)
    // AND the source isn't the same as / nested inside our own types dir.
    // In the common case (server now writes directly to <scripts>/.openjs-types/generated),
    // there's nothing to copy — the files are already in place.
    const generatedSrc = vscode.workspace.getConfiguration("openjs").get("generatedTypesPath", "");
    const generatedDest = path.join(typesDir, "generated");
    if (generatedSrc && fs.existsSync(generatedSrc) && path.resolve(generatedSrc) !== path.resolve(generatedDest)) {
        copyDir(generatedSrc, generatedDest);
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

/**
 * Recursively copies src into dest. Guards against src === dest or dest being
 * nested inside src, which would otherwise cause infinite/duplicated copying
 * when the generated-types source and destination paths overlap.
 */
function copyDir(src, dest) {
    const resolvedSrc = path.resolve(src);
    const resolvedDest = path.resolve(dest);

    if (resolvedSrc === resolvedDest || resolvedDest.startsWith(resolvedSrc + path.sep)) {
        return;
    }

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