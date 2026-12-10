/** Framework-independent text indentation shared by both editor hosts.
 * Selection offsets are UTF-16 DOM textarea offsets. Preserve the selected
 * characters after each edit, including when a line has fewer than 4 spaces.
 */
export const TEXT_INDENT_SIZE = 4;
export type TextIndentSelection = {
  value: string;
  selectionStart: number;
  selectionEnd: number;
};

export function changeTextIndentation(
  { value, selectionStart, selectionEnd }: TextIndentSelection,
  outdent: boolean,
): TextIndentSelection {
  const firstLine = selectionStart === 0
    ? 0
    : value.lastIndexOf("\n", selectionStart - 1) + 1;
  const lineStarts = [firstLine];
  for (let i = firstLine; i < selectionEnd; i++) {
    if (value[i] === "\n") lineStarts.push(i + 1);
  }
  const edits = lineStarts.map(start => ({
    start,
    removed: outdent ? (value.slice(start, start + TEXT_INDENT_SIZE).match(/^ +/)?.[0].length ?? 0) : 0,
    inserted: outdent ? "" : " ".repeat(TEXT_INDENT_SIZE),
  }));
  const mapOffset = (offset: number) => {
    let mapped = offset;
    for (const edit of edits) {
      if (edit.start > offset) break;
      mapped += edit.inserted.length - Math.min(edit.removed, offset - edit.start);
    }
    return mapped;
  };
  let next = value;
  for (let i = edits.length - 1; i >= 0; i--) {
    const { start, removed, inserted } = edits[i];
    next = next.slice(0, start) + inserted + next.slice(start + removed);
  }
  return {
    value: next,
    selectionStart: mapOffset(selectionStart),
    selectionEnd: mapOffset(selectionEnd),
  };
}
