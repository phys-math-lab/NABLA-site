import { courses, loadCatalog, problem, el, notice, bookCard } from '../../assets/js/materials.js';

const byId = id => document.getElementById(id);
const form = byId('entry');
const control = name => form.elements.namedItem(name);
const fieldNames = ['course', 'title', 'credit', 'topic', 'note', 'store', 'url', 'disclosure'];
let catalog, original, editing = -1, dirty = false, copied;
const serialize = data => JSON.stringify(data, null, 2) + '\n';

for (const [id, name] of Object.entries(courses)) {
  control('course').add(new Option(name, id));
}

function draft() {
  const book = Object.fromEntries(fieldNames.map(name => [name, control(name).value.trim()]));
  book.published = control('published').checked;
  return book;
}

function preview() {
  const book = draft();
  byId('state').textContent = book.published ? (problem(book) ? '入力待ち' : '掲載予定') : '下書き';
  if (!book.title) book.title = '教材名';
  if (!book.note) book.note = 'この教材がどんな学習に役立つのか、ここに紹介文が入ります。';
  byId('preview').replaceChildren(notice(), bookCard(book, true));
  byId('error').textContent = '';
  byId('copy').disabled = !catalog || dirty;
  if (dirty) {
    byId('result').textContent = '編集中の教材を一覧に反映してからコピーしてください。';
    byId('export').hidden = true;
  }
}

function openEntry(index = -1) {
  const book = catalog.items[index];
  const previous = control('course').value;
  editing = index;
  form.reset();
  control('course').value = previous;
  if (book) {
    for (const name of fieldNames) control(name).value = book[name] || '';
    control('published').checked = book.published;
  }
  byId('extra').open = Boolean(book?.disclosure);
  byId('mode').textContent = book ? '教材を編集' : '新しい教材';
  byId('save').textContent = book ? '一覧を更新' : '一覧に追加';
  byId('clear-entry').textContent = book ? '編集を取り消す' : '入力をクリア';
  dirty = false;
  preview();
  showList();
}

function showList() {
  const { items } = catalog;
  const active = items.filter(item => item.published).length;
  byId('count').textContent = '掲載 ' + active + ' 件　下書き ' + (items.length - active) + ' 件';
  byId('status').textContent = serialize(catalog) !== original
    ? 'このタブに変更があります。GitHubへの保存はまだです。'
    : items.length ? '公開サイトの設定を読み込みました。' : '教材は未登録です。科目と教材名だけで下書きを追加できます。';
  byId('books').replaceChildren();
  for (const [i, item] of items.entries()) {
    const li = el('li');
    const actions = el('div', '', 'actions');
    function action(label, apply) {
      const button = el('button', label);
      button.type = 'button';
      button.addEventListener('click', apply);
      actions.append(button);
    }
    action('編集', () => {
      if (dirty && !confirm('入力中の内容を破棄して別の教材を編集しますか？')) return;
      openEntry(i);
      control('title').focus();
    });
    action('削除', () => {
      if (dirty) {
        byId('status').textContent = '先に編集中の教材を一覧に反映するか、編集を取り消してください。';
        return;
      }
      if (!confirm('「' + item.title + '」を一覧から削除しますか？')) return;
      items.splice(i, 1);
      openEntry();
    });
    li.append(el('span', courses[item.course] + '　' + (item.published ? '掲載' : '下書き'), 'state'),
      el('b', item.title), actions);
    byId('books').append(li);
  }
  byId('json').value = serialize(catalog);
  byId('export').hidden = false;
  byId('result').textContent = '';
}

form.addEventListener('input', () => {
  dirty = true;
  preview();
});
byId('clear-entry').addEventListener('click', () => openEntry());
form.addEventListener('submit', event => {
  event.preventDefault();
  const book = draft();
  const issue = problem(book);
  if (issue) {
    byId('error').textContent = issue;
    return;
  }
  if (catalog.items.some((item, i) => i !== editing && item.course === book.course &&
      ((book.url && item.url === book.url) || (item.title === book.title && item.store === book.store)))) {
    byId('error').textContent = '同じ科目に登録済みです。教材一覧から編集してください。';
    return;
  }
  if (editing === -1) catalog.items.push(book);
  else catalog.items[editing] = { ...catalog.items[editing], ...book };
  openEntry();
  byId('status').textContent = (book.published ? '掲載予定' : '下書き') + 'として一覧を更新しました。サイトへの反映にはGitHubでの保存が必要です。';
  byId('books').scrollIntoView({ block: 'nearest' });
});

byId('copy').addEventListener('click', async () => {
  const result = byId('result');
  const snapshot = serialize(catalog);
  result.className = '';
  result.textContent = '公開中の設定を再確認しています…';
  try {
    const latest = serialize(await loadCatalog());
    if (latest !== original && latest !== snapshot) {
      result.className = 'warning';
      result.textContent = '公開設定が変更されています。上書きせず、編集内容を控えてから再読み込みしてください。';
      return;
    }
  } catch {
    result.className = 'warning';
    result.textContent = '公開設定の確認に失敗しました。通信を確認して再試行してください。';
    return;
  }
  if (dirty || serialize(catalog) !== snapshot) return;
  try {
    await navigator.clipboard.writeText(snapshot);
    copied = snapshot;
    result.textContent = 'コピーしました。GitHubで設定ファイルの全文を置き換えて保存してください。';
  } catch {
    byId('export').open = true;
    byId('json').select();
    result.textContent = '選択中の設定を手動でコピーしてください。';
  }
});

window.addEventListener('beforeunload', event => {
  if (dirty || (catalog && ![original, copied].includes(serialize(catalog)))) {
    event.preventDefault();
    event.returnValue = true;
  }
});

preview();
try {
  const data = await loadCatalog();
  if (data.items.some(item => problem(item))) throw new Error('教材の入力内容を確認してください。');
  catalog = data;
  original = serialize(data);
  byId('fields').disabled = false;
  openEntry();
} catch {
  byId('status').className = 'warning';
  byId('status').textContent = '公開設定を読み込めないため編集を停止しました。GitHubでファイルを確認してから再読み込みしてください。';
}
