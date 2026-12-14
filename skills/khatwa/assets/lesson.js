// Khatwa lesson engine: one step at a time, widgets that lock "next", tries, XP, and right-to-left fixes.
(function () {
  const root = document.documentElement;
  const params = new URLSearchParams(location.search);
  const showAll = params.has('all') || params.has('check');
  const arabic = (root.lang || 'ar').startsWith('ar');
  const storeKey = 'khatwa:' + location.pathname;
  const MAX_TRIES = 3;
  const XP_FIRST_TRY = 10;
  const XP_AFTER_MISTAKE = 5;
  const problems = [];
  const GIVEAWAY_LENGTH_RATIO = 1.25;
  const COPIED_LABEL_MS = 1500;
  // Words that read as broken Arabic, with what to write instead. A page can add its own with window.KHATWA_AVOID.
  const AVOID_WORDS = { 'بحثات': 'عمليات البحث / كلمات البحث', ...(window.KHATWA_AVOID || {}) };

  const words = arabic ? {
    next: 'متابعة', back: 'رجوع', locked: 'جاوب الأول', finish: 'خلصت 🎉', check: 'تأكّد', stamp: 'تمام ✓',
    tryAgain: 'حاول تاني', noTries: 'المحاولات خلصت. اقرا الخطوة تاني بهدوء، ورجّعتلك 3 محاولات.',
    copy: 'نسخ', copied: 'اتنسخ ✓', collected: 'اللي جمّعته لحد دلوقتي', restart: 'ابدأ من الأول', sound: 'الصوت', theme: 'الوضع', smaller: 'تصغير', bigger: 'تكبير',
    say: { start: 'يلا نبدأ!', case: 'خد بالك هنا 👀', end: 'برافو، خلصت الدرس 🎉', default: 'كمّل، إنت ماشي كويس.' },
    right: ['صح! 👏', 'بالظبط.', 'إنت قادر.', 'تمام كده.'],
  } : {
    next: 'Continue', back: 'Back', locked: 'Answer first', finish: 'Done 🎉', check: 'Check', stamp: 'Done ✓',
    tryAgain: 'Try again', noTries: 'Out of tries. Re-read this step; you have 3 again.',
    copy: 'Copy', copied: 'Copied ✓', collected: 'Collected so far', restart: 'Start over', sound: 'Sound', theme: 'Theme', smaller: 'Smaller', bigger: 'Bigger',
    say: { start: "Let's go!", case: 'Careful here 👀', end: 'You finished the lesson 🎉', default: 'Keep going, you are doing well.' },
    right: ['Correct! 👏', 'Exactly.', 'You got it.', 'Nice.'],
  };
  const START_TAGS = ['ابدأ', 'start'];
  const CASE_TAGS = ['حالة', 'what if'];
  const END_TAGS = ['الخلاصة', 'summary'];

  const steps = [...document.querySelectorAll('main > .step')];
  const saved = JSON.parse(localStorage.getItem(storeKey) || '{}');
  let current = Math.min(saved.step || 0, Math.max(steps.length - 1, 0));
  let xp = saved.xp || 0;
  let tries = MAX_TRIES;

  // ---------- Right-to-left text ----------
  // A run of Latin letters, digits and the symbols between them ("8 × 40 = 320", "search_in 'p'") is isolated
  // as left-to-right, so the Arabic sentence around it keeps its order.
  const LTR_RUN = /[A-Za-z0-9][A-Za-z0-9\s.,:;+\-×÷=<>≤≥%/_#&*'"()[\]{}@!?^~|→←]*[A-Za-z0-9)\]}%'"]/g;
  const SKIP = 'code, pre, kbd, samp, bdi, script, style, svg, .diagram, .mermaid, input, textarea';

  function isolateLtrRuns(container) {
    const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        const parent = node.parentElement;
        if (!parent || parent.closest(SKIP)) return NodeFilter.FILTER_REJECT;
        if (!/[؀-ۿ]/.test(node.data) && getComputedStyle(parent).direction !== 'rtl') return NodeFilter.FILTER_REJECT;
        return /[A-Za-z0-9][^؀-ۿ]*[^\sA-Za-z0-9؀-ۿ][^؀-ۿ]*[A-Za-z0-9]/.test(node.data)
          ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
      },
    });
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    nodes.forEach((node) => {
      const parts = node.data.split(LTR_RUN);
      const runs = node.data.match(LTR_RUN) || [];
      const fragment = document.createDocumentFragment();
      parts.forEach((part, index) => {
        fragment.append(part);
        const run = runs[index];
        if (run === undefined) return;
        if (/[^A-Za-z0-9]/.test(run.trim())) {
          const bdi = document.createElement('bdi');
          bdi.dir = 'ltr';
          bdi.textContent = run;
          fragment.append(bdi);
        } else {
          fragment.append(run);
        }
      });
      node.replaceWith(fragment);
    });
  }

  // ---------- Building the page ----------
  function shuffle(list) {
    return list.map((item) => ({ item, sort: Math.random() })).sort((a, b) => a.sort - b.sort).map(({ item }) => item);
  }

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  const main = document.querySelector('main');
  const topbar = el('header', 'topbar');
  const home = el('a', 'home press', '✕');
  home.href = main.dataset.home || 'index.html';
  const route = el('div', 'route');
  const stations = steps.map((step, index) => {
    const station = el('i');
    station.title = step.dataset.trail || step.dataset.tag || String(index + 1);
    if (index) route.append(el('b'));
    route.append(station);
    return station;
  });
  const triesBox = el('div', 'tries');
  const xpBox = el('div', 'score');
  topbar.append(home, route, triesBox, xpBox);
  document.body.prepend(topbar);

  const bubble = el('div', 'note');
  const trail = el('div', 'trail');
  steps[0]?.before(bubble, trail);
  const collecting = steps.some((step) => step.dataset.collect);
  const pocket = el('div', 'pocket');
  const pocketItems = el('div', 'pocket-items');
  if (collecting) {
    pocket.append(el('b', '', main.dataset.collected || words.collected), pocketItems);
    trail.after(pocket);
  }

  const nav = el('nav', 'nav');
  const back = el('button', 'press back', words.back);
  const next = el('button', 'press next', words.next);
  nav.append(back, next);
  document.body.append(nav);

  const tools = el('div', 'tools');
  const themeButton = el('button', 'press', '🌓');
  themeButton.title = words.theme;
  const smaller = el('button', 'press', 'A−');
  smaller.title = words.smaller;
  const bigger = el('button', 'press', 'A+');
  bigger.title = words.bigger;
  const soundButton = el('button', 'press');
  soundButton.title = words.sound;
  tools.append(soundButton, themeButton, smaller, bigger);
  topbar.append(tools);

  let muted = localStorage.getItem('khatwa:sound') === 'off';
  const showSound = () => { soundButton.textContent = muted ? '🔇' : '🔊'; };
  showSound();
  soundButton.onclick = () => {
    muted = !muted;
    localStorage.setItem('khatwa:sound', muted ? 'off' : 'on');
    showSound();
    if (!muted) sounds.right(true);
  };

  // ---------- Sounds (synthesised, so no audio files and it works from file://) ----------
  let audio;
  function tone(frequency, start, length, { type = 'sine', volume = 0.18, slideTo, vibrato } = {}) {
    if (muted) return;
    audio = audio || new AudioContext();
    const at = audio.currentTime + start;
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    const filter = audio.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 2400;
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, at);
    if (slideTo) oscillator.frequency.exponentialRampToValueAtTime(slideTo, at + length);
    if (vibrato) {
      const wobble = audio.createOscillator();
      const depth = audio.createGain();
      wobble.frequency.value = vibrato;
      depth.gain.value = frequency * 0.03;
      wobble.connect(depth).connect(oscillator.frequency);
      wobble.start(at);
      wobble.stop(at + length);
    }
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(volume, at + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
    oscillator.connect(filter).connect(gain).connect(audio.destination);
    oscillator.start(at);
    oscillator.stop(at + length + 0.05);
  }

  const sounds = {
    // A bright rising chime; a shorter, softer one when it took more than one try.
    right(firstTry) {
      const notes = firstTry ? [784, 988, 1175, 1568] : [784, 988, 1175];
      notes.forEach((note, index) => {
        tone(note, index * 0.075, 0.5, { type: 'triangle', volume: firstTry ? 0.2 : 0.14 });
        tone(note * 2, index * 0.075, 0.25, { volume: 0.04 });
      });
    },
    // A falling "uh-oh" with a wobble: clearly wrong, not harsh.
    wrong() {
      tone(330, 0, 0.16, { type: 'square', volume: 0.09, slideTo: 300 });
      tone(262, 0.17, 0.32, { type: 'square', volume: 0.09, slideTo: 196, vibrato: 9 });
    },
    // The sad trombone: three steps down and a long wobbly last note.
    outOfTries() {
      [392, 370, 349].forEach((note, index) => tone(note, index * 0.3, 0.28, { type: 'sawtooth', volume: 0.08 }));
      tone(330, 0.9, 0.9, { type: 'sawtooth', volume: 0.08, slideTo: 300, vibrato: 6 });
    },
    // A little fanfare for finishing the lesson.
    finish() {
      [523, 659, 784].forEach((note, index) => tone(note, index * 0.12, 0.2, { type: 'triangle' }));
      [523, 659, 784, 1047].forEach((note) => tone(note, 0.4, 1.1, { type: 'triangle', volume: 0.12 }));
    },
  };

  if (localStorage.getItem('khatwa:theme') === 'dark') root.classList.add('dark');
  let scale = Number(localStorage.getItem('khatwa:scale') || 1);
  root.style.setProperty('--scale', scale);
  themeButton.onclick = () => {
    root.classList.toggle('dark');
    localStorage.setItem('khatwa:theme', root.classList.contains('dark') ? 'dark' : 'light');
  };
  const rescale = (delta) => {
    scale = Math.min(1.6, Math.max(0.8, Math.round((scale + delta) * 10) / 10));
    root.style.setProperty('--scale', scale);
    localStorage.setItem('khatwa:scale', scale);
  };
  smaller.onclick = () => rescale(-0.1);
  bigger.onclick = () => rescale(0.1);

  // ---------- Widgets ----------
  function solve(widget, firstTry) {
    if (widget.classList.contains('solved')) return;
    widget.classList.add('solved');
    widget.dataset.stamp = words.stamp;
    xp += firstTry ? XP_FIRST_TRY : XP_AFTER_MISTAKE;
    say(words.right[Math.floor(Math.random() * words.right.length)]);
    sounds.right(firstTry);
    render();
  }

  function miss(widget) {
    widget.dataset.missed = '1';
    tries -= 1;
    triesBox.classList.remove('hit');
    void triesBox.offsetWidth;
    triesBox.classList.add('hit');
    if (tries <= 0) {
      sounds.outOfTries();
      say(words.noTries);
      tries = MAX_TRIES;
    } else {
      sounds.wrong();
      say(words.tryAgain);
    }
    render();
  }

  function setupQuiz(widget) {
    const options = [...widget.querySelectorAll('button')];
    if (options.filter((option) => option.hasAttribute('data-correct')).length !== 1) {
      problems.push('quiz needs exactly one data-correct: ' + (widget.querySelector('.q')?.textContent || '').slice(0, 60));
    }
    if (!widget.querySelector('.reason')) problems.push('quiz without .reason');
    const answerLength = (option) => option.textContent.trim().length;
    const longestWrong = Math.max(...options.filter((option) => !option.hasAttribute('data-correct')).map(answerLength));
    const right = options.find((option) => option.hasAttribute('data-correct'));
    if (right && answerLength(right) > longestWrong * GIVEAWAY_LENGTH_RATIO) {
      problems.push('the right answer is clearly the longest, so it gives itself away (make the wrong ones as long and as believable): ' + (widget.querySelector('.q')?.textContent || '').slice(0, 60));
    }
    const slot = document.createComment('options');
    options[0].before(slot);
    shuffle(options).forEach((option) => slot.before(option));
    slot.remove();
    options.forEach((option) => {
      option.classList.add('option', 'press');
      option.onclick = () => {
        if (widget.classList.contains('solved')) return;
        if (option.hasAttribute('data-correct')) {
          option.classList.add('right');
          solve(widget, !widget.dataset.missed);
        } else {
          option.classList.remove('wrong');
          void option.offsetWidth;
          option.classList.add('wrong');
          miss(widget);
        }
      };
    });
  }

  function setupOrder(widget) {
    const list = widget.querySelector('ol, ul');
    const items = [...(list?.children || [])].map((item, index) => ({ html: item.innerHTML, index }));
    if (items.length < 2) problems.push('order needs 2+ list items');
    const box = el('div', 'order-items');
    let expected = 0;
    shuffle(items)
      .forEach((item) => {
        const button = el('button', 'press');
        button.innerHTML = '<b></b>' + item.html;
        button.onclick = () => {
          if (widget.classList.contains('solved') || button.classList.contains('picked')) return;
          if (item.index !== expected) {
            box.querySelectorAll('.picked').forEach((picked) => { picked.classList.remove('picked'); picked.querySelector('b').textContent = ''; });
            expected = 0;
            miss(widget);
            return;
          }
          button.classList.add('picked');
          button.querySelector('b').textContent = ++expected + '.';
          if (expected === items.length) solve(widget, !widget.dataset.missed);
        };
        box.append(button);
      });
    list?.replaceWith(box);
  }

  const normalise = (text) => text.trim().toLowerCase()
    .replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/[ً-ْ]/g, '').replace(/\s+/g, ' ');

  function setupType(widget) {
    const answers = (widget.dataset.answer || '').split('|').map(normalise).filter(Boolean);
    if (!answers.length) problems.push('type widget without data-answer');
    const row = el('div', 'type-row');
    const input = el('input');
    input.type = 'text';
    input.dir = 'auto';
    const check = el('button', 'press', words.check);
    const submit = () => {
      if (widget.classList.contains('solved')) return;
      if (answers.includes(normalise(input.value))) solve(widget, !widget.dataset.missed);
      else miss(widget);
    };
    check.onclick = submit;
    input.onkeydown = (event) => { if (event.key === 'Enter') submit(); };
    row.append(input, check);
    (widget.querySelector('.reason') || widget.lastChild).before(row);
  }

  function setupToggle(widget) {
    const values = (widget.dataset.values || '0|1').split('|');
    const captions = (widget.dataset.captions || '|').split('|');
    const button = el('button', 'switch press');
    button.innerHTML = '<i></i>';
    const value = el('p', 'value');
    const caption = el('p', 'caption');
    const paint = () => {
      const on = widget.classList.contains('on');
      value.textContent = values[on ? 1 : 0];
      caption.textContent = captions[on ? 1 : 0] || '';
    };
    button.onclick = () => {
      widget.classList.toggle('on');
      paint();
      if (widget.classList.contains('on') && widget.hasAttribute('data-required')) solve(widget, true);
    };
    widget.prepend(button);
    button.after(value, caption);
    paint();
  }

  function setupReveal(widget) {
    const button = widget.querySelector('button');
    button.classList.add('reveal-card', 'press');
    button.onclick = () => {
      widget.classList.add('open');
      if (widget.hasAttribute('data-required')) solve(widget, true);
    };
  }

  const gating = (step) => [...step.querySelectorAll('.quiz, .order, .type, .toggle[data-required], .reveal[data-required]')];

  function setupWidgets() {
    document.querySelectorAll('.quiz, .order, .type, .toggle, .reveal').forEach((widget) => {
      widget.classList.add('widget', 'chunk');
      if (widget.matches('.quiz')) setupQuiz(widget);
      else if (widget.matches('.order')) setupOrder(widget);
      else if (widget.matches('.type')) setupType(widget);
      else if (widget.matches('.toggle')) setupToggle(widget);
      else setupReveal(widget);
    });
  }

  // ---------- Steps ----------
  function sayFor(step) {
    if (step.dataset.say) return step.dataset.say;
    const tag = (step.dataset.tag || '').toLowerCase();
    if (START_TAGS.includes(tag)) return words.say.start;
    if (CASE_TAGS.includes(tag)) return words.say.case;
    if (END_TAGS.includes(tag)) return words.say.end;
    return words.say.default;
  }

  function render() {
    steps.forEach((step, index) => step.classList.toggle('active', index === current));
    const step = steps[current];
    const unlocked = gating(step).every((widget) => widget.classList.contains('solved'));
    stations.forEach((station, index) => {
      station.className = index < current || (index === current && unlocked) ? 'done' : '';
      if (index === current) station.classList.add('here');
    });
    triesBox.textContent = '✏️'.repeat(tries);
    triesBox.title = tries + ' / ' + MAX_TRIES;
    xpBox.textContent = '🏅 ' + xp;
    back.disabled = current === 0;
    next.disabled = !unlocked;
    next.textContent = !unlocked ? words.locked : current === steps.length - 1 ? words.finish : words.next;
    trail.replaceChildren(...steps.slice(0, current + 1).map((s) => el('span', '', s.dataset.trail || s.dataset.tag || '')));
    if (collecting) {
      const items = steps.slice(0, current + 1).filter((s) => s.dataset.collect).map((s) => el('span', '', s.dataset.collect));
      pocketItems.replaceChildren(...(items.length ? items : [el('i', '', '—')]));
      items.at(-1)?.classList.add('new');
    }
    localStorage.setItem(storeKey, JSON.stringify({ step: current, xp }));
  }

  function say(text) {
    bubble.textContent = text;
    bubble.classList.remove('pop');
    void bubble.offsetWidth;
    bubble.classList.add('pop');
  }

  function go(index) {
    current = Math.max(0, Math.min(steps.length - 1, index));
    say(sayFor(steps[current]));
    render();
    steps[current].querySelectorAll('pre').forEach((block) => { block.scrollLeft = 0; });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  back.onclick = () => go(current - 1);
  next.onclick = () => {
    if (current < steps.length - 1) go(current + 1);
    else sounds.finish();
  };
  document.addEventListener('keydown', (event) => {
    if (event.target.matches('input, textarea')) return;
    const forward = arabic ? 'ArrowLeft' : 'ArrowRight';
    const backward = arabic ? 'ArrowRight' : 'ArrowLeft';
    if (event.key === forward && !next.disabled) next.click();
    if (event.key === backward && !back.disabled) back.click();
  });

  function decorateSteps() {
    steps.forEach((step) => {
      step.classList.add('chunk');
      if (!step.dataset.tag) problems.push('step without data-tag');
      if (step.dataset.tag) step.prepend(el('span', 'tag', step.dataset.tag));
      step.querySelectorAll('.restart').forEach((button) => {
        button.classList.add('press');
        button.textContent ||= words.restart;
        button.onclick = () => { localStorage.removeItem(storeKey); location.reload(); };
      });
      // Earlier steps were already passed on a previous visit.
      if (steps.indexOf(step) < current) gating(step).forEach((widget) => { widget.classList.add('solved'); widget.dataset.stamp = words.stamp; });
    });
    document.querySelectorAll('pre:not(.mermaid)').forEach(addCopyButton);
    Object.entries(AVOID_WORDS).forEach(([word, instead]) => {
      if (main.textContent.includes(word)) problems.push('avoid "' + word + '", write "' + instead + '"');
    });
    document.querySelectorAll('pre:not(.mermaid) code').forEach((code) => {
      if (/[؀-ۿ]/.test(code.textContent) && !code.closest('[data-arabic-ok]')) {
        problems.push('Arabic inside a code block (move the explanation outside, or add data-arabic-ok if it is real code): ' + code.textContent.trim().slice(0, 50));
      }
    });
  }

  function addCopyButton(block) {
    block.dir = 'ltr';
    const box = el('div', 'code-box');
    block.before(box);
    box.append(block);
    const button = el('button', 'press copy', words.copy);
    button.onclick = async () => {
      await navigator.clipboard.writeText(block.textContent.trim());
      button.textContent = words.copied;
      setTimeout(() => { button.textContent = words.copy; }, COPIED_LABEL_MS);
    };
    box.append(button);
  }

  // ---------- Diagrams ----------
  const FLOWCHART_CLASSES = `
  classDef user fill:#1d4ed8,stroke:#93c5fd,stroke-width:2px,color:#fff
  classDef server fill:#6d28d9,stroke:#c4b5fd,stroke-width:2px,color:#fff
  classDef data fill:#a16207,stroke:#fde047,stroke-width:2px,color:#fff
  classDef good fill:#047857,stroke:#6ee7b7,stroke-width:2px,color:#fff
  classDef cache fill:#0e7490,stroke:#67e8f9,stroke-width:2px,color:#fff
  classDef decision fill:#1e293b,stroke:#facc15,stroke-width:2px,color:#fde68a
  classDef external fill:#9d174d,stroke:#f9a8d4,stroke-width:2px,color:#fff
  classDef ai fill:#a21caf,stroke:#f0abfc,stroke-width:2px,color:#fff
  classDef bad fill:#7f1d1d,stroke:#fca5a5,stroke-width:2px,color:#fff
  classDef muted fill:#475569,stroke:#94a3b8,stroke-width:2px,color:#e2e8f0,stroke-dasharray:5 4
`;

  async function drawDiagrams() {
    const diagrams = [...document.querySelectorAll('pre.mermaid')];
    if (!diagrams.length) return;
    if (!window.mermaid) {
      problems.push('pre.mermaid found but assets/mermaid.min.js is not loaded');
      return;
    }
    diagrams.forEach((diagram) => {
      // innerHTML, not textContent: textContent would drop the <br/> line breaks in labels.
      if (/^\s*flowchart/.test(diagram.textContent)) diagram.innerHTML += FLOWCHART_CLASSES + (window.KHATWA_CLASSES || '');
    });
    window.mermaid.initialize({
      startOnLoad: false,
      theme: 'base',
      fontFamily: 'Cairo, Poppins, sans-serif',
      themeVariables: { darkMode: true, fontSize: '15px', lineColor: '#94a3b8', textColor: '#e2e8f0', edgeLabelBackground: '#0f172a', background: '#0f1424' },
      flowchart: { curve: 'basis', padding: 14 },
    });
    // Labels are measured once; a font that arrives later would overflow them.
    await document.fonts.ready;
    try {
      await window.mermaid.run({ nodes: diagrams });
    } catch (error) {
      problems.push('diagram failed: ' + error.message);
    }
  }

  async function start() {
    decorateSteps();
    setupWidgets();
    isolateLtrRuns(main);
    await drawDiagrams();
    root.classList.remove('booting');
    if (showAll) root.classList.add('show-all');
    if (!steps.length) problems.push('no <section class="step"> in <main>');
    root.dataset.problems = JSON.stringify(problems);
    root.dataset.ready = '1';
    if (problems.length) console.warn('khatwa problems:', problems);
    go(current);
  }

  start();
})();
