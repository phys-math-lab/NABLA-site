// The course pages and editor use the same rules and card markup.
export const courses = {
  'physics-d': '物理学D　電磁気学2',
  'physics-c': '物理学C　電磁気学1',
  'math-1a': '数学1A　微分法',
  'math-1b': '数学1B　積分法',
  'math-2b': '数学2B　線形代数2',
  inorganic: '化学B　無機化学',
  'chemistry-b': '化学B　有機化学'
};

const file = new URL('../materials.json', import.meta.url);
export async function loadCatalog() {
  const response = await fetch(file, { cache: 'no-store', credentials: 'omit' });
  if (!response.ok) throw new Error('教材一覧を取得できませんでした。');
  const data = await response.json();
  if (data?.version !== 1 || !Array.isArray(data.items)) throw new Error('教材一覧の形式を確認してください。');
  return data;
}

// Accept a public HTTPS product link, never an HTML snippet or a local URL.
function validUrl(value) {
  if (typeof value !== 'string' || !/^https:\/\/[^/]/i.test(value) ||
      /[\s\\<>"\u0000-\u001f\u007f]/u.test(value) || /&amp;/i.test(value)) return false;
  try {
    const url = new URL(value);
    const host = url.hostname;
    return !url.username && !url.password && !value.split('/')[2].includes('@') &&
      /^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z][a-z0-9-]+$/i.test(host) &&
      !/(^|\.)(localhost|local|test|invalid|example|example\.(com|org|net))$/i.test(host) &&
      host !== location.hostname && (url.pathname !== '/' || Boolean(url.search));
  } catch { return false; }
}

export function problem(book) {
  if (typeof book?.course !== 'string' || !Object.hasOwn(courses, book.course) ||
      typeof book.published !== 'boolean') return '科目と掲載状態を確認してください。';
  for (const key of ['title', 'credit', 'topic', 'note', 'store', 'url', 'disclosure']) {
    if (typeof (book[key] ?? '') !== 'string') return '入力の形式を確認してください。';
  }
  if (!book.title?.trim()) return '教材名を入力してください。';
  if ((book.published || book.url) && !validUrl(book.url)) {
    return '発行済みの https:// で始まる商品リンクを入力してください。HTMLタグは使えません。';
  }
  if (book.published && (!book.store?.trim() || !book.note?.trim())) {
    return '掲載には、紹介文とリンク先の名前が必要です。';
  }
  return '';
}

export function el(tag, text, cls) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (cls) node.className = cls;
  return node;
}

export function bookCard(book, preview = false) {
  const card = el('article', '', 'nb-book');
  card.dataset.field = book.course.split('-')[0];
  const top = el('div', '', 'nb-meta');
  top.append(el('span', book.topic || courses[book.course]), el('strong', '広告'));
  card.append(top, el('h3', book.title));
  if (book.credit) card.append(el('p', book.credit, 'nb-credit'));
  if (book.note) card.append(el('p', book.note, 'nb-note'));
  if (book.disclosure) card.append(el('p', book.disclosure, 'nb-extra'));
  const link = el(preview ? 'span' : 'a', (book.store || '販売サイト') + 'で見る', 'nb-shop');
  if (!preview) {
    link.setAttribute('href', book.url);
    link.rel = 'sponsored nofollow noopener';
    link.target = '_blank';
    link.setAttribute('aria-label', '広告　' + book.title + 'を' + book.store + 'で見る（新しいタブ）');
  }
  const arrow = el('span', '↗');
  arrow.setAttribute('aria-hidden', 'true');
  link.append(arrow);
  card.append(link);
  return card;
}

export function notice() {
  const p = el('p', '', 'nb-notice');
  p.append(el('strong', '広告'), '紹介リンクから購入すると、NABLAに紹介料が支払われることがあります。');
  return p;
}

async function mount(section) {
  const { items } = await loadCatalog();
  const books = items.filter(book => book?.course === section.dataset.materials &&
    book.published === true && !problem(book));
  if (!books.length) return;
  const heading = el('h2', 'この科目の参考書・教材');
  heading.id = 'materials-heading';
  const description = notice();
  const policy = el('a', '広告について');
  policy.href = '../index.html#materials-policy';
  description.append(' ', policy);
  const grid = el('div', '', 'nb-shelf');
  grid.append(...books.map(book => bookCard(book)));
  section.replaceChildren(heading, description, grid);
  section.hidden = false;
  const jump = el('a', '参考書・教材を見る（広告）', 'nb-jump');
  jump.href = '#materials';
  document.querySelector('#toc > p')?.append(' ', jump);
  if (location.hash === '#materials') section.scrollIntoView();
}

const section = document.querySelector('[data-materials]');
if (section) mount(section).catch(() => {
  // An unavailable catalog must not interrupt the lecture.
  section.hidden = true;
});
