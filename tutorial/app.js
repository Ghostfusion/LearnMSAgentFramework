/* Microsoft Agent Framework Field Manual — application logic (vanilla JS, no build step). */
(function () {
  "use strict";

  const META = window.COURSE_META;
  const WEEKS = window.WEEKS || [];
  const RESOURCES = window.RESOURCES || [];
  const LAB_DATA = window.LAB_DATA || {};
  const FINAL_EXAM = window.FINAL_EXAM || { questions: [] };

  const STORAGE_KEY = "maf-field-manual-v1";
  const PATTERN_LABELS = {
    sequential: "Sequential",
    concurrent: "Concurrent",
    handoff: "Handoff",
    groupchat: "Group chat",
    magentic: "Magentic"
  };
  const PROTOCOL_LABELS = { mcp: "MCP", a2a: "A2A", agui: "AG-UI" };

  const app = document.getElementById("app");
  const sidebar = document.getElementById("sidebar");
  const sidebarNav = document.getElementById("sidebarNav");
  const scrim = document.getElementById("sidebarScrim");
  const topbarTitle = document.getElementById("topbarTitle");
  const topbarLabel = document.getElementById("topbarProgressLabel");
  const topbarFill = document.getElementById("topbarProgressFill");

  const ALL_LESSONS = [];
  WEEKS.forEach((week) => {
    week.lessons.forEach((lesson) => {
      ALL_LESSONS.push({ lesson, week });
    });
  });
  const LESSON_MAP = new Map(ALL_LESSONS.map((item) => [item.lesson.id, item]));

  function defaultState() {
    return {
      quiz: {},
      labs: {},
      exam: { answers: {}, submitted: false, score: 0 },
      lastLesson: null,
      loop: { step: 0, decision: null },
      capstone: "support"
    };
  }

  let state = loadState();

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaultState();
      const parsed = JSON.parse(raw);
      return Object.assign(defaultState(), parsed, {
        exam: Object.assign(defaultState().exam, parsed.exam || {}),
        loop: Object.assign(defaultState().loop, parsed.loop || {})
      });
    } catch (error) {
      return defaultState();
    }
  }

  function save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (error) {
      /* Storage may be unavailable in private/embedded contexts; progress remains in memory. */
    }
  }

  /* ---------- Data helpers ---------- */

  function escapeHtml(value) {
    return String(value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function findLesson(id) {
    return LESSON_MAP.get(id) || null;
  }

  function isLessonComplete(id) {
    const item = findLesson(id);
    if (!item) return false;
    return item.lesson.quiz.every((_, index) => state.quiz[`${id}-q${index}`] && state.quiz[`${id}-q${index}`].correct);
  }

  function completedLessonCount() {
    return ALL_LESSONS.filter(({ lesson }) => isLessonComplete(lesson.id)).length;
  }

  function totalLabSteps() {
    return ALL_LESSONS.reduce((total, { lesson }) => total + (lesson.lab ? lesson.lab.steps.length : 0), 0);
  }

  function doneLabSteps() {
    return ALL_LESSONS.reduce((total, { lesson }) => {
      if (!lesson.lab) return total;
      return total + lesson.lab.steps.filter((_, index) => state.labs[`lab-${lesson.id}-${index}`]).length;
    }, 0);
  }

  function lessonLabProgress(id) {
    const item = findLesson(id);
    if (!item || !item.lesson.lab) return { done: 0, total: 0 };
    const total = item.lesson.lab.steps.length;
    const done = item.lesson.lab.steps.filter((_, index) => state.labs[`lab-${id}-${index}`]).length;
    return { done, total };
  }

  function getMastery() {
    const lessonPct = ALL_LESSONS.length ? completedLessonCount() / ALL_LESSONS.length : 0;
    const labPct = totalLabSteps() ? doneLabSteps() / totalLabSteps() : 0;
    return Math.round((lessonPct * 0.8 + labPct * 0.2) * 100);
  }

  function getXp() {
    const examCorrect = state.exam.submitted ? state.exam.score : 0;
    return completedLessonCount() * 100 + doneLabSteps() * 10 + examCorrect * 10;
  }

  function firstIncompleteLesson() {
    const next = ALL_LESSONS.find(({ lesson }) => !isLessonComplete(lesson.id));
    return next || ALL_LESSONS[0];
  }

  function nextLessonId(id) {
    const index = ALL_LESSONS.findIndex(({ lesson }) => lesson.id === id);
    if (index < 0 || index === ALL_LESSONS.length - 1) return null;
    return ALL_LESSONS[index + 1].lesson.id;
  }

  function prevLessonId(id) {
    const index = ALL_LESSONS.findIndex(({ lesson }) => lesson.id === id);
    if (index <= 0) return null;
    return ALL_LESSONS[index - 1].lesson.id;
  }

  function weekCompletion(weekId) {
    const week = WEEKS.find((item) => item.id === weekId);
    if (!week) return { done: 0, total: 0 };
    return {
      done: week.lessons.filter((lesson) => isLessonComplete(lesson.id)).length,
      total: week.lessons.length
    };
  }

  /* ---------- Chrome: sidebar, topbar, progress ---------- */

  function currentWeekIdFromLesson(id) {
    const item = findLesson(id);
    return item ? item.week.id : null;
  }

  function renderSidebar(route) {
    const activeLessonId = route.page === "lesson" ? route.id : null;
    const activeWeekId = activeLessonId ? currentWeekIdFromLesson(activeLessonId) : route.page === "week" ? route.id : null;

    let html = "";
    html += `<div class="nav-section-label">Course</div>`;
    html += `<a class="nav-link ${route.page === "home" ? "active" : ""}" href="#/home"><span class="nav-index">00</span> Overview</a>`;

    WEEKS.forEach((week) => {
      const progress = weekCompletion(week.id);
      const shouldOpen = activeWeekId === week.id || (!activeWeekId && state.lastLesson && currentWeekIdFromLesson(state.lastLesson) === week.id);
      html += `<details class="week-group" ${shouldOpen ? "open" : ""}>`;
      html += `<summary><span class="week-num">0${week.number}</span><span>Week ${week.number} · ${escapeHtml(week.title)}</span></summary>`;
      html += `<div class="week-lessons">`;
      week.lessons.forEach((lesson) => {
        const done = isLessonComplete(lesson.id);
        html += `<a class="nav-link ${activeLessonId === lesson.id ? "active" : ""}" href="#/lesson/${lesson.id}">
          <span class="nav-index">${lesson.id}</span>
          <span>${escapeHtml(lesson.title)}</span>
          ${done ? '<span class="nav-check">done</span>' : ""}
        </a>`;
      });
      html += `<div class="nav-section-label" style="margin:8px 10px 2px;color:#8e8172">${progress.done}/${progress.total} lessons done</div>`;
      html += `</div></details>`;
    });

    html += `<div class="nav-section-label">Practice</div>`;
    html += `<a class="nav-link ${route.page === "labs" ? "active" : ""}" href="#/labs/agent-loop"><span class="nav-index">L</span> Interactive labs</a>`;
    html += `<a class="nav-link ${route.page === "exam" ? "active" : ""}" href="#/exam"><span class="nav-index">E</span> Final exam ${state.exam.submitted ? `<span class="nav-check">${state.exam.score}/${FINAL_EXAM.questions.length}</span>` : ""}</a>`;
    html += `<a class="nav-link ${route.page === "sources" ? "active" : ""}" href="#/sources"><span class="nav-index">S</span> Source library</a>`;

    html += `<div class="nav-section-label">Project</div>`;
    html += `<a class="nav-link" href="https://github.com/Ghostfusion/LearnMSAgentFramework" target="_blank" rel="noopener noreferrer"><span class="nav-index">G</span> GitHub repository <span class="nav-ext">↗</span></a>`;
    html += `<a class="nav-link" href="https://github.com/Ghostfusion/LearnMSAgentFramework/tree/main/companion" target="_blank" rel="noopener noreferrer"><span class="nav-index">P</span> Python companion <span class="nav-ext">↗</span></a>`;

    sidebarNav.innerHTML = html;
  }

  function renderChrome(route, title) {
    const mastery = getMastery();
    topbarTitle.textContent = title || "Overview";
    topbarLabel.textContent = `${mastery}%`;
    topbarFill.style.width = `${mastery}%`;
    renderSidebar(route);
  }

  function updateChromeProgress() {
    const mastery = getMastery();
    topbarLabel.textContent = `${mastery}%`;
    topbarFill.style.width = `${mastery}%`;
  }

  function openSidebar() {
    sidebar.classList.add("open");
    scrim.hidden = false;
    document.getElementById("menuBtn").setAttribute("aria-expanded", "true");
  }

  function closeSidebar() {
    sidebar.classList.remove("open");
    scrim.hidden = true;
    document.getElementById("menuBtn").setAttribute("aria-expanded", "false");
  }

  /* ---------- Home ---------- */

  function renderHome() {
    const mastery = getMastery();
    const completed = completedLessonCount();
    const labsDone = doneLabSteps();
    const labsTotal = totalLabSteps();
    const continueItem = state.lastLesson && !isLessonComplete(state.lastLesson) ? findLesson(state.lastLesson) : firstIncompleteLesson();
    const continueId = continueItem ? continueItem.lesson.id : "1.1";
    const ctaLabel = state.lastLesson ? "Continue where you left off" : "Start Week 1";

    const facts = META.quickFacts
      .map((fact) => `<div class="fact"><strong>${escapeHtml(fact.value)}</strong><span>${escapeHtml(fact.label)}</span></div>`)
      .join("");

    const pillars = META.pillars
      .map(
        (pillar, index) => `<article class="pillar" data-num="0${index + 1}">
          <span class="tagline">${escapeHtml(pillar.tag)}</span>
          <h3>${escapeHtml(pillar.name)}</h3>
          <p>${escapeHtml(pillar.body)}</p>
        </article>`
      )
      .join("");

    const weekCards = WEEKS.map((week) => {
      const progress = weekCompletion(week.id);
      const lessons = week.lessons
        .map(
          (lesson) => `<li><a href="#/lesson/${lesson.id}">
            <span class="idx">${lesson.id}</span>
            <span>${escapeHtml(lesson.title)}</span>
            ${isLessonComplete(lesson.id) ? '<span class="done">done</span>' : ""}
          </a></li>`
        )
        .join("");
      return `<article class="week-card" style="--week-accent:${week.accent}">
        <div class="week-card-head">
          <div>
            <div class="week-label">Week ${week.number} · ${week.duration || "5 lessons"}</div>
            <h3>${escapeHtml(week.title)}</h3>
            <p class="week-sub">${escapeHtml(week.subtitle)}</p>
          </div>
          <div class="week-num-big">0${week.number}</div>
        </div>
        <ul class="week-lesson-list">${lessons}</ul>
        <div class="week-card-foot">
          <span>${progress.done} of ${progress.total} lessons complete</span>
          <a class="btn btn-sm btn-ghost" href="#/week/${week.id}">Open week</a>
        </div>
      </article>`;
    }).join("");

    const how = META.howItWorks
      .map(
        (item, index) => `<article class="how-card">
          <span class="step">Step 0${index + 1}</span>
          <h3>${escapeHtml(item.title)}</h3>
          <p>${escapeHtml(item.body)}</p>
        </article>`
      )
      .join("");

    app.innerHTML = `
      <section class="hero">
        <div class="hero-copy">
          <div class="kicker">${escapeHtml(META.kicker)}</div>
          <h1 class="display">Build <span class="accent">agents</span> that <span class="outline">survive</span> production.</h1>
          <p class="hero-sub">${escapeHtml(META.subtitle)}</p>
          <div class="hero-actions">
            <a class="btn btn-primary" href="#/lesson/${continueId}">${ctaLabel} <span aria-hidden="true">→</span></a>
            <a class="btn" href="#/labs/agent-loop">Try an interactive lab</a>
            <a class="btn btn-ghost" href="https://github.com/Ghostfusion/LearnMSAgentFramework/tree/main/companion" target="_blank" rel="noopener noreferrer">Python companion <span aria-hidden="true">↗</span></a>
          </div>
          <div class="hero-stamp">
            <span class="stamp">Research-backed</span>
            <span>${escapeHtml(META.researchDate)} · ${completed}/20 lessons · ${labsDone}/${labsTotal} lab steps · ${getXp()} XP</span>
          </div>
        </div>
        <div class="hero-side">
          <div class="hero-card" aria-label="Example execution trace">
            <div class="trace-line"><div class="t">01 / RUN</div><div><strong>Session loaded</strong><span>history + user tier context injected</span></div></div>
            <div class="trace-line"><div class="t">02 / MODEL</div><div><strong>Tool call → get_order_status</strong><span>schema validated before execution</span></div></div>
            <div class="trace-line"><div class="t">03 / TOOL</div><div><strong>Result returned to model</strong><span>read-only · auto-approved</span></div></div>
            <div class="trace-line"><div class="t">04 / GATE</div><div><strong>Approval requested → issue_refund</strong><span>run paused · bound to session</span></div></div>
            <div class="trace-line"><div class="t">05 / END</div><div><strong>Final answer + trace span</strong><span class="trace-ok">policy pass · retry-safe</span></div></div>
          </div>
        </div>
      </section>

      <div class="quick-facts">${facts}</div>

      <div class="section-head">
        <div><div class="kicker">Your expedition</div><h2>Four weeks, one buildable system</h2></div>
        <p>Read the field notes, run the labs with checkboxes, pass the checkpoints, and finish with a production-ready capstone.</p>
      </div>
      <div class="progress-layout">
        <div class="ring-wrap">
          <div class="progress-ring" style="--p:${mastery}">
            <div class="progress-ring-copy"><strong>${mastery}%</strong><span>Mastery</span></div>
          </div>
        </div>
        <div class="progress-copy">
          <h3>${mastery === 100 ? "Course complete. Go ship something." : mastery === 0 ? "Start with the big picture." : "You are making progress."}</h3>
          <p>Mastery weights lesson checkpoints at 80% and hands-on lab steps at 20%. Your final exam score and local progress stay in this browser.</p>
          <div class="progress-metrics">
            <div><strong>${completed}/20</strong><span>Lessons complete</span></div>
            <div><strong>${labsDone}/${labsTotal}</strong><span>Lab steps checked</span></div>
            <div><strong>${getXp()}</strong><span>Experience points</span></div>
            <div><strong>${state.exam.submitted ? `${state.exam.score}/${FINAL_EXAM.questions.length}` : "—"}</strong><span>Final exam</span></div>
          </div>
        </div>
      </div>

      <div class="section-head">
        <div><div class="kicker">Mental model</div><h2>The four pillars</h2></div>
        <p>Everything in Agent Framework composes around these four areas. You will touch each one in the next four weeks.</p>
      </div>
      <div class="pillars-grid">${pillars}</div>

      <div class="section-head">
        <div><div class="kicker">Curriculum</div><h2>Choose your week</h2></div>
        <p>Each week ends with a design lab that feeds directly into the capstone.</p>
      </div>
      <div class="week-cards">${weekCards}</div>

      <div class="section-head">
        <div><div class="kicker">How it works</div><h2>Learn by closing loops</h2></div>
      </div>
      <div class="how-grid">${how}</div>

      <div class="snapshot">
        <div>
          <h3>Research snapshot</h3>
          <p>${escapeHtml(META.versionNote)} The source library collects every primary link used to build this course.</p>
        </div>
        <div class="snapshot-date">v1.0 GA · April 2026<br>Curated 31 Dec 2026</div>
      </div>
    `;
    renderChrome({ page: "home" }, "Overview");
  }

  /* ---------- Week overview ---------- */

  function renderWeek(weekId) {
    const week = WEEKS.find((item) => item.id === weekId);
    if (!week) {
      renderHome();
      return;
    }
    const progress = weekCompletion(week.id);
    const cards = week.lessons
      .map(
        (lesson) => `<article class="scenario-card">
          <h3>Lesson ${lesson.id} · ${escapeHtml(lesson.duration)}</h3>
          <p><strong>${escapeHtml(lesson.title)}</strong><br>${escapeHtml(lesson.summary)}</p>
          <div class="choice-row">
            <a class="btn btn-sm ${isLessonComplete(lesson.id) ? "btn-ghost" : "btn-primary"}" href="#/lesson/${lesson.id}">${isLessonComplete(lesson.id) ? "Review" : "Open lesson"}</a>
            ${isLessonComplete(lesson.id) ? '<span class="tag tag-success">Complete</span>' : '<span class="tag">Not complete</span>'}
          </div>
        </article>`
      )
      .join("");

    app.innerHTML = `
      <div class="page-head">
        <div class="kicker">Week ${week.number} · ${progress.done}/${progress.total} complete</div>
        <h1>${escapeHtml(week.title)}</h1>
        <p>${escapeHtml(week.subtitle)}</p>
      </div>
      <div class="scenario-grid">${cards}</div>
      <div class="exam-actions">
        <a class="btn btn-primary" href="#/lesson/${week.lessons[0].id}">Start lesson ${week.lessons[0].id}</a>
        <a class="btn btn-ghost" href="#/home">Back to overview</a>
      </div>
    `;
    renderChrome({ page: "week", id: week.id }, `Week ${week.number} · ${week.title}`);
  }

  /* ---------- Lesson rendering ---------- */

  function renderSection(section) {
    switch (section.type) {
      case "p":
        return `<p>${section.html}</p>`;
      case "h3":
        return `<h3>${escapeHtml(section.text)}</h3>`;
      case "list":
        return `<ul class="content-list">${section.items.map((item) => `<li>${item}</li>`).join("")}</ul>`;
      case "callout":
        return `<aside class="callout callout-${section.tone}">
          <div class="callout-label">${escapeHtml(section.title)}</div>
          <p>${section.html}</p>
        </aside>`;
      case "table":
        return `<div class="table-wrap"><table>
          <thead><tr>${section.headers.map((h) => `<th>${escapeHtml(h)}</th>`).join("")}</tr></thead>
          <tbody>${section.rows.map((row) => `<tr>${row.map((cell) => `<td>${cell}</td>`).join("")}</tr>`).join("")}</tbody>
        </table></div>`;
      case "code":
        return `<div class="code-block">
          <div class="code-head"><span><span class="code-lang">${escapeHtml(section.lang)}</span>${escapeHtml(section.title || "")}</span><button class="code-copy" type="button" data-copy>Copy</button></div>
          <pre><code>${escapeHtml(section.code)}</code></pre>
        </div>`;
      default:
        return "";
    }
  }

  function renderQuiz(lesson) {
    const questions = lesson.quiz
      .map((question, qIndex) => {
        const key = `${lesson.id}-q${qIndex}`;
        const answer = state.quiz[key];
        const locked = answer && answer.correct;
        const options = question.options
          .map((option, optIndex) => {
            const letter = String.fromCharCode(65 + optIndex);
            let classes = "option";
            if (answer) {
              if (answer.correct && optIndex === question.answer) classes += " correct";
              else if (!answer.correct && optIndex === answer.selected) classes += " wrong";
              if (answer.correct && optIndex === answer.selected) classes += " correct";
            }
            return `<button class="${classes}" type="button" data-qkey="${key}" data-opt="${optIndex}" ${locked ? "disabled" : ""}>
              <span class="letter">${letter}</span><span>${escapeHtml(option)}</span>
            </button>`;
          })
          .join("");
        const feedback = answer
          ? answer.correct
            ? `<div class="quiz-feedback good"><strong>Correct.</strong> ${escapeHtml(question.explain)}</div>`
            : `<div class="quiz-feedback bad"><strong>Not quite.</strong> Re-read the field note and try again.</div>`
          : "";
        return `<div class="quiz-question" data-question="${key}">
          <div class="q-label">Checkpoint ${qIndex + 1}</div>
          <p class="q-text">${escapeHtml(question.q)}</p>
          <div class="quiz-options">${options}</div>
          ${feedback}
        </div>`;
      })
      .join("");
    return `<section class="quiz-block">
      <h3>Checkpoint</h3>
      <p class="lab-intro">Answer every question correctly to mark this lesson complete. You can retry a wrong answer.</p>
      ${questions}
    </section>`;
  }

  function renderLesson(id) {
    const item = findLesson(id);
    if (!item) {
      renderHome();
      return;
    }
    const { lesson, week } = item;
    state.lastLesson = id;
    save();

    const labProgress = lessonLabProgress(id);
    const prev = prevLessonId(id);
    const next = nextLessonId(id);
    const complete = isLessonComplete(id);

    const sectionsHtml = lesson.sections.map(renderSection).join("");
    const labSteps = lesson.lab.steps
      .map((step, stepIndex) => {
        const key = `lab-${id}-${stepIndex}`;
        const checked = state.labs[key] ? "checked" : "";
        return `<label class="lab-step">
          <input type="checkbox" data-lab-key="${key}" ${checked}>
          <span class="lab-box" aria-hidden="true">✓</span>
          <span class="lab-text">${step}</span>
        </label>`;
      })
      .join("");

    const sources = lesson.sources
      .map((source) => `<li><a href="${source.url}" target="_blank" rel="noopener noreferrer">${escapeHtml(source.label)}</a></li>`)
      .join("");

    const prevLink = prev && findLesson(prev)
      ? `<a href="#/lesson/${prev}"><span class="nav-hint">← Previous</span><span class="nav-title">${escapeHtml(findLesson(prev).lesson.title)}</span></a>`
      : `<a href="#/home"><span class="nav-hint">← Back</span><span class="nav-title">Course overview</span></a>`;
    const nextLink = next && findLesson(next)
      ? `<a class="nav-next" href="#/lesson/${next}"><span class="nav-hint">Next →</span><span class="nav-title">${escapeHtml(findLesson(next).lesson.title)}</span></a>`
      : `<a class="nav-next" href="#/exam"><span class="nav-hint">Next →</span><span class="nav-title">Final exam</span></a>`;

    app.innerHTML = `
      <nav class="breadcrumb" aria-label="Breadcrumb">
        <a href="#/home">Overview</a><span>/</span><a href="#/week/${week.id}">Week ${week.number} · ${escapeHtml(week.title)}</a><span>/</span><span>Lesson ${lesson.id}</span>
      </nav>
      <header class="lesson-header">
        <div>
          <div class="kicker">Week ${week.number}, day ${lesson.day}</div>
          <h1>${escapeHtml(lesson.title)}</h1>
          <p class="lesson-summary">${escapeHtml(lesson.summary)}</p>
          <div class="lesson-meta">
            <span class="tag">${escapeHtml(lesson.duration)}</span>
            <span class="tag">${escapeHtml(lesson.level)}</span>
            ${complete ? '<span class="tag tag-success">Complete</span>' : '<span class="tag tag-warning">In progress</span>'}
          </div>
        </div>
        <aside class="lesson-side" aria-label="Lesson details">
          <div class="side-row"><span>Status</span><span data-side-status>${complete ? "Complete" : "In progress"}</span></div>
          <div class="side-row"><span>Lab</span><span>${labProgress.done}/${labProgress.total}</span></div>
          <div class="side-row"><span>Week</span><span>${week.number} / 4</span></div>
          <div class="side-row"><span>Lesson</span><span>${lesson.id}</span></div>
        </aside>
      </header>
      <div class="content-layout">
        <article class="lesson-body">
          ${sectionsHtml}
          <section class="lesson-lab">
            <h3>${escapeHtml(lesson.lab.title)}</h3>
            <p class="lab-intro">Check off steps as you complete them in your own environment. Boxes persist in this browser.</p>
            <div class="lab-steps">${labSteps}</div>
          </section>
          ${renderQuiz(lesson)}
          <section class="lesson-sources">
            <h3>Primary sources</h3>
            <ul class="source-list">${sources}</ul>
          </section>
          <nav class="lesson-nav" aria-label="Lesson navigation">${prevLink}${nextLink}</nav>
        </article>
        <aside class="lesson-rail" aria-label="Lesson sidebar">
          <div class="rail-card">
            <h4>By the end</h4>
            <ul>${lesson.objectives.map((objective) => `<li>${escapeHtml(objective)}</li>`).join("")}</ul>
          </div>
          <div class="rail-card">
            <h4>Lab progress</h4>
            <div class="rail-progress"><span data-lab-rail style="width:${labProgress.total ? (labProgress.done / labProgress.total) * 100 : 0}%"></span></div>
            <div class="rail-meta"><span data-lab-count>${labProgress.done}</span> / ${labProgress.total} steps checked</div>
          </div>
          <div class="rail-card">
            <h4>Lesson status</h4>
            <div class="rail-meta" data-rail-status>${complete ? "Checkpoint passed." : "Complete the checkpoint to finish."}</div>
          </div>
          <div class="rail-card rail-next">
            <h4>Up next</h4>
            ${next && findLesson(next)
              ? `<a href="#/lesson/${next}">${escapeHtml(findLesson(next).lesson.title)} →</a>`
              : `<a href="#/exam">Final exam →</a>`}
          </div>
        </aside>
      </div>
    `;
    renderChrome({ page: "lesson", id }, `${lesson.id} · ${lesson.title}`);
  }

  /* ---------- Interactive labs ---------- */

  function renderLabTabs(activeTab) {
    const tabs = [
      { id: "agent-loop", label: "Agent loop simulator" },
      { id: "pattern", label: "Workflow pattern picker" },
      { id: "protocol", label: "Protocol classifier" },
      { id: "capstone", label: "Capstone architect" }
    ];
    return `<nav class="lab-tabs" aria-label="Interactive labs">${tabs
      .map((tab) => `<a class="lab-tab ${activeTab === tab.id ? "active" : ""}" href="#/labs/${tab.id}">${escapeHtml(tab.label)}</a>`)
      .join("")}</nav>`;
  }

  function renderLabs(tab) {
    const validTabs = ["agent-loop", "pattern", "protocol", "capstone"];
    const active = validTabs.includes(tab) ? tab : "agent-loop";

    let panel = "";
    if (active === "agent-loop") panel = renderAgentLoopLab();
    else if (active === "pattern") panel = renderPatternLab();
    else if (active === "protocol") panel = renderProtocolLab();
    else panel = renderCapstoneLab();

    app.innerHTML = `
      <div class="page-head">
        <div class="kicker">Interactive labs</div>
        <h1>Move the pieces.</h1>
        <p>Four small simulators for the decisions you will make in production: approvals, orchestration, protocol boundaries, and capstone architecture.</p>
      </div>
      ${renderLabTabs(active)}
      ${panel}
    `;
    renderChrome({ page: "labs" }, `Labs · ${active.replace("-", " ")}`);
  }

  function renderAgentLoopLab() {
    const data = LAB_DATA.agentLoop;
    const steps = data.steps;
    const current = Math.min(state.loop.step || 0, steps.length - 1);
    const step = steps[current];
    const decision = state.loop.decision;
    const isApprovalStep = Boolean(step.approval);
    const awaitingDecision = isApprovalStep && decision === null;
    const body = current === 5 && decision === false
      ? "The human rejected the refund. The run resumes with a denial tool result; the model explains that no refund was issued and offers the next step."
      : current === 5 && decision === true
        ? "The human approved the refund. The run resumes with the approval response bound to this pending request; the tool executes once and returns its result to the model."
        : step.body;
    const trace = current === 5 && decision !== null
      ? `${step.trace} · decision=${decision ? "approved" : "rejected"}`
      : step.trace;

    const history = steps
      .slice(0, current + 1)
      .map(
        (item, index) => `<div class="sim-history-item ${index < current ? "done" : "current"}">
          <span class="n">0${index + 1}</span>
          <span><strong>${escapeHtml(item.title)}</strong><span>${escapeHtml(item.phase)}</span></span>
        </div>`
      )
      .join("");

    const controls = [];
    if (awaitingDecision) {
      controls.push(`<button class="btn btn-primary btn-sm" type="button" id="loopApprove">Approve refund</button>`);
      controls.push(`<button class="btn btn-ghost btn-sm" type="button" id="loopReject">Reject</button>`);
    } else if (current < steps.length - 1) {
      controls.push(`<button class="btn btn-primary btn-sm" type="button" id="loopNext">Next step →</button>`);
    } else {
      controls.push(`<button class="btn btn-primary btn-sm" type="button" id="loopReset">Run it again</button>`);
    }
    controls.push(`<button class="btn btn-ghost btn-sm" type="button" id="loopReset">Reset</button>`);

    const tools = data.tools
      .map(
        (tool) => `<div class="sim-tool">
          <div><code>${escapeHtml(tool.name)}</code><br><span>${escapeHtml(tool.description)}</span></div>
          <span class="tool-mode ${tool.mode === "auto" ? "auto" : ""}">${tool.mode === "auto" ? "auto" : "approval"}</span>
        </div>`
      )
      .join("");

    const decisionBadge = decision === null
      ? ""
      : decision
        ? `<span class="decision-badge">Approved</span>`
        : `<span class="decision-badge rejected">Rejected</span>`;

    return `<section class="lab-frame lab-panel active">
      <h2>Agent loop simulator</h2>
      <p class="lead">Step through a single run. Notice where the framework validates, where it pauses, and what a human decision changes. The same session is reused on resume.</p>
      <div class="sim-grid">
        <div>
          <div class="sim-card">
            <h3>Run context</h3>
            <div class="sim-user">${escapeHtml(data.user)}</div>
            <p class="sim-system"><strong>Instructions:</strong> ${escapeHtml(data.system)}</p>
            ${tools}
          </div>
          <div class="sim-card" style="margin-top:12px">
            <h3>Visible trace</h3>
            <div class="sim-trace">${escapeHtml(trace)}</div>
          </div>
        </div>
        <div>
          <div class="sim-card">
            <div class="sim-phase">Step ${current + 1} of ${steps.length} · ${escapeHtml(step.phase)}</div>
            <h3 class="sim-title">${escapeHtml(step.title)}</h3>
            <p class="sim-body">${escapeHtml(body)}</p>
            <div class="sim-controls">${decisionBadge}${controls.join("")}</div>
          </div>
          <div class="sim-history">${history}</div>
        </div>
      </div>
    </section>`;
  }

  function renderPatternLab() {
    const cards = LAB_DATA.workflowScenarios
      .map((scenario) => {
        const key = `pattern-${scenario.id}`;
        const selected = state.labs[key];
        const correct = selected === scenario.answer;
        const choices = Object.keys(PATTERN_LABELS)
          .map((pattern) => {
            let cls = "choice";
            if (selected) {
              if (pattern === scenario.answer) cls += " correct";
              else if (pattern === selected) cls += " wrong";
            }
            return `<button class="${cls}" type="button" data-pattern="${scenario.id}" data-answer="${pattern}">${PATTERN_LABELS[pattern]}</button>`;
          })
          .join("");
        const result = selected
          ? `<div class="scenario-result ${correct ? "good" : "bad"}">
              <strong>${correct ? "Correct." : `Not quite. The better fit is ${PATTERN_LABELS[scenario.answer]}.`}</strong>
              ${escapeHtml(scenario.why)}
            </div>`
          : "";
        return `<article class="scenario-card">
          <h3>${escapeHtml(scenario.id.toUpperCase())}</h3>
          <p>${escapeHtml(scenario.scenario)}</p>
          <div class="choice-row">${choices}</div>
          ${result}
        </article>`;
      })
      .join("");

    const answered = LAB_DATA.workflowScenarios.filter((scenario) => state.labs[`pattern-${scenario.id}`]).length;
    const correct = LAB_DATA.workflowScenarios.filter((scenario) => state.labs[`pattern-${scenario.id}`] === scenario.answer).length;

    return `<section class="lab-frame lab-panel active">
      <h2>Workflow pattern picker</h2>
      <p class="lead">Pick the simplest orchestration that matches each problem. Correct answers reveal why; wrong answers tell you the better fit. Score: <strong>${correct}/${LAB_DATA.workflowScenarios.length}</strong> (${answered} answered).</p>
      <div class="scenario-grid">${cards}</div>
    </section>`;
  }

  function renderProtocolLab() {
    const items = LAB_DATA.protocolItems
      .map((item) => {
        const key = `protocol-${item.id}`;
        const selected = state.labs[key];
        const correct = selected === item.answer;
        const buttons = Object.keys(PROTOCOL_LABELS)
          .map((protocol) => {
            let cls = "";
            if (selected) {
              if (protocol === item.answer) cls = "correct";
              else if (protocol === selected) cls = "wrong";
            }
            return `<button type="button" class="${cls}" data-protocol="${item.id}" data-answer="${protocol}">${PROTOCOL_LABELS[protocol]}</button>`;
          })
          .join("");
        const result = selected
          ? `<div class="scenario-result ${correct ? "good" : "bad"}" style="grid-column:1/-1;margin-top:0">
              <strong>${correct ? "Correct." : `Better fit: ${PROTOCOL_LABELS[item.answer]}.`}</strong>
              ${correct ? protocolWhy(item.answer) : protocolWhy(item.answer)}
            </div>`
          : "";
        return `<div class="protocol-item">
          <p>${escapeHtml(item.text)}</p>
          <div class="protocol-buttons">${buttons}</div>
          ${result}
        </div>`;
      })
      .join("");

    const correct = LAB_DATA.protocolItems.filter((item) => state.labs[`protocol-${item.id}`] === item.answer).length;

    return `<section class="lab-frame lab-panel active">
      <h2>Protocol classifier</h2>
      <p class="lead">Each scenario crosses one boundary: agent-to-tool, agent-to-agent, or agent-to-user. Choose the protocol that fits. Score: ${correct}/${LAB_DATA.protocolItems.length}.</p>
      <div class="protocol-list">${items}</div>
    </section>`;
  }

  function protocolWhy(answer) {
    if (answer === "mcp") return "MCP connects one agent to tools, resources, and prompts.";
    if (answer === "a2a") return "A2A connects independent agents through discovery, tasks, and messages.";
    return "AG-UI connects an agent backend to a user-facing app through typed streaming events.";
  }

  function renderCapstoneLab() {
    const profiles = LAB_DATA.capstoneProfiles;
    const selected = profiles.find((profile) => profile.id === state.capstone) || profiles[0];
    const choices = profiles
      .map(
        (profile, index) => `<button type="button" class="capstone-choice ${selected.id === profile.id ? "selected" : ""}" data-capstone="${profile.id}">
          <span class="num">0${index + 1}</span>
          <strong>${escapeHtml(profile.label)}</strong>
          <span>${escapeHtml(profile.summary)}</span>
        </button>`
      )
      .join("");

    return `<section class="lab-frame lab-panel active">
      <h2>Capstone architect</h2>
      <p class="lead">Choose the workload closest to your capstone. The board recommends a starting architecture; adjust it after you write your eval set.</p>
      <div class="capstone-grid">${choices}</div>
      <div class="arch-board">
        <div class="arch-cell"><h4>Agents</h4><ul>${selected.agents.map((agent) => `<li>${escapeHtml(agent)}</li>`).join("")}</ul></div>
        <div class="arch-cell"><h4>Orchestration</h4><p>${escapeHtml(selected.pattern)}</p></div>
        <div class="arch-cell"><h4>Knowledge and tools</h4><p>${escapeHtml(selected.knowledge)}</p></div>
        <div class="arch-cell"><h4>Hosting</h4><p>${escapeHtml(selected.hosting)}</p></div>
        <div class="arch-cell"><h4>User interface</h4><p>${escapeHtml(selected.ui)}</p></div>
        <div class="arch-cell"><h4>Guardrails</h4><p>${escapeHtml(selected.guardrails)}</p></div>
        <div class="arch-cell" style="grid-column:1/-1"><h4>Evaluation</h4><p>${escapeHtml(selected.evals)}</p></div>
      </div>
    </section>`;
  }

  /* ---------- Final exam ---------- */

  function renderExam() {
    const questions = FINAL_EXAM.questions;
    const answered = Object.keys(state.exam.answers).length;
    const result = state.exam.submitted;

    const questionHtml = questions
      .map((question, qIndex) => {
        const selected = state.exam.answers[qIndex];
        const options = question.options
          .map((option, optIndex) => {
            let classes = "option";
            const isSelected = selected === optIndex;
            if (result) {
              if (optIndex === question.answer) classes += " correct";
              else if (isSelected) classes += " wrong";
            } else if (isSelected) {
              classes += " selected";
            }
            return `<button class="${classes}" type="button" data-exam-q="${qIndex}" data-opt="${optIndex}" ${result ? "disabled" : ""}>
              <span class="letter">${String.fromCharCode(65 + optIndex)}</span><span>${escapeHtml(option)}</span>
            </button>`;
          })
          .join("");
        const feedback = result
          ? `<div class="quiz-feedback ${selected === question.answer ? "good" : "bad"}"><strong>${selected === question.answer ? "Correct." : `Correct answer: ${String.fromCharCode(65 + question.answer)}.`}</strong> ${escapeHtml(question.explain)}</div>`
          : "";
        return `<div class="quiz-question" data-exam-question="${qIndex}">
          <div class="q-label">Question ${qIndex + 1} of ${questions.length}</div>
          <p class="q-text">${escapeHtml(question.q)}</p>
          <div class="quiz-options">${options}</div>
          ${feedback}
        </div>`;
      })
      .join("");

    let resultHtml = "";
    if (result) {
      const percentage = Math.round((state.exam.score / questions.length) * 100);
      const passed = percentage >= FINAL_EXAM.passScore;
      resultHtml = `<div class="exam-result show">
        <div class="kicker">Exam result</div>
        <h2>${passed ? "Passed." : "Not yet — review and retake."}</h2>
        <div class="score-big">${percentage}%</div>
        <p>${state.exam.score} of ${questions.length} correct. Pass mark: ${FINAL_EXAM.passScore}%. ${passed ? "The architecture, protocol, and safety fundamentals are sticking." : "Review the explanations below and revisit the lessons that surprised you."}</p>
      </div>`;
    }

    app.innerHTML = `
      <div class="page-head">
        <div class="kicker">Final exam</div>
        <h1>Prove the mental model.</h1>
        <p>${questions.length} questions across all four weeks. Answer every question, submit, and review the explanations. The pass mark is ${FINAL_EXAM.passScore}%.</p>
      </div>
      <div class="exam-shell">
        ${resultHtml}
        ${questionHtml}
        <div class="exam-actions">
          <button class="btn btn-primary" type="button" id="examSubmit" ${result || answered < questions.length ? "disabled" : ""}>${result ? "Exam submitted" : `Submit exam (${answered}/${questions.length} answered)`}</button>
          ${result ? '<button class="btn btn-ghost" type="button" id="examRetake">Retake exam</button>' : '<span class="exam-progress-note">Answer all questions to enable submission.</span>'}
        </div>
      </div>
    `;
    renderChrome({ page: "exam" }, "Final exam");
  }

  /* ---------- Sources ---------- */

  function renderSources() {
    const groups = RESOURCES.map(
      (group) => `<article class="source-group">
        <h2>${escapeHtml(group.group)}</h2>
        <ul>${group.items
          .map((item) => `<li><a href="${item.url}" target="_blank" rel="noopener noreferrer">${escapeHtml(item.label)}</a></li>`)
          .join("")}</ul>
      </article>`
    ).join("");
    app.innerHTML = `
      <div class="page-head">
        <div class="kicker">Research library</div>
        <h1>Primary sources only.</h1>
        <p>Every lesson links to the official documentation, repository, specification, or announcement behind its claims. Links were checked for this research snapshot (${META.researchDate}); APIs and preview features can move.</p>
      </div>
      <div class="sources-grid">${groups}</div>
    `;
    renderChrome({ page: "sources" }, "Source library");
  }

  /* ---------- Routing ---------- */

  function parseHash() {
    const raw = window.location.hash.replace(/^#\/?/, "");
    const parts = raw.split("/").filter(Boolean);
    if (!parts.length) return { page: "home" };
    if (parts[0] === "lesson") return { page: "lesson", id: parts[1] };
    if (parts[0] === "week") return { page: "week", id: parts[1] };
    if (parts[0] === "labs") return { page: "labs", tab: parts[1] || "agent-loop" };
    if (parts[0] === "exam") return { page: "exam" };
    if (parts[0] === "sources") return { page: "sources" };
    return { page: "home" };
  }

  function renderRoute(resetScroll) {
    const route = parseHash();
    closeSidebar();

    if (route.page === "lesson") renderLesson(route.id);
    else if (route.page === "week") renderWeek(route.id);
    else if (route.page === "labs") renderLabs(route.tab);
    else if (route.page === "exam") renderExam();
    else if (route.page === "sources") renderSources();
    else renderHome();

    if (resetScroll !== false) window.scrollTo({ top: 0, behavior: "auto" });
  }

  function rerenderPreserveScroll() {
    const y = window.scrollY;
    renderRoute(false);
    window.scrollTo({ top: y, behavior: "auto" });
  }

  /* ---------- Event handlers ---------- */

  function handleClick(event) {
    const copyButton = event.target.closest("[data-copy]");
    if (copyButton) {
      const code = copyButton.closest(".code-block")?.querySelector("code")?.innerText || "";
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(code).then(
          () => {
            const old = copyButton.textContent;
            copyButton.textContent = "Copied";
            setTimeout(() => { copyButton.textContent = old; }, 1400);
          },
          () => {}
        );
      }
      return;
    }

    const menuButton = event.target.closest("#menuBtn");
    if (menuButton) { openSidebar(); return; }
    if (event.target.closest("#sidebarClose") || event.target === scrim) { closeSidebar(); return; }

    const option = event.target.closest(".option[data-qkey]");
    if (option) {
      handleQuizOption(option);
      return;
    }

    if (event.target.closest("#loopNext")) {
      const max = LAB_DATA.agentLoop.steps.length - 1;
      if (state.loop.step < max && !(LAB_DATA.agentLoop.steps[state.loop.step].approval && state.loop.decision === null)) {
        state.loop.step += 1;
        save();
        rerenderPreserveScroll();
      }
      return;
    }
    if (event.target.closest("#loopApprove")) {
      state.loop.decision = true;
      save();
      rerenderPreserveScroll();
      return;
    }
    if (event.target.closest("#loopReject")) {
      state.loop.decision = false;
      save();
      rerenderPreserveScroll();
      return;
    }
    if (event.target.closest("#loopReset")) {
      state.loop = { step: 0, decision: null };
      save();
      rerenderPreserveScroll();
      return;
    }

    const patternButton = event.target.closest("[data-pattern]");
    if (patternButton) {
      state.labs[`pattern-${patternButton.dataset.pattern}`] = patternButton.dataset.answer;
      save();
      rerenderPreserveScroll();
      return;
    }

    const protocolButton = event.target.closest("[data-protocol]");
    if (protocolButton) {
      state.labs[`protocol-${protocolButton.dataset.protocol}`] = protocolButton.dataset.answer;
      save();
      rerenderPreserveScroll();
      return;
    }

    const capstoneButton = event.target.closest("[data-capstone]");
    if (capstoneButton) {
      state.capstone = capstoneButton.dataset.capstone;
      save();
      rerenderPreserveScroll();
      return;
    }

    const examOption = event.target.closest(".option[data-exam-q]");
    if (examOption && !state.exam.submitted) {
      const qIndex = Number(examOption.dataset.examQ);
      state.exam.answers[qIndex] = Number(examOption.dataset.opt);
      save();
      const wrap = examOption.closest("[data-exam-question]");
      wrap.querySelectorAll(".option").forEach((button) => {
        button.classList.toggle("selected", Number(button.dataset.opt) === state.exam.answers[qIndex]);
      });
      const answered = Object.keys(state.exam.answers).length;
      const submit = document.getElementById("examSubmit");
      if (submit) {
        submit.disabled = answered < FINAL_EXAM.questions.length;
        submit.textContent = answered < FINAL_EXAM.questions.length ? `Submit exam (${answered}/${FINAL_EXAM.questions.length} answered)` : "Submit exam";
      }
      return;
    }

    if (event.target.closest("#examSubmit")) {
      if (state.exam.submitted) return;
      const answers = state.exam.answers;
      if (Object.keys(answers).length < FINAL_EXAM.questions.length) return;
      state.exam.score = FINAL_EXAM.questions.reduce((score, question, index) => score + (answers[index] === question.answer ? 1 : 0), 0);
      state.exam.submitted = true;
      save();
      renderRoute(true);
      return;
    }

    if (event.target.closest("#examRetake")) {
      state.exam = { answers: {}, submitted: false, score: 0 };
      save();
      renderRoute(true);
    }
  }

  function handleQuizOption(option) {
    const key = option.dataset.qkey;
    const selected = Number(option.dataset.opt);
    const item = findLesson(key.slice(0, key.lastIndexOf("-q")));
    if (!item) return;
    const questionIndex = Number(key.slice(key.lastIndexOf("-q") + 2));
    const question = item.lesson.quiz[questionIndex];
    const current = state.quiz[key];
    if (current && current.correct) return;

    const correct = selected === question.answer;
    state.quiz[key] = { selected, correct };
    save();

    const wrap = option.closest("[data-question]");
    if (!wrap) return;
    wrap.querySelectorAll(".option").forEach((button) => {
      const optIndex = Number(button.dataset.opt);
      button.classList.remove("selected", "correct", "wrong");
      if (correct) {
        if (optIndex === question.answer) button.classList.add("correct");
        button.disabled = true;
      } else if (optIndex === selected) {
        button.classList.add("wrong");
      }
    });

    const feedback = wrap.querySelector(".quiz-feedback");
    if (feedback) feedback.remove();
    const feedbackEl = document.createElement("div");
    feedbackEl.className = `quiz-feedback ${correct ? "good" : "bad"}`;
    feedbackEl.innerHTML = correct
      ? `<strong>Correct.</strong> ${escapeHtml(question.explain)}`
      : `<strong>Not quite.</strong> Re-read the field note and try again.`;
    wrap.appendChild(feedbackEl);

    const lessonId = item.lesson.id;
    const complete = isLessonComplete(lessonId);
    const sideStatus = document.querySelector("[data-side-status]");
    if (sideStatus) sideStatus.textContent = complete ? "Complete" : "In progress";
    const railStatus = document.querySelector("[data-rail-status]");
    if (railStatus) railStatus.textContent = complete ? "Checkpoint passed." : "Complete the checkpoint to finish.";
    const headerTag = document.querySelector(".lesson-meta .tag-warning");
    if (complete && headerTag) {
      headerTag.className = "tag tag-success";
      headerTag.textContent = "Complete";
    }
    const sideRow = document.querySelector(".lesson-side .side-row:first-child span:last-child");
    if (sideRow) sideRow.textContent = complete ? "Complete" : "In progress";

    updateChromeProgress();
    renderSidebar({ page: "lesson", id: lessonId });
  }

  function handleChange(event) {
    const checkbox = event.target.closest("input[data-lab-key]");
    if (!checkbox) return;
    const key = checkbox.dataset.labKey;
    state.labs[key] = checkbox.checked;
    save();
    updateChromeProgress();

    const lessonId = key.replace(/^lab-/, "").replace(/-\d+$/, "");
    const item = findLesson(lessonId);
    if (item) {
      const progress = lessonLabProgress(lessonId);
      const rail = document.querySelector("[data-lab-rail]");
      if (rail) rail.style.width = `${progress.total ? (progress.done / progress.total) * 100 : 0}%`;
      const count = document.querySelector("[data-lab-count]");
      if (count) count.textContent = String(progress.done);
      const sideRow = document.querySelectorAll(".lesson-side .side-row")[1];
      if (sideRow) sideRow.querySelector("span:last-child").textContent = `${progress.done}/${progress.total}`;
    }
  }

  /* ---------- Init ---------- */

  document.addEventListener("click", handleClick);
  document.addEventListener("change", handleChange);
  window.addEventListener("hashchange", () => renderRoute(true));

  if (!window.location.hash) {
    window.location.hash = "#/home";
  } else {
    renderRoute(true);
  }
})();
