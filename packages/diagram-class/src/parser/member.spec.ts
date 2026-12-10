import { describe, expect, it } from 'vitest';
import { memberText, readMember, type MemberParts } from './member.ts';

function parts(line: string): MemberParts {
  const read = readMember(line);
  if (!read || !('member' in read)) throw new Error(`not a member: ${line}`);
  return read.member;
}

describe('literal \\n in members (#6160)', () => {
  it('turns the break into a real newline in a method member text', () => {
    const text = memberText(parts('+ Method(arg1:Arg1, \\n arg2:Arg2)'));
    expect(text).toBe('\\+ Method(arg1:Arg1, \n arg2:Arg2)');
    expect(text).not.toContain('\\n');
  });

  it('turns the break into a real newline in an attribute member text', () => {
    const text = memberText(parts('+longFieldName \\n continued'));
    expect(text).toBe('\\+longFieldName \n continued');
    expect(text).not.toContain('\\n');
  });

  it('turns every literal \\n into a real newline', () => {
    const text = memberText(parts('+ Method(\\n arg1:Arg1, \\n arg2:Arg2)'));
    expect(text).toBe('\\+ Method(\n arg1:Arg1, \n arg2:Arg2)');
  });

  it('keeps the sequence in the parsed fields', () => {
    const m = parts('+ Method(arg1:Arg1, \\n arg2:Arg2)');
    expect(m.parameters).toContain('\\n');
    expect(m.name).toBe(' Method');
  });

  it('does not turn an escaped backslash into a line break', () => {
    // Two backslashes and an `n`: no real newline may appear.
    const text = memberText(parts('+ Method(a\\\\n b)'));
    expect(text).not.toContain('\n');
    expect(text).toContain('\\\\n');
  });

  it('leaves KaTeX commands inside $$...$$ spans untouched', () => {
    // `\nabla` starts with a literal `\n`, but it is a KaTeX command, not a break.
    const m = parts('+field $$\\nabla f$$');
    expect(m.classifier).toBe('');
    expect(m.name).toBe('field $$\\nabla f$$');
    const text = memberText(m);
    expect(text).toContain('$$\\nabla f$$');
    expect(text).not.toContain('\n');
  });

  it('still converts a literal \\n outside a $$...$$ span', () => {
    const text = memberText(parts('+field $$\\nabla f$$ \\n continued'));
    expect(text).toContain('$$\\nabla f$$');
    expect(text).toContain('\n');
  });

  it('does not take the closing $ of a $$...$$ return type as a classifier', () => {
    const m = parts('+calc() $$\\nabla f$$');
    expect(m.classifier).toBe('');
    expect(m.returnType).toBe('$$\\nabla f$$');
    expect(memberText(m)).toContain('$$\\nabla f$$');
  });

  it('still takes a lone trailing $ or * as a classifier', () => {
    expect(parts('+field$').classifier).toBe('$');
    expect(parts('+field$').name).toBe('field');
    expect(parts('+field*').classifier).toBe('*');
    expect(memberText(parts('+field$'))).toBe('\\+field');
  });
});
