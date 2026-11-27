import * as vscode from 'vscode';
import { getAddDisposable } from './utils';

type AngularStatus = 'unknown' | 'success' | 'failure';

let trackedTerminal: vscode.Terminal | undefined;
let trackedExecution: vscode.TerminalShellExecution | undefined;
let statusBarItem: vscode.StatusBarItem | undefined;
let currentStatus: AngularStatus = 'unknown';

function updateStatusBarItem(status: AngularStatus) {
  currentStatus = status;
  if (!statusBarItem) return;

  switch (status) {
    case 'unknown':
      statusBarItem.text = 'ng ⚫';
      statusBarItem.tooltip = 'Angular serve: waiting for compilation result';
      break;
    case 'success':
      statusBarItem.text = 'ng 🟢';
      statusBarItem.tooltip = 'Angular compilation successful';
      break;
    case 'failure':
      statusBarItem.text = 'ng 🔴';
      statusBarItem.tooltip = 'Angular compilation failed';
      break;
  }

  statusBarItem.show();
}

function createStatusBarItem(context: vscode.ExtensionContext) {
  statusBarItem?.dispose();
  statusBarItem = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Left, 100);
  statusBarItem.command = 'zanza.angularServeStatus.focusTerminal';
  context.subscriptions.push(statusBarItem); // we won't flush it, no big deal
}

function isAngularServeCommand(commandLine: string): boolean {
  const command = commandLine.trim().replace(/\s+/g, ' ').toLowerCase();
  return /^(?:npm|pnpm|pn|p)\s+(?:run\s+)?start(?:\s|$)/.test(command) || /^ng\s+(?:serve|s)(?:\s|$)/.test(command);
}

function stripAnsi(text: string): string {
  return text.replace(/\x1B(?:[@-Z\\-_]|\[[0-?]*[ -/]*[@-~])/g, '');
}

async function readExecutionOutput(execution: vscode.TerminalShellExecution) {
  let buffer = '';

  try {
    for await (const chunk of execution.read()) {
      buffer += stripAnsi(chunk);

      // Keep the buffer bounded while retaining enough context for matching.
      if (buffer.length > 10_000) {
        buffer = buffer.slice(-5_000);
      }

      const successIndex = buffer.lastIndexOf('Application bundle generation complete.');
      const failureIndex = buffer.lastIndexOf('Application bundle generation failed.');
      const unknownIndex = buffer.lastIndexOf('Changes detected. Rebuilding...'); // More like in progress.

      if (successIndex === -1 && failureIndex === -1 && unknownIndex === -1) continue;

      if (unknownIndex > failureIndex && unknownIndex > successIndex) {
        // The last known message is about rebuilding.
        updateStatusBarItem('unknown');
        continue;
      }

      if (successIndex > failureIndex) {
        updateStatusBarItem('success');
      } else {
        updateStatusBarItem('failure');
      }
    }
  } catch {
    // Shell integration output may not be available in every terminal.
  }
}

function resetTracking() {
  trackedTerminal = undefined;
  trackedExecution = undefined;
  statusBarItem?.hide();
}

// ---

export function angularServeStatusInitExtension(context: vscode.ExtensionContext) {
  const addDisposable = getAddDisposable(context);
  createStatusBarItem(context);

  // STATUS BAR ITEM CLICK
  addDisposable(
    vscode.commands.registerCommand('zanza.angularServeStatus.focusTerminal', () => {
      trackedTerminal?.show(false); // use true if want to preserve editor focus
    }),
  );

  // REINIT ACTION
  addDisposable(
    vscode.commands.registerCommand('zanza.angularServeStatus.reinitialize', () => {
      // resetTracking();
      createStatusBarItem(context);
      if (trackedTerminal) {
        updateStatusBarItem(currentStatus);
      }
    }),
  );

  // TERMINAL START COMMAND
  addDisposable(
    vscode.window.onDidStartTerminalShellExecution((event) => {
      if (trackedTerminal) return; // Track only the first matching terminal.
      if (!isAngularServeCommand(event.execution.commandLine.value)) return;

      trackedTerminal = event.terminal;
      trackedExecution = event.execution;
      updateStatusBarItem('unknown');
      void readExecutionOutput(event.execution);
    }),
  );

  // TERMINAL CLOSED
  addDisposable(
    vscode.window.onDidCloseTerminal((terminal) => {
      if (terminal !== trackedTerminal) return;
      resetTracking();
    }),
  );

  // TERMINAL END COMMAND
  addDisposable(
    vscode.window.onDidEndTerminalShellExecution((event) => {
      if (event.execution !== trackedExecution) return;
      resetTracking();
    }),
  );
}
