export const LANGUAGE_NAMES = {
  python: 'Python', typescript: 'TypeScript', tsx: 'TSX', javascript: 'JavaScript', jsx: 'JSX', ruby: 'Ruby',
  markdown: 'Markdown', json: 'JSON', yaml: 'YAML', bash: 'Shell', css: 'CSS', text: 'Text',
} as const;
export type Language = keyof typeof LANGUAGE_NAMES;
export const LANGUAGES = Object.keys(LANGUAGE_NAMES);

const BY_EXTENSION: Record<string, Language> = {
  py: 'python', ts: 'typescript', mts: 'typescript', cts: 'typescript', tsx: 'tsx', js: 'javascript', mjs: 'javascript', cjs: 'javascript',
  jsx: 'jsx', rb: 'ruby', md: 'markdown', json: 'json', yml: 'yaml', yaml: 'yaml', sh: 'bash', css: 'css',
};

/** A file's language from its extension; plain text when the extension is unknown */
export function languageOf(file: string): Language {
  const extension = file.includes('.') ? file.split('.').pop() ?? '' : '';
  return BY_EXTENSION[extension] ?? 'text';
}
