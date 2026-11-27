import * as vscode from 'vscode';
import { getAddDisposable } from './utils';

function toClipboard(textEditor: vscode.TextEditor, filePath: string) {
  const { line, character } = textEditor.selection.active;
  return vscode.env.clipboard.writeText(`${filePath}:${line + 1}:${character + 1}`); // fileName:row:col
}

function copyFilePathWithPosition(textEditor: vscode.TextEditor) {
  if (!textEditor) return;
  const filePath = textEditor.document.uri.fsPath;
  return toClipboard(textEditor, filePath);
}

function copyRelativeFilePathWithPosition(textEditor: vscode.TextEditor) {
  if (!textEditor) return;
  const filePath = vscode.workspace.asRelativePath(textEditor.document.uri);
  return toClipboard(textEditor, filePath);
}

// ---

export function copyFilePathWithPositionInitExtension(context: vscode.ExtensionContext) {
  const addDisposable = getAddDisposable(context);
  const { registerTextEditorCommand } = vscode.commands;

  addDisposable(
    registerTextEditorCommand('zanza.copyFilePathWithPosition', (textEditor) => copyFilePathWithPosition(textEditor)),
  );

  addDisposable(
    registerTextEditorCommand('zanza.copyRelativeFilePathWithPosition', (textEditor) =>
      copyRelativeFilePathWithPosition(textEditor),
    ),
  );
}
