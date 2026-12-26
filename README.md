# NABLA-site

## 教材リンクの管理

[教材リンクの編集画面](https://phys-math-lab.github.io/NABLA-site/tools/materials/) で全科目をまとめて管理できます。編集画面は公開されていて、入力内容は作業中のタブにだけ保持されます。サイトを変更できるのはGitHubで書き込み権限を持つ人です。

1. 科目と教材名を入れ、「一覧に追加」を押します。書名だけなら下書きです。
2. 掲載するときは「編集」で紹介文、リンク先の名前、発行済みの公開用URLを追加します。必要に応じて提携先指定の表記を入力し、「科目ページに掲載する」にチェックを入れて一覧を更新します。
3. 「設定をコピー」から「GitHubで編集」に進み、[assets/materials.json](assets/materials.json) の全文を置き換えます。元の登録内容が消えていないか差分を確認し、Commit changes で main に保存します。別の変更が入っていたら、最新の内容を読み直して統合します。
4. [Pages の配信結果](https://github.com/phys-math-lab/NABLA-site/actions) が成功したら該当科目の目次とページ末尾を確認します。掲載を止める場合はチェックを外し、一覧を更新して同じ操作で保存します。

**下書きもGitHubで保存すると公開データになります。** 非公開の資料・個人情報・認証情報は入れないでください。広告リンクの発行や成果の確認は提携先で行います。この画面から提携や収益計測は行いません。

### 掲載時の確認

- 学習内容と直接関係する教材に絞り、講義のどこでどう役立つかを紹介文に書きます。販売が主目的のサイトにはしません。
- 掲載先の登録条件と提携先の規約を確認し、単独のテキストリンクでの掲載が認められている場合のみ、そのまま使える HTTPS のURLを用います。タグや計測画像が必須の広告には対応していません。URLの形式確認では、紹介料の対象になるかまでは判定できません。
- 各教材には「広告」と表示し、教材欄には紹介料の説明と[広告に関する方針](https://phys-math-lab.github.io/NABLA-site/#materials-policy)へのリンクを置きます。外部サイトへのリンクに sponsored を設定します。入力にHTMLは使えません。
- 参考資料は[消費者庁のQ&A（Q13）](https://www.caa.go.jp/policies/policy/representation/fair_labeling/faq/stealth_marketing/)、[GitHub Pages の条件](https://docs.github.com/ja/site-policy/github-terms/github-terms-for-additional-products-and-features)、[GitHub の広告ポリシー](https://docs.github.com/ja/site-policy/acceptable-use-policies/github-acceptable-use-policies)、[Google の外部リンクの指定方法](https://developers.google.com/search/docs/crawling-indexing/qualify-outbound-links?hl=ja)です。

### 実装メモ

教材のデータは `assets/materials.json` の `items` に配列順で保存します。科目の識別子は各ディレクトリ名です。公開フラグが true で入力要件を満たした教材だけを表示し、空・取得失敗・形式エラーのときは教材欄を隠します。新しい科目ページを生成するときは既存ページの `data-materials` セクションとCSS・JSの読み込みを引き継ぎ、`assets/js/materials.js` の courses に科目を追加してください。

ローカル確認ではリポジトリのルートから `python -m http.server 3000 --bind 127.0.0.1` などで HTTP 配信し、`/tools/materials/` を開きます。ブラウザでHTMLファイルを直接開くとモジュールとJSONを読み込めません。
