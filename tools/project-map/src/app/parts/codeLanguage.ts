import { javascript } from '@codemirror/lang-javascript';
import { json } from '@codemirror/lang-json';
import { markdown } from '@codemirror/lang-markdown';
import { python } from '@codemirror/lang-python';
import { StreamLanguage } from '@codemirror/language';
import { css } from '@codemirror/legacy-modes/mode/css';
import { ruby } from '@codemirror/legacy-modes/mode/ruby';
import { shell } from '@codemirror/legacy-modes/mode/shell';
import { yaml } from '@codemirror/legacy-modes/mode/yaml';
import type { Extension } from '@codemirror/state';
import type { Language } from '../../core/language.ts';

const LEGACY: Partial<Record<Language, Parameters<typeof StreamLanguage.define>[0]>> = { ruby, yaml, bash: shell, css };

/** The CodeMirror grammar for a language; plain text has none */
export function codeLanguage(lang: Language): Extension {
  if (lang === 'python') return python();
  if (lang === 'json') return json();
  if (lang === 'markdown') return markdown();
  if (lang === 'typescript' || lang === 'tsx' || lang === 'javascript' || lang === 'jsx') return javascript({ typescript: lang.startsWith('t'), jsx: lang.endsWith('x') });
  const legacy = LEGACY[lang];
  return legacy ? StreamLanguage.define(legacy) : [];
}
