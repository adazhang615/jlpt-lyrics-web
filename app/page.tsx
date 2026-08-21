"use client";

import { useEffect, useMemo, useState } from "react";

type Level = "N5" | "N4" | "N3" | "N2" | "N1";
type ModuleKey = "lyrics" | "vocab" | "grammar" | "drills";
type ModuleStatus = "idle" | "loading" | "ready" | "error";

type VocabItem = {
  word: string;
  kana: string;
  meaning: string;
  pos: string;
  jlpt: Level;
  usage: string;
};

type GrammarItem = {
  pattern: string;
  jlpt: Level | "N5-N4";
  explanation: string;
  example: string;
};

type Drill = {
  section: string;
  question: string;
  choices: string[];
  answer: string;
  explanation: string;
};

type LyricLine = {
  ja: string;
  zh: string;
};

type GeneratedResult = {
  lines: LyricLine[];
  vocab: VocabItem[];
  grammar: GrammarItem[];
  drills: Drill[];
  mode: "ai" | "local";
  note?: string;
};

type ModuleState = {
  status: ModuleStatus;
  progress: number;
  message: string;
};

type GeneratedInput = {
  songTitle: string;
  artist: string;
  level: Level;
  lyrics: string;
};

type SongSuggestion = {
  songTitle: string;
  artist: string;
  level: Level;
  accessCount: number;
  updatedAt: string;
};

const starterLyrics = `君とのラブストーリー
それは予想通り
いざ始まればひとり芝居だ
ずっとそばにいたって
結局ただの観客だ

グッバイ
君の運命のヒトは僕じゃない
辛いけど否めない
でも離れ難いのさ

それじゃ僕にとって君は何？
答えは分からない
分かりたくもないのさ
「君は綺麗だ」`;

const levelNotes: Record<Level, string> = {
  N5: "基础词汇、助词、名词句、い形容词否定、Vたい、简单读解。",
  N4: "动词变化、条件表达、て形组合、常见副词和短文语法。",
  N3: "复合动词、语气差异、句子组织、主题理解和中短篇读解。",
  N2: "抽象词、书面表达、让步/强调、段落衔接和观点判断。",
  N1: "高级词汇、文学比喻、细微语感、复杂长句和综合读解。",
};

const vocabularyBank: VocabItem[] = [
  { word: "君", kana: "きみ", meaning: "你", pos: "代词", jlpt: "N5", usage: "亲近语境中的第二人称。" },
  { word: "僕", kana: "ぼく", meaning: "我", pos: "代词", jlpt: "N5", usage: "男性常用第一人称，也常见于歌词。" },
  { word: "何", kana: "なに", meaning: "什么", pos: "疑问词", jlpt: "N5", usage: "用于询问对象或内容。" },
  { word: "人", kana: "ひと", meaning: "人", pos: "名词", jlpt: "N5", usage: "歌词中写作「ヒト」时读音仍是「ひと」。" },
  { word: "手", kana: "て", meaning: "手", pos: "名词", jlpt: "N5", usage: "常用于「手を繋ぐ」等表达。" },
  { word: "髪", kana: "かみ", meaning: "头发", pos: "名词", jlpt: "N5", usage: "身体相关基础名词。" },
  { word: "分かる", kana: "わかる", meaning: "明白；知道", pos: "动词", jlpt: "N5", usage: "否定是「分からない」。" },
  { word: "悪い", kana: "わるい", meaning: "坏；不好", pos: "い形容词", jlpt: "N5", usage: "否定是「悪くない」。" },
  { word: "綺麗", kana: "きれい", meaning: "漂亮；干净", pos: "な形容词", jlpt: "N5", usage: "「君は綺麗だ」是基础名词句。" },
  { word: "もっと", kana: "もっと", meaning: "更加；再", pos: "副词", jlpt: "N5", usage: "修饰形容词、动词或状态。" },
  { word: "そば", kana: "そば", meaning: "旁边；身边", pos: "名词", jlpt: "N5", usage: "「そばにいる」表示在身边。" },
  { word: "始まる", kana: "はじまる", meaning: "开始", pos: "动词", jlpt: "N5", usage: "自动词，表示事情开始。" },
  { word: "続く", kana: "つづく", meaning: "继续", pos: "动词", jlpt: "N4", usage: "用于关系、故事、状态继续。" },
  { word: "選ぶ", kana: "えらぶ", meaning: "选择", pos: "动词", jlpt: "N4", usage: "「選べたら」是可能/条件相关表达。" },
  { word: "伝える", kana: "つたえる", meaning: "传达；告诉", pos: "动词", jlpt: "N4", usage: "用于传达心情、消息、想法。" },
  { word: "慣れる", kana: "なれる", meaning: "习惯", pos: "动词", jlpt: "N4", usage: "「慣れてしまえば」表示如果习惯了。" },
  { word: "関係", kana: "かんけい", meaning: "关系", pos: "名词", jlpt: "N3", usage: "抽象名词，用于人际关系。" },
  { word: "感情", kana: "かんじょう", meaning: "感情", pos: "名词", jlpt: "N3", usage: "歌词中与「ない」搭配。" },
  { word: "価値観", kana: "かちかん", meaning: "价值观", pos: "名词", jlpt: "N2", usage: "抽象词，适合高等级理解。" },
  { word: "否めない", kana: "いなめない", meaning: "无法否认", pos: "表达", jlpt: "N2", usage: "书面感较强，表示不能否定事实。" },
  { word: "定め", kana: "さだめ", meaning: "宿命；注定", pos: "名词", jlpt: "N1", usage: "文学色彩强。" },
];

const grammarBank: GrammarItem[] = [
  { pattern: "N の N", jlpt: "N5", explanation: "连接两个名词，表示所属、说明或关系。", example: "これは私の本です。" },
  { pattern: "N は", jlpt: "N5", explanation: "提示主题，也可用于对比。", example: "今日は休みです。" },
  { pattern: "N じゃない", jlpt: "N5", explanation: "名词句的口语否定，正式形式是「ではない」。", example: "これは私のかばんじゃないです。" },
  { pattern: "い形容词：Aくない", jlpt: "N5", explanation: "い形容词去掉「い」加「くない」构成否定。", example: "この本は高くないです。" },
  { pattern: "Vたい / Vたくない", jlpt: "N5", explanation: "表示想做或不想做某事。", example: "水を飲みたいです。" },
  { pattern: "N も", jlpt: "N5", explanation: "表示“也”，也可列举多个对象。", example: "私も行きます。" },
  { pattern: "N から", jlpt: "N5", explanation: "表示时间、地点起点或原因。", example: "九時から勉強します。" },
  { pattern: "Vても", jlpt: "N4", explanation: "表示“即使……也……”。", example: "雨が降っても行きます。" },
  { pattern: "Vてしまう", jlpt: "N4", explanation: "表示完成或带遗憾语气。", example: "財布を忘れてしまいました。" },
  { pattern: "N にとって", jlpt: "N5-N4", explanation: "表示“对……来说”，低等级可先作为固定表达理解。", example: "私にとって日本語は大切です。" },
  { pattern: "N みたいだ", jlpt: "N5-N4", explanation: "表示“像……一样”。", example: "この雲は犬みたいです。" },
];

const levelOrder: Level[] = ["N5", "N4", "N3", "N2", "N1"];
const moduleTabs: Array<{ key: ModuleKey; label: string; description: string }> = [
  { key: "lyrics", label: "歌词讲义", description: "日中对照和汉字假名" },
  { key: "vocab", label: "生词", description: "目标等级词汇" },
  { key: "grammar", label: "语法", description: "歌词里的考点" },
  { key: "drills", label: "训练", description: "选择题和简析" },
];

const emptyResult: GeneratedResult = {
  lines: [],
  vocab: [],
  grammar: [],
  drills: [],
  mode: "local",
};

const defaultModuleStates: Record<ModuleKey, ModuleState> = {
  lyrics: { status: "idle", progress: 0, message: "等待生成" },
  vocab: { status: "idle", progress: 0, message: "等待生成" },
  grammar: { status: "idle", progress: 0, message: "等待生成" },
  drills: { status: "idle", progress: 0, message: "等待生成" },
};

const moduleLoadingCopy: Record<ModuleKey, string> = {
  lyrics: "正在整理歌词和中文译文",
  vocab: "正在提取目标等级生词",
  grammar: "正在分析歌词语法点",
  drills: "正在生成应试训练题",
};

function normalizeLines(text: string) {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .filter((line) => !/^[a-zA-Z\s'"!?.,:-]+$/.test(line))
    .slice(0, 80);
}

function isAllowedLevel(itemLevel: string, target: Level) {
  const targetIndex = levelOrder.indexOf(target);
  if (itemLevel === "N5-N4") return target === "N5" || target === "N4";
  const itemIndex = levelOrder.indexOf(itemLevel as Level);
  return itemIndex >= 0 && itemIndex <= targetIndex;
}

function extractVocabulary(lines: string[], level: Level) {
  const text = lines.join("\n");
  return vocabularyBank
    .filter((item) => isAllowedLevel(item.jlpt, level) && text.includes(item.word))
    .slice(0, level === "N5" ? 14 : 20);
}

function extractGrammar(lines: string[], level: Level) {
  const text = lines.join("\n");
  const hits = grammarBank.filter((item) => {
    if (!isAllowedLevel(item.jlpt, level)) return false;
    if (item.pattern.includes("じゃない")) return text.includes("じゃない") || text.includes("ではない");
    if (item.pattern.includes("Vたい")) return text.includes("たい") || text.includes("たくない");
    if (item.pattern.includes("Aくない")) return text.includes("くない");
    if (item.pattern.includes("ても")) return text.includes("ても");
    if (item.pattern.includes("にとって")) return text.includes("にとって");
    if (item.pattern.includes("みたい")) return text.includes("みたい");
    return true;
  });
  return hits.slice(0, level === "N5" ? 8 : 12);
}

function makeTranslation(line: string) {
  const fragments: Array<[RegExp, string]> = [
    [/君/g, "你"],
    [/僕/g, "我"],
    [/綺麗/g, "美丽"],
    [/分からない/g, "不知道"],
    [/悪くない/g, "不坏"],
    [/愛/g, "爱"],
    [/手/g, "手"],
    [/髪/g, "头发"],
    [/何/g, "什么"],
    [/グッバイ/g, "再见"],
  ];
  const hit = fragments.find(([pattern]) => pattern.test(line));
  if (!hit) return "（待润色）" + line;
  return line.replace(hit[0], hit[1]);
}

function annotateKana(line: string) {
  const annotations: Array<[string, string]> = [
    ["君", "君（きみ）"],
    ["僕", "僕（ぼく）"],
    ["運命", "運命（うんめい）"],
    ["辛い", "辛（つら）い"],
    ["髪", "髪（かみ）"],
    ["触れた", "触（ふ）れた"],
    ["答え", "答（こた）え"],
    ["分からない", "分（わ）からない"],
    ["綺麗", "綺麗（きれい）"],
    ["誰", "誰（だれ）"],
    ["飛行機", "飛行機（ひこうき）"],
    ["窓", "窓（まど）"],
    ["街", "街（まち）"],
    ["手", "手（て）"],
    ["悪くない", "悪（わる）くない"],
  ];
  return annotations.reduce((value, [from, to]) => value.replaceAll(from, to), line);
}

function generateDrills(vocab: VocabItem[], grammar: GrammarItem[], level: Level): Drill[] {
  const first = vocab[0] ?? vocabularyBank[0];
  const second = vocab[1] ?? vocabularyBank[1];
  const grammarItem = grammar[0] ?? grammarBank[0];
  const vocabHints = [first, second]
    .filter((item, index, array) => array.findIndex((candidate) => candidate.word === item.word) === index)
    .map((item) => `${item.word}（${item.kana}）：${item.meaning}`)
    .join("；");
  return [
    {
      section: `${level} 文字・词汇`,
      question: `「${first.word}」的正确读音是？`,
      choices: [first.kana, second.kana, "あした", "がっこう"],
      answer: first.kana,
      explanation: `读音题要先看汉字对应的固定读法。${vocabHints}；あした：明天；がっこう：学校。`,
    },
    {
      section: `${level} 文字・词汇`,
      question: `「${second.word}」最接近的中文意思是？`,
      choices: [second.meaning, first.meaning, "学校", "昨天"],
      answer: second.meaning,
      explanation: `词义题看歌词语境和基础义。${vocabHints}；学校：学校；昨天：昨日（きのう）。`,
    },
    {
      section: `${level} 语法`,
      question: `下面哪一项适合表达「${grammarItem.pattern}」？`,
      choices: [grammarItem.example, "これは本をです。", "私に行きますを。", "昨日は食べるたいです。"],
      answer: grammarItem.example,
      explanation: `正确句符合「${grammarItem.pattern}」。其他选项的问题：これは本をです 的「を」不能接在名词谓语前；私に行きますを 的助词顺序混乱；昨日は食べるたいです 应改为「食べたい」，たい 前接动词ます形词干。`,
    },
    {
      section: `${level} 读解`,
      question: "短文：私は友達と歌を聞きました。歌は少し悲しいですが、とてもきれいでした。问：歌はどうでしたか。",
      choices: ["少し悲しくて、きれいでした。", "とても暑かったです。", "学校にありました。", "名前を書きました。"],
      answer: "少し悲しくて、きれいでした。",
      explanation: "短文中直接出现「少し悲しいですが、とてもきれいでした」，所以要选同时包含“有点悲伤”和“很美”的选项。其他选项分别误读成天气、地点或写名字。",
    },
  ];
}

function makeLocalResult(lyrics: string, level: Level): GeneratedResult {
  const rawLines = normalizeLines(lyrics);
  const vocab = extractVocabulary(rawLines, level);
  const grammar = extractGrammar(rawLines, level);
  return {
    lines: rawLines.map((line) => ({ ja: annotateKana(line), zh: makeTranslation(line) })),
    vocab,
    grammar,
    drills: generateDrills(vocab, grammar, level),
    mode: "local",
    note: "当前是本地演示模式，只能命中内置小词库；配置 AI 后可换歌生成完整翻译、词汇和语法。",
  };
}

function describeGenerationError(payload: unknown) {
  if (typeof payload !== "object" || payload === null) {
    return "AI 生成暂时失败，已切换到本地演示模式。";
  }
  const code = (payload as { code?: unknown }).code;
  const detail = (payload as { detail?: unknown }).detail;
  if (code === "insufficient_quota") {
    return "AI 生成失败：当前 OpenAI API 额度或账单不可用。已暂时切换到本地演示模式。";
  }
  if (code === "invalid_api_key") {
    return "AI 生成失败：OpenAI API Key 无效。已暂时切换到本地演示模式。";
  }
  if (code === "cache_miss_needs_lyrics") {
    return "缓存里还没有这首歌。请补充歌手和歌词，生成一次后下次即可直接读取。";
  }
  if (typeof detail === "string" && detail) {
    return `AI 生成失败：${detail} 已暂时切换到本地演示模式。`;
  }
  return "AI 生成暂时失败，已切换到本地演示模式。";
}

async function downloadFromResponse(response: Response, fallbackName: string) {
  if (!response.ok) throw new Error("导出失败，请稍后再试。");
  const blob = await response.blob();
  const header = response.headers.get("Content-Disposition") ?? "";
  const filenameMatch = header.match(/filename\*=UTF-8''([^;]+)/);
  const filename = filenameMatch ? decodeURIComponent(filenameMatch[1]) : fallbackName;
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

function ModuleProgress({ state }: { state: ModuleState }) {
  if (state.status === "idle" || state.status === "ready") return null;
  const isError = state.status === "error";
  return (
    <div className={`mb-3 rounded-md border p-3 text-sm ${isError ? "border-[#ead0c8] bg-[#fff5f2] text-[#8d2d20]" : "border-[#cfe0d9] bg-[#f5fbf8] text-[#31544d]"}`}>
      <div className="flex items-center justify-between gap-3">
        <span className="font-semibold">{state.message}</span>
        {!isError ? <span className="text-xs font-semibold text-[#24786d]">{state.progress}%</span> : null}
      </div>
      {!isError ? (
        <div className="mt-2 h-1.5 rounded-full bg-[#e1e8e3]">
          <div className="h-1.5 rounded-full bg-[#24786d] transition-all" style={{ width: `${state.progress}%` }} />
        </div>
      ) : null}
    </div>
  );
}

export default function Home() {
  const [songTitle, setSongTitle] = useState("");
  const [artist, setArtist] = useState("");
  const [level, setLevel] = useState<Level>("N5");
  const [lyrics, setLyrics] = useState("");
  const [generatedInput, setGeneratedInput] = useState<GeneratedInput | null>(null);
  const [generatedResult, setGeneratedResult] = useState<GeneratedResult | null>(null);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, string>>({});
  const [isTrainingOpen, setIsTrainingOpen] = useState(false);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [moduleStates, setModuleStates] = useState<Record<ModuleKey, ModuleState>>(defaultModuleStates);
  const [activeModule, setActiveModule] = useState<ModuleKey>("lyrics");
  const [songSuggestions, setSongSuggestions] = useState<SongSuggestion[]>([]);
  const [isSearchingCache, setIsSearchingCache] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [formMessage, setFormMessage] = useState("填写完成后点击确认生成，右侧才会更新学习材料。");

  const generatedTitle = generatedInput?.songTitle ?? "";
  const generatedArtist = generatedInput?.artist ?? "";
  const generatedLevel = generatedInput?.level ?? level;

  const result = useMemo(() => {
    return generatedResult ?? emptyResult;
  }, [generatedResult]);

  const hasGenerated = Boolean(generatedInput);
  const hasJapaneseText = /[\u3040-\u30ff\u3400-\u9fff]/.test(lyrics);
  const isDirty = Boolean(
    generatedInput &&
      (generatedInput.songTitle !== songTitle ||
        generatedInput.artist !== artist ||
        generatedInput.level !== level ||
        generatedInput.lyrics !== lyrics),
  );
  const answeredCount = result.drills.filter((item) => selectedAnswers[item.question]).length;
  const correctCount = result.drills.filter((item) => selectedAnswers[item.question] === item.answer).length;
  const accuracy = answeredCount ? Math.round((correctCount / answeredCount) * 100) : 0;
  const currentQuestion = result.drills[currentQuestionIndex] ?? result.drills[0];
  const selectedCurrentAnswer = currentQuestion ? selectedAnswers[currentQuestion.question] : "";
  const isAnyGenerating = moduleTabs.some((item) => moduleStates[item.key].status === "loading");
  const canExportHandout = hasGenerated && result.lines.length > 0 && !isExporting;
  const canExportDrill = hasGenerated && result.drills.length > 0 && !isExporting;

  useEffect(() => {
    const loadingModules = moduleTabs.map((item) => item.key).filter((key) => moduleStates[key].status === "loading");
    if (!loadingModules.length) return;
    const timer = window.setInterval(() => {
      setModuleStates((current) => {
        const next = { ...current };
        loadingModules.forEach((key) => {
          if (next[key].status === "loading") {
            next[key] = { ...next[key], progress: Math.min(92, next[key].progress + 6) };
          }
        });
        return next;
      });
    }, 650);
    return () => window.clearInterval(timer);
  }, [moduleStates]);

  function updateModuleState(module: ModuleKey, state: Partial<ModuleState>) {
    setModuleStates((current) => ({ ...current, [module]: { ...current[module], ...state } }));
  }

  function resetModuleStates(status: ModuleStatus = "idle") {
    setModuleStates(
      Object.fromEntries(
        moduleTabs.map((item) => [
          item.key,
          { status, progress: status === "loading" ? 8 : 0, message: status === "loading" ? moduleLoadingCopy[item.key] : "等待生成" },
        ]),
      ) as Record<ModuleKey, ModuleState>,
    );
  }

  function mergeGeneratedPartial(partial: Partial<GeneratedResult>) {
    setGeneratedResult((current) => ({
      ...(current ?? emptyResult),
      ...partial,
      mode: partial.mode ?? current?.mode ?? "ai",
      note: partial.note ?? current?.note,
    }));
  }

  async function confirmGenerate() {
    const cleanTitle = songTitle.trim();
    const cleanArtist = artist.trim();
    const cleanLyrics = lyrics.trim();
    if (!cleanTitle) {
      setFormMessage("请先填写歌名。");
      return;
    }
    if (cleanLyrics && !cleanArtist) {
      setFormMessage("要生成新歌曲缓存，请同时填写歌手名。只查缓存时可以先不填歌词。");
      return;
    }
    if (cleanLyrics && !/[\u3040-\u30ff\u3400-\u9fff]/.test(cleanLyrics)) {
      setFormMessage("歌词里没有检测到日文，请确认粘贴的是日语歌词原文。");
      return;
    }
    const lines = cleanLyrics ? normalizeLines(cleanLyrics) : [];
    if (cleanLyrics && lines.length < 2) {
      setFormMessage("有效歌词太少，请至少提供两行日语歌词。");
      return;
    }
    const nextInput = { songTitle: cleanTitle, artist: cleanArtist, level, lyrics: cleanLyrics };
    if (!cleanLyrics) {
      resetModuleStates("loading");
      setFormMessage("正在查询已生成歌曲缓存。");
      try {
        const response = await fetch("/api/generate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(nextInput),
        });
        if (!response.ok) {
          const errorPayload = await response.json().catch(() => ({}));
          throw new Error(describeGenerationError(errorPayload));
        }
        const data = (await response.json()) as GeneratedResult;
        setGeneratedInput(nextInput);
        setGeneratedResult(data);
        resetModuleStates("ready");
        setFormMessage(`已读取 ${cleanTitle} / ${cleanArtist || "未知歌手"} 的 ${level} 材料。`);
      } catch (error) {
        resetModuleStates("idle");
        setFormMessage(error instanceof Error ? error.message : "缓存里还没有这首歌。请补充歌词生成一次。");
      }
      return;
    }
    setGeneratedInput(nextInput);
    setGeneratedResult(emptyResult);
    resetModuleStates("loading");
    setActiveModule("lyrics");
    setFormMessage("已开始生成。歌词讲义会优先出现，其他卡片会继续在后台生成。");
    setSelectedAnswers({});
    setIsTrainingOpen(false);
    setCurrentQuestionIndex(0);
    void generateModules(nextInput);
  }

  async function generateOneModule(nextInput: GeneratedInput, module: ModuleKey) {
    updateModuleState(module, { status: "loading", progress: 12, message: moduleLoadingCopy[module] });
    try {
      const response = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...nextInput, modules: [module] }),
      });
      if (!response.ok) {
        const errorPayload = await response.json().catch(() => ({}));
        throw new Error(describeGenerationError(errorPayload));
      }
      const data = (await response.json()) as Partial<GeneratedResult>;
      mergeGeneratedPartial(data);
      updateModuleState(module, { status: "ready", progress: 100, message: "生成完成" });
      return true;
    } catch (error) {
      if (nextInput.lyrics) {
        const localResult = makeLocalResult(nextInput.lyrics, nextInput.level);
        const fallback: Record<ModuleKey, Partial<GeneratedResult>> = {
          lyrics: { lines: localResult.lines },
          vocab: { vocab: localResult.vocab },
          grammar: { grammar: localResult.grammar },
          drills: { drills: localResult.drills },
        };
        mergeGeneratedPartial({ ...fallback[module], mode: "local", note: error instanceof Error ? error.message : localResult.note });
      }
      updateModuleState(module, {
        status: nextInput.lyrics ? "ready" : "error",
        progress: nextInput.lyrics ? 100 : 0,
        message: error instanceof Error ? error.message : "生成失败",
      });
      return false;
    }
  }

  async function generateModules(nextInput: GeneratedInput) {
    const firstModule: ModuleKey = "lyrics";
    const restModules = moduleTabs.map((item) => item.key).filter((key) => key !== firstModule);
    const firstOk = await generateOneModule(nextInput, firstModule);
    setFormMessage(firstOk ? `${moduleTabs.find((item) => item.key === firstModule)?.label}已生成，其余卡片继续生成中。` : "当前卡片生成失败，已尽量提供本地演示结果。");
    await Promise.all(restModules.map((module) => generateOneModule(nextInput, module)));
    setFormMessage(`已完成 ${nextInput.songTitle} / ${nextInput.artist} 的 ${nextInput.level} 材料。`);
  }

  function chooseAnswer(question: string, choice: string) {
    setSelectedAnswers((current) => ({ ...current, [question]: choice }));
  }

  function resetQuiz() {
    setSelectedAnswers({});
    setCurrentQuestionIndex(0);
  }

  async function exportFile(kind: "handout" | "drill" | "json") {
    if (!hasGenerated) return;
    setIsExporting(true);
    try {
      const response = await fetch("/api/export", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind,
          title: generatedTitle,
          artist: generatedArtist,
          level: generatedLevel,
          payload: {
            lines: result.lines,
            vocab: result.vocab,
            grammar: result.grammar,
            drills: result.drills,
          },
        }),
      });
      await downloadFromResponse(response, `${generatedTitle || "JLPT"}_${generatedLevel}_${kind}.${kind === "json" ? "json" : "doc"}`);
      setFormMessage("文件已开始下载。");
    } catch (error) {
      setFormMessage(error instanceof Error ? error.message : "导出失败，请稍后再试。");
    } finally {
      setIsExporting(false);
    }
  }

  async function searchCachedSongs() {
    const cleanTitle = songTitle.trim();
    if (!cleanTitle) {
      setFormMessage("先输入歌名，再查询缓存。");
      return;
    }
    setIsSearchingCache(true);
    setFormMessage("正在查询已生成歌曲。");
    try {
      const response = await fetch(`/api/songs?q=${encodeURIComponent(cleanTitle)}&level=${level}`);
      const data = (await response.json()) as { songs?: SongSuggestion[] };
      const songs = data.songs ?? [];
      setSongSuggestions(songs);
      setFormMessage(songs.length ? `找到 ${songs.length} 个已生成版本，可以直接选择。` : "缓存里暂时没有匹配歌曲，需要粘贴歌词生成一次。");
    } catch {
      setFormMessage("缓存查询暂时失败，请稍后再试。");
    } finally {
      setIsSearchingCache(false);
    }
  }

  async function loadCachedSong(song: SongSuggestion) {
    setSongTitle(song.songTitle);
    setArtist(song.artist);
    setLevel(song.level);
    setLyrics("");
    setSongSuggestions([]);
    await confirmGenerateFor(song.songTitle, song.artist, song.level, "");
  }

  async function confirmGenerateFor(nextTitle: string, nextArtist: string, nextLevel: Level, nextLyrics: string) {
    const previous = { songTitle, artist, level, lyrics };
    setSongTitle(nextTitle);
    setArtist(nextArtist);
    setLevel(nextLevel);
    setLyrics(nextLyrics);
    const cleanTitle = nextTitle.trim();
    if (!cleanTitle) return;
    resetModuleStates("loading");
    setActiveModule("lyrics");
    setFormMessage("正在读取缓存。");
    setSelectedAnswers({});
    setIsTrainingOpen(false);
    setCurrentQuestionIndex(0);
    try {
      const response = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ songTitle: cleanTitle, artist: nextArtist.trim(), level: nextLevel, lyrics: nextLyrics.trim() }),
      });
      if (!response.ok) {
        const errorPayload = await response.json().catch(() => ({}));
        throw new Error(describeGenerationError(errorPayload));
      }
      const data = (await response.json()) as GeneratedResult;
      setGeneratedInput({ songTitle: cleanTitle, artist: nextArtist.trim(), level: nextLevel, lyrics: nextLyrics.trim() });
      setGeneratedResult(data);
      resetModuleStates("ready");
      setFormMessage(`已读取 ${cleanTitle} / ${nextArtist} 的 ${nextLevel} 材料。`);
    } catch (error) {
      setSongTitle(previous.songTitle);
      setArtist(previous.artist);
      setLevel(previous.level);
      setLyrics(previous.lyrics);
      resetModuleStates("idle");
      setFormMessage(error instanceof Error ? error.message : "缓存读取失败。");
    }
  }

  function fillExample() {
    setSongTitle("Pretender");
    setArtist("Official髭男dism");
    setLevel("N5");
    setLyrics(starterLyrics);
    setFormMessage("已填入示例。你也可以直接替换成自己的歌曲信息。");
  }

  function clearForm() {
    setSongTitle("");
    setArtist("");
    setLevel("N5");
    setLyrics("");
    setGeneratedInput(null);
    setGeneratedResult(null);
    setSelectedAnswers({});
    setIsTrainingOpen(false);
    setCurrentQuestionIndex(0);
    resetModuleStates("idle");
    setActiveModule("lyrics");
    setFormMessage("已清空。填写完成后点击确认生成，右侧才会更新学习材料。");
  }

  return (
    <main className="min-h-screen bg-[#f7f8f3] text-[#182026]">
      <section className="border-b border-[#d8dfd2] bg-[#fbfcf7]">
        <div className="mx-auto grid max-w-7xl gap-4 px-4 py-5 sm:gap-6 sm:px-5 sm:py-6 lg:grid-cols-[1fr_1.4fr] lg:px-8">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#5e6b52] sm:text-sm">JLPT Lyrics Lab</p>
            <h1 className="mt-2 text-2xl font-semibold leading-tight tracking-normal text-[#182026] sm:mt-3 sm:text-3xl md:text-5xl">
              把日语歌变成一套可练的 JLPT 材料
            </h1>
          </div>
          <div className="grid content-end gap-3 text-sm leading-6 text-[#4d5a58] md:text-base">
            <p>
              当前版本适合先验证需求：不自动抓歌词，不做听力模拟，不要求默写整首歌。用户提供歌词后，网页会按目标等级生成讲义和书面题型预览。
            </p>
            <div className="flex flex-wrap gap-2">
              {["按等级", "讲义预览", "应试训练", "Word 下载", "版权友好"].map((item) => (
                <span key={item} className="rounded-full border border-[#ccd7ce] bg-white px-2.5 py-1 text-xs text-[#2b3937] sm:px-3 sm:text-sm">
                  {item}
                </span>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto grid max-w-7xl gap-4 px-3 py-4 sm:gap-5 sm:px-5 sm:py-5 lg:grid-cols-[430px_1fr] lg:px-8">
        <aside className="space-y-4">
          <div className="rounded-lg border border-[#d8dfd2] bg-white p-3 shadow-sm sm:p-4">
            <div className="grid gap-3">
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={fillExample}
                  className="h-9 rounded-md border border-[#cbd5cf] px-3 text-sm font-semibold text-[#2f3d39] hover:bg-[#f3f5ef]"
                >
                  填入示例
                </button>
                <button
                  onClick={clearForm}
                  className="h-9 rounded-md border border-[#cbd5cf] px-3 text-sm font-semibold text-[#2f3d39] hover:bg-[#f3f5ef]"
                >
                  清空
                </button>
              </div>
              <label className="grid gap-1 text-sm font-medium">
                歌名
                <input value={songTitle} onChange={(event) => setSongTitle(event.target.value)} placeholder="例如：Pretender" className="h-11 rounded-md border border-[#cbd5cf] px-3 outline-none focus:border-[#24786d]" />
              </label>
              <button
                onClick={searchCachedSongs}
                disabled={isSearchingCache || !songTitle.trim()}
                className="h-10 rounded-md border border-[#24786d] px-3 text-sm font-semibold text-[#24786d] hover:bg-[#eef8f4] disabled:cursor-not-allowed disabled:opacity-45"
              >
                {isSearchingCache ? "查询中..." : "查询已生成歌曲"}
              </button>
              {songSuggestions.length ? (
                <div className="grid gap-2 rounded-md border border-[#d8dfd2] bg-[#fbfcf8] p-2">
                  {songSuggestions.map((song) => (
                    <button
                      key={`${song.songTitle}-${song.artist}-${song.level}`}
                      onClick={() => loadCachedSong(song)}
                      className="rounded-md bg-white px-3 py-2 text-left text-sm hover:bg-[#eef8f4]"
                    >
                      <span className="font-semibold">{song.songTitle}</span>
                      <span className="ml-2 text-[#64716d]">{song.artist}</span>
                      <span className="ml-2 rounded-full bg-[#edf4f1] px-2 py-0.5 text-xs text-[#24786d]">{song.level}</span>
                    </button>
                  ))}
                </div>
              ) : null}
              <label className="grid gap-1 text-sm font-medium">
                歌手
                <input value={artist} onChange={(event) => setArtist(event.target.value)} placeholder="例如：Official髭男dism" className="h-11 rounded-md border border-[#cbd5cf] px-3 outline-none focus:border-[#24786d]" />
              </label>
              <label className="grid gap-1 text-sm font-medium">
                备考等级
                <select value={level} onChange={(event) => setLevel(event.target.value as Level)} className="h-11 rounded-md border border-[#cbd5cf] bg-white px-3 outline-none focus:border-[#24786d]">
                  {levelOrder.map((item) => (
                    <option key={item}>{item}</option>
                  ))}
                </select>
              </label>
              <label className="grid gap-1 text-sm font-medium">
                歌词
                <textarea value={lyrics} onChange={(event) => setLyrics(event.target.value)} placeholder="粘贴日语歌词原文。可包含中文翻译或罗马音，系统会优先处理日语行。" className="min-h-56 resize-y rounded-md border border-[#cbd5cf] p-3 leading-6 outline-none focus:border-[#24786d] sm:min-h-80" />
              </label>
              <div className="rounded-md bg-[#f4f7ef] px-3 py-2 text-sm leading-6 text-[#42514d]">
                <p>{isDirty ? "输入内容已经变动，请重新点击确认生成，右侧材料才会更新。" : formMessage}</p>
                {lyrics.trim() && !hasJapaneseText ? <p className="mt-1 text-[#9a3327]">提示：当前歌词未检测到日文字符。</p> : null}
              </div>
              <button
                onClick={confirmGenerate}
                disabled={isAnyGenerating}
                className="h-11 rounded-md bg-[#24786d] px-4 text-sm font-semibold text-white hover:bg-[#1f695f] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isAnyGenerating ? "生成中..." : "确认生成学习材料"}
              </button>
            </div>
          </div>

          <div className="rounded-lg border border-[#d8dfd2] bg-[#20312e] p-3 text-white shadow-sm sm:p-4">
            <p className="text-sm font-semibold">{level} 生成策略</p>
            <p className="mt-2 text-sm leading-6 text-[#dfe9e4]">{levelNotes[level]}</p>
            <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
              <button disabled={!canExportHandout} onClick={() => exportFile("handout")} className="h-10 rounded-md bg-[#f2c14e] px-3 text-sm font-semibold text-[#1e251f] disabled:cursor-not-allowed disabled:opacity-45">
                {isExporting ? "导出中..." : "下载讲义"}
              </button>
              <button disabled={!canExportDrill} onClick={() => exportFile("drill")} className="h-10 rounded-md bg-[#9fd5c6] px-3 text-sm font-semibold text-[#162422] disabled:cursor-not-allowed disabled:opacity-45">
                下载练习
              </button>
              <button disabled={!hasGenerated || isExporting} onClick={() => exportFile("json")} className="h-10 rounded-md border border-[#71837d] px-3 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-45 sm:col-span-2">
                导出 JSON
              </button>
            </div>
          </div>
        </aside>

        <section className="grid gap-5">
          {!hasGenerated ? (
            <div className="rounded-lg border border-dashed border-[#b8c8bf] bg-white p-8 text-center">
              <p className="text-lg font-semibold text-[#24312e]">还没有生成材料</p>
              <p className="mt-2 text-sm leading-6 text-[#64716d]">
                请在左侧填写歌名、歌手、备考等级和歌词，然后点击“确认生成学习材料”。生成前页面不会自动改动结果。
              </p>
            </div>
          ) : null}
          {hasGenerated && result.note ? (
            <div className={`rounded-lg border p-3 text-sm leading-6 ${result.mode === "ai" ? "border-[#cfe3d8] bg-[#f1faf4] text-[#2e6040]" : "border-[#ead9a8] bg-[#fff8df] text-[#70551d]"}`}>
              {result.note}
            </div>
          ) : null}
          {isAnyGenerating ? (
            <div className="rounded-lg border border-[#cfe0d9] bg-white p-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-[#24312e]">分卡片生成中</p>
                  <p className="mt-1 text-sm text-[#64716d]">当前卡片会优先展示，其他模块在后台继续补齐。</p>
                </div>
                <span className="text-sm font-semibold text-[#24786d]">{Math.round(moduleTabs.reduce((sum, item) => sum + moduleStates[item.key].progress, 0) / moduleTabs.length)}%</span>
              </div>
              <div className="mt-3 h-2 rounded-full bg-[#e4ebe5]">
                <div className="h-2 rounded-full bg-[#24786d] transition-all" style={{ width: `${Math.round(moduleTabs.reduce((sum, item) => sum + moduleStates[item.key].progress, 0) / moduleTabs.length)}%` }} />
              </div>
            </div>
          ) : null}
          <div className="grid grid-cols-3 gap-2 sm:gap-4">
            <div className="rounded-lg border border-[#d8dfd2] bg-white p-3 sm:p-4">
              <p className="text-sm text-[#64716d]">歌词行数</p>
              <p className="mt-1 text-2xl font-semibold sm:mt-2 sm:text-3xl">{result.lines.length}</p>
            </div>
            <div className="rounded-lg border border-[#d8dfd2] bg-white p-3 sm:p-4">
              <p className="text-sm text-[#64716d]">词汇候选</p>
              <p className="mt-1 text-2xl font-semibold sm:mt-2 sm:text-3xl">{result.vocab.length}</p>
            </div>
            <div className="rounded-lg border border-[#d8dfd2] bg-white p-3 sm:p-4">
              <p className="text-sm text-[#64716d]">题目预览</p>
              <p className="mt-1 text-2xl font-semibold sm:mt-2 sm:text-3xl">{result.drills.length}</p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
            {moduleTabs.map((item) => {
              const active = activeModule === item.key;
              const state = moduleStates[item.key];
              return (
                <button
                  key={item.key}
                  onClick={() => setActiveModule(item.key)}
                  className={`rounded-lg border p-3 text-left transition ${active ? "border-[#24786d] bg-[#eef8f4]" : "border-[#d8dfd2] bg-white hover:bg-[#f7faf6]"}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-[#24312e]">{item.label}</p>
                    {state.status === "loading" ? <span className="text-xs font-semibold text-[#24786d]">{state.progress}%</span> : null}
                    {state.status === "ready" ? <span className="text-xs font-semibold text-[#247343]">完成</span> : null}
                    {state.status === "error" ? <span className="text-xs font-semibold text-[#9a3327]">失败</span> : null}
                  </div>
                  <p className="mt-1 text-xs leading-5 text-[#64716d]">{item.description}</p>
                  {state.status === "loading" ? (
                    <div className="mt-2 h-1 rounded-full bg-[#dde8e2]">
                      <div className="h-1 rounded-full bg-[#24786d] transition-all" style={{ width: `${state.progress}%` }} />
                    </div>
                  ) : null}
                </button>
              );
            })}
          </div>

          {activeModule === "lyrics" ? (
            <div className="rounded-lg border border-[#d8dfd2] bg-white p-3 sm:p-4">
              <ModuleProgress state={moduleStates.lyrics} />
              <div className="mb-3 grid gap-1 sm:flex sm:items-center sm:justify-between sm:gap-3">
                <h2 className="text-lg font-semibold sm:text-xl">歌词学习讲义预览</h2>
                <span className="text-sm text-[#64716d]">{hasGenerated ? `${generatedTitle} / ${generatedArtist}` : "等待生成"}</span>
              </div>
              <div className="hidden overflow-x-auto sm:block">
                <table className="w-full min-w-[720px] border-collapse text-sm">
                  <thead>
                    <tr className="bg-[#edf4f1] text-left">
                      <th className="border border-[#d9e2dd] p-3">日语歌词</th>
                      <th className="border border-[#d9e2dd] p-3">中文学习译文</th>
                    </tr>
                  </thead>
                  <tbody>
                    {result.lines.length ? (
                      result.lines.slice(0, 18).map((line, index) => (
                        <tr key={`${line.ja}-${index}`}>
                          <td className="border border-[#e2e8e4] p-3 leading-7">{line.ja}</td>
                          <td className="border border-[#e2e8e4] p-3 leading-7 text-[#40504c]">{line.zh}</td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td className="border border-[#e2e8e4] p-4 text-[#64716d]" colSpan={2}>
                          点击确认生成后，这里会显示日中对照讲义。
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
              <div className="grid gap-3 sm:hidden">
                {result.lines.length ? (
                  result.lines.slice(0, 12).map((line, index) => (
                    <div key={`${line.ja}-${index}`} className="rounded-md border border-[#e2e8e4] bg-[#fbfcf8] p-3">
                      <p className="text-sm leading-7">{line.ja}</p>
                      <p className="mt-2 border-t border-[#e2e8e4] pt-2 text-sm leading-6 text-[#40504c]">{line.zh}</p>
                    </div>
                  ))
                ) : (
                  <p className="rounded-md bg-[#f7f8f3] p-3 text-sm text-[#64716d]">点击确认生成后，这里会显示日中对照讲义。</p>
                )}
              </div>
            </div>
          ) : null}

          {activeModule === "vocab" ? (
            <div className="rounded-lg border border-[#d8dfd2] bg-white p-3 sm:p-4">
              <ModuleProgress state={moduleStates.vocab} />
              <h2 className="text-lg font-semibold sm:text-xl">生词表</h2>
              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                {result.vocab.length ? result.vocab.map((item) => (
                  <div key={item.word} className="rounded-md border border-[#e1e7e3] p-3">
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-semibold">{item.word} <span className="text-sm font-normal text-[#66746f]">{item.kana}</span></p>
                      <span className="rounded-full bg-[#eef6df] px-2 py-1 text-xs font-semibold text-[#4e6626]">{item.jlpt}</span>
                    </div>
                    <p className="mt-1 text-sm text-[#42514d]">{item.meaning} · {item.pos}</p>
                    <p className="mt-1 text-sm text-[#697672]">{item.usage}</p>
                  </div>
                )) : <p className="rounded-md bg-[#f7f8f3] p-3 text-sm text-[#64716d]">生成后会显示从歌词中命中的目标等级词汇。</p>}
              </div>
            </div>
          ) : null}

          {activeModule === "grammar" ? (
            <div className="rounded-lg border border-[#d8dfd2] bg-white p-3 sm:p-4">
              <ModuleProgress state={moduleStates.grammar} />
              <h2 className="text-lg font-semibold sm:text-xl">语法点讲解</h2>
              <div className="mt-3 grid gap-3">
                {result.grammar.length ? result.grammar.map((item) => (
                  <div key={`${item.pattern}-${item.example}`} className="rounded-md border border-[#e1e7e3] p-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-semibold">{item.pattern}</p>
                      <span className="rounded-full bg-[#edf4f1] px-2 py-1 text-xs font-semibold text-[#24786d]">{item.jlpt}</span>
                    </div>
                    <p className="mt-2 text-sm leading-6 text-[#40504c]">{item.explanation}</p>
                    <p className="mt-2 rounded-md bg-[#f7f8f3] px-3 py-2 text-sm leading-6 text-[#53615d]">{item.example}</p>
                  </div>
                )) : <p className="rounded-md bg-[#f7f8f3] p-3 text-sm text-[#64716d]">生成后会显示适合当前等级的歌词语法点。</p>}
              </div>
            </div>
          ) : null}

          {activeModule === "drills" ? (
            <div className="rounded-lg border border-[#d8dfd2] bg-white p-3 sm:p-4">
              <ModuleProgress state={moduleStates.drills} />
              <div className="grid gap-3 sm:flex sm:flex-wrap sm:items-center sm:justify-between">
                <div>
                  <h2 className="text-lg font-semibold sm:text-xl">交互式应试训练</h2>
                  <p className="mt-1 text-sm text-[#64716d]">
                    已答 {answeredCount}/{result.drills.length} · 正确 {correctCount} · 正确率 {accuracy}%
                  </p>
                </div>
                <button
                  onClick={resetQuiz}
                  disabled={!hasGenerated}
                  className="h-9 rounded-md border border-[#cbd5cf] px-3 text-sm font-semibold text-[#2f3d39] hover:bg-[#f3f5ef] disabled:cursor-not-allowed disabled:opacity-45 sm:w-auto"
                >
                  重做
                </button>
              </div>
              <div className="mt-4">
                {!isTrainingOpen ? (
                  <div className="rounded-md bg-[#f7f8f3] p-4 sm:p-5">
                    <p className="text-sm leading-6 text-[#53615d]">
                      生成后进入训练模式，系统会按卡片逐题显示，避免题目和答案一次性铺满页面。
                    </p>
                    <button
                      disabled={!hasGenerated}
                      onClick={() => {
                        setIsTrainingOpen(true);
                        setCurrentQuestionIndex(0);
                      }}
                      className="mt-4 h-11 w-full rounded-md bg-[#24786d] px-4 text-sm font-semibold text-white hover:bg-[#1f695f] disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      进入训练
                    </button>
                  </div>
                ) : currentQuestion ? (
                  <div className="rounded-lg border border-[#dfe7e2] bg-[#fbfcf8] p-3 sm:p-4">
                    <div className="flex items-center justify-between gap-3">
                      <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#64716d]">{currentQuestion.section}</p>
                      <span className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-[#53615d]">
                        {currentQuestionIndex + 1} / {result.drills.length}
                      </span>
                    </div>
                    <div className="mt-3 h-2 rounded-full bg-[#e1e8e3]">
                      <div
                        className="h-2 rounded-full bg-[#24786d]"
                        style={{ width: `${((currentQuestionIndex + 1) / result.drills.length) * 100}%` }}
                      />
                    </div>
                    <p className="mt-4 text-base font-semibold leading-7 sm:mt-5 sm:text-lg sm:leading-8">{currentQuestion.question}</p>
                    <div className="mt-4 grid gap-2 sm:mt-5 sm:gap-3">
                      {currentQuestion.choices.map((choice) => {
                        const hasAnswered = Boolean(selectedCurrentAnswer);
                        const isSelected = selectedCurrentAnswer === choice;
                        const isCorrect = currentQuestion.answer === choice;
                        const stateClass = !hasAnswered
                          ? "border-[#dfe5df] bg-white hover:border-[#7ca99c] hover:bg-[#eef8f4]"
                          : isCorrect
                            ? "border-[#60a56f] bg-[#eaf7ed] text-[#245b30]"
                            : isSelected
                              ? "border-[#d46b5c] bg-[#fff0ed] text-[#8d2d20]"
                              : "border-[#e2e8e4] bg-white text-[#74807c]";
                        return (
                          <button
                            key={choice}
                            onClick={() => chooseAnswer(currentQuestion.question, choice)}
                            className={`min-h-12 rounded-md border px-3 py-3 text-left text-sm font-medium leading-6 transition sm:px-4 ${stateClass}`}
                          >
                            {choice}
                          </button>
                        );
                      })}
                    </div>
                    {selectedCurrentAnswer ? (
                      <div className="mt-4 rounded-md bg-white px-3 py-2 text-sm">
                        <p className={selectedCurrentAnswer === currentQuestion.answer ? "font-semibold text-[#247343]" : "font-semibold text-[#9a3327]"}>
                          {selectedCurrentAnswer === currentQuestion.answer ? "回答正确" : "回答错误"}
                        </p>
                        <p className="mt-1 leading-6 text-[#40504c]">简析：{currentQuestion.explanation}</p>
                      </div>
                    ) : null}
                    <div className="mt-4 grid grid-cols-3 gap-2 sm:mt-5">
                      <button
                        onClick={() => setCurrentQuestionIndex((value) => Math.max(0, value - 1))}
                        disabled={currentQuestionIndex === 0}
                        className="h-10 rounded-md border border-[#cbd5cf] px-2 text-xs font-semibold text-[#2f3d39] disabled:cursor-not-allowed disabled:opacity-45 sm:px-3 sm:text-sm"
                      >
                        上一题
                      </button>
                      <button
                        onClick={() => setIsTrainingOpen(false)}
                        className="h-10 rounded-md border border-[#cbd5cf] px-2 text-xs font-semibold text-[#2f3d39] sm:px-3 sm:text-sm"
                      >
                        收起
                      </button>
                      <button
                        onClick={() => setCurrentQuestionIndex((value) => Math.min(result.drills.length - 1, value + 1))}
                        disabled={currentQuestionIndex === result.drills.length - 1}
                        className="h-10 rounded-md bg-[#24786d] px-2 text-xs font-semibold text-white disabled:cursor-not-allowed disabled:opacity-45 sm:px-3 sm:text-sm"
                      >
                        下一题
                      </button>
                    </div>
                  </div>
                ) : null}
              </div>
            </div>
          ) : null}
        </section>
      </section>
    </main>
  );
}
