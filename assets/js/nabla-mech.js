/* NABLA 反応機構シミュレーター
   Step through a reaction: atoms move between keyframes, curved arrows show where electron pairs go,
   and the model can be turned in 3D. Each <figure class="mech" data-mech="name"> gets one.
   Coordinates: x right, y down, z toward the reader. */
(function () {
  'use strict';
  var REDUCE = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var R = {};

  function parseAtoms(str, into) {
    str.split(';').filter(Boolean).forEach(function (e) {
      var p = e.trim().split(' ');
      if (into[p[0]]) {
        into[p[0]].x = +p[1]; into[p[0]].y = +p[2]; into[p[0]].z = +(p[3] || 0);
        if (p[4]) into[p[0]].label = p[4];
      } else {
        into[p[0]] = { label: p[1], x: +p[2], y: +p[3], z: +(p[4] || 0) };
      }
    });
  }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  // steps: [title, description, links, moves, arrows]
  function add(id, base, steps, poses) {
    var atoms = {}; parseAtoms(base, atoms);
    var frames = steps.map(function (s) {
      parseAtoms(s[3] || '', atoms);
      return { title: s[0], desc: s[1], atoms: clone(atoms), links: s[2].split(' ').filter(Boolean), arrows: (s[4] || '').split(' ').filter(Boolean) };
    });
    // the 3D view starts from the same orientation as the usual textbook drawing
    var view = frames.map(function (f, i) {
      var a = clone(f.atoms);
      (poses && poses[i] || '').split(';').filter(Boolean).forEach(function (e) {
        var p = e.trim().split(' '); if (a[p[0]]) { a[p[0]].x = +p[1]; a[p[0]].y = +p[2]; a[p[0]].z = +p[3]; }
      });
      return { title: f.title, desc: f.desc, atoms: a, links: f.links, arrows: f.arrows };
    });
    R[id] = { frames: frames, view: view };
    return R[id];
  }

  /* ---------------- 第5章 脱離反応（E2） ---------------- */
  // H（左の炭素・上）と X（右の炭素・下）は C–C 軸の反対側で、H・C・C・X は z = 0 の平面にある（アンチペリプラナー）。
  // 左の炭素の R¹（奥）・R²（手前）、右の炭素の R³（奥）・R⁴（手前）。脱離後のアルケンの面は C–C 軸と z 軸を含む面で、
  // 奥どうしの R¹ と R³ が同じ側に来る。平面表示では教科書どおり R¹・R³ を上、R²・R⁴ を下に描く。
  var e2 = add('e2', 'a C -62 0;b C 62 0;h H -93 -88;x X 93 88;n Y⁻ -214 -86;r R¹ -160 22 -62;s R³ 160 -22 -62;j R² -96 72 62;k R⁴ 96 -72 62', [
    ['H と X は反対側', '左の炭素の H は上、右の炭素の X は下。2本の結合は C–C 軸をはさんで反対向きで、H・C・C・X が1つの平面に並んでいます。回して確かめましょう。', 'a-b a-h b-x a$r b$s a@j b@k', ''],
    ['3本の矢印', '① Y⁻ の電子対が H を奪う　② C–H の電子が C と C の間へ流れ込む　③ C–X の電子をもって X⁻ が離れる。3本は同時に1段階で進みます。', 'a-b a-h b-x a$r b$s a@j b@k', '', 'n>h a:h>a:b b:x>x'],
    ['アルケンができる', 'H と X が外れて C=C ができます。奥にあった R¹ と R³ が同じ側に、手前にあった R² と R⁴ がもう一方の側に並びます（原料の立体が引き継がれる）。最後の図は、できたアルケンを C=C の軸のまわりに回して、正面から見た形です。', 'a=b a-r b-s a-j b-k n-h', 'h -212 72;x 236 14 0 X⁻;n -274 79 0 Y;r -126 -74 0;s 126 -74 0;j -126 74 0;k 126 74 0']
  ], ['', '', 'r -126 -74 -12;s 126 -74 -12;j -126 74 12;k 126 74 12']);

  // 2-ブロモプロパン + エトキシド：経路 b（脱離 79%）でプロペンへ
  var e2p = add('e2prop', 'a C -62 0;b C 62 0;h H -93 -88;x Br 93 88;n EtO⁻ -222 -92;r H -160 22 -62;s CH₃ 160 -22 -62;j H -96 72 62;k H 96 -72 62', [
    ['2つの道', '経路 a（置換・21%）は Br の真裏から炭素を、経路 b（脱離・79%）は隣の CH₃ の H をねらいます。2つの CH₃ が真裏をふさぐので、外側の H をねらう経路 b が勝ちます。EtO⁻ は CH₃CH₂O⁻ です。', 'a-b a-h b-x a$r b$s a@j b@k', ''],
    ['経路 b：3本の矢印', 'EtO⁻ が H を奪い、C–H の電子が C と C の間に入り、Br⁻ が離れます。奪われる H と Br は反対側に並んでいます。', 'a-b a-h b-x a$r b$s a@j b@k', '', 'n>h a:h>a:b b:x>x'],
    ['プロペン（主生成物）', 'C=C ができてプロペン CH₂=CH–CH₃ になります。EtO⁻ は H を受け取ってエタノールに、Br は Br⁻ として離れます。', 'a=b a-r b-s a-j b-k n-h', 'h -212 72;x 236 14 0 Br⁻;n -276 79 0 EtO;r -126 -74 0;s 128 -74 0;j -126 74 0;k 126 74 0']
  ], ['', '', 'r -126 -74 -12;s 128 -74 -12;j -126 74 12;k 126 74 12']);

  /* ---------------- reactions (第3章・第4章) ---------------- */
  add('anti', 'a C -54 22;b C 54 22;r R¹ -141 -35;s H -141 79;t R² 141 -35;u H 141 79;p Br 5 -59 92;q Br 112 -65 102', [
    ['臭素分子が近づく', 'π電子対が近い側の Br へ向かい、Br–Br 結合の電子対はもう一方の Br へ移ります。', 'a=b a-r a-s b-t b-u p-q', '', 'a:b>p p:q>q'],
    ['ブロモニウムイオン', 'Br⁺ が2個の炭素に橋をかけ、片側をふさぎます。Br⁻ は空いている反対側から近づきます。', 'a-b a-r a-s b-t b-u a-p b-p', 'p 0 12 76 Br⁺;q 143 42 -105 Br⁻', 'q>b b:p>p'],
    ['トランス付加の生成物', '橋が開き、2つの Br が反対側の面に付きます。図を回すと、違う面に付いていることが分かります。', 'a-b a-r a-s b-t b-u a@p b$q', 'r -104 -56 -43;s -104 101 -43;t 104 -56 43;u 104 101 43;p -88 22 90 Br;q 88 22 -90 Br']
  ], ['a 2 20 0;b -97 20 0;r 77 -47 -12;s 75 87 12;t -173 -47 -12;u -171 87 12;p 170 5 50;q 242 5 55',
      'a 63 12 0;b -63 12 0;r 116 -54 -68;s 169 6 76;t -116 -54 -68;u -169 6 76;p 0 101 0;q 0 -110 0',
      'a 63 4 0;b -63 4 0;r 111 -94 -76;s 161 -38 78;t -161 51 -76;u -111 108 78;p 120 97 0;q -120 -89 0']);

  add('hx', 'a CH -49 12;b CH₂ 67 12;m CH₃ -158 12;h H 97 -61 75;x Br 195 -61 82', [
    ['H⁺ が近づく', 'π電子対が H に向かい、H–Br 結合の電子対は Br へ移ります。', 'm-a a=b h-x', '', 'a:b>h h:x>x'],
    ['第2級カルボカチオン', 'H が端の炭素に付き、中央の炭素が正電荷をもちます（より安定な第2級）。Br⁻ がそこへ引き寄せられます。', 'm-a a-b b-h', 'a -49 12 0 CH⁺;h 110 74 48;x 15 -77 -92 Br⁻', 'x>a'],
    ['2-ブロモプロパン', 'Br が中央の炭素に付きます。H は H の多い端の炭素に付いた形です（マルコフニコフ則）。', 'm-a a-b b-h a$x', 'a -49 12 0 CH;x -68 -29 -87 Br']
  ], ['m -168 -39 0;a -73 30 0;b 47 30 0;h 122 -75 39;x 213 -75 39',
      'm -134 -67 0;a -55 0 0;b 75 0 0;h 130 56 34;x 112 -94 -30',
      'm -137 17 0;a -20 17 0;b 95 17 0;h 167 65 32;x -20 -91 0']);

  // 水素の付加：図3-10（H₂ の吸着と H–H 結合の切断）・図3-11（アルケンが面を向けて吸着し、表面の側から H が付く）
  // 触媒の表面は y = 110 の水平な板。アルケンの面は表面と平行（x–z 面）に置く
  var OFF = 'a 900 0;b 900 0;r 900 0;s 900 0;t 900 0;u 900 0';
  var ALK_UP = 'a -36 -110 0;b 36 -110 0;r -82 -112 -66;t 82 -112 -66;s -76 -110 58;u 76 -110 58';
  var h2 = add('h2', 'a C -36 -110;b C 36 -110;r CH₃ -82 -112 -66;t CH₃ 82 -112 -66;s H -76 -110 58;u H 76 -110 58;h H -22 -40;i H 22 -40', [
    ['水素分子が近づく', 'H₂ が触媒（Pd・Pt・Ni）の表面に近づきます。', 'h-i', OFF],
    ['吸着して H–H 結合が弱まる', 'H₂ が表面に吸着すると、金属とのやりとりで H–H 結合が弱まり、切れかけます（破線）。', 'h~i', 'h -24 96 0;i 24 96 0'],
    ['H 原子が表面に結合', 'H–H 結合が切れ、2つの H 原子がそれぞれ表面に結合します。そこへアルケンが近づきます。', 'a=b a-r a-s b-t b-u', ALK_UP + ';h -40 96 0;i 40 96 0'],
    ['アルケンが面を向けて吸着', 'アルケンは平らな面（C=C とまわりの4つの原子がのる面）を表面に向けて、寝かせた形で吸着します。', 'a=b a-r a-s b-t b-u', 'a -36 40 0;b 36 40 0;r -82 38 -66;t 82 38 -66;s -76 40 58;u 76 40 58'],
    ['H が表面の側から付く', 'H は表面の上にしかいないので、2つとも下（表面の側）から炭素に近づきます。', 'a=b a-r a-s b-t b-u a~h b~i', 'h -38 78 0;i 38 78 0'],
    ['シス付加の生成物', '2つの H が同じ側に付き、C=C は C–C に変わります。まわりの基は上に反り、生成物は表面から離れていきます。', 'a-b a-r a-s b-t b-u a-h b-i', 'a -38 -30 0;b 38 -30 0;h -46 14 0;i 46 14 0;r -86 -60 -60;t 86 -60 -60;s -80 -58 60;u 80 -58 60']
  ]);
  h2.surface = { y: 110, x: 240, z: 92, t: 26 };
  h2.tilt = [-26, 18];

  add('grignard', 'a C -45 0;o O 66 0;r CH₃ -107 -76;s H -107 76;n C₂H₅ -13 61 130;g MgI 106 91 123;h H 159 -75;w OH₂⁺ 252 -75', [
    ['カルボニル炭素を攻撃', 'C–Mg 結合の電子対（エチル基の炭素）が δ+ の炭素へ、C=O のπ電子対が酸素へ移ります。', 'a=o a-r a-s n-g', 'h 900 0;w 900 0', 'n:g>a a:o>o'],
    ['アルコキシド', '新しい C–C 結合ができました。中心の炭素は不斉炭素です。後処理の水で、O⁻ が H を受け取ります。', 'a-o a-r a-s a@n h-w', 'n -45 0 95;o 66 0 -32 O⁻;s -107 76 -32;r -107 -76 -32;g 900 0;h 153 -65;w 248 -65', 'o>h h:w>w'],
    ['2-ブタノール', '酸素に H が付いてアルコールになります。平面のカルボニル基は上下から同じように攻撃されるので、ラセミ体です。', 'a-o a-r a-s a@n o-h', 'o 66 0 -32 O;h 125 -65;w 248 -65 0 H₂O']
  ], ['a -36 31 0;o 73 31 0;r -128 -16 0;s -128 83 0;n -106 -110 62;g 5 -110 62',
      'a -39 12 0;o 76 12 0;r -139 57 -80;s -95 113 80;n -102 -84 0;h 153 -65 0;w 247 -65 0',
      'a -39 12 0;o 76 12 0;r -139 57 -80;s -95 113 80;n -102 -84 0;h 149 -28 23;w 244 60 0']);

  add('sn2', 'a C 0 0;n Br⁻ -224 0;x Cl 105 0;r H -36 -102;s CH₃ -36 51 -86;t Et -36 51 86', [
    ['真裏から攻撃', 'Br⁻ は Cl のちょうど反対側から炭素に近づきます。C–Cl 結合の電子対は Cl に移ります。', 'a-x a-r a$s a@t', '', 'n>a a:x>x'],
    ['遷移状態', '破線は、できかけの C–Br 結合と切れかけの C–Cl 結合です。残りの3つの基は1つの平面に並びます。', 'a~n a~x a-r a$s a@t', 'r 0 -102;s 0 51 -86;t 0 51 86;n -126 0 0 Brᵟ⁻;x 126 0 0 Clᵟ⁻'],
    ['立体配置の反転', 'Br が結合し Cl⁻ が離れます。H・CH₃・Et が、傘がおちょこになるように反対側へ反りました（ワルデン反転）。', 'a-n a-r a$s a@t', 'r 36 -102;s 36 51 -86;t 36 51 86;n -105 0 0 Br;x 239 0 0 Cl⁻']
  ], ['a 0 4 0;n -224 1 0;x 122 4 0;r -55 -90 0;s -106 53 -79;t -38 112 79',
      'a 0 4 0;n -144 4 0;x 144 4 0;r 0 -110 0;s -46 85 -91;t 42 109 91',
      'a 0 4 0;n -122 4 0;x 217 5 0;r 55 -90 0;s 106 53 -79;t 38 112 79']);

  add('sn1', 'a C 0 0;x X 0 0 -105;r R¹ 0 -100 34;s R² -87 50 34;t R³ 87 50 34;n O -189 -38 103;h H -240 -90 103;i H -240 15 103;w H₂O 226 92', [
    ['脱離基が離れる', 'C–X 結合の電子対が X へ移り、X が自分から離れていきます（遅い段階）。', 'a$x a-r a@s a$t n-h n-i', '', 'a:x>x'],
    ['平面のカルボカチオン', '中心の炭素は sp² で、3つの基が1つの平面に並びます。求核種は表からも裏からも近づけます。ここでは片面から水が攻撃する経路を示します。', 'a-r a-s a-t n-h n-i', 'a 0 0 0 C⁺;r 0 -100;s -87 50;t 87 50;x 234 -54 -116 X⁻;n -34 0 155;h -63 -58 169;i -81 51 166', 'n>a'],
    ['水が結合', '水の酸素が炭素と結合します。別の水分子が H⁺ を受け取ります。', 'a-r a-s a-t a@n n-h n-i', 'a 0 0 0 C;r 0 -100 -35;s -87 50 -35;t 87 50 -35;n 0 0 100 O⁺;h -40 -51 137;i -47 56 129;w -130 94 82', 'w>i n:i>n'],
    ['アルコール', '酸素から H が外れ、アルコールになります。反対の面から攻撃すれば鏡像体ができ、1 : 1（ラセミ体）になります。', 'a-r a-s a-t a@n n-h', 'n 0 0 100 O;i 900 0;w -130 94 82 H₃O⁺']
  ], ['a 0 12 0;x 119 12 0;r -55 -86 0;s -101 66 -75;t -43 114 75;n -213 -32 20;h -256 -86 44;i -256 24 -5;w 223 98 -27',
      'a 0 8 0;r 0 -97 0;s -45 65 -89;t 40 92 89;x 198 -62 38;n -130 41 15;h -185 -2 36;i -178 97 -6;w 217 95 -25',
      'a 0 8 0;r 57 -88 0;s 109 55 -77;t 45 108 77;x 212 -64 34;n -119 8 0;h -161 -50 35;i -167 67 -24;w -226 113 18',
      'a 0 8 0;r 57 -88 0;s 109 55 -77;t 45 108 77;x 212 -64 34;n -119 8 0;h -161 -50 35;w -221 96 20']);

  function aromatic(id, sub, anisole, base, baseH) {
    var ring = 'a=b b-c c=d d-e e=f f-a';
    var steps = [
      ['求電子種への攻撃', '環のπ電子対が求電子種へ向かいます。' + (sub === 'Br' ? 'FeBr₃ で分極した臭素を Br⁺ として示しています（FeBr₃ は Br⁻ を受け取って FeBr₄⁻ になります）。' : 'ニトロニウムイオン NO₂⁺ が求電子種です。'), ring + ' a-h', '', 'a:b>n'],
      ['陽イオン中間体', 'H と ' + sub + ' が同じ炭素に付き、芳香族性が失われます。正電荷は環の3つの炭素に分散します（共鳴構造の1つを表示）。', 'a-b b-c c=d d-e e=f f-a a-h a@n', 'b 70 -40 0 C⁺;a 0 -80 18;n 19 -112 78 ' + sub + ';h -28 -124 -45', 'w>h a:h>a:b'],
      ['芳香族性が戻る', 'H⁺ が抜けると、π結合が戻って環がつながり直します。付加ではなく置換が起こります。' + (sub === 'Br' ? '抜けた H⁺ は HBr になり、FeBr₃ は元に戻ります（触媒）。' : '') + (anisole ? '図はパラ位での置換です。' : ''), ring + ' a-n', 'a 0 -80;b 70 -40 0 C;n 0 -161;h 900 0;w -184 -73 0 ' + baseH]
    ].map(function (s) { s[2] += anisole ? ' d-m m-k' : ''; return s; });
    var poses = anisole ? null : ['n 99 -114 49;h -44 -127 0;w -192 87 -18', 'n 42 -142 60;h -52 -140 -50;w -174 73 -16', 'n 0 -144 0;w 161 69 0'];
    var r = add(id, 'a C 0 -80;b C 70 -40;c C 70 40;d C 0 80;e C -70 40;f C -70 -40;n ' + sub + '⁺ 106 -105 117;h H -24 -136;w ' + base + ' -184 -73' + (anisole ? ';m O 0 140;k CH₃ 64 170' : ''), steps, poses);
    if (anisole) r.view.forEach(function (f) { for (var k in f.atoms) { var a = f.atoms[k]; if (a.x < 800) { a.x = -a.x; a.y = -a.y * 0.87; } } });
  }
  aromatic('brom', 'Br', false, 'FeBr₄⁻', 'HBr');
  aromatic('nitr', 'NO₂', false, 'HSO₄⁻', 'H₂SO₄');
  aromatic('anisole', 'NO₂', true, 'HSO₄⁻', 'H₂SO₄');

  /* ---------------- drawing ---------------- */
  function mix(a, b, t) { return a + (b - a) * t; }
  function clamp(v, a, b) { return Math.min(b, Math.max(a, v)); }
  function units(link) { return link.split(/([=~#@$-])/); }
  function style(label) {   // [light, mid, dark, radius, ink]
    if (label === '•') return ['#FFF0BD', '#F4B860', '#A86A2A', 6, '#000'];
    if (/^(Fe|HSO|H₂SO|HBr$)/.test(label)) return ['#E0D6F7', '#7E68B5', '#3E2E66', 19, '#FFFFFF'];
    if (/^H(?![₂₃]O)/.test(label)) return ['#FFFFFF', '#D5DCE3', '#7D8995', 14, '#0B1015'];
    if (/^Br/.test(label)) return ['#FFE2B5', '#D9933E', '#7A4A16', 21, '#FFFFFF'];
    if (/^(Cl|F)/.test(label)) return ['#D2FBE3', '#4FB385', '#1E5A40', 21, '#FFFFFF'];
    if (/^X/.test(label)) return ['#D2FBE3', '#4FB385', '#1E5A40', 21, '#FFFFFF'];
    if (/^(O|H[₂₃]O)/.test(label)) return ['#FFC9BE', '#D85A4C', '#7A2722', 19, '#FFFFFF'];
    if (/^N/.test(label)) return ['#C9EBFF', '#3D8FC6', '#174463', 19, '#FFFFFF'];
    if (/^C/.test(label)) return ['#C8D3DD', '#5F6E7C', '#27313B', 19, '#FFFFFF'];
    return ['#E0D6F7', '#7E68B5', '#3E2E66', 19, '#FFFFFF'];
  }

  function Mech(fig) {
    var name = fig.getAttribute('data-mech'), item = R[name];
    if (!item) return;
    var stage = fig.querySelector('.mech-stage'), ctrl = fig.querySelector('.mech-controls');
    var cv = document.createElement('canvas'); cv.tabIndex = 0; cv.setAttribute('role', 'img');
    cv.setAttribute('aria-label', (fig.querySelector('.mech-title') || {}).textContent + 'の反応機構の模型。ドラッグや矢印キーで回せます。');
    stage.appendChild(cv);
    var ctx = cv.getContext('2d');
    var home = function () { return item.tilt ? new DOMMatrix().rotateAxisAngle(1, 0, 0, item.tilt[0]).multiply(new DOMMatrix().rotateAxisAngle(0, 1, 0, item.tilt[1])) : new DOMMatrix(); };
    var st = { time: 0, playing: false, clock: null, raf: 0, three: true, rot: home(), zoom: 1, arrows: true, wedges: true };
    var N = item.frames.length;

    // ---- controls
    function el(tag, attrs, parent, text) { var e = document.createElement(tag); for (var k in attrs) e.setAttribute(k, attrs[k]); if (text != null) e.textContent = text; if (parent) parent.appendChild(e); return e; }
    var bar1 = el('div', { class: 'mech-row' }, ctrl);
    var bPrev = el('button', { type: 'button', class: 'mech-btn' }, bar1, '‹ 前へ');
    var bPlay = el('button', { type: 'button', class: 'mech-btn mech-play' }, bar1, '▶ 再生');
    var bNext = el('button', { type: 'button', class: 'mech-btn' }, bar1, '次へ ›');
    var bReset = el('button', { type: 'button', class: 'mech-btn' }, bar1, '最初から');
    var spLab = el('label', { class: 'mech-opt' }, bar1, '速さ ');
    var sp = el('select', {}, spLab);
    [['0.5', 'ゆっくり'], ['1', 'ふつう'], ['1.6', 'はやい']].forEach(function (o) { var op = el('option', { value: o[0] }, sp, o[1]); if (o[0] === '1') op.selected = true; });
    var seek = el('input', { type: 'range', min: 0, max: N - 1, step: '0.01', value: 0, class: 'mech-seek', 'aria-label': '反応の進み具合' }, ctrl);
    var stepsBox = el('div', { class: 'mech-steps', role: 'group', 'aria-label': '反応の段階' }, ctrl);
    var stepBtns = item.frames.map(function (f, i) {
      var b = el('button', { type: 'button', class: 'mech-step' }, stepsBox, (i + 1) + '. ' + f.title);
      b.onclick = function () { jump(i); }; return b;
    });
    var exp = el('div', { class: 'mech-explain', 'aria-live': 'polite' }, ctrl);
    var expT = el('p', { class: 'mech-explain-title' }, exp), expD = el('p', { class: 'mech-explain-text' }, exp);
    var bar2 = el('div', { class: 'mech-row mech-row-sub' }, ctrl);
    function check(label, on, fn) { var l = el('label', { class: 'mech-opt' }, bar2); var i = el('input', { type: 'checkbox' }, l); i.checked = on; l.appendChild(document.createTextNode(' ' + label)); i.onchange = function () { fn(i.checked); draw(); }; return l; }
    check('電子の矢印', true, function (v) { st.arrows = v; });
    var wedgeOpt = check('くさび（手前・奥）', true, function (v) { st.wedges = v; });
    var b3 = el('button', { type: 'button', class: 'mech-btn', 'aria-pressed': 'true' }, bar2, '3D');
    var b2 = el('button', { type: 'button', class: 'mech-btn', 'aria-pressed': 'false' }, bar2, '平面');
    var bFlip = el('button', { type: 'button', class: 'mech-btn' }, bar2, '裏から見る');
    var bHome = el('button', { type: 'button', class: 'mech-btn' }, bar2, '向きを戻す');
    el('p', { class: 'mech-hint' }, ctrl, '模型はドラッグ（または矢印キー）で回せます。桃色の曲がった矢印は、電子対の動きです。');

    function setMode(three) { st.three = three; b3.setAttribute('aria-pressed', String(three)); b2.setAttribute('aria-pressed', String(!three)); bFlip.disabled = bHome.disabled = !three; wedgeOpt.style.display = three ? '' : 'none'; draw(); }
    b3.onclick = function () { setMode(true); }; b2.onclick = function () { setMode(false); };
    bFlip.onclick = function () { turn(0, 1, 0, Math.PI); draw(); };
    bHome.onclick = function () { st.rot = home(); draw(); };
    bPrev.onclick = function () { jump(Math.ceil(st.time) - 1); };
    bNext.onclick = function () { jump(Math.floor(st.time) + 1); };
    bReset.onclick = function () { jump(0); };
    seek.oninput = function () { stop(); st.time = +seek.value; draw(); };
    bPlay.onclick = function () {
      if (st.playing) { stop(); return; }
      if (st.time >= N - 1) st.time = 0;
      st.playing = true; bPlay.textContent = 'Ⅱ 一時停止'; st.clock = null; st.raf = requestAnimationFrame(tick);
    };
    function stop() { st.playing = false; cancelAnimationFrame(st.raf); bPlay.textContent = '▶ 再生'; }
    function jump(i) { stop(); st.time = clamp(i, 0, N - 1); draw(); }
    function tick(now) {
      if (st.clock !== null) st.time = Math.min(N - 1, st.time + Math.min(60, now - st.clock) * (+sp.value) / 2650);
      st.clock = now;
      if (st.time >= N - 1) stop();
      draw();
      if (st.playing) st.raf = requestAnimationFrame(tick);
    }

    // ---- rotation
    function turn(x, y, z, rad) { st.rot = new DOMMatrix().rotateAxisAngle(x, y, z, rad * 180 / Math.PI).multiply(st.rot); }
    var drag = null;
    cv.addEventListener('pointerdown', function (e) { if (!st.three) return; drag = { id: e.pointerId, x: e.clientX, y: e.clientY }; cv.setPointerCapture(e.pointerId); cv.classList.add('dragging'); });
    cv.addEventListener('pointermove', function (e) {
      if (!drag || drag.id !== e.pointerId) return;
      var dx = e.clientX - drag.x, dy = e.clientY - drag.y, d = Math.hypot(dx, dy); if (!d) return;
      drag.x = e.clientX; drag.y = e.clientY; turn(-dy, dx, 0, d / 140); draw();
    });
    function end() { drag = null; cv.classList.remove('dragging'); }
    cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
    cv.addEventListener('keydown', function (e) {
      var k = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
      if (!k || !st.three) return; e.preventDefault(); turn(-k[1], k[0], 0, 0.16); draw();
    });

    function project(p) {
      if (st.three) {
        var m = st.rot, s = st.zoom;
        return { x: (m.m11 * p.x + m.m21 * p.y + m.m31 * p.z) * s, y: (m.m12 * p.x + m.m22 * p.y + m.m32 * p.z) * s, z: m.m13 * p.x + m.m23 * p.y + m.m33 * p.z };
      }
      var yaw = 0.25, pitch = 0.16, c = Math.cos(yaw), s2 = Math.sin(yaw), cp = Math.cos(pitch), sp2 = Math.sin(pitch);
      var depth = -s2 * p.x + c * p.z;
      return { x: c * p.x + s2 * p.z, y: cp * p.y - sp2 * depth, z: sp2 * p.y + cp * depth };
    }
    function depthF(z) { return clamp(0.5 + z / 270, 0, 1); }
    function radius(a) { var b = Math.max(style(a.label)[3], a.label.length > 2 ? 22 : 0); return st.three ? b * mix(0.87, 1.14, depthF(a.z)) : b; }
    function points(fa, fb, t) {
      var out = {};
      for (var id in fa.atoms) {
        var from = fa.atoms[id], to = fb.atoms[id], A = from.x < 800, B = to.x < 800;
        var op = mix(+A, +B, t); if (op <= 0) continue;
        var s = A ? from : to, e = B ? to : from;
        var q = project({ x: mix(s.x, e.x, t), y: mix(s.y, e.y, t), z: mix(s.z, e.z, t) });
        q.opacity = op; q.label = (t < 0.5 ? from : to).label; out[id] = q;
      }
      return out;
    }
    function line(a, b) { ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }

    function bond(a, b, type, alpha, center) {
      var dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy); if (len < 2 || alpha <= 0) return;
      var ux = dx / len, uy = dy / len, nx = -uy, ny = ux;
      var ra = radius(a) * 0.9, rb = radius(b) * 0.9;
      if (len < ra + rb + 2) return;
      var p = { x: a.x + ux * ra, y: a.y + uy * ra }, q = { x: b.x - ux * rb, y: b.y - uy * rb };
      ctx.save(); ctx.globalAlpha = alpha * Math.min(a.opacity, b.opacity);
      var depth = st.three ? depthF((a.z + b.z) / 2) : 1;
      var col = 'rgb(' + Math.round(mix(110, 205, depth)) + ',' + Math.round(mix(124, 216, depth)) + ',' + Math.round(mix(138, 226, depth)) + ')';
      ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineCap = 'round';
      // wedge: front (solid) or back (hashed), measured from the stereocenter
      var kind = null;
      if (type === '@' || type === '$') kind = type;
      if (st.three) {
        kind = null;
        if (center && st.wedges) {
          var tip = center === a ? b : a, tilt = (tip.z - center.z) / Math.hypot(len / st.zoom, tip.z - center.z);
          if (Math.abs(tilt) > 0.24) kind = tilt > 0 ? '@' : '$';
          if (kind && center === b) { var tmp = p; p = q; q = tmp; nx = -nx; ny = -ny; }
        }
      }
      if (kind === '@') {
        var w = 9;
        ctx.fillStyle = st.three ? '#BDEFD6' : col;
        ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x + nx * w, q.y + ny * w); ctx.lineTo(q.x - nx * w, q.y - ny * w); ctx.closePath(); ctx.fill();
      } else if (kind === '$') {
        ctx.strokeStyle = st.three ? '#C6CBF2' : col; ctx.lineWidth = 2.2;
        for (var i = 1; i <= 7; i++) { var f = i / 7, hw = 9 * f, cx = mix(p.x, q.x, f), cy = mix(p.y, q.y, f); line({ x: cx - nx * hw, y: cy - ny * hw }, { x: cx + nx * hw, y: cy + ny * hw }); }
      } else {
        ctx.lineWidth = st.three ? mix(4, 6.4, depth) : 2.8;
        if (type === '~') ctx.setLineDash([6, 7]);
        var offs = type === '=' ? [-4.6, 4.6] : type === '#' ? [-8, 0, 8] : [0];
        offs.forEach(function (o) { line({ x: p.x + nx * o, y: p.y + ny * o }, { x: q.x + nx * o, y: q.y + ny * o }); });
      }
      ctx.restore();
    }
    function atom(a) {
      var s = style(a.label), r = radius(a);
      ctx.save(); ctx.globalAlpha = a.opacity; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      if (st.three || a.label === '•') {
        var g = ctx.createRadialGradient(a.x - r * 0.31, a.y - r * 0.39, 0, a.x, a.y, r);
        g.addColorStop(0, s[0]); g.addColorStop(0.64, s[1]); g.addColorStop(1, s[2]);
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(a.x, a.y, r, 0, Math.PI * 2); ctx.fill();
        if (st.three) { ctx.fillStyle = 'rgba(5,8,11,' + (0.45 * (1 - depthF(a.z))).toFixed(3) + ')'; ctx.beginPath(); ctx.arc(a.x, a.y, r, 0, Math.PI * 2); ctx.fill(); }
        ctx.fillStyle = s[4];
      } else {
        ctx.font = 'bold 17px "Zen Kaku Gothic New", system-ui, sans-serif';
        var w = ctx.measureText(a.label).width + 10;
        ctx.fillStyle = '#05080B'; ctx.fillRect(a.x - w / 2, a.y - 12, w, 24);
        ctx.fillStyle = /^H(?![₂₃]O)/.test(a.label) ? '#E8ECF0' : s[0];
      }
      if (a.label !== '•') {
        ctx.font = 'bold ' + Math.round((a.label.length > 3 ? 14 : 17) * (st.three ? st.zoom : 1)) + 'px "Zen Kaku Gothic New", system-ui, sans-serif';
        if (st.three && s[4] === '#FFFFFF') { ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(5,8,11,0.75)'; ctx.strokeText(a.label, a.x, a.y, 2 * r - 3); }
        ctx.fillText(a.label, a.x, a.y, 2 * r - 3);
      }
      ctx.restore();
    }
    function arrow(path, atoms, progress) {
      var ends = path.split('>');
      function loc(ref) { var ids = ref.split(':'), a = atoms[ids[0]], b = atoms[ids[1]]; if (!a) return null; return b ? { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, r: 3 } : { x: a.x, y: a.y, r: radius(a) + 2 }; }
      var A = loc(ends[0]), B = loc(ends[1]); if (!A || !B) return;
      var dx = B.x - A.x, dy = B.y - A.y, len = Math.hypot(dx, dy); if (len < A.r + B.r + 3) return;
      var ex = dx / len, ey = dy / len, p = { x: A.x + A.r * ex, y: A.y + A.r * ey }, q = { x: B.x - B.r * ex, y: B.y - B.r * ey };
      var lift = Math.min(39, 12 + len * 0.21), c = { x: (p.x + q.x) / 2 + lift * ey, y: (p.y + q.y) / 2 - lift * ex };
      ctx.save(); ctx.strokeStyle = ctx.fillStyle = '#F08AB0'; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.quadraticCurveTo(c.x, c.y, q.x, q.y); ctx.stroke();
      var dir = Math.atan2(q.y - c.y, q.x - c.x);
      ctx.beginPath(); ctx.moveTo(q.x, q.y); [-0.55, 0.55].forEach(function (k) { ctx.lineTo(q.x - 11 * Math.cos(dir + k), q.y - 11 * Math.sin(dir + k)); }); ctx.closePath(); ctx.fill();
      if (progress > 0) {   // the electron pair travelling along the arrow
        var t = Math.min(1, progress), u = 1 - t, x = u * u * p.x + 2 * u * t * c.x + t * t * q.x, y = u * u * p.y + 2 * u * t * c.y + t * t * q.y;
        var a2 = Math.atan2(2 * u * (c.y - p.y) + 2 * t * (q.y - c.y), 2 * u * (c.x - p.x) + 2 * t * (q.x - c.x));
        ctx.fillStyle = '#FFF0D6';
        [-3.4, 3.4].forEach(function (o) { ctx.beginPath(); ctx.arc(x - Math.sin(a2) * o, y + Math.cos(a2) * o, 3, 0, Math.PI * 2); ctx.fill(); });
      }
      ctx.restore();
    }
    var centers = (function () {
      var set = {};
      item.view.forEach(function (f) { var c = {}; f.links.forEach(function (l) { var u = units(l); c[u[0]] = (c[u[0]] || 0) + 1; c[u[2]] = (c[u[2]] || 0) + 1; }); for (var k in c) if (c[k] >= 4) set[k] = 1; });
      return set;
    })();

    var shown = -1;
    function draw() {
      var frames = st.three ? item.view : item.frames;
      var idx = Math.min(Math.floor(st.time), N - 1), phase = st.time - idx;
      var fa = frames[idx], fb = frames[idx + 1] || fa;
      var u = clamp((phase - 0.42) / 0.58, 0, 1), t = u * u * (3 - 2 * u);
      var box = cv.getBoundingClientRect(), dpr = Math.min(window.devicePixelRatio || 1, 2);
      var w = Math.round(box.width * dpr), h = Math.round(box.height * dpr);
      if (!w || !h) return;
      if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
      var sc = Math.min(w / 630, h / 350);
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, w, h);
      ctx.setTransform(sc, 0, 0, sc, w / 2, h / 2);
      var at = points(fa, fb, t);
      var slabAfter = null;
      if (item.surface) {
        var S = item.surface, X = S.x, Y = S.y, Z = st.three ? S.z : 0.5, T = S.t;   // 平面では横から見た板
        var faces = [
          { c: [[-X, Y, -Z], [X, Y, -Z], [X, Y, Z], [-X, Y, Z]], n: [0, -1, 0], fill: '#1C2C42', top: true },
          { c: [[-X, Y + T, -Z], [X, Y + T, -Z], [X, Y + T, Z], [-X, Y + T, Z]], n: [0, 1, 0], fill: '#0E1724' },
          { c: [[-X, Y, Z], [X, Y, Z], [X, Y + T, Z], [-X, Y + T, Z]], n: [0, 0, 1], fill: '#132136' },
          { c: [[-X, Y, -Z], [X, Y, -Z], [X, Y + T, -Z], [-X, Y + T, -Z]], n: [0, 0, -1], fill: '#132136' },
          { c: [[X, Y, -Z], [X, Y, Z], [X, Y + T, Z], [X, Y + T, -Z]], n: [1, 0, 0], fill: '#16263B' },
          { c: [[-X, Y, -Z], [-X, Y, Z], [-X, Y + T, Z], [-X, Y + T, -Z]], n: [-1, 0, 0], fill: '#16263B' }
        ];
        var topVisible = false, vis = [];
        faces.forEach(function (f) {
          var cx = 0, cy = 0, cz = 0; f.c.forEach(function (p) { cx += p[0] / 4; cy += p[1] / 4; cz += p[2] / 4; });
          var p0 = project({ x: cx, y: cy, z: cz }), p1 = project({ x: cx + f.n[0] * 10, y: cy + f.n[1] * 10, z: cz + f.n[2] * 10 });
          if (!st.three) { if (f.n[2] === 1) { vis.push(f); topVisible = true; } return; }
          if (p1.z - p0.z > 0.05) { vis.push(f); if (f.top) topVisible = true; }
        });
        var drawSlab = function () {
          vis.forEach(function (f) {
            var pts = f.c.map(function (p) { return project({ x: p[0], y: p[1], z: p[2] }); });
            ctx.beginPath(); pts.forEach(function (p, i) { if (i) ctx.lineTo(p.x, p.y); else ctx.moveTo(p.x, p.y); }); ctx.closePath();
            ctx.fillStyle = f.fill; ctx.fill(); ctx.strokeStyle = '#3F6688'; ctx.lineWidth = 1.6; ctx.stroke();
            if (f.top) {   // faint grid so the top reads as a flat plane
              ctx.save(); ctx.strokeStyle = 'rgba(110,160,205,0.22)'; ctx.lineWidth = 1;
              for (var gx = -X + 50; gx < X; gx += 50) line(project({ x: gx, y: Y, z: -Z }), project({ x: gx, y: Y, z: Z }));
              for (var gz = -Z + 52; gz < Z; gz += 52) line(project({ x: -X, y: Y, z: gz }), project({ x: X, y: Y, z: gz }));
              ctx.restore();
            }
          });
          var lp = st.three ? project({ x: X - 120, y: Y, z: Z - 22 }) : project({ x: 0, y: Y + T + 24, z: 0 });
          ctx.save(); ctx.fillStyle = '#A3B1C8'; ctx.font = '15px "Zen Kaku Gothic New", system-ui, sans-serif'; ctx.textAlign = 'center';
          ctx.fillText('触媒（Pd, Pt, Ni）の表面', lp.x, lp.y); ctx.restore();
        };
        if (topVisible) drawSlab(); else slabAfter = drawSlab;
      }
      var cmds = [];
      var all = {}; fa.links.concat(fb.links).forEach(function (l) { all[l] = 1; });
      Object.keys(all).forEach(function (link) {
        var p = units(link), A = at[p[0]], B = at[p[2]]; if (!A || !B) return;
        var alpha = mix(+(fa.links.indexOf(link) >= 0), +(fb.links.indexOf(link) >= 0), t);
        var center = null;
        if (p[1] === '@' || p[1] === '$') center = A;
        else if (p[1] === '-' && !!centers[p[0]] !== !!centers[p[2]]) center = centers[p[0]] ? A : B;
        cmds.push({ z: (A.z + B.z) / 2 - 0.01, f: function () { bond(A, B, p[1], alpha, center); } });
      });
      Object.keys(at).forEach(function (k) { var a = at[k]; cmds.push({ z: st.three ? a.z : 1e9, f: function () { atom(a); } }); });
      cmds.sort(function (x, y) { return x.z - y.z; }).forEach(function (c) { c.f(); });
      if (slabAfter) slabAfter();
      if (st.arrows && t < 0.74) { ctx.globalAlpha = 1 - t / 0.74; fa.arrows.forEach(function (a) { arrow(a, at, phase / 0.42); }); ctx.globalAlpha = 1; }
      seek.value = st.time;
      bPrev.disabled = st.time <= 0; bNext.disabled = st.time >= N - 1;
      if (shown !== idx) {
        shown = idx; expT.textContent = '段階 ' + (idx + 1) + ' / ' + N + '　' + item.frames[idx].title; expD.textContent = item.frames[idx].desc;
        seek.setAttribute('aria-valuetext', item.frames[idx].title);
        stepBtns.forEach(function (b, i) { b.setAttribute('aria-current', String(i === idx)); });
      }
    }
    if (window.ResizeObserver) new ResizeObserver(draw).observe(cv); else window.addEventListener('resize', draw);
    draw();
  }

  function mount() {
    var figs = document.querySelectorAll('figure.mech[data-mech]');
    for (var i = 0; i < figs.length; i++) {
      if (figs[i].dataset.ready) continue; figs[i].dataset.ready = '1';
      try { Mech(figs[i]); } catch (e) { figs[i].querySelector('.mech-stage').textContent = '反応機構の模型を表示できませんでした。'; if (window.console) console.error(e); }
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount); else mount();
})();
