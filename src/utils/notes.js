// Splits the cram sheet into one block per heading, so each part can have its
// own Korean version. Shared by the app and scripts/check-ko.js.
//
// Blocks in src/data/ko/study-notes.md keep the English heading as their key
// and may carry `<!-- en: hash -->`, the English text they were translated from.
export function splitNotes(md) {
  const blocks = [];
  let block = null;
  let inFence = false;

  for (const line of md.split('\n')) {
    if (line.startsWith('```')) inFence = !inFence;
    const heading = !inFence && /^#{1,3} /.test(line);
    if (heading || !block) {
      block = { heading: heading ? line.trim() : '', lines: [], hash: null, rule: false };
      blocks.push(block);
      if (heading) continue;
    }
    const mark = /^<!-- en: (\w+) -->$/.exec(line.trim());
    if (mark) block.hash = mark[1];
    else block.lines.push(line);
  }

  return blocks.map(({ heading, lines, hash }) => {
    const text = lines.join('\n').trim();
    // The `---` before a section belongs to the page layout, not to the text.
    const body = text.replace(/(^|\n)---$/, '').trim();
    return { heading, body, hash, rule: body !== text };
  });
}
