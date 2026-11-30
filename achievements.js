// 実績ページ専用。開発画面・修了証の拡大表示を行う。未対応環境では画像へのリンクとして動作する。
(() => {
  const dialog = document.querySelector('.achv-lightbox');
  if (!dialog || typeof dialog.showModal !== 'function') return;
  const image = dialog.querySelector('img');
  const caption = dialog.querySelector('figcaption');
  const prev = dialog.querySelector('.achv-lightbox-prev');
  const next = dialog.querySelector('.achv-lightbox-next');
  let items = [];
  let current = 0;
  let opener = null;

  function show(index) {
    current = (index + items.length) % items.length;
    const link = items[current];
    const thumb = link.querySelector('img');
    image.src = link.getAttribute('href');
    image.alt = thumb?.alt ?? '';
    caption.textContent = link.dataset.caption || thumb?.alt || '';
    const single = items.length < 2;
    prev.hidden = single;
    next.hidden = single;
  }

  document.addEventListener('click', event => {
    const link = event.target.closest('a[data-lightbox]');
    if (!link || event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;
    event.preventDefault();
    items = [...document.querySelectorAll(`a[data-lightbox="${CSS.escape(link.dataset.lightbox)}"]`)]
      .sort((a, b) => Number(a.dataset.lightboxIndex) - Number(b.dataset.lightboxIndex));
    opener = link;
    show(items.indexOf(link));
    dialog.showModal();
  });

  prev.addEventListener('click', () => show(current - 1));
  next.addEventListener('click', () => show(current + 1));
  dialog.querySelector('.achv-lightbox-close').addEventListener('click', () => dialog.close());
  // 背景（ダイアログの外側）をクリックしたときも閉じる。
  dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });
  dialog.addEventListener('keydown', event => {
    if (items.length < 2) return;
    if (event.key === 'ArrowLeft') show(current - 1);
    if (event.key === 'ArrowRight') show(current + 1);
  });
  dialog.addEventListener('close', () => {
    image.removeAttribute('src');
    opener?.focus();
  });
})();
