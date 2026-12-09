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
  attemptKey: "", attemptLabel: ""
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
function makeSelect(id, labelText, values, current, onChange) {
  const field = element("div", undefined, "field");
  const label = element("label", labelText);
  label.htmlFor = id;
  const select = element("select");
  select.id = id;
  for (const [value, label] of values) {
    const option = element("option", label);
    option.value = String(value);
    select.append(option);
  }
  select.value = current;
  select.addEventListener("change", () => onChange(select.value));
  field.append(label, select);
  return field;
}
function home(focusId) {
  clear(!focusId);
  const modelNumbers = [...new Set(BANK.map(q => q.model))].sort((a, b) => a - b);
  const hero = element("section", undefined, "hero");
  hero.append(element("p", "مراجعة العلوم · الأول المتوسط", "eyebrow"),
    element("h1", "تدرّب، ثم اختبر نفسك"),
    element("p", "أسئلة ملفك مع الحل والشرح. اختر نموذجًا كاملًا، أو راجع جميع النماذج في محاولة واحدة.", "intro"));
  const meta = element("div", undefined, "hero-meta");
  meta.append(element("span", arabicNumber(BANK.length) + " فقرة من الملف"),
    element("span", arabicNumber(modelNumbers.length) + " نماذج"), element("span", "تصحيح ومراجعة للأخطاء"));
  hero.append(meta);
  app.append(hero);

  const modesPanel = element("section", undefined, "panel");
  const modesTitle = element("h2", undefined, "step-title");
  modesTitle.append(element("span", "١", "step-number"), document.createTextNode("اختر طريقة المذاكرة"));
  const modes = element("div", undefined, "mode-grid");
  for (const [mode, name, detail] of [["training", "تدريب", "تصحيح وشرح بعد كل إجابة"], ["exam", "اختبار", "النتيجة بعد إكمال المحاولة"]]) {
    const control = button("", () => { state.mode = mode; home("mode-" + mode); }, "mode-card" + (state.mode === mode ? " active" : ""));
    control.id = "mode-" + mode;
    control.setAttribute("aria-pressed", String(state.mode === mode));
    control.append(element("strong", name), element("small", detail));
    modes.append(control);
  }
  modesPanel.append(modesTitle, modes, element("p", state.mode === "training"
    ? "يظهر خط تحت الكلمة المهمة، ثم تعرف الحل وسببه بعد اختيار إجابتك."
    : "تجيب بدون خطوط أو تلميحات؛ يظهر الحل والشرح في المراجعة النهائية.", "mode-description"));
  app.append(modesPanel);

  const settings = element("section", undefined, "panel");
  const settingsTitle = element("h2", undefined, "step-title");
  settingsTitle.append(element("span", "٢", "step-number"), document.createTextNode("حدد أسئلتك"));
  settings.append(settingsTitle);
  const fields = element("div", undefined, "fields");
  const modelValues = [["all", "جميع النماذج · " + arabicNumber(BANK.length) + " فقرة"],
    ...modelNumbers.map(model => [String(model), "النموذج " + arabicNumber(model) + " · " + arabicNumber(BANK.filter(q => q.model === model).length) + " فقرة"])];
  fields.append(makeSelect("model", "النموذج", modelValues, state.model, value => {
    state.model = value;
    state.category = "all";
    home("model");
  }));
  const modelPool = BANK.filter(q => state.model === "all" || q.model === Number(state.model));
  const categories = [["all", "كل الموضوعات"], ...Object.entries(CATEGORY_LABELS)
    .filter(([key]) => modelPool.some(q => q.category === key))
    .map(([key, name]) => [key, name + " · " + arabicNumber(modelPool.filter(q => q.category === key).length)])];
  fields.append(makeSelect("category", "الموضوع", categories, state.category, value => {
    state.category = value;
    home("category");
  }));
  settings.append(fields);
  const orderField = makeSelect("order", "ترتيب الأسئلة", [["shuffle", "عشوائي في كل محاولة"], ["source", "حسب ترتيب الملف"]], state.order, value => {
    state.order = value;
    home("order");
  });
  orderField.classList.add("order-field");
  settings.append(orderField);
  const pool = filteredPool();
  const summary = element("div", undefined, "start-summary");
  summary.append(element("strong", "محاولتك: " + arabicNumber(pool.length) + " فقرة"));
  const best = readScores()[scoreKey()];
  if (typeof best === "number" && best >= 0 && best <= 100) summary.append(element("span", "أفضل نتيجة لهذا الاختيار: " + arabicNumber(best) + "٪", "best"));
  settings.append(summary);
  const startButton = button("ابدأ " + (state.mode === "training" ? "التدريب" : "الاختبار"), () => start(pool), "primary full start-button");
  startButton.disabled = !pool.length;
  settings.append(startButton);
  if (!pool.length) settings.append(element("p", "لا توجد أسئلة بهذا الاختيار. اختر موضوعًا آخر.", "empty-state"));
  app.append(settings);
  const info = element("details", undefined, "info");
  info.append(element("summary", "عن أسئلة هذه المراجعة"), element("p", "تتضمن المراجعة جميع فقرات النماذج المرفقة، مع إبقاء الأسئلة المتكررة في نماذجها. استُخدمت الصور الأصلية، وحُوّلت الإجابات القصيرة والتصنيف والحساب إلى اختيارات لتسهيل التصحيح. خيارات الاختيار من متعدد وبنوك المصطلحات مأخوذة من الملف. يظهر مرجع كل فقرة بعد الإجابة في التدريب، أو في المراجعة النهائية."));
  app.append(info);
  if (focusId) document.getElementById(focusId)?.focus({preventScroll: true});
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
  const toolbar = element("div", undefined, "question-toolbar");
  toolbar.append(button("القائمة", leave, "quiet"), element("span", (state.retry ? "إعادة الأخطاء" : state.mode === "training" ? "تدريب" : "اختبار") +
    " · " + arabicNumber(state.position + 1) + " / " + arabicNumber(state.items.length), "question-position"));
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
  panel.append(progress, element("p", state.mode === "training" ? CATEGORY_LABELS[q.category] || "العلوم" : "اختر إجابة واحدة", "question-label"));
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
    const control = button("", () => {
      if (state.mode === "training" && state.choice !== null) return;
      state.choice = option;
      renderQuestion(true);
    }, className);
    const dot = element("span", revealed && option === q.correct ? "✓" : revealed && option === state.choice ? "×" : "", "option-dot");
    dot.setAttribute("aria-hidden", "true");
    control.append(dot, element("span", option, "option-text"));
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
  const next = button(state.position === state.items.length - 1 ? "إنهاء المحاولة وعرض النتيجة" : "السؤال التالي", () => {
    if (state.choice === null) return;
    state.answers.push({q, chosen: state.choice});
    state.position++;
    state.choice = null;
    renderQuestion();
  }, "primary full next-button");
  next.disabled = state.choice === null;
  panel.append(next, element("p", state.mode === "exam" ? "تقدر تغيّر اختيارك قبل الانتقال للسؤال التالي." : state.choice === null ? "اختر إجابتك أولًا ليظهر الحل والشرح." : "راجع الحل، ثم انتقل للسؤال التالي.", "question-hint"));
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
  panel.append(element("p", state.attemptLabel, "result-kicker"));
  const heading = element("h1", state.retry ? "نتيجة إعادة الأخطاء" : "نتيجة المحاولة");
  panel.append(heading, element("div", arabicNumber(score) + "٪", "score"),
    element("p", arabicNumber(correctCount) + " إجابة صحيحة من " + arabicNumber(total), "result-count"),
    element("p", mistakes.length ? "راجع الحلول أدناه، ثم جرّب الأسئلة التي أخطأت فيها." : "أجبت عن جميع أسئلة هذه المحاولة إجابة صحيحة.", "muted"));
  if (state.retry) panel.append(element("p", "هذه النتيجة تخص الأسئلة المعادة فقط.", "muted"));
  const actions = element("div", undefined, "result-actions");
  if (mistakes.length) actions.append(button("إعادة الأسئلة الخاطئة (" + arabicNumber(mistakes.length) + ")", () => start(mistakes.map(a => a.q), true), "primary"));
  actions.append(button("محاولة جديدة", () => start(filteredPool()), mistakes.length ? "" : "primary"), button("العودة للقائمة", () => home()));
  panel.append(actions);
  app.append(panel);
  const reviewPanel = element("section", undefined, "panel review-panel");
  const reviewHeading = element("div", undefined, "review-heading");
  reviewHeading.append(element("h2", "مراجعة الإجابات"), element("span", arabicNumber(total) + " فقرة", "muted"));
  reviewPanel.append(reviewHeading);
  for (const answer of state.answers) {
    const q = answer.q;
    const correct = answer.chosen === q.correct;
    const review = element("article", undefined, "review");
    review.append(element("span", correct ? "صحيحة ✓" : "تحتاج مراجعة", "review-status" + (correct ? "" : " error")), element("p", sourceText(q), "source"), element("h3", q.question));
    const image = questionImage(q, true);
    if (image) review.append(image);
    review.append(element("p", "إجابتك: " + answer.chosen, "review-answer " + (correct ? "correcttext" : "wrongtext")));
    if (!correct) review.append(element("p", "الإجابة الصحيحة: " + q.correct, "review-answer correcttext"));
    if (q.explanation) review.append(element("p", q.explanation, "review-explanation"));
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
