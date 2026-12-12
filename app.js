"use strict";

const CATEGORY_LABELS = {
  unit1: "الكون والأرض",
  unit2: "الحضارات",
  unit3: "التخطيط",
  unit4: "العصر النبوي (الدروس ١٣–١٧)"
};
const SCORE_STORAGE_KEY = "social-studies-pages12-131-v1";
const app = document.getElementById("app");
const state = {
  mode: "training", category: "all",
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
  return state.category === "all" ? BANK : BANK.filter(q => q.category === state.category);
}
function readScores() {
  try {
    const value = JSON.parse(localStorage.getItem(SCORE_STORAGE_KEY) || "{}");
    return value && typeof value === "object" && !Array.isArray(value) ? value : {};
  } catch { return {}; }
}
function scoreKey() { return [state.mode, "all", state.category].join(":"); }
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
  return state.category === "all" ? "اختبار شامل" : CATEGORY_LABELS[state.category];
}
function sourceText(q) {
  return "الكتاب: ص " + arabicNumber(q.page) + " • " + q.section +
    (q.lessonTitle ? " • " + q.lessonTitle : "");
}
function home(focusId) {
  const oldScroll = window.scrollY;
  clear(!focusId);
  const hero = element("section", undefined, "hero");
  hero.append(element("h1", "اختبار الاجتماعيات"),
    element("p", arabicNumber(BANK.length) + " فقرة للتدريب والمراجعة"),
    element("p", "أسئلة وأنشطة الصفحات ١٢–١٣١، بترتيب عشوائي في كل محاولة.", "muted"));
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

  const categories = element("div", undefined, "grid category-grid");
  categories.setAttribute("role", "group");
  categories.setAttribute("aria-label", "القسم");
  for (const [category, label] of [["all", "اختبار شامل"], ...Object.entries(CATEGORY_LABELS)]) {
    const count = category === "all" ? BANK.length : BANK.filter(q => q.category === category).length;
    const control = button(label, () => { state.category = category; home("category-" + category); }, "category" + (state.category === category ? " active" : ""));
    control.id = "category-" + category;
    control.setAttribute("aria-pressed", String(state.category === category));
    control.append(element("small", arabicNumber(count) + " فقرة"));
    categories.append(control);
  }
  panel.append(element("h2", "اختر القسم"), categories);

  const pool = filteredPool();
  panel.append(element("p", selectionLabel() + " • " + arabicNumber(pool.length) + " فقرة في هذه المحاولة", "muted start-summary"));
  const best = readScores()[scoreKey()];
  if (typeof best === "number" && best >= 0 && best <= 100) panel.append(element("p", "أفضل نتيجة: " + arabicNumber(best) + "٪", "muted best"));
  const startButton = button("ابدأ " + (state.mode === "training" ? "التدريب" : "الاختبار"), () => start(pool), "primary full start-button");
  startButton.disabled = !pool.length;
  panel.append(startButton);
  if (!pool.length) panel.append(element("p", "لا توجد أسئلة بهذا الاختيار. اختر قسمًا آخر.", "empty-state"));
  app.append(panel);
  const info = element("details", undefined, "info");
  info.append(element("summary", "عن أسئلة هذه المراجعة"), element("p", "تغطي هذه المراجعة أسئلة وأنشطة وتقويم الصفحات ١٢ إلى ١٣١ من كتاب الدراسات الاجتماعية للأول المتوسط. فُصلت الأجزاء والفراغات المستقلة، وأُبقيت الأسئلة المتكررة في مواضعها. الاختبار الشامل يستخدم جميع الفقرات بترتيب عشوائي. حُوّلت الأسئلة المفتوحة والرسم والتطبيقات الشخصية إلى اختيارات للتدريب؛ وتُعرض لها إجابة نموذجية، لأن صياغات أخرى قد تحقق المطلوب. يظهر نص السؤال الأصلي وصفحته والحل بعد الإجابة في التدريب، أو في المراجعة النهائية للاختبار."));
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
  state.items = shuffle(pool).map(q => ({...q, display: q.options.length === 2 && q.options.includes("صح") && q.options.includes("خطأ")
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
function questionImage(q, lazy = false, isAnswer = false) {
  const source = isAnswer ? q.answerImage : q.image;
  if (!source) return null;
  const figure = element("figure", undefined, "figure");
  const image = element("img");
  image.src = source.src;
  image.alt = source.alt || (isAnswer ? "الرسم الموضح للحل" : "الشكل المرفق بالسؤال");
  image.decoding = "async";
  if (lazy) image.loading = "lazy";
  const zoom = element("a");
  zoom.href = source.src;
  zoom.target = "_blank";
  zoom.rel = "noopener";
  zoom.setAttribute("aria-label", "افتح الشكل بالحجم الكامل");
  zoom.append(image);
  figure.append(zoom, element("figcaption", (isAnswer ? "الرسم الموضح للحل" : "الشكل الأصلي المرفق بالسؤال") + " • اضغط الصورة لتكبيرها"));
  return figure;
}
function appendSolution(node, q, review = false) {
  if (q.modelAnswer) node.append(element("p", "إجابة نموذجية: قد توجد إجابات أخرى صحيحة تحقق المطلوب في السؤال الأصلي.", "model-note"));
  if (q.explanation) node.append(element("p", q.explanation, review ? "review-explanation" : "explanation"));
  if (q.answerTable) {
    const table = element("table", undefined, "answer-table");
    const caption = element("caption", "نموذج الجدول المطلوب");
    const head = element("thead");
    const header = element("tr");
    for (const label of q.answerTable.headers) {
      const cell = element("th", label);
      cell.setAttribute("scope", "col");
      header.append(cell);
    }
    head.append(header);
    const body = element("tbody");
    for (const row of q.answerTable.rows) {
      const line = element("tr");
      for (const value of row) line.append(element("td", value));
      body.append(line);
    }
    table.append(caption, head, body);
    const wrapper = element("div", undefined, "table-wrapper");
    wrapper.append(table);
    node.append(wrapper);
  }
  const answerImage = questionImage(q, review, true);
  if (answerImage) node.append(answerImage);
  node.append(element("p", sourceText(q), "source"));
  if (q.original) {
    const source = element("details", undefined, "original-prompt");
    source.append(element("summary", "السؤال الأصلي وحلّه"), element("p", q.original));
    if (q.context) source.append(element("p", q.context, "source-context"));
    if (q.answer) source.append(element("p", (q.modelAnswer ? "نموذج الإجابة: " : "الإجابة: ") + q.answer, "original-answer"));
    node.append(source);
  }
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
  panel.append(progress, element("p", state.mode === "training" ? CATEGORY_LABELS[q.category] || "الاجتماعيات" : "اختر إجابة واحدة", "label question-label"));
  const heading = questionTitle(q);
  heading.id = "question-heading";
  panel.append(heading);
  if (q.passage) {
    const passage = element("blockquote", q.passage, "question-passage");
    passage.setAttribute("aria-label", "النص المرفق بالسؤال");
    panel.append(passage);
  }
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
    appendSolution(feedback, q);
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
    element("p", arabicNumber(correctCount) + " صحيحة من " + arabicNumber(total) + " فقرة", "result-count"),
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
    if (q.passage) review.append(element("blockquote", q.passage, "question-passage"));
    const image = questionImage(q, true);
    if (image) review.append(image);
    review.append(element("p", "إجابتك: " + answer.chosen, "review-answer " + (correct ? "correcttext" : "wrongtext")));
    review.append(element("p", "الصواب: " + q.correct, "review-answer correcttext"));
    appendSolution(review, q, true);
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
