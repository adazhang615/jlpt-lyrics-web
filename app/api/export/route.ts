type ExportRequest = {
  kind?: "handout" | "drill" | "json";
  title?: string;
  artist?: string;
  level?: string;
  payload?: {
    lines?: Array<{ ja: string; zh: string }>;
    vocab?: Array<{ word: string; kana: string; meaning: string; pos: string; jlpt: string; usage: string }>;
    grammar?: Array<{ pattern: string; jlpt: string; explanation: string; example: string }>;
    drills?: Array<{ section: string; question: string; choices: string[]; answer: string; explanation: string }>;
  };
};

function htmlEscape(value: string) {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
}

function safeFilename(value: string) {
  return value.replace(/[\\/:*?"<>|]/g, "_").replace(/\s+/g, "_").slice(0, 80) || "jlpt-lyrics";
}

function wordDocument(title: string, body: string) {
  return `<!doctype html>
<html>
<head>
  <meta charset="utf-8">
  <title>${htmlEscape(title)}</title>
  <style>
    body{font-family:"Microsoft YaHei","Yu Gothic","Hiragino Sans GB","Noto Sans CJK SC",Arial,sans-serif;line-height:1.58;color:#17202a}
    h1{font-size:24px;margin:0 0 18px}
    h2{font-size:18px;margin:24px 0 10px}
    table{border-collapse:collapse;width:100%;margin:12px 0}
    th,td{border:1px solid #d7dee8;padding:8px;vertical-align:top}
    th{background:#edf4f7}
  </style>
</head>
<body>${body}</body>
</html>`;
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as ExportRequest;
  const kind = body.kind ?? "handout";
  const title = body.title?.trim() || "JLPT Lyrics";
  const artist = body.artist?.trim() || "Unknown";
  const level = body.level?.trim() || "N5";
  const payload = body.payload ?? {};

  if (kind === "json") {
    const json = JSON.stringify({ title, artist, level, ...payload }, null, 2);
    return new Response(json, {
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(`${safeFilename(title)}_${level}.json`)}`,
      },
    });
  }

  const heading = `${htmlEscape(title)} / ${htmlEscape(artist)} ${htmlEscape(level)}`;
  const filenameSuffix = kind === "drill" ? "drill" : "handout";
  const lines = payload.lines ?? [];
  const vocab = payload.vocab ?? [];
  const grammar = payload.grammar ?? [];
  const drills = payload.drills ?? [];
  const bodyHtml =
    kind === "drill"
      ? `<h1>${heading} 应试训练</h1><table><thead><tr><th>No.</th><th>题型</th><th>题干</th><th>选项</th><th>答案</th><th>简析</th></tr></thead><tbody>${drills
          .map(
            (item, index) =>
              `<tr><td>${index + 1}</td><td>${htmlEscape(item.section)}</td><td>${htmlEscape(item.question)}</td><td>${item.choices
                .map(htmlEscape)
                .join("<br>")}</td><td>${htmlEscape(item.answer)}</td><td>${htmlEscape(item.explanation)}</td></tr>`,
          )
          .join("")}</tbody></table>`
      : `<h1>${heading} 歌词学习讲义</h1><h2>歌词对照</h2><table><thead><tr><th>日语</th><th>中文学习译文</th></tr></thead><tbody>${lines
          .map((line) => `<tr><td>${htmlEscape(line.ja)}</td><td>${htmlEscape(line.zh)}</td></tr>`)
          .join("")}</tbody></table><h2>生词表</h2><table><thead><tr><th>单词</th><th>假名</th><th>中文</th><th>词性</th><th>JLPT</th><th>用法</th></tr></thead><tbody>${vocab
          .map(
            (item) =>
              `<tr><td>${htmlEscape(item.word)}</td><td>${htmlEscape(item.kana)}</td><td>${htmlEscape(item.meaning)}</td><td>${htmlEscape(item.pos)}</td><td>${htmlEscape(item.jlpt)}</td><td>${htmlEscape(item.usage)}</td></tr>`,
          )
          .join("")}</tbody></table><h2>语法点</h2><table><thead><tr><th>语法</th><th>等级</th><th>讲解</th><th>例句</th></tr></thead><tbody>${grammar
          .map(
            (item) =>
              `<tr><td>${htmlEscape(item.pattern)}</td><td>${htmlEscape(item.jlpt)}</td><td>${htmlEscape(item.explanation)}</td><td>${htmlEscape(item.example)}</td></tr>`,
          )
          .join("")}</tbody></table>`;

  const content = `\ufeff${wordDocument(`${title}_${filenameSuffix}`, bodyHtml)}`;
  return new Response(content, {
    headers: {
      "Content-Type": "application/msword; charset=utf-8",
      "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(`${safeFilename(title)}_${level}_${filenameSuffix}.doc`)}`,
    },
  });
}
