import ts from 'typescript';
import { escapeHtml } from '../ui/html.ts';

function isKeyword(kind: ts.SyntaxKind): boolean {
  return kind >= ts.SyntaxKind.FirstKeyword && kind <= ts.SyntaxKind.LastKeyword;
}

/**
 * Turns TypeScript code into HTML with marked keywords. Runs only during the build: it needs the
 * TypeScript compiler, so never import it from code that goes to the browser.
 */
export function highlight(code: string): string {
  const source = ts.createSourceFile('snippet.ts', code, ts.ScriptTarget.Latest);
  let html = '';
  let done = 0;

  const visit = (node: ts.Node): void => {
    if (isKeyword(node.kind)) {
      const start = node.getStart(source);
      html += escapeHtml(code.slice(done, start));
      html += `<span class="code__keyword">${escapeHtml(code.slice(start, node.end))}</span>`;
      done = node.end;
      return;
    }
    node.getChildren(source).forEach(visit);
  };
  visit(source);

  return html + escapeHtml(code.slice(done));
}
