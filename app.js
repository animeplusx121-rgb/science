"use strict";

const CATEGORY_LABELS = {
  matter: "المادة وخواصها",
  changes: "التغيرات الفيزيائية والكيميائية",
  atoms: "الذرة والنظائر",
  elements: "العناصر والجدول الدوري",
  mixtures: "المركبات والمخاليط",
  measurement: "القياس والكثافة"
};
const SCORE_STORAGE_KEY = "science-scores-v1";
const app = document.getElementById("app");
const state = {
  mode: "training", model: "all", category: "all", order: "shuffle",
  items: [], position: 0, answers: [], choice: null, retry: false,
  attemptKey: "", attemptLabel: "", extraOptionsOpen: false
};
const arabicNumber = number => Number(number).toLocaleString("ar-SA", {useGrouping: false});

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text !== undefined) appendScientificText(node, String(text));
  if (className) node.className = className;
  return node;
}
function appendScientificText(node, text) {
  // Keep arithmetic in its written order inside the surrounding Arabic text.
  const number = "[0-9٠-٩]+(?:[٫.⁄/][0-9٠-٩]+)?";
  const quantity = number + "(?:\\s*(?:جم/سم³|سم³|جم))?";
  const equations = new RegExp(quantity + "(?:\\s*[÷×=+−-]\\s*" + quantity + ")+", "g");
  let position = 0;
  for (const match of text.matchAll(equations)) {
    node.append(document.createTextNode(text.slice(position, match.index)));
    const equation = document.createElement("bdi");
    equation.setAttribute("dir", "ltr");
    equation.className = "numeric-equation";
    for (const part of match[0].split(/(جم\/سم³|سم³|جم|[0-9٠-٩]+(?:[٫.⁄/][0-9٠-٩]+)?)/g)) {
      if (/^(جم\/سم³|سم³|جم)$/.test(part)) {
        const unit = document.createElement("bdi");
        unit.setAttribute("dir", "rtl");
        unit.textContent = part;
        equation.append(unit);
      } else if (/^[0-9٠-٩]+(?:[٫.⁄/][0-9٠-٩]+)?$/.test(part)) {
        const numericToken = document.createElement("bdi");
        numericToken.setAttribute("dir", "ltr");
        numericToken.className = "numeric-token";
        numericToken.textContent = part;
        equation.append(numericToken);
      } else equation.append(document.createTextNode(part));
    }
    node.append(equation);
    position = match.index + match[0].length;
  }
  node.append(document.createTextNode(text.slice(position)));
}
function button(text, action, className = "") {
  const node = element("button", text, className);
  node.type = "button";
  node.addEventListener("click", action);
  return node;
}
function clear(scroll = true) {
  app.replaceChildren();
  if (scroll) window.scrollTo(0, 0);
}
function focusHeading(node) {
  node.tabIndex = -1;
  node.focus({preventScroll: true});
}
function shuffle(values) {
  const copy = [...values];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}
function filteredPool() {
  return BANK.filter(q => (state.model === "all" || q.model === Number(state.model)) &&
    (state.category === "all" || q.category === state.category));
}
function readScores() {
  try {
    const value = JSON.parse(localStorage.getItem(SCORE_STORAGE_KEY) || "{}");
    return value && typeof value === "object" && !Array.isArray(value) ? value : {};
  } catch { return {}; }
}
function scoreKey() { return [state.mode, state.model, state.category].join(":"); }
function saveScore(score) {
  if (state.retry) return;
  try {
    const previous = readScores();
    const oldScore = Number(previous[state.attemptKey]);
    previous[state.attemptKey] = Math.max(Number.isFinite(oldScore) ? oldScore : 0, score);
    localStorage.setItem(SCORE_STORAGE_KEY, JSON.stringify(previous));
  } catch { /* The quiz also works when browser storage is unavailable. */ }
}
function selectionLabel() {
  const modelLabel = state.model === "all" ? "جميع النماذج" : "النموذج " + arabicNumber(state.model);
  return modelLabel + (state.category === "all" ? "" : " · " + CATEGORY_LABELS[state.category]);
}
function sourceText(q) {
  return "الملف الأصلي: النموذج " + arabicNumber(q.source?.model || q.model) +
    "، الفقرة " + arabicNumber(q.source?.number || q.number);
}
function home(focusId) {
  const oldScroll = window.scrollY;
  clear(!focusId);
  const modelNumbers = [...new Set(BANK.map(q => q.model))].sort((a, b) => a - b);
  const hero = element("section", undefined, "hero");
  hero.append(element("h1", "اختبار العلوم"),
    element("p", arabicNumber(BANK.length) + " سؤالًا للتدريب والمراجعة"),
    element("p", "الفترة الثانية • " + arabicNumber(modelNumbers.length) + " نماذج من الملف المرفق.", "muted"));
  app.append(hero);

  const panel = element("section", undefined, "panel");
  panel.append(element("h2", "اختر طريقة المذاكرة"));
  const modes = element("div", undefined, "grid mode-grid");
  modes.setAttribute("role", "group");
  modes.setAttribute("aria-label", "طريقة المذاكرة");
  for (const [mode, label] of [["training", "التدريب • تصحيح فوري"], ["exam", "الاختبار • النتيجة في النهاية"]]) {
    const control = button(label, () => { state.mode = mode; home("mode-" + mode); }, state.mode === mode ? "active" : "");
    control.id = "mode-" + mode;
    control.setAttribute("aria-pressed", String(state.mode === mode));
    modes.append(control);
  }
  panel.append(modes, element("p", state.mode === "training"
    ? "يظهر خط تحت الكلمة المهمة، وتعرف الإجابة بعد اختيارها."
    : "بدون خطوط أو تلميحات، تظهر النتيجة بعد إكمال الأسئلة.", "muted mode-description"));

  const modelPool = BANK.filter(q => state.model === "all" || q.model === Number(state.model));
  const categories = element("div", undefined, "grid category-grid");
  categories.setAttribute("role", "group");
  categories.setAttribute("aria-label", "القسم");
  for (const [category, label] of [["all", "اختبار شامل"], ...Object.entries(CATEGORY_LABELS)]) {
    const count = category === "all" ? modelPool.length : modelPool.filter(q => q.category === category).length;
    const control = button(label, () => { state.category = category; home("category-" + category); }, "category" + (state.category === category ? " active" : ""));
    control.id = "category-" + category;
    control.setAttribute("aria-pressed", String(state.category === category));
    control.append(element("small", arabicNumber(count) + " سؤال"));
    categories.append(control);
  }
  panel.append(element("h2", "اختر القسم"), categories);

  const extra = element("details", undefined, "extra-settings");
  extra.id = "extra-settings";
  extra.open = state.extraOptionsOpen;
  extra.addEventListener("toggle", () => { state.extraOptionsOpen = extra.open; });
  extra.append(element("summary", "النموذج وترتيب الأسئلة (اختياري)"), element("h3", "اختر النموذج"));
  const models = element("div", undefined, "grid model-grid");
  models.setAttribute("role", "group");
  models.setAttribute("aria-label", "النموذج");
  for (const [model, label] of [["all", "جميع النماذج"], ...modelNumbers.map(number => [String(number), "النموذج " + arabicNumber(number)])]) {
    const count = BANK.filter(q => (model === "all" || q.model === Number(model)) && (state.category === "all" || q.category === state.category)).length;
    const control = button(label, () => {
      state.model = model;
      if (state.category !== "all" && !BANK.some(q => (model === "all" || q.model === Number(model)) && q.category === state.category)) state.category = "all";
      state.extraOptionsOpen = true;
      home("model-" + model);
    }, "category" + (state.model === model ? " active" : ""));
    control.id = "model-" + model;
    control.setAttribute("aria-pressed", String(state.model === model));
    control.append(element("small", arabicNumber(count) + " سؤال"));
    models.append(control);
  }
  extra.append(models, element("h3", "ترتيب الأسئلة"));
  const order = element("div", undefined, "grid order-grid");
  order.setAttribute("role", "group");
  order.setAttribute("aria-label", "ترتيب الأسئلة");
  for (const [value, label] of [["shuffle", "عشوائي في كل محاولة"], ["source", "حسب ترتيب الملف"]]) {
    const control = button(label, () => {
      state.order = value;
      state.extraOptionsOpen = true;
      home("order-" + value);
    }, state.order === value ? "active" : "");
    control.id = "order-" + value;
    control.setAttribute("aria-pressed", String(state.order === value));
    order.append(control);
  }
  extra.append(order);
  panel.append(extra);

  const pool = filteredPool();
  panel.append(element("p", selectionLabel() + " • " + arabicNumber(pool.length) + " سؤال في هذه المحاولة", "muted start-summary"));
  const best = readScores()[scoreKey()];
  if (typeof best === "number" && best >= 0 && best <= 100) panel.append(element("p", "أفضل نتيجة: " + arabicNumber(best) + "٪", "muted best"));
  const startButton = button("ابدأ " + (state.mode === "training" ? "التدريب" : "الاختبار"), () => start(pool), "primary full start-button");
  startButton.disabled = !pool.length;
  panel.append(startButton);
  if (!pool.length) panel.append(element("p", "لا توجد أسئلة بهذا الاختيار. اختر قسمًا أو نموذجًا آخر.", "empty-state"));
  app.append(panel);
  const info = element("details", undefined, "info");
  info.append(element("summary", "عن أسئلة هذه المراجعة"), element("p", "تتضمن المراجعة جميع فقرات النماذج المرفقة، مع إبقاء الأسئلة المتكررة في نماذجها. استُخدمت الصور الأصلية، وحُوّلت الإجابات القصيرة والتصنيف والحساب إلى اختيارات لتسهيل التصحيح. خيارات الاختيار من متعدد وبنوك المصطلحات مأخوذة من الملف. يظهر مرجع كل فقرة بعد الإجابة في التدريب، أو في المراجعة النهائية."));
  app.append(info);
  if (focusId) {
    window.scrollTo(0, oldScroll);
    document.getElementById(focusId)?.focus({preventScroll: true});
  }
}
function start(pool, isRetry = false) {
  if (!pool.length) return;
  state.retry = isRetry;
  state.attemptKey = scoreKey();
  if (!isRetry) state.attemptLabel = selectionLabel();
  const ordered = state.order === "source" ? [...pool].sort((a, b) => a.model - b.model || a.number - b.number) : shuffle(pool);
  state.items = ordered.map(q => ({...q, display: q.options.length === 2 && q.options.includes("صح") && q.options.includes("خطأ")
    ? ["صح", "خطأ"] : shuffle(q.options)}));
  state.position = 0;
  state.answers = [];
  state.choice = null;
  renderQuestion();
}
function leave() {
  if (window.confirm("ترجع للقائمة؟ لن تُحفظ نتيجة هذه المحاولة غير المكتملة.")) home();
}
function questionTitle(q, tag = "h2", highlight = true) {
  const title = element(tag, undefined, "question");
  const keywordAt = highlight && state.mode === "training" && q.keyword ? q.question.indexOf(q.keyword) : -1;
  if (keywordAt >= 0) {
    title.append(document.createTextNode(q.question.slice(0, keywordAt)), element("span", q.keyword, "key"), document.createTextNode(q.question.slice(keywordAt + q.keyword.length)));
  } else title.textContent = q.question;
  return title;
}
function questionImage(q, lazy = false) {
  if (!q.image) return null;
  const figure = element("figure", undefined, "figure");
  const image = element("img");
  image.src = q.image.src;
  image.alt = q.image.alt || "الشكل المرفق بالسؤال";
  image.decoding = "async";
  if (lazy) image.loading = "lazy";
  figure.append(image, element("figcaption", "الشكل الأصلي المرفق بالسؤال"));
  return figure;
}
function renderQuestion(keepScroll = false) {
  if (state.position >= state.items.length) return results();
  const oldScroll = window.scrollY;
  clear(!keepScroll);
  const q = state.items[state.position];
  const panel = element("section", undefined, "panel question-panel");
  const toolbar = element("div", undefined, "row between question-toolbar");
  toolbar.append(button("القائمة", leave), element("span", (state.retry ? "إعادة الأخطاء" : state.mode === "training" ? "تدريب" : "اختبار") +
    " • " + arabicNumber(state.position + 1) + " / " + arabicNumber(state.items.length), "muted question-position"));
  panel.append(toolbar);
  const progress = element("div", undefined, "progress");
  progress.setAttribute("role", "progressbar");
  progress.setAttribute("aria-label", "الأسئلة المكتملة");
  progress.setAttribute("aria-valuemin", "0");
  progress.setAttribute("aria-valuemax", String(state.items.length));
  progress.setAttribute("aria-valuenow", String(state.position));
  const fill = element("span");
  fill.style.width = (state.position / state.items.length * 100) + "%";
  progress.append(fill);
  panel.append(progress, element("p", state.mode === "training" ? CATEGORY_LABELS[q.category] || "العلوم" : "اختر إجابة واحدة", "label question-label"));
  const heading = questionTitle(q);
  heading.id = "question-heading";
  panel.append(heading);
  const image = questionImage(q);
  if (image) panel.append(image);
  const options = element("div", undefined, "options");
  options.setAttribute("role", "group");
  options.setAttribute("aria-labelledby", "question-heading");
  let selectedButton = null;
  for (const option of q.display) {
    let className = "option";
    const revealed = state.choice !== null && state.mode === "training";
    if (revealed && option === q.correct) className += " correct";
    else if (revealed && option === state.choice) className += " wrong";
    else if (option === state.choice) className += " selected";
    const control = button(option, () => {
      if (state.mode === "training" && state.choice !== null) return;
      state.choice = option;
      renderQuestion(true);
    }, className);
    control.setAttribute("aria-pressed", String(state.choice === option));
    control.disabled = revealed;
    if (option === state.choice) selectedButton = control;
    options.append(control);
  }
  panel.append(options);
  let feedback = null;
  if (state.choice !== null && state.mode === "training") {
    const correct = state.choice === q.correct;
    feedback = element("div", undefined, "feedback" + (correct ? "" : " incorrect"));
    feedback.setAttribute("role", "status");
    feedback.tabIndex = -1;
    feedback.append(element("strong", correct ? "إجابة صحيحة ✓" : "الإجابة الصحيحة: " + q.correct, correct ? "correcttext" : "wrongtext"));
    if (q.explanation) feedback.append(element("p", q.explanation, "explanation"));
    feedback.append(element("p", sourceText(q), "source"));
    panel.append(feedback);
  }
  const next = button(state.position === state.items.length - 1 ? "عرض النتيجة" : "السؤال التالي", () => {
    if (state.choice === null) return;
    state.answers.push({q, chosen: state.choice});
    state.position++;
    state.choice = null;
    renderQuestion();
  }, "primary full next-button");
  next.disabled = state.choice === null;
  panel.append(next);
  app.append(panel);
  if (keepScroll) {
    window.scrollTo(0, oldScroll);
    if (feedback) feedback.focus({preventScroll: true});
    else selectedButton?.focus({preventScroll: true});
  } else focusHeading(heading);
}
function results() {
  clear();
  const correctCount = state.answers.filter(answer => answer.chosen === answer.q.correct).length;
  const total = state.answers.length;
  const score = total ? Math.round(correctCount / total * 100) : 0;
  const mistakes = state.answers.filter(answer => answer.chosen !== answer.q.correct);
  saveScore(score);
  const panel = element("section", undefined, "panel result-panel");
  const heading = element("h2", state.retry ? "نتيجة إعادة الأخطاء" : "نتيجة المحاولة");
  panel.append(heading, element("div", arabicNumber(score) + "٪", "score"),
    element("p", arabicNumber(correctCount) + " صحيحة من " + arabicNumber(total) + " سؤالًا", "result-count"),
    element("p", state.attemptLabel, "muted"));
  if (state.retry) panel.append(element("p", "هذه النتيجة تخص الأسئلة المعادة فقط.", "muted"));
  if (mistakes.length) panel.append(button("إعادة الأسئلة الخاطئة (" + arabicNumber(mistakes.length) + ")", () => start(mistakes.map(a => a.q), true), "primary full"));
  panel.append(button("العودة للقائمة", () => home(), "full"));
  app.append(panel);
  const reviewPanel = element("section", undefined, "panel review-panel");
  reviewPanel.append(element("h2", "مراجعة الإجابات"));
  for (const answer of state.answers) {
    const q = answer.q;
    const correct = answer.chosen === q.correct;
    const review = element("article", undefined, "review");
    review.append(element("strong", q.question, "review-question"));
    const image = questionImage(q, true);
    if (image) review.append(image);
    review.append(element("p", "إجابتك: " + answer.chosen, "review-answer " + (correct ? "correcttext" : "wrongtext")));
    review.append(element("p", "الصواب: " + q.correct, "review-answer correcttext"));
    if (q.explanation) review.append(element("p", q.explanation, "review-explanation"));
    review.append(element("p", sourceText(q), "source"));
    reviewPanel.append(review);
  }
  app.append(reviewPanel);
  focusHeading(heading);
}

if (typeof BANK !== "undefined" && Array.isArray(BANK) && BANK.length) {
  home();
} else {
  clear();
  const error = element("section", undefined, "panel");
  error.append(element("h1", "تعذّر تحميل الأسئلة"), element("p", "حدّث الصفحة وحاول مرة ثانية. إذا استمرت المشكلة، تأكد من اتصال الإنترنت."), button("إعادة التحميل", () => window.location.reload(), "primary"));
  app.append(error);
}
