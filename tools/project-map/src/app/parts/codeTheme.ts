import { HighlightStyle, syntaxHighlighting } from '@codemirror/language';
import { EditorView } from '@codemirror/view';
import { tags as t } from '@lezer/highlight';

/** The read-only editor in the house colours: every value is a token from app.css */
export const codeTheme = [
  EditorView.theme({
    '&': { color: 'var(--pm-ink)', backgroundColor: 'var(--pm-code-ground)', fontSize: 'var(--mantine-font-size-sm)' },
    '.cm-content': { fontFamily: 'var(--pm-mono)', paddingBlock: 'var(--mantine-spacing-xs)' },
    '.cm-gutters': { backgroundColor: 'var(--pm-code-ground)', color: 'var(--pm-soft)', border: 'none' },
    '.cm-lineNumbers .cm-gutterElement': { paddingInline: 'var(--mantine-spacing-xs)' },
    '&.cm-focused': { outline: 'none' },
    '.cm-selectionBackground, &.cm-focused .cm-selectionBackground': { backgroundColor: 'var(--pm-accent-tint)' },
  }, { dark: true }),
  syntaxHighlighting(HighlightStyle.define([
    { tag: [t.keyword, t.controlKeyword, t.moduleKeyword, t.operatorKeyword], color: 'var(--pm-code-keyword)' },
    { tag: [t.string, t.special(t.string), t.regexp], color: 'var(--pm-code-string)' },
    { tag: [t.number, t.bool, t.null, t.atom], color: 'var(--pm-code-number)' },
    { tag: [t.function(t.variableName), t.function(t.propertyName), t.definition(t.function(t.variableName))], color: 'var(--pm-code-function)' },
    { tag: [t.typeName, t.className, t.namespace], color: 'var(--pm-code-type)' },
    { tag: [t.comment, t.lineComment, t.blockComment, t.docComment], color: 'var(--pm-code-comment)', fontStyle: 'italic' },
    { tag: [t.meta, t.annotation, t.attributeName], color: 'var(--pm-muted)' },
  ])),
];
