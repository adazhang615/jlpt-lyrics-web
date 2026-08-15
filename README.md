# JLPT Lyrics Lab

把用户提供的日语歌词生成 JLPT 学习讲义和交互式应试训练的网站。

## 本地运行

```bash
npm install
npm run dev
```

## Vercel 环境变量

在 Vercel Project Settings -> Environment Variables 添加：

```text
OPENAI_API_KEY=你的 OpenAI API key
OPENAI_MODEL=gpt-4.1-mini
```

`OPENAI_MODEL` 可选；不填时默认使用 `gpt-4.1-mini`。

不要把 API key 写进代码或提交到 GitHub。
