// 固定区間のスクロール位置から、「∴」の言葉と右の説明を同じ項目に揃える。
(() => {
  const sequence = document.querySelector('.two-actions');
  const stage = sequence?.querySelector('.two-action-stage');
  const displayWords = stage?.querySelector('.two-action-words');
  if (!displayWords || !CSS.supports('position', 'sticky')) return;

  const steps = [...sequence.querySelectorAll('.two-action-step')];
  const sources = steps.map(step => step.querySelector('.two-action-word'));
  if (!sources.length || sources.some(source => !source)) return;

  // 縦一列や高さの足りない画面では、固定せず三つの項目をそのまま読めるようにする。
  const motion = matchMedia('(min-width: 800px) and (min-height: 540px) and (prefers-reduced-motion: no-preference)');
  const words = sources.map(source => {
    const word = document.createElement('span');
    word.textContent = source.textContent;
    return word;
  });
  displayWords.replaceChildren(...words);

  let current = -1;
  let frame = 0;
  let focusIndex = -1;
  let previousPosition = -1;
  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

  function update() {
    frame = 0;
    if (!motion.matches) return;

    const bounds = sequence.getBoundingClientRect();
    const travel = bounds.height - stage.getBoundingClientRect().height;
    const last = steps.length - 1;
    const raw = clamp(-bounds.top / Math.max(travel, 1), 0, 1) * last;
    const base = Math.floor(raw);
    // 項目の中央付近に短い静止区間を設け、その間もページのスクロールはそのまま進める。
    const phase = clamp((raw - base - .17) / .66, 0, 1);
    const position = focusIndex < 0 ? base + phase * phase * (3 - 2 * phase) : focusIndex;
    if (Math.abs(position - previousPosition) < .0001) return;
    previousPosition = position;

    words.forEach((word, index) => {
      const distance = index - position;
      word.style.setProperty('--word-alpha', String(Math.max(0, 1 - 1.2 * Math.abs(distance))));
      word.style.setProperty('--word-y', (distance * 1.2).toFixed(3) + 'em');
    });
    // 前後で切り替え位置を少しずらし、境目の小さな往復で説明が行き来するのを防ぐ。
    if (current >= 0 && Math.abs(position - current) < .56) return;
    const next = Math.round(position);

    steps[current]?.removeAttribute('data-current');
    words[current]?.removeAttribute('data-current');
    const direction = next > current ? 'forward' : 'backward';
    steps[next].setAttribute('data-current', current < 0 ? '' : direction);
    words[next].setAttribute('data-current', '');
    current = next;
  }

  function schedule() {
    if (motion.matches && !frame) frame = requestAnimationFrame(update);
  }

  function setLayout() {
    sequence.toggleAttribute('data-sequence', motion.matches);
    schedule();
  }

  // タブで各詳細リンクに進むと、対応する項目を前面へ出す。
  sequence.addEventListener('focusin', event => {
    focusIndex = steps.indexOf(event.target.closest('.two-action-step'));
    schedule();
  });
  sequence.addEventListener('focusout', event => {
    if (sequence.contains(event.relatedTarget)) return;
    focusIndex = -1;
    schedule();
  });
  motion.addEventListener('change', setLayout);
  addEventListener('scroll', () => {
    focusIndex = -1;
    schedule();
  }, { passive: true });
  addEventListener('resize', schedule);
  addEventListener('pageshow', schedule);
  document.fonts?.ready.then(schedule);
  setLayout();
})();
