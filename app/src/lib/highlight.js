// Colours code for reading. Returns one list of [class, text] pieces per line.

const JS = /(\/\*[\s\S]*?\*\/|\/\/[^\n]*)|("(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|`(?:\\.|[^`\\])*`)|\b(var|let|const|function|return|if|else|for|while|do|switch|case|break|continue|default|new|typeof|instanceof|in|of|try|catch|finally|throw|null|undefined|true|false|this|class|extends|async|await|delete|void)\b|\b(\d+(?:\.\d+)?)\b/g;
const XML = /(<!--[\s\S]*?-->)|("[^"]*"|'[^']*')|(<\/?[\w:.-]+|\/?>|<!\[CDATA\[|\]\]>)/g;
const NAMES = ["comment", "string", "keyword", "number"];
const MAX = 400_000;

export function highlight(text, language) {
  const lines = [[]];
  const push = (kind, piece) => {
    piece.split("\n").forEach((part, index) => {
      if (index) lines.push([]);
      if (part) lines.at(-1).push([kind, part]);
    });
  };
  const pattern = text.length > MAX ? null : language === "js" ? JS : language === "xml" ? XML : null;
  let at = 0;
  if (pattern) {
    for (const match of text.matchAll(pattern)) {
      push("", text.slice(at, match.index));
      push(NAMES[match.slice(1).findIndex((group) => group !== undefined)], match[0]);
      at = match.index + match[0].length;
    }
  }
  push("", text.slice(at));
  return lines;
}
