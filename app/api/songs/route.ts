type Level = "N5" | "N4" | "N3" | "N2" | "N1";

const levels = new Set(["N5", "N4", "N3", "N2", "N1"]);

function normalizeSearchKey(value: string) {
  return value
    .trim()
    .toLowerCase()
    .normalize("NFKC")
    .replace(/\s+/g, " ");
}

export async function GET(request: Request) {
  if (process.env.VERCEL) {
    return Response.json({
      songs: [],
      note: "Vercel 版本暂未连接缓存数据库。接入 Neon 或 Supabase 后即可搜索已生成歌曲。",
    });
  }

  const [{ and, desc, eq, like }, { getDb }, { songGenerationCache }] = await Promise.all([
    import("drizzle-orm"),
    import("../../../db"),
    import("../../../db/schema"),
  ]);
  const url = new URL(request.url);
  const query = normalizeSearchKey(url.searchParams.get("q") ?? "");
  const level = url.searchParams.get("level") as Level | null;

  if (query.length < 1) return Response.json({ songs: [] });

  try {
    const db = getDb();
    const levelFilter = level && levels.has(level) ? eq(songGenerationCache.level, level) : undefined;
    const titleFilter = like(songGenerationCache.songTitleNormalized, `%${query}%`);
    const rows = await db
      .select({
        songTitle: songGenerationCache.songTitle,
        artist: songGenerationCache.artist,
        level: songGenerationCache.level,
        accessCount: songGenerationCache.accessCount,
        updatedAt: songGenerationCache.updatedAt,
      })
      .from(songGenerationCache)
      .where(levelFilter ? and(titleFilter, levelFilter) : titleFilter)
      .orderBy(desc(songGenerationCache.accessCount), desc(songGenerationCache.updatedAt))
      .limit(8);

    return Response.json({ songs: rows });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Search failed";
    return Response.json({ error: message, songs: [] }, { status: 500 });
  }
}
