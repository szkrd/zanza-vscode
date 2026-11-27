import * as vscode from 'vscode';
import { getAddDisposable } from './utils';

/**
 * Matches TypeScript import-equals declarations (single-line declarations only), e.g.:
 * ```
 * import * as foo = require('foo');
 * import Foo = SomeNamespace.Foo;
 * ```
 */
const namespaceImportRex = /^\s*import\s+[a-zA-Z_$][\w$]*\s*=\s*.+;\s*(?:\/\/.*)?$/;

/**
 * Checks whether a line contains only whitespace or a line comment.
 * These lines are allowed between imports and are preserved.
 */
function isTrivialLine(line: string): boolean {
  const trimmed = line.trim();
  return !trimmed || trimmed.startsWith('//');
}

/**
 * Finds the line containing the terminating semicolon of an import.
 *
 * This is intentionally a small scanner rather than a full parser;
 * it skips semicolons inside strings and comments, so multiline
 * imports and module specifiers containing semicolons will work.
 *
 * Returns undefined if no terminating semicolon can be found.
 */
function findImportEnd(lines: string[], start: number): number | undefined {
  let quote = ''; // Will be overwritten with single/double quote or backtick when found.
  let blockComment = false;

  for (let i = start; i < lines.length; i++) {
    const line = lines[i];

    for (let j = 0; j < line.length; j++) {
      const char = line[j];
      const next = line[j + 1];

      // Ignore everything inside block comments.
      if (blockComment) {
        if (char === '*' && next === '/') {
          blockComment = false;
          j++;
        }
        continue;
      }

      // Ignore everything inside strings.
      if (quote) {
        if (char === '\\') {
          j++;
          continue;
        }

        if (char === quote) {
          quote = '';
        }

        continue;
      }

      // Ignore the rest of a line comment.
      if (char === '/' && next === '/') {
        break;
      }

      // Start of a block comment.
      if (char === '/' && next === '*') {
        blockComment = true;
        j++;
        continue;
      }

      // Start of a string or template literal.
      if (char === "'" || char === '"' || char === '`') {
        quote = char;
        continue;
      }

      // End of the import declaration.
      if (char === ';') {
        return i;
      }
    }
  }

  return undefined;
}

/**
 * Moves TypeScript import-equals declarations to the end
 * of the import section.
 *
 * The function is deliberately conservative:
 * - Only the initial import section is inspected.
 * - Namespace imports must be single-line declarations.
 * - Regular imports must have a terminating semicolon.
 * - If an import cannot be recognized safely, the original
 *   text is returned unchanged.
 */
function moveNamespaceImports(text: string): string {
  // Preserve the document's original line-ending convention.
  const eol = text.includes('\r\n') ? '\r\n' : '\n';
  const lines = text.split(/\r?\n/);

  const namespaceImports: string[] = [];
  const namespaceIndexes = new Set<number>();

  let i = 0;
  let importEnd = 0;

  // Tracks blank lines and line comments immediately before
  // the first non-import statement.
  let pendingTriviaStart: number | undefined;

  // Inspect the initial import section.
  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    // Blank lines and line comments may occur between imports.
    if (isTrivialLine(line)) {
      pendingTriviaStart ??= i;
      i++;
      continue;
    }

    // The first non-import statement marks the end of imports.
    if (!trimmed.startsWith('import ')) {
      break;
    }

    // We found another import, so the preceding trivia belongs
    // to the import section rather than the following code.
    pendingTriviaStart = undefined;

    // Collect namespace imports for later insertion.
    if (namespaceImportRex.test(line)) {
      namespaceImports.push(line);
      namespaceIndexes.add(i);

      importEnd = i + 1;
      i++;
      continue;
    }

    // Regular imports may span multiple lines.
    const end = findImportEnd(lines, i);

    // Never guess if we cannot identify the end safely.
    if (end === undefined) {
      return text;
    }

    importEnd = end + 1;
    i = importEnd;
  }

  // Nothing to do.
  if (!namespaceImports.length) {
    return text;
  }

  // Keep comments and blank lines immediately before actual
  // code on the code side of the inserted namespace imports.
  //
  // Otherwise, comments belonging to the first statement
  // could accidentally end up between the two import groups.
  const insertionPoint = pendingTriviaStart ?? importEnd;

  // Everything before the insertion point, excluding the
  // namespace imports that we collected.
  const before = lines.slice(0, insertionPoint).filter((_, index) => !namespaceIndexes.has(index));

  // Everything after the insertion point, also excluding
  // namespace imports.
  const after = lines.slice(insertionPoint).filter((_, index) => !namespaceIndexes.has(index + insertionPoint));

  // Insert a blank line before the namespace imports.
  // Existing blank lines after the import section are preserved.
  const result = [...before, '', ...namespaceImports, ...after];

  return result.join(eol);
}

/**
 * Finds the smallest contiguous text range that needs replacing.
 *
 * This avoids unnecessarily replacing the entire document,
 * which helps preserve editor state and undo behavior.
 */
function getChangedRange(
  original: string,
  updated: string,
): {
  start: number;
  oldEnd: number;
  newEnd: number;
} {
  let start = 0;

  // Skip the common prefix.
  while (start < original.length && start < updated.length && original[start] === updated[start]) {
    start++;
  }

  let oldEnd = original.length;
  let newEnd = updated.length;

  // Skip the common suffix.
  while (oldEnd > start && newEnd > start && original[oldEnd - 1] === updated[newEnd - 1]) {
    oldEnd--;
    newEnd--;
  }

  return { start, oldEnd, newEnd };
}

export function moveNamespaceImportsRevisedInitExtension(context: vscode.ExtensionContext) {
  const add = getAddDisposable(context);

  add(
    vscode.commands.registerTextEditorCommand('zanza.moveNamespaceImportsRevised', (textEditor) => {
      const document = textEditor.document;
      const originalText = document.getText();

      const updatedText = moveNamespaceImports(originalText);

      // Avoid unnecessary edits.
      if (updatedText === originalText) {
        return;
      }

      const { start, oldEnd, newEnd } = getChangedRange(originalText, updatedText);

      return textEditor.edit((editBuilder) => {
        editBuilder.replace(
          new vscode.Range(document.positionAt(start), document.positionAt(oldEnd)),
          updatedText.slice(start, newEnd),
        );
      });
    }),
  );
}
