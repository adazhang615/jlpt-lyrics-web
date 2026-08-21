type Level = "N5" | "N4" | "N3" | "N2" | "N1";
type ModuleKey = "lyrics" | "vocab" | "grammar" | "drills";

type GenerateRequest = {
  songTitle?: string;
  artist?: string;
  level?: Level;
  lyrics?: string;
  modules?: ModuleKey[];
};

type Drill = {
  section: string;
  question: string;
  choices: string[];
  answer: string;
  explanation: string;
};

const levels = new Set(["N5", "N4", "N3", "N2", "N1"]);
const moduleKeys: ModuleKey[] = ["lyrics", "vocab", "grammar", "drills"];
const moduleOutputKeys: Record<ModuleKey, "lines" | "vocab" | "grammar" | "drills"> = {
  lyrics: "lines",
  vocab: "vocab",
  grammar: "grammar",
  drills: "drills",
};

function responsesEndpoint() {
  const baseUrl = (process.env.OPENAI_BASE_URL || "https://api.openai.com").replace(/\/+$/, "");
  return baseUrl.endsWith("/v1") ? `${baseUrl}/responses` : `${baseUrl}/v1/responses`;
}

function normalizeSearchKey(value: string) {
  return value.trim().toLowerCase().normalize("NFKC").replace(/\s+/g, " ");
}

async function findCachedResult(songTitle: string, artist: string, level: Level) {
  try {
    if (process.env.VERCEL) return null;
    const [{ and, desc, eq, sql }, { getDb }, { songGenerationCache }] = await Promise.all([
      import("drizzle-orm"),
      import("../../../db"),
      import("../../../db/schema"),
    ]);
    const db = getDb();
    const titleKey = normalizeSearchKey(songTitle);
    const artistKey = normalizeSearchKey(artist);
    const conditions = artistKey
      ? and(
          eq(songGenerationCache.songTitleNormalized, titleKey),
          eq(songGenerationCache.artistNormalized, artistKey),
          eq(songGenerationCache.level, level),
        )
      : and(eq(songGenerationCache.songTitleNormalized, titleKey), eq(songGenerationCache.level, level));
    const [row] = await db
      .select()
      .from(songGenerationCache)
      .where(conditions)
      .orderBy(desc(songGenerationCache.accessCount), desc(songGenerationCache.updatedAt))
      .limit(1);

    if (!row) return null;
    await db
      .update(songGenerationCache)
      .set({
        accessCount: sql`${songGenerationCache.accessCount} + 1`,
        lastAccessedAt: sql`CURRENT_TIMESTAMP`,
      })
      .where(eq(songGenerationCache.id, row.id));
    const result = JSON.parse(row.resultJson) as Record<string, unknown>;
    return {
      ...result,
      mode: "ai",
      note: `已从缓存读取：${row.songTitle} / ${row.artist} / ${row.level}，未消耗新的生成额度。`,
    };
  } catch {
    return null;
  }
}

async function storeCachedResult(songTitle: string, artist: string, level: Level, result: unknown) {
  try {
    if (process.env.VERCEL) return;
    const [{ sql }, { getDb }, { songGenerationCache }] = await Promise.all([
      import("drizzle-orm"),
      import("../../../db"),
      import("../../../db/schema"),
    ]);
    const db = getDb();
    await db
      .insert(songGenerationCache)
      .values({
        songTitle,
        songTitleNormalized: normalizeSearchKey(songTitle),
        artist,
        artistNormalized: normalizeSearchKey(artist),
        level,
        resultJson: JSON.stringify(result),
        source: "ai",
        accessCount: 1,
        lastAccessedAt: sql`CURRENT_TIMESTAMP`,
      })
      .onConflictDoUpdate({
        target: [
          songGenerationCache.songTitleNormalized,
          songGenerationCache.artistNormalized,
          songGenerationCache.level,
        ],
        set: {
          resultJson: JSON.stringify(result),
          updatedAt: sql`CURRENT_TIMESTAMP`,
          accessCount: sql`${songGenerationCache.accessCount} + 1`,
          lastAccessedAt: sql`CURRENT_TIMESTAMP`,
        },
      });
  } catch {
    // Cache failures should not block the user's generated material.
  }
}

const sharedProperties = {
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
} as const;

function makeSchema(modules: ModuleKey[]) {
  const outputKeys = modules.map((module) => moduleOutputKeys[module]);
  const required = [...outputKeys, "mode", "note"];
  const properties = Object.fromEntries(
    required.map((key) => [key, sharedProperties[key as keyof typeof sharedProperties]]),
  );
  return {
    type: "object",
    additionalProperties: false,
    required,
    properties,
  };
}

function placeAnswerAtPosition(drill: Drill, index: number): Drill {
  const currentIndex = drill.choices.findIndex((choice) => choice === drill.answer);
  if (currentIndex < 0) return drill;
  const targetPositions = [2, 0, 3, 1];
  const targetIndex = targetPositions[index % targetPositions.length];
  if (currentIndex === targetIndex) return drill;
  const choices = drill.choices.filter((_, choiceIndex) => choiceIndex !== currentIndex);
  choices.splice(targetIndex, 0, drill.answer);
  return { ...drill, choices };
}

function spreadCorrectAnswers(value: unknown) {
  if (typeof value !== "object" || value === null) return value;
  const candidate = value as { drills?: unknown };
  if (!Array.isArray(candidate.drills)) return value;
  return {
    ...candidate,
    drills: candidate.drills.map((item, index) => {
      const drill = item as Partial<Drill>;
      if (
        typeof drill.section !== "string" ||
        typeof drill.question !== "string" ||
        !Array.isArray(drill.choices) ||
        !drill.choices.every((choice) => typeof choice === "string") ||
        typeof drill.answer !== "string" ||
        typeof drill.explanation !== "string"
      ) {
        return item;
      }
      return placeAnswerAtPosition(drill as Drill, index);
    }),
  };
}

function moduleInstructions(modules: ModuleKey[], level: Level) {
  const instructions: Record<ModuleKey, string> = {
    lyrics:
      "lines：逐行给出日语原文。含汉字处在原文中用括号标注假名，例如 君（きみ）。zh 给自然中文学习译文，不要机械直译。",
    vocab: `vocab：从歌词中提取适合 ${level} 学习者的生词，必须来自歌词，给假名、中文、词性、JLPT等级和一句用法。只选目标等级及更低等级中对备考有价值的内容。`,
    grammar: `grammar：提取歌词中适合 ${level} 的语法点，给简明讲解和例句。不要覆盖N5-N1全等级。`,
    drills: `drills：生成4到8道JLPT风格选择题，题型包含文字词汇、语法、读解。每题4个选项，answer必须完全等于choices里的一个选项。explanation要精简：词汇题说明其他选项的中日含义；语法题说明其他选项为什么不对；读解题说明原文依据。`,
  };
  return modules.map((module) => instructions[module]).join("\n");
}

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

function parseModules(value: unknown): ModuleKey[] {
  if (!Array.isArray(value)) return moduleKeys;
  const requested = value.filter((item): item is ModuleKey => moduleKeys.includes(item as ModuleKey));
  return requested.length ? Array.from(new Set(requested)) : moduleKeys;
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as GenerateRequest;
  const songTitle = body.songTitle?.trim() ?? "";
  const artist = body.artist?.trim() ?? "";
  const level = body.level;
  const lyrics = body.lyrics?.trim() ?? "";
  const modules = parseModules(body.modules);
  const isFullGeneration = modules.length === moduleKeys.length && moduleKeys.every((key) => modules.includes(key));

  if (!songTitle || !level || !levels.has(level)) {
    return Response.json({ error: "Invalid request" }, { status: 400 });
  }

  if (isFullGeneration) {
    const cached = await findCachedResult(songTitle, artist, level);
    if (cached) return Response.json(cached);
  }

  if (!artist || lyrics.length < 10) {
    return Response.json(
      {
        error: "Cache miss",
        code: "cache_miss_needs_lyrics",
        detail: "缓存里还没有这首歌。请补充歌手和歌词，生成一次后下次即可直接读取。",
      },
      { status: 404 },
    );
  }

  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    return Response.json({ error: "OPENAI_API_KEY is not configured" }, { status: 503 });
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
            "你是有30年经验的JLPT日语老师。请根据用户提供的歌词生成中文学习材料。只提取目标等级及更低等级中对备考有价值的内容，不要覆盖N5-N1全等级。不要做听力模拟，不要做歌词默写。输出必须是严格JSON。",
        },
        {
          role: "user",
          content: `歌名：${songTitle}
歌手：${artist}
备考等级：${level}

只生成这些模块：${modules.join(", ")}
任务：
${moduleInstructions(modules, level)}
mode 固定为 "ai"。note 用一句中文说明本次已生成的模块。

歌词：
${lyrics.slice(0, 9000)}`,
        },
      ],
      text: {
        format: {
          type: "json_schema",
          name: "jlpt_lyrics_material",
          schema: makeSchema(modules),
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
  const parsed = spreadCorrectAnswers(JSON.parse(text) as unknown);
  if (isFullGeneration) {
    await storeCachedResult(songTitle, artist, level, parsed);
  }
  return Response.json(parsed);
}
