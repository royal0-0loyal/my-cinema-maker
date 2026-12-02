# 人生を変えた映画メーカー（Vercel 公開用プロジェクト）

訪問者全員が **登録・APIキー設定なし** で [TMDB](https://www.themoviedb.org/) から映画を検索し、公式ポスター入りのシェア画像（PNG）を作成できる公開用プロジェクト一式です。

## ファイル構成

- `public/index.html` — サイト本体（検索・名作・人気・レイアウト切替・PNG生成・X共有）
- `api/search.js` — サーバー側で `TMDB_API_KEY` を使って TMDB API を呼び出す中継API
- `api/poster.js` — TMDB公式ポスターを同一オリジンで返す画像プロキシ（ブラウザのCanvas PNG書き出し制限を回避）
- `package.json` — Node.js（ESM）設定

## 無料公開手順（Vercel）

### 1. TMDB で無料 API キーを取得する
1. [TMDB](https://www.themoviedb.org/) で無料アカウントを作成し、メール認証を完了します。
2. [TMDB API 設定ページ](https://www.themoviedb.org/settings/api) を開き、「Developer」用途（非商用）でAPIキーを申請します。
3. 発行された **API リードアクセストークン**（または v3 API キー）をコピーします。

### 2. GitHub にアップロードして Vercel で公開する
1. このフォルダ一式を GitHub の新しいリポジトリにプッシュします（`TMDB_API_KEY` はコードに書かないでください）。
2. [Vercel](https://vercel.com/) にログインし、**Add New → Project** からそのリポジトリをインポートします。
3. **Environment Variables（環境変数）** に以下を1つだけ追加します：
   - Name: `TMDB_API_KEY`
   - Value: ステップ1でコピーした TMDB のトークン（または API キー）
4. **Deploy** を押せば完了です。発行された URL を X などで共有すると、誰でもすぐ使えます。

## ローカルで動作確認する場合

```bash
# .env に TMDB_API_KEY=あなたのキー を保存してから実行
npx vercel dev
```

## TMDB 利用規約について
非商用プロジェクトであれば無料で利用できます。フッターに TMDB ロゴと `"This product uses the TMDB API but is not endorsed or certified by TMDB."` の表記をそのまま残して公開してください（[TMDB API FAQ](https://developer.themoviedb.org/docs/faq)）。
