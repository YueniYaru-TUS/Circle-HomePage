// 実績ページの本文を _content/achievements.json から生成する。
// 使い方: npm run build:achievements（--check で生成結果との差分だけを確認する）
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { imageSizeFromFile } from 'image-size/fromFile';
import { applyPageMetadata, html } from './site-seo.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const file = 'achievements.html';
const start = '<!-- 実績 自動生成開始 -->';
const end = '<!-- 実績 自動生成終了 -->';
const check = process.argv.includes('--check');
const data = JSON.parse(await readFile(join(root, '_content/achievements.json'), 'utf8'));
const published = list => (list ?? []).filter(item => item.publish !== false);
const pad = number => String(number).padStart(2, '0');
// 見出しの「|」は改行してよい位置。表示では <wbr> に置き換え、それ以外の位置では折り返さない。
const heading = text => html(text).replaceAll('|', '<wbr>');
const plain = text => text.replaceAll('|', '');

// 画像の実寸を読み取り、レイアウトのずれを防ぐ。存在しない画像はビルドを止める。
async function size(src) {
  try {
    const { width, height } = await imageSizeFromFile(join(root, src));
    return { width, height };
  } catch {
    throw new Error(`画像が見つかりません: ${src}`);
  }
}

function value(item) {
  return `${html(item.value)}${item.unit ? `<small>${html(item.unit)}</small>` : ''}`;
}

function highlights() {
  return data.highlights.map(item => `      <li class="achv-stat" data-detail-reveal>
        <p class="achv-stat-value">${value(item)}</p>
        <p class="achv-stat-label">${html(item.label)}</p>${item.note ? `\n        <p class="achv-stat-note">${html(item.note)}</p>` : ''}
      </li>`).join('\n');
}

async function picture(image, { group, index, className = '', sizes = '(max-width: 999px) 100vw, 58vw', eager = false }) {
  const { width, height } = await size(image.src);
  return `<a class="achv-shot ${className}" href="${html(image.src)}" data-lightbox="${group}" data-lightbox-index="${index}" data-caption="${html(image.caption ?? '')}"><img src="${html(image.src)}" alt="${html(image.alt)}" width="${width}" height="${height}" sizes="${sizes}"${eager ? '' : ' loading="lazy"'} decoding="async"></a>`;
}

async function systemMedia(project) {
  const [main, ...rest] = project.images;
  const thumbs = await Promise.all(rest.map((image, index) => picture(image, { group: project.id, index: index + 1, className: 'achv-thumb', sizes: '(max-width: 699px) 50vw, 28vw' })));
  return `<figure class="achv-media">
        <div class="achv-browser"><span class="achv-browser-bar" aria-hidden="true"><i></i><i></i><i></i></span>${await picture(main, { group: project.id, index: 0 })}</div>
        <figcaption>${html(main.caption)}</figcaption>
        <div class="achv-thumbs">${thumbs.join('')}</div>
      </figure>`;
}

async function deviceMedia(project) {
  const desktop = project.images.find(image => image.device === 'desktop');
  const mobile = project.images.find(image => image.device === 'mobile');
  return `<figure class="achv-media achv-devices">
        <div class="achv-browser">${'<span class="achv-browser-bar" aria-hidden="true"><i></i><i></i><i></i></span>'}${await picture(desktop, { group: project.id, index: 0 })}</div>
        <div class="achv-phone">${await picture(mobile, { group: project.id, index: 1, sizes: '(max-width: 699px) 34vw, 14vw' })}</div>
        <figcaption>${html(desktop.caption)}／${html(mobile.caption)}</figcaption>
      </figure>`;
}

// 単一系列の折れ線。最大値の点だけに直接ラベルを付け、ほかの点はホバー・フォーカスで値を表示する。
function lineChart(id, chart) {
  const W = 640, H = 316, L = 52, R = 20, T = 44, B = 52;
  const xs = chart.points.map(point => point[0]);
  const xMin = Math.min(...xs), xMax = Math.max(...xs);
  const yMax = Math.ceil(Math.max(...chart.points.map(point => point[1])) / 5) * 5;
  const x = v => L + (v - xMin) / (xMax - xMin) * (W - L - R);
  const y = v => T + (1 - v / yMax) * (H - T - B);
  const grid = [];
  for (let v = 0; v <= yMax; v += 5) grid.push(`<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}"/><text x="${L - 10}" y="${y(v) + 4}" text-anchor="end">${v}</text>`);
  const ticks = xs.map(v => `<text x="${x(v)}" y="${H - B + 22}" text-anchor="middle">${v}</text>`).join('');
  const path = chart.points.map(([a, b], index) => `${index ? 'L' : 'M'}${x(a).toFixed(1)},${y(b).toFixed(1)}`).join(' ');
  const best = chart.points.find(point => point[0] === chart.highlight);
  const points = chart.points.map(([a, b]) => {
    const isBest = a === chart.highlight;
    return `<g class="achv-point${isBest ? ' is-best' : ''}" tabindex="0" role="img" aria-label="${a}%：${b.toFixed(1)}百万円"><circle class="achv-hit" cx="${x(a)}" cy="${y(b)}" r="16"/><circle class="achv-dot" cx="${x(a)}" cy="${y(b)}" r="${isBest ? 6 : 4}"/>${isBest ? '' : `<text class="achv-tip" x="${x(a)}" y="${y(b) - 14}" text-anchor="middle">${b.toFixed(1)}</text>`}</g>`;
  }).join('');
  return `<figure class="achv-chart" aria-labelledby="${id}-title">
          <figcaption><p class="achv-chart-title" id="${id}-title">${html(chart.title)}</p><p>${html(chart.description)}</p></figcaption>
          <svg viewBox="0 0 ${W} ${H}" role="group" aria-label="${html(chart.title)}">
            <g class="achv-grid">${grid.join('')}</g>
            <g class="achv-axis">${ticks}<text x="${(L + W - R) / 2}" y="${H - 8}" text-anchor="middle">${html(chart.xLabel)}</text><text x="${L - 40}" y="${T - 22}">${html(chart.yLabel)}</text></g>
            <line class="achv-marker" x1="${x(best[0])}" x2="${x(best[0])}" y1="${y(best[1])}" y2="${H - B}"/>
            <path class="achv-line" d="${path}"/>
            ${points}
            <text class="achv-callout" x="${x(best[0]) + 12}" y="${y(best[1]) - 10}">最大 ${best[1].toFixed(1)}百万円（上位${best[0]}%）</text>
          </svg>
          ${table(['支援対象の割合', '推定純便益（百万円）'], chart.points.map(([a, b]) => [`${a}%`, b.toFixed(1)]))}
          <p class="achv-chart-source">${html(chart.source)}</p>
        </figure>`;
}

// 横棒グラフ。採用モデルだけをブランド色にし、ほかは中立色にする。
function barChart(id, chart) {
  const W = 640, rowH = 44, L = 190, R = 72, T = 8;
  const H = T + chart.bars.length * rowH + 28;
  const x = v => L + v * (W - L - R);
  const grid = [0, .25, .5, .75, 1].map(v => `<line x1="${x(v)}" x2="${x(v)}" y1="${T}" y2="${H - 28}"/><text x="${x(v)}" y="${H - 8}" text-anchor="middle">${v.toFixed(2)}</text>`).join('');
  const bars = chart.bars.map(([name, v], index) => {
    const top = T + index * rowH + 10;
    return `<g class="achv-bar${name === chart.highlight ? ' is-best' : ''}"><text class="achv-bar-name" x="${L - 12}" y="${top + 16}" text-anchor="end">${html(name)}</text><path d="M${L},${top} H${x(v) - 4} a4,4 0 0 1 4,4 V${top + 20} a4,4 0 0 1 -4,4 H${L} Z"/><text class="achv-bar-value" x="${x(v) + 8}" y="${top + 16}">${v.toFixed(4)}</text></g>`;
  }).join('');
  return `<figure class="achv-chart" aria-labelledby="${id}-title">
          <figcaption><p class="achv-chart-title" id="${id}-title">${html(chart.title)}</p><p>${html(chart.description)}</p></figcaption>
          <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${html(chart.bars.map(([name, v]) => `${name} ${v}`).join('、'))}">
            <g class="achv-grid achv-grid-v">${grid}</g>
            ${bars}
          </svg>
          <p class="achv-chart-source">${html(chart.source)}</p>
        </figure>`;
}

function table(head, rows) {
  return `<details class="achv-table"><summary>数値を表で見る</summary><table><thead><tr>${head.map(cell => `<th scope="col">${html(cell)}</th>`).join('')}</tr></thead><tbody>${rows.map(row => `<tr>${row.map(cell => `<td>${html(cell)}</td>`).join('')}</tr>`).join('')}</tbody></table></details>`;
}

function analyticsMedia(project) {
  const metrics = project.metrics.map(metric => `<li><p>${value(metric)}</p><span>${html(metric.label)}</span></li>`).join('');
  const [main] = project.charts;
  return `<div class="achv-media achv-analytics">
        <ul class="achv-metrics" aria-label="主な数値">${metrics}</ul>
        ${lineChart(`chart-${main}`, data.charts[main])}
      </div>`;
}

async function project(item, index) {
  const media = item.charts ? analyticsMedia(item)
    : item.images.some(image => image.device) ? await deviceMedia(item)
    : await systemMedia(item);
  const extraCharts = (item.charts ?? []).slice(1).map(name => barChart(`chart-${name}`, data.charts[name])).join('\n');
  const award = item.award ? `<div class="achv-award"><p class="achv-award-rank">${html(item.award.rank)}</p><div><p>${html(item.award.contest)}</p><p>${item.award.titles.map(html).join('<span aria-hidden="true">／</span>')}</p></div></div>` : '';
  const links = published(item.links).map(link => `<a class="detail-inline-link" href="${html(link.url)}" target="_blank" rel="noopener">${html(link.label)}<span aria-hidden="true">↗</span></a>`).join('');
  return `  <article class="achv-project${index % 2 ? ' is-reverse' : ''}" id="project-${html(item.id)}" aria-labelledby="project-${html(item.id)}-title">
    <div class="achv-project-head">
      <p class="achv-project-meta" data-detail-reveal><span class="achv-project-number">${pad(index + 1)}</span><span class="achv-kind">${html(item.kind)}</span>${html(item.category)}</p>
      <h3 id="project-${html(item.id)}-title" data-detail-reveal>${heading(item.title)}</h3>
      ${award}
    </div>
    <div class="achv-project-copy">
      <p class="achv-project-lead">${html(item.lead)}</p>
      <p class="achv-project-summary">${html(item.summary)}</p>
      <ul class="achv-features" aria-label="主な機能・取り組み">${item.features.map(feature => `<li>${html(feature)}</li>`).join('')}</ul>
      <details class="achv-more">
        <summary>詳しく見る</summary>
        <div class="achv-more-body">${item.challenge ? `<p><strong>背景にある課題</strong>${html(item.challenge)}</p>` : ''}${item.context ? `<p><strong>取り組みの位置づけ</strong>${html(item.context)}</p>` : ''}${extraCharts}</div>
      </details>${item.note ? `\n      <p class="achv-project-note">※ ${html(item.note)}</p>` : ''}${links ? `\n      <div class="achv-links">${links}</div>` : ''}
    </div>
    ${media}
  </article>`;
}

// 修了証・資格のカード。画像（thumb と image）がある項目だけ画像付きで表示し、ない項目は文字で表示する。
async function credentials() {
  const block = data.credentials;
  const items = published(block.items);
  let imageIndex = 0;
  const cards = await Promise.all(items.map(async item => {
    const date = item.date ? `<p class="achv-cert-date"><time datetime="${html(item.date)}">${html(item.date.replace('-', '.'))}</time> 修了</p>` : '';
    const copy = `<div class="achv-cert-copy">
          <div class="achv-cert-top"><p class="achv-cert-field">${html(item.field)}</p>${date}</div>
          <h3>${html(item.title)}${item.badge ? ` <span class="achv-cert-badge">${html(item.badge)}</span>` : ''}</h3>
          <p>${html(item.description)}</p>
          <p class="achv-cert-issuer">${html(item.issuer)}</p>
        </div>`;
    if (!item.thumb || !item.image) return `      <li class="achv-cert achv-cert--text" data-detail-reveal>
        ${copy}
      </li>`;
    const { width, height } = await size(item.thumb);
    await size(item.image);
    const index = imageIndex++;
    return `      <li class="achv-cert" data-detail-reveal>
        <a class="achv-cert-image" href="${html(item.image)}" data-lightbox="certificates" data-lightbox-index="${index}" data-caption="${html(item.caption ?? item.title)}"><img src="${html(item.thumb)}" alt="${html(item.alt ?? `${item.title} の証明書`)}" width="${width}" height="${height}" loading="lazy" decoding="async"><span class="achv-zoom" aria-hidden="true">＋</span></a>
        ${copy}
      </li>`;
  }));
  return { cards: cards.join('\n'), count: cards.length };
}

function experiences() {
  return published(data.experiences).map(item => `      <li class="achv-exp" data-detail-reveal>
        <p class="achv-exp-kind">${html(item.kind)}</p>
        <p class="achv-exp-value">${html(item.value)}</p>
        <div><h3>${html(item.title)}</h3><p>${html(item.description)}</p></div>
      </li>`).join('\n');
}

const projects = await Promise.all(published(data.projects).map(project));
const certs = await credentials();
const body = `${start}
<section class="detail-section achv-highlights" id="highlights" aria-labelledby="highlights-title">
  <div class="detail-section-heading"><p class="detail-eyebrow" data-detail-reveal>01 / HIGHLIGHTS</p><div><h2 id="highlights-title" data-detail-reveal>数字で見る、<br><em>私たちの実績。</em></h2><p class="detail-prose">所属メンバーがこれまでに取り組んできた開発・分析・受賞等の実績をご紹介します。</p></div></div>
  <ul class="achv-stats">
${highlights()}
  </ul>
</section>
<section class="detail-section achv-projects" id="projects" aria-labelledby="projects-title">
  <div class="detail-section-heading"><p class="detail-eyebrow" data-detail-reveal>02 / WORKS</p><div><h2 id="projects-title" data-detail-reveal>開発・分析実績</h2><p class="detail-prose">業務システムの開発から、AIを用いたデータ分析、Webサイトの制作まで。実際の画面や分析結果とともにご紹介します。</p></div></div>
${projects.join('\n')}
</section>
<section class="detail-section achv-credentials" id="expertise" aria-labelledby="expertise-title">
  <div class="detail-section-heading"><p class="detail-eyebrow" data-detail-reveal>03 / EXPERTISE</p><div><h2 id="expertise-title" data-detail-reveal>専門講座で培った、<br><em>AI・データサイエンスの知見。</em></h2><p class="detail-prose">${html(data.credentials.lead)}</p><ul class="achv-fields" aria-label="専門分野">${data.credentials.fields.map(field => `<li>${html(field)}</li>`).join('')}</ul></div></div>
  <ul class="achv-certs" aria-label="修了した講座（${certs.count}講座）">
${certs.cards}
  </ul>
  <p class="achv-section-note">※ ${html(data.credentials.note)}</p>
</section>
<section class="detail-section achv-experience" id="experience" aria-labelledby="experience-title">
  <div class="detail-section-heading"><p class="detail-eyebrow" data-detail-reveal>04 / EXPERIENCE</p><div><h2 id="experience-title" data-detail-reveal>受賞・その他の経験</h2><p class="detail-prose">コンペティションでの成績や企業での実務経験など、メンバーが積み重ねてきた経験です。</p></div></div>
  <ul class="achv-exps">
${experiences()}
  </ul>
</section>
${end}`;

const current = await readFile(join(root, file), 'utf8');
const begin = current.indexOf(start);
const finish = current.indexOf(end);
if (begin < 0 || finish <= begin) throw new Error(`${file} の実績生成範囲を確認してください。`);
const eol = current.includes('\r\n') ? '\r\n' : '\n';
const next = applyPageMetadata(current.slice(0, begin) + body.replaceAll('\n', eol) + current.slice(finish + end.length), file);

// 公開前に本人の確認が必要な項目を一覧にする（ページには表示しない）。
const unconfirmed = [
  ...data.highlights.filter(item => item.confirmed === false).map(item => `主要実績「${item.value}${item.unit ?? ''} ${item.label}」: ${item.evidence ?? ''}`),
  ...published(data.experiences).filter(item => item.confirmed === false).map(item => `経験「${item.title}」: ${item.evidence ?? ''}`),
  ...published(data.projects).filter(item => item.internalNote).map(item => `実績「${plain(item.title)}」: ${item.internalNote}`),
];
if (unconfirmed.length) console.warn(`公開前に確認が必要な項目 (${unconfirmed.length}件)\n${unconfirmed.map(line => `  - ${line}`).join('\n')}`);

if (current.replaceAll('\r\n', '\n') === next.replaceAll('\r\n', '\n')) console.log(`${file} は最新です。`);
else if (check) throw new Error(`${file} の再生成が必要です。npm run build:achievements を実行してください。`);
else {
  await writeFile(join(root, file), next);
  console.log(`${file} を生成しました。`);
}
