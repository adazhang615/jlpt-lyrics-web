type Level = "N5" | "N4" | "N3" | "N2" | "N1";

type GenerateRequest = {
  songTitle?: string;
  artist?: string;
  level?: Level;
  lyrics?: string;
};

const levels = new Set(["N5", "N4", "N3", "N2", "N1"]);

function responsesEndpoint() {
  const baseUrl = (process.env.OPENAI_BASE_URL || "https://api.openai.com").replace(/\/+$/, "");
  return baseUrl.endsWith("/v1") ? `${baseUrl}/responses` : `${baseUrl}/v1/responses`;
}

const schema = {
  type: "object",
  additionalProperties: false,
  required: ["lines", "vocab", "grammar", "drills", "mode", "note"],
  properties: {
    lines: {
      type: "array",
      minItems: 2,
      maxItems: 80,
      items: {
        type: "object",
        additionalProperties: false,
        required: ["ja", "zh"],
        properties: {
          ja: { type: "string" },
          zh: { type: "string" },
        },
      },
    },
    vocab: {
      type: "array",
      minItems: 4,
      maxItems: 20,
      items: {
        type: "object",
        additionalProperties: false,
        required: ["word", "kana", "meaning", "pos", "jlpt", "usage"],
        properties: {
          word: { type: "string" },
          kana: { type: "string" },
          meaning: { type: "string" },
          pos: { type: "string" },
          jlpt: { type: "string", enum: ["N5", "N4", "N3", "N2", "N1"] },
          usage: { type: "string" },
        },
      },
    },
    grammar: {
      type: "array",
      minItems: 3,
      maxItems: 10,
      items: {
        type: "object",
        additionalProperties: false,
        required: ["pattern", "jlpt", "explanation", "example"],
        properties: {
          pattern: { type: "string" },
          jlpt: { type: "string" },
          explanation: { type: "string" },
          example: { type: "string" },
        },
      },
    },
    drills: {
      type: "array",
      minItems: 4,
      maxItems: 8,
      items: {
        type: "object",
        additionalProperties: false,
        required: ["section", "question", "choices", "answer", "explanation"],
        properties: {
          section: { type: "string" },
          question: { type: "string" },
          choices: {
            type: "array",
            minItems: 4,
            maxItems: 4,
            items: { type: "string" },
          },
          answer: { type: "string" },
          explanation: { type: "string" },
        },
      },
    },
    mode: { type: "string", enum: ["ai"] },
    note: { type: "string" },
  },
};

function extractOutputText(payload: unknown) {
  if (typeof payload !== "object" || payload === null) return "";
  const direct = (payload as { output_text?: unknown }).output_text;
  if (typeof direct === "string") return direct;

  const output = (payload as { output?: unknown }).output;
  if (!Array.isArray(output)) return "";
  for (const item of output) {
    const content = (item as { content?: unknown })?.content;
    if (!Array.isArray(content)) continue;
    for (const part of content) {
      const text = (part as { text?: unknown })?.text;
      if (typeof text === "string") return text;
    }
  }
  return "";
}

export async function POST(request: Request) {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    return Response.json({ error: "OPENAI_API_KEY is not configured" }, { status: 503 });
  }

  const body = (await request.json().catch(() => ({}))) as GenerateRequest;
  const songTitle = body.songTitle?.trim() ?? "";
  const artist = body.artist?.trim() ?? "";
  const level = body.level;
  const lyrics = body.lyrics?.trim() ?? "";

  if (!songTitle || !artist || !level || !levels.has(level) || lyrics.length < 10) {
    return Response.json({ error: "Invalid request" }, { status: 400 });
  }

  const response = await fetch(responsesEndpoint(), {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: process.env.OPENAI_MODEL || "gpt-4.1-mini",
      input: [
        {
          role: "system",
          content:
            "你是有30年经验的JLPT日语教师。请根据用户提供的歌词生成中文学习材料。只提取目标等级及更低等级中对备考有价值的内容，不要覆盖N5-N1全等级。不要做听力模拟，不要做歌词默写。输出必须是严格JSON。",
        },
        {
          role: "user",
          content: `歌名：${songTitle}
歌手：${artist}
备考等级：${level}

任务：
1. lines：逐行给出日语原文。含汉字处在原文中用括号标注假名，例如 君（きみ）。zh 给自然中文学习译文。
2. vocab：从歌词中提取适合 ${level} 学习者的生词，必须来自歌词，给假名、中文、词性、JLPT等级和一句用法。
3. grammar：提取歌词中适合 ${level} 的语法点，给解释和例句。
4. drills：生成4到8道JLPT风格选择题，题型包含文字词汇、语法、读解。每题4个选项，answer必须完全等于choices里的一个选项。explanation要精简：词汇题说明其他选项的中日含义；语法题说明其他选项为什么不对；读解题说明原文依据。

歌词：
${lyrics.slice(0, 9000)}`,
        },
      ],
      text: {
        format: {
          type: "json_schema",
          name: "jlpt_lyrics_material",
          schema,
          strict: true,
        },
      },
    }),
  });

  if (!response.ok) {
    const message = await response.text().catch(() => "");
    let code = "openai_error";
    let detail = message;
    try {
      const parsed = JSON.parse(message) as { error?: { code?: string; message?: string } };
      code = parsed.error?.code ?? code;
      detail = parsed.error?.message ?? detail;
    } catch {
      detail = message;
    }
    return Response.json({ error: "AI generation failed", code, detail: detail.slice(0, 500) }, { status: response.status });
  }

  const payload = await response.json();
  const text = extractOutputText(payload);
  const parsed = JSON.parse(text) as unknown;
  return Response.json(parsed);
}
