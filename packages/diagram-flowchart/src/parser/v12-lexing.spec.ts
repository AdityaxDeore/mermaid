import { describe, expect, it } from 'vitest';
import { preprocess } from '@mermaid-js/core/preprocess';
import { flowchartTokens, FlowTokenKind as T, parseFlowchart } from '../testing.ts';
import { flowSourceView } from './lexer.ts';

const errors = (src: string) =>
  parseFlowchart(src)
    .diagnostics.filter((d) => d.severity === 'error')
    .map((d) => d.code);

describe('v12 lexing details', () => {
  it('gives `click` a keyword token of its own, before the node id (#178)', () => {
    const src = 'flowchart LR\nA\nB\nclick  A call f()\nclick\tB "https://x.test"';
    const words = flowchartTokens(src)
      .filter((t) => t.kind === T.ClickKeyword || t.kind === T.Click)
      .map((t) => [
        t.kind === T.ClickKeyword ? 'keyword' : 'id',
        src.slice(t.range.start, t.range.end),
      ]);
    expect(words).toEqual([
      ['keyword', 'click'],
      ['id', 'A'],
      ['keyword', 'click'],
      ['id', 'B'],
    ]);
    // The parser reads the statement as before.
    expect(errors(src)).toEqual([]);
    expect(parseFlowchart(src).model.vertices.find((v) => v.id === 'B')?.link).toBe(
      'https://x.test'
    );
  });

  it('takes the whole CRLF after href, as v12 (which normalised CRLF) did', () => {
    const src = 'flowchart LR\r\nA\r\nclick A href\r\n"https://x.test"';
    expect(errors(src)).toEqual([]);
    expect(parseFlowchart(src).model.vertices.find((v) => v.id === 'A')?.link).toBe(
      'https://x.test'
    );
  });

  it('ignores a ; inside a same-line directive when dropping the style line’s last ;', () => {
    expect(errors('flowchart LR\nA\nstyle A fill:#f00; %%{init: {"a":"b;"}}%%')).toEqual([]);
  });

  it('keeps holes in source order when a comment ends inside a directive', () => {
    const src = 'flowchart LR\n%% c %%{init: {\n}}%%\nA';
    const pre = preprocess(src);
    const { holes } = flowSourceView(
      src,
      pre.bodyStart,
      pre.directives.map((d) => d.range)
    );
    const starts = holes.map((h) => h.start);
    expect(starts).toEqual([...starts].sort((a, b) => a - b));
  });
});

describe('emoji and symbols in unquoted titles and ids (#8752)', () => {
  it('reads an emoji at the start of an unquoted subgraph title', () => {
    const src = 'flowchart TD\nsubgraph \u{1F534} Breaks\nA --> B\nend';
    expect(errors(src)).toEqual([]);
    const { model } = parseFlowchart(src);
    expect(model.subgraphs[0]?.title).toBe('\u{1F534} Breaks');
    expect(model.subgraphs[0]?.nodes).toEqual(expect.arrayContaining(['A', 'B']));
  });

  it('reads emoji and symbols at the end and in the middle of a title', () => {
    for (const symbol of ['\u2705', '\u{1F680}', '\u26A0\uFE0F', '\u2605', '\u2192']) {
      expect(errors(`graph TB\nsubgraph Breaks ${symbol}\nA-->B\nend`)).toEqual([]);
      expect(
        parseFlowchart(`graph TB\nsubgraph Breaks ${symbol}\nA-->B\nend`).model.subgraphs[0]?.title
      ).toBe(`Breaks ${symbol}`);
      expect(
        parseFlowchart(`graph TB\nsubgraph Break ${symbol} Down\nA-->B\nend`).model.subgraphs[0]
          ?.title
      ).toBe(`Break ${symbol} Down`);
    }
  });

  it('reads an emoji as a node id', () => {
    const src = 'graph TB\n\u{1F534} --> B';
    expect(errors(src)).toEqual([]);
    const { model } = parseFlowchart(src);
    expect(model.vertices.map((v) => v.id)).toEqual(expect.arrayContaining(['\u{1F534}', 'B']));
    expect(model.edges[0]?.start).toBe('\u{1F534}');
  });

  it('reads BMP emoji bases in an unquoted subgraph title', () => {
    for (const symbol of [
      '\u00A9\uFE0F',
      '\u00A9',
      '\u00AE',
      '\u2122',
      '\u203C',
      '\u2049',
      '\u3030',
      '\u303D',
      '\u3297',
      '\u3299',
    ]) {
      const src = `graph TB\nsubgraph ${symbol} Status\nA-->B\nend`;
      expect(errors(src)).toEqual([]);
      expect(parseFlowchart(src).model.subgraphs[0]?.title).toBe(`${symbol} Status`);
    }
  });

  it('reads a BMP emoji base as a node id, and a keycap id', () => {
    for (const id of ['\u00A9', '\u00AE', '\u2122', '1\uFE0F\u20E3']) {
      const src = `graph TB\n${id} --> B`;
      expect(errors(src)).toEqual([]);
      expect(parseFlowchart(src).model.vertices.map((v) => v.id)).toContain(id);
    }
  });

  it('lexes an astral emoji as one UnicodeText token', () => {
    const src = 'flowchart TD\n\u{1F534} --> B';
    const texts = flowchartTokens(src)
      .filter((t) => t.kind === T.UnicodeText)
      .map((t) => src.slice(t.range.start, t.range.end));
    expect(texts).toEqual(['\u{1F534}']);
  });
});
