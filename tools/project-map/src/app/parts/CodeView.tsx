import { EditorState } from '@codemirror/state';
import { EditorView, lineNumbers } from '@codemirror/view';
import { ActionIcon, CopyButton, Group, Modal, Text, Tooltip } from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import { IconArrowsMaximize, IconCheck, IconCopy, IconExternalLink } from '@tabler/icons-react';
import { useEffect, useRef } from 'react';
import { LANGUAGE_NAMES, languageOf, type Language } from '../../core/language.ts';
import type { Code } from '../../core/spec.ts';
import { codeLanguage } from './codeLanguage.ts';
import { codeTheme } from './codeTheme.ts';

const isLanguage = (lang: string): lang is Language => lang in LANGUAGE_NAMES;

/** A read-only editor over the real lines of a file, numbered as in the file */
function useEditor(code: Code) {
  const host = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!host.current) return undefined;
    const lang = isLanguage(code.lang) ? code.lang : languageOf(code.file);
    const view = new EditorView({
      parent: host.current,
      state: EditorState.create({
        doc: code.text,
        extensions: [EditorState.readOnly.of(true), EditorView.editable.of(false), lineNumbers({ formatNumber: n => String(n + code.start - 1) }), codeLanguage(lang), codeTheme],
      }),
    });
    return () => view.destroy();
  }, [code]);
  return host;
}

function Editor({ code }: { code: Code }) {
  const host = useEditor(code);
  return <div ref={host} className="pm-codeview-body" />;
}

/** The code of one item: its language, file and lines, copy, a larger view, and a link to the source */
export function CodeView({ code, link }: { code: Code; link?: string }) {
  const [open, { open: handleOpen, close: handleClose }] = useDisclosure(false);
  const name = isLanguage(code.lang) ? LANGUAGE_NAMES[code.lang] : code.lang;
  const where = `${code.file}:${code.start}–${code.end}`;
  return (
    <div className="pm-codeview">
      <Group className="pm-codeview-bar" justify="space-between" wrap="nowrap" gap="xs">
        <Text size="xs" className="pm-mono pm-ellipsis" title={code.file}><span className="pm-codeview-lang">{name}</span>{where}</Text>
        <Group gap={4} wrap="nowrap">
          <CopyButton value={code.text}>
            {({ copied, copy }) => (
              <Tooltip label={copied ? 'Copied' : 'Copy the code'} withArrow>
                <ActionIcon variant="subtle" color="gray" size="sm" onClick={copy} aria-label="Copy the code">{copied ? <IconCheck size={14} /> : <IconCopy size={14} />}</ActionIcon>
              </Tooltip>
            )}
          </CopyButton>
          <Tooltip label="Open larger" withArrow>
            <ActionIcon variant="subtle" color="gray" size="sm" onClick={handleOpen} aria-label="Open the code larger"><IconArrowsMaximize size={14} /></ActionIcon>
          </Tooltip>
          {link ? (
            <Tooltip label="Open in the repo" withArrow>
              <ActionIcon component="a" href={link} target="_blank" rel="noreferrer" variant="subtle" color="gray" size="sm" aria-label="Open in the repo"><IconExternalLink size={14} /></ActionIcon>
            </Tooltip>
          ) : null}
        </Group>
      </Group>
      <Editor code={code} />
      <Modal opened={open} onClose={handleClose} size="80rem" title={<span className="pm-mono">{name} · {where}</span>}>
        <div className="pm-codeview"><Editor code={code} /></div>
      </Modal>
    </div>
  );
}
