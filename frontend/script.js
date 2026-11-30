// API's base URL is only one place here (Don't Use Trailing Slash ):
const API_BASE_URL = "https://ai-resume-analyzer-backend-1-pszy.onrender.com";

const ANALYSIS_STEPS = [
  "Reading your resume",
  "Comparing job requirements",
  "Finding weak statements",
  "Generating improvement suggestions",
  "Almost there"
];

let dotsTimer = null;
let stepTimer = null;
let percentStartTimer = null;
let percentRafId = null;
let currentDotsCount = 1;

function getDotsString(count) {
  return ".".repeat(count);
}

function setStaticStatus(label, state) {
  const statusText = document.getElementById("statusText");
  const statusDot = document.getElementById("statusDot");
  if (statusText) {
    statusText.textContent = `status: ${label}`;
  }
  if (statusDot) {
    statusDot.className = "dot";
    if (state) statusDot.classList.add(state);
  }
}

function randomDelayMs(minSec = 3, maxSec = 7) {
  const minMs = minSec * 1000;
  const maxMs = maxSec * 1000;
  return Math.floor(Math.random() * (maxMs - minMs + 1)) + minMs;
}

function stopAnalysisAnimations() {
  if (dotsTimer !== null) {
    clearInterval(dotsTimer);
    dotsTimer = null;
  }
  if (stepTimer !== null) {
    clearTimeout(stepTimer);
    stepTimer = null;
  }
  if (percentStartTimer !== null) {
    clearTimeout(percentStartTimer);
    percentStartTimer = null;
  }
  if (percentRafId !== null) {
    cancelAnimationFrame(percentRafId);
    percentRafId = null;
  }

  const analyzeBtn = document.getElementById("analyzeBtn");
  const btnLabel = document.getElementById("btnLabel");
  const btnDots = document.getElementById("btnDots");
  const btnPercent = document.getElementById("btnPercent");

  if (analyzeBtn) {
    analyzeBtn.disabled = false;
    analyzeBtn.classList.remove("is-loading", "show-percent");
  }
  if (btnLabel) {
    btnLabel.textContent = "Analyze";
  }
  if (btnDots) {
    btnDots.textContent = "";
  }
  if (btnPercent) {
    btnPercent.textContent = "";
  }
}

function computeTwoStagePercent(elapsedMs) {
  const phase1DurationMs = 28000; // 0% -> 82% in 28s
  const phase2DurationMs = 20000; // 82% -> 95% in next 20s (total 48s)
  const phase1Target = 82;
  const finalTarget = 95;

  if (elapsedMs <= 0) {
    return 0;
  }

  if (elapsedMs < phase1DurationMs) {
    const p1 = elapsedMs / phase1DurationMs;
    return p1 * phase1Target;
  }

  if (elapsedMs < phase1DurationMs + phase2DurationMs) {
    const p2Elapsed = elapsedMs - phase1DurationMs;
    const p2 = p2Elapsed / phase2DurationMs;
    // Slight ease-out so it slows down smoothly near 95%
    const easedP2 = 1 - Math.pow(1 - p2, 1.35);
    return phase1Target + easedP2 * (finalTarget - phase1Target);
  }

  return finalTarget;
}

function startAnalysisAnimations() {
  stopAnalysisAnimations();

  const analyzeBtn = document.getElementById("analyzeBtn");
  const btnLabel = document.getElementById("btnLabel");
  const btnDots = document.getElementById("btnDots");
  const btnPercent = document.getElementById("btnPercent");
  const statusDot = document.getElementById("statusDot");

  if (analyzeBtn) {
    analyzeBtn.disabled = true;
    analyzeBtn.classList.add("is-loading");
  }
  if (btnLabel) {
    btnLabel.textContent = "Analyzing";
  }
  if (statusDot) {
    statusDot.className = "dot analyzing";
  }

  currentDotsCount = 1;
  let stepIndex = 0;

  function renderCurrentAnimatedState() {
    const dotsStr = getDotsString(currentDotsCount);
    const statusText = document.getElementById("statusText");
    if (statusText) {
      statusText.textContent = `status: ${ANALYSIS_STEPS[stepIndex]}${dotsStr}`;
    }
    if (btnDots) {
      btnDots.textContent = dotsStr;
    }
  }

  renderCurrentAnimatedState();

  dotsTimer = setInterval(() => {
    currentDotsCount = (currentDotsCount % 3) + 1;
    renderCurrentAnimatedState();
  }, 450);

  function scheduleNextStep() {
    if (stepIndex >= ANALYSIS_STEPS.length - 1) {
      return;
    }
    const delay = randomDelayMs(3, 7);
    stepTimer = setTimeout(() => {
      if (stepIndex < ANALYSIS_STEPS.length - 1) {
        stepIndex += 1;
        renderCurrentAnimatedState();
        scheduleNextStep();
      }
    }, delay);
  }

  scheduleNextStep();

  // After 2 seconds, start percentage from 0% -> 82% (in 28s), then 82% -> 95% (in next 20s)
  percentStartTimer = setTimeout(() => {
    if (!analyzeBtn || !analyzeBtn.classList.contains("is-loading")) return;
    if (btnPercent) {
      btnPercent.textContent = "0%";
    }
    analyzeBtn.classList.add("show-percent");

    const totalCurveMs = 28000 + 20000;
    const startTime = performance.now();

    function updatePercent(now) {
      const elapsed = now - startTime;
      const pctFloat = computeTwoStagePercent(elapsed);
      const currentPct = Math.min(95, Math.floor(pctFloat));

      if (btnPercent) {
        btnPercent.textContent = `${currentPct}%`;
      }

      if (elapsed < totalCurveMs && analyzeBtn.classList.contains("is-loading")) {
        percentRafId = requestAnimationFrame(updatePercent);
      } else if (btnPercent && analyzeBtn.classList.contains("is-loading")) {
        btnPercent.textContent = "95%";
      }
    }

    percentRafId = requestAnimationFrame(updatePercent);
  }, 2000);
}

async function startAnalysis() {
  const resumeInput = document.getElementById("resumeInput");
  const jdInput = document.getElementById("jdInput");
  const resultsArea = document.getElementById("resultsArea");

  const resume_text = (resumeInput ? resumeInput.value : "").trim();
  const jd_text = (jdInput ? jdInput.value : "").trim();

  if (!resume_text || !jd_text) {
    stopAnalysisAnimations();
    setStaticStatus("Missing Resume or Job Description", "error");
    alert("Please write or paste both the resume text and the job description.");
    return;
  }

  if (API_BASE_URL.includes("your-service-name")) {
    stopAnalysisAnimations();
    setStaticStatus("API_BASE_URL not updated in script.js", "error");
    alert("Enter your Render URL into API_BASE_URL in script.js.");
    return;
  }

  if (resultsArea) {
    resultsArea.innerHTML = "";
  }

  // New analysis starting: Previous results will no longer be available for saving.
  lastAnalysis = null;
  setSaveButtonEnabled(false);

  startAnalysisAnimations();

  try {
    const response = await fetch(`${API_BASE_URL}/analyze`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        resume_text,
        jd_text,
      }),
    });

    const data = await response.json();
    stopAnalysisAnimations();

    if (!response.ok || data.error) {
      setStaticStatus("Analysis Failed", "error");
      if (resultsArea) {
        resultsArea.innerHTML = `
          <div class="card">
            <div class="bad-line">Error: ${escapeHtml(data.error || "Request failed")}</div>
          </div>
        `;
      }
      return;
    }

    renderAnalysisResult(data);
    setStaticStatus("Analysis Successful", "success");

    // Result ke saath uss time ka resume aur JD bhi snapshot me rakho
    lastAnalysis = {
      analyzed_at: new Date().toISOString(),
      resume_text,
      jd_text,
      data,
    };
    setSaveButtonEnabled(true);
  } catch (err) {
    stopAnalysisAnimations();
    setStaticStatus("Analysis Failed (Network Error)", "error");
    if (resultsArea) {
      resultsArea.innerHTML = `
        <div class="card">
          <div class="bad-line">Network Error: ${escapeHtml(err.message || String(err))}</div>
        </div>
      `;
    }
  }
}

function renderAnalysisResult(data) {
  const resultsArea = document.getElementById("resultsArea");
  if (!resultsArea) return;

  const overall_score = data.overall_score ?? 0;
  const breakdown = data.score_breakdown || {};
  const skills_match = breakdown.skills_match ?? 0;
  const impact_and_clarity = breakdown.impact_and_clarity ?? 0;
  const structure_and_order = breakdown.structure_and_order ?? 0;

  const weakLines = Array.isArray(data.negative_or_weak_lines)
    ? data.negative_or_weak_lines
    : [];
  const misplacedLines = Array.isArray(data.misplaced_lines)
    ? data.misplaced_lines
    : [];
  const missingKeywords = Array.isArray(data.missing_keywords)
    ? data.missing_keywords
    : [];

  const weakHtml = weakLines.length
    ? weakLines
        .map(
          (item) => `
        <div class="issue-item">
          <div class="bad-line">Line: "${escapeHtml(item.original_line || "")}"</div>
          <div><strong>Issue:</strong> ${escapeHtml(item.issue || "")}</div>
          <div class="good-line"><strong>Suggested Rewrite:</strong> "${escapeHtml(item.suggested_rewrite || "")}"</div>
        </div>
      `
        )
        .join("")
    : `<div>No negative or weak lines were found.</div>`;

  const misplacedHtml = misplacedLines.length
    ? misplacedLines
        .map(
          (item) => `
        <div class="issue-item">
          <div class="warn-line">Misplaced Line: "${escapeHtml(item.line_text || "")}"</div>
          <div><strong>Why Wrong Order:</strong> ${escapeHtml(item.reason || "")}</div>
          <div class="good-line"><strong>Recommended Placement:</strong> ${escapeHtml(item.recommended_placement || "")}</div>
        </div>
      `
        )
        .join("")
    : `<div>The order of the lines seems correct.</div>`;

  const keywordsHtml = missingKeywords.length
    ? missingKeywords
        .map((kw) => `<span class="pill">${escapeHtml(kw)}</span>`)
        .join("")
    : `<span>No missing keywords found.</span>`;

  resultsArea.innerHTML = `
    <div class="card">
      <div>Overall Match Score</div>
      <div class="score-num">${escapeHtml(String(overall_score))} / 100</div>
      <div class="breakdown">
        Skills Match: <strong>${escapeHtml(String(skills_match))}%</strong> &nbsp;|&nbsp;
        Impact & Clarity: <strong>${escapeHtml(String(impact_and_clarity))}%</strong> &nbsp;|&nbsp;
        Structure & Order: <strong>${escapeHtml(String(structure_and_order))}%</strong>
      </div>
    </div>

    <div class="card">
      <h3>Negative / Weak Lines & Better Rewrites</h3>
      ${weakHtml}
    </div>

    <div class="card">
      <h3>Line Order & Placement Suggestions</h3>
      ${misplacedHtml}
    </div>

    <div class="card">
      <h3>Missing Keywords from JD</h3>
      <div>${keywordsHtml}</div>
    </div>
  `;
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}


/* =====================================================================
   SAVE RESULT FEATURE
   - Formats: JSON (default) / TXT
   - File name: ai_resume_analyzer_result.json / .txt
   - Repeat download: ai_resume_analyzer_result (1).json, (2) ...
   - Method: browser download (goes to Downloads folder)
   ===================================================================== */

const DOWNLOAD_BASE_NAME = "ai_resume_analyzer_result";
const DOWNLOAD_COUNTER_PREFIX = "ai_resume_analyzer_download_count_";

let lastAnalysis = null;
let modalOpener = null;

function setSaveButtonEnabled(enabled) {
  const saveBtn = document.getElementById("saveBtn");
  if (!saveBtn) return;
  saveBtn.disabled = !enabled;
  saveBtn.title = enabled
    ? "Result save karo"
    : "Analysis ke baad save kar sakte ho";
}

/* ---------- File name counter (per extension, kept in localStorage) ---------- */

function getDownloadCount(ext) {
  try {
    const n = parseInt(localStorage.getItem(DOWNLOAD_COUNTER_PREFIX + ext), 10);
    return Number.isFinite(n) && n > 0 ? n : 0;
  } catch (e) {
    return 0;
  }
}

function setDownloadCount(ext, count) {
  try {
    localStorage.setItem(DOWNLOAD_COUNTER_PREFIX + ext, String(count));
  } catch (e) {
    // Storage blocked (private mode etc.): browser khud (1) laga dega
  }
}

function getNextFileName(ext) {
  const count = getDownloadCount(ext);
  return count === 0
    ? `${DOWNLOAD_BASE_NAME}.${ext}`
    : `${DOWNLOAD_BASE_NAME} (${count}).${ext}`;
}

/* ---------- Popup helpers ---------- */

function getSelectedFormat() {
  const checked = document.querySelector('input[name="saveFormat"]:checked');
  if (checked && checked.value === "txt") return "txt";
  if (checked && checked.value === "pdf") return "pdf";
  return "json";
}

function getSaveOptions() {
  const isOn = (id) => {
    const el = document.getElementById(id);
    return !!(el && el.checked);
  };
  return {
    resume: isOn("optResume"),
    jd: isOn("optJd"),
    score: isOn("optScore"),
    weak: isOn("optWeak"),
    order: isOn("optOrder"),
    keywords: isOn("optKeywords"),
  };
}

function updateFileNamePreview() {
  const preview = document.getElementById("fileNamePreview");
  if (preview) {
    preview.textContent = getNextFileName(getSelectedFormat());
  }
  const pdfNote = document.getElementById("pdfNote");
  if (pdfNote) {
    pdfNote.hidden = getSelectedFormat() !== "pdf";
  }
}

function showModalError(message) {
  const box = document.getElementById("saveModalError");
  if (!box) return;
  if (message) {
    box.textContent = message;
    box.hidden = false;
  } else {
    box.textContent = "";
    box.hidden = true;
  }
}

function openSaveModal() {
  if (!lastAnalysis) return;
  const modal = document.getElementById("saveModal");
  if (!modal) return;

  modalOpener = document.activeElement;
  showModalError("");
  updateFileNamePreview();
  modal.hidden = false;
  document.body.classList.add("modal-open");

  const firstInput = modal.querySelector('input[name="saveFormat"]:checked');
  if (firstInput) firstInput.focus();
}

function closeSaveModal() {
  const modal = document.getElementById("saveModal");
  if (!modal || modal.hidden) return;
  modal.hidden = true;
  document.body.classList.remove("modal-open");
  if (modalOpener && typeof modalOpener.focus === "function") {
    modalOpener.focus();
  }
  modalOpener = null;
}

/* ---------- Build file contents ---------- */

function buildJsonContent(opts) {
  const a = lastAnalysis;
  const d = a.data || {};
  const out = {
    app: "AI Resume Analyzer",
    analyzed_at: a.analyzed_at,
    saved_at: new Date().toISOString(),
  };

  if (opts.resume || opts.jd) {
    out.input = {};
    if (opts.resume) out.input.resume_text = a.resume_text;
    if (opts.jd) out.input.job_description = a.jd_text;
  }

  const result = {};
  if (opts.score) {
    result.overall_score = d.overall_score ?? 0;
    result.score_breakdown = d.score_breakdown || {};
  }
  if (opts.weak) {
    result.negative_or_weak_lines = Array.isArray(d.negative_or_weak_lines)
      ? d.negative_or_weak_lines
      : [];
  }
  if (opts.order) {
    result.misplaced_lines = Array.isArray(d.misplaced_lines)
      ? d.misplaced_lines
      : [];
  }
  if (opts.keywords) {
    result.missing_keywords = Array.isArray(d.missing_keywords)
      ? d.missing_keywords
      : [];
  }
  if (Object.keys(result).length) out.result = result;

  return JSON.stringify(out, null, 2);
}

function buildTxtContent(opts) {
  const a = lastAnalysis;
  const d = a.data || {};
  const line = "=".repeat(60);
  const sub = "-".repeat(60);
  const parts = [];

  parts.push(line);
  parts.push("AI RESUME ANALYZER - RESULT");
  parts.push(line);
  parts.push(`Analyzed at: ${new Date(a.analyzed_at).toLocaleString()}`);
  parts.push(`Saved at:    ${new Date().toLocaleString()}`);

  if (opts.resume) {
    parts.push("", sub, "RESUME TEXT", sub, a.resume_text);
  }
  if (opts.jd) {
    parts.push("", sub, "JOB DESCRIPTION", sub, a.jd_text);
  }

  if (opts.score) {
    const b = d.score_breakdown || {};
    parts.push("", sub, "MATCH SCORE", sub);
    parts.push(`Overall Match Score: ${d.overall_score ?? 0} / 100`);
    parts.push(`Skills Match: ${b.skills_match ?? 0}%`);
    parts.push(`Impact & Clarity: ${b.impact_and_clarity ?? 0}%`);
    parts.push(`Structure & Order: ${b.structure_and_order ?? 0}%`);
  }

  if (opts.weak) {
    const weak = Array.isArray(d.negative_or_weak_lines) ? d.negative_or_weak_lines : [];
    parts.push("", sub, "NEGATIVE / WEAK LINES & BETTER REWRITES", sub);
    if (!weak.length) {
      parts.push("Koi negative ya weak line nahi mili.");
    } else {
      weak.forEach((item, i) => {
        parts.push(`${i + 1}. Line: "${item.original_line || ""}"`);
        parts.push(`   Issue: ${item.issue || ""}`);
        parts.push(`   Suggested Rewrite: "${item.suggested_rewrite || ""}"`);
        parts.push("");
      });
    }
  }

  if (opts.order) {
    const mis = Array.isArray(d.misplaced_lines) ? d.misplaced_lines : [];
    parts.push("", sub, "LINE ORDER & PLACEMENT SUGGESTIONS", sub);
    if (!mis.length) {
      parts.push("The order of the lines seems correct.");
    } else {
      mis.forEach((item, i) => {
        parts.push(`${i + 1}. Misplaced Line: "${item.line_text || ""}"`);
        parts.push(`   Why Wrong Order: ${item.reason || ""}`);
        parts.push(`   Recommended Placement: ${item.recommended_placement || ""}`);
        parts.push("");
      });
    }
  }

  if (opts.keywords) {
    const kws = Array.isArray(d.missing_keywords) ? d.missing_keywords : [];
    parts.push("", sub, "MISSING KEYWORDS FROM JD", sub);
    parts.push(kws.length ? kws.join(", ") : "No missing keywords found.");
  }

  parts.push("");
  // \uFEFF = UTF-8 BOM, taki Hindi/Hinglish text Notepad me sahi dikhe
  return "\uFEFF" + parts.join("\r\n");
}


/* ---------- PDF builder (jsPDF, A4, text-based so selectable) ---------- */

const PDF_COL = {
  dark: [21, 32, 25],
  body: [50, 66, 56],
  muted: [95, 112, 101],
  blue: [20, 73, 117],
  green: [30, 124, 62],
  red: [194, 53, 53],
  amber: [168, 94, 8],
  border: [197, 215, 199],
  creamGreen: [203, 231, 206],
  softBlue: [195, 224, 250],
  track: [230, 236, 231],
};

// Standard PDF fonts sirf Latin text dikha sakte hain, isliye baaki chars safe form me badle jaate hain
function pdfClean(str) {
  return String(str == null ? "" : str)
    .replace(/[\u2018\u2019\u201A\u2032]/g, "'")
    .replace(/[\u201C\u201D\u201E\u2033]/g, '"')
    .replace(/[\u2013\u2014\u2212]/g, "-")
    .replace(/\u2026/g, "...")
    .replace(/[\u2022\u25CF\u25AA\u25E6\u2023]/g, "-")
    .replace(/[\u00A0\u2009\u200A\u202F]/g, " ")
    .replace(/[\u200B\uFEFF]/g, "")
    .replace(/\r\n?/g, "\n")
    .replace(/\t/g, "    ")
    .replace(/[^\n\x20-\x7E\xA0-\xFF]/g, "?");
}

function pdfScoreColor(n) {
  if (n >= 75) return PDF_COL.green;
  if (n >= 50) return PDF_COL.amber;
  return PDF_COL.red;
}

function pdfClampPct(v) {
  const n = Number(v);
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(100, n));
}

function pdfDrawBar(P, endY) {
  if (!P.bar) return;
  const h = endY - P.bar.startY;
  if (h <= 0) return;
  P.doc.setFillColor(...P.bar.color);
  P.doc.rect(P.bar.x, P.bar.startY, 2.5, h, "F");
}

function pdfNewPage(P) {
  pdfDrawBar(P, P.y);
  P.doc.addPage();
  P.y = P.top;
  if (P.bar) P.bar.startY = P.y;
}

function pdfEnsure(P, h) {
  if (P.y + h > P.pageH - P.bottom) pdfNewPage(P);
}

function pdfBarStart(P, color) {
  P.bar = { color, startY: P.y, x: P.mx };
}

function pdfBarEnd(P) {
  pdfDrawBar(P, P.y);
  P.bar = null;
}

function pdfWrite(P, text, o = {}) {
  const size = o.size || 10;
  const lh = o.lh || size * 1.4;
  const x = P.mx + (o.indent || 0);
  const w = P.pageW - P.mx - x;

  P.doc.setFont("helvetica", o.style || "normal");
  P.doc.setFontSize(size);
  P.doc.setTextColor(...(o.color || PDF_COL.body));

  const paras = pdfClean(text).split("\n");
  for (const rawPara of paras) {
    if (!rawPara.trim()) {
      P.y += lh * 0.6;
      continue;
    }
    // Break up very long, continuous strings (such as URLs), otherwise they will extend beyond the page boundaries.
    const para = rawPara.replace(/(\S{60})(?=\S)/g, "$1 ");
    const lines = P.doc.splitTextToSize(para, w);
    for (const ln of lines) {
      pdfEnsure(P, lh);
      P.doc.text(ln, x, P.y + size);
      P.y += lh;
    }
  }
}

function pdfSection(P, title) {
  pdfEnsure(P, 70);
  P.y += 12;
  P.doc.setFillColor(...PDF_COL.blue);
  P.doc.rect(P.mx, P.y, 3, 16, "F");
  P.doc.setFont("helvetica", "bold");
  P.doc.setFontSize(13);
  P.doc.setTextColor(...PDF_COL.dark);
  P.doc.text(pdfClean(title), P.mx + 10, P.y + 12);
  P.y += 22;
  P.doc.setDrawColor(...PDF_COL.border);
  P.doc.setLineWidth(0.7);
  P.doc.line(P.mx, P.y, P.pageW - P.mx, P.y);
  P.y += 10;
}

// A labeled block: a short, bold label + text below
function pdfField(P, label, text, labelColor, textOpts = {}) {
  pdfWrite(P, label, { size: 8.5, style: "bold", color: labelColor, indent: 10, lh: 12 });
  pdfWrite(P, text, Object.assign({ size: 10, indent: 10, lh: 14 }, textOpts));
  P.y += 4;
}

function pdfHeader(P, analyzedAt, savedAt) {
  const d = P.doc;
  d.setFillColor(...PDF_COL.creamGreen);
  d.rect(0, 0, P.pageW, 84, "F");

  d.setFont("helvetica", "bold");
  d.setFontSize(22);
  d.setTextColor(...PDF_COL.dark);
  d.text("AI Resume Analyzer", P.mx, 40);

  d.setFont("helvetica", "normal");
  d.setFontSize(10.5);
  d.setTextColor(...PDF_COL.body);
  d.text("Resume & job description analysis report", P.mx, 60);

  const tag = "ATS & JD Match";
  d.setFont("helvetica", "bold");
  d.setFontSize(9);
  const tw = d.getTextWidth(tag) + 20;
  d.setFillColor(...PDF_COL.softBlue);
  d.setDrawColor(150, 195, 237);
  d.setLineWidth(0.7);
  d.roundedRect(P.pageW - P.mx - tw, 28, tw, 20, 10, 10, "FD");
  d.setTextColor(...PDF_COL.blue);
  d.text(tag, P.pageW - P.mx - tw + 10, 41.5);

  P.y = 84 + 18;

  const rows = [
    ["Analyzed on", analyzedAt],
    ["Saved on", savedAt],
  ];
  rows.forEach(([k, v]) => {
    d.setFont("helvetica", "bold");
    d.setFontSize(9.5);
    d.setTextColor(...PDF_COL.muted);
    d.text(k, P.mx, P.y + 9);
    d.setFont("helvetica", "normal");
    d.setTextColor(...PDF_COL.dark);
    d.text(pdfClean(v), P.mx + 80, P.y + 9);
    P.y += 15;
  });
}

function pdfScore(P, data) {
  const d = P.doc;
  const b = data.score_breakdown || {};
  const overall = pdfClampPct(data.overall_score);

  pdfSection(P, "Match Score");
  pdfEnsure(P, 130);

  d.setFont("helvetica", "normal");
  d.setFontSize(9);
  d.setTextColor(...PDF_COL.muted);
  d.text("Overall match score", P.mx, P.y + 9);
  P.y += 14;

  d.setFont("helvetica", "bold");
  d.setFontSize(30);
  d.setTextColor(...pdfScoreColor(overall));
  const big = `${Math.round(overall)}`;
  d.text(big, P.mx, P.y + 28);
  const bigW = d.getTextWidth(big);
  d.setFontSize(14);
  d.setTextColor(...PDF_COL.muted);
  d.text(" / 100", P.mx + bigW, P.y + 28);
  P.y += 44;

  const metrics = [
    ["Skills match", b.skills_match],
    ["Impact & clarity", b.impact_and_clarity],
    ["Structure & order", b.structure_and_order],
  ];
  const labelW = 120;
  const pctW = 40;
  const trackX = P.mx + labelW;
  const trackW = P.pageW - P.mx - pctW - trackX;

  metrics.forEach(([label, val]) => {
    const pct = pdfClampPct(val);
    pdfEnsure(P, 22);
    d.setFont("helvetica", "normal");
    d.setFontSize(10);
    d.setTextColor(...PDF_COL.body);
    d.text(label, P.mx, P.y + 8);

    d.setFillColor(...PDF_COL.track);
    d.roundedRect(trackX, P.y, trackW, 9, 4.5, 4.5, "F");
    if (pct > 0) {
      d.setFillColor(...pdfScoreColor(pct));
      d.roundedRect(trackX, P.y, Math.max(9, (trackW * pct) / 100), 9, 4.5, 4.5, "F");
    }

    d.setFont("helvetica", "bold");
    d.setTextColor(...PDF_COL.dark);
    d.text(`${Math.round(pct)}%`, P.pageW - P.mx, P.y + 8, { align: "right" });
    P.y += 22;
  });
}

function pdfWeakLines(P, list) {
  pdfSection(P, "Negative / Weak Lines & Better Rewrites");
  if (!list.length) {
    pdfWrite(P, "No negative or weak lines were found.", { size: 10 });
    return;
  }
  list.forEach((item, i) => {
    pdfEnsure(P, 90);
    pdfBarStart(P, PDF_COL.red);
    pdfField(P, `${i + 1}. Original line`, `"${item.original_line || ""}"`, PDF_COL.red, { style: "italic" });
    pdfField(P, "Issue", item.issue || "", PDF_COL.muted);
    pdfField(P, "Suggested rewrite", `"${item.suggested_rewrite || ""}"`, PDF_COL.green, { color: PDF_COL.green });
    pdfBarEnd(P);
    P.y += 8;
  });
}

function pdfMisplaced(P, list) {
  pdfSection(P, "Line Order & Placement Suggestions");
  if (!list.length) {
    pdfWrite(P, "The order of the lines seems correct.", { size: 10 });
    return;
  }
  list.forEach((item, i) => {
    pdfEnsure(P, 90);
    pdfBarStart(P, PDF_COL.amber);
    pdfField(P, `${i + 1}. Misplaced line`, `"${item.line_text || ""}"`, PDF_COL.amber, { style: "italic" });
    pdfField(P, "Why wrong order", item.reason || "", PDF_COL.muted);
    pdfField(P, "Recommended placement", item.recommended_placement || "", PDF_COL.green, { color: PDF_COL.green });
    pdfBarEnd(P);
    P.y += 8;
  });
}

function pdfKeywords(P, list) {
  pdfSection(P, "Missing Keywords from JD");
  if (!list.length) {
    pdfWrite(P, "No missing keywords found.", { size: 10 });
    return;
  }
  const d = P.doc;
  const h = 18;
  const gap = 6;
  const right = P.pageW - P.mx;
  let x = P.mx;

  d.setFont("helvetica", "bold");
  d.setFontSize(9);
  pdfEnsure(P, h + gap);

  list.forEach((kw) => {
    const label = pdfClean(kw).replace(/\n/g, " ").trim();
    if (!label) return;
    d.setFont("helvetica", "bold");
    d.setFontSize(9);
    const w = Math.min(d.getTextWidth(label) + 18, right - P.mx);
    if (x + w > right) {
      x = P.mx;
      P.y += h + gap;
    }
    pdfEnsure(P, h + gap);
    d.setFillColor(...PDF_COL.creamGreen);
    d.setDrawColor(...PDF_COL.border);
    d.setLineWidth(0.7);
    d.roundedRect(x, P.y, w, h, 9, 9, "FD");
    d.setTextColor(...PDF_COL.dark);
    d.text(label, x + 9, P.y + 12.5);
    x += w + gap;
  });
  P.y += h + gap;
}

function pdfTextBlock(P, title, text) {
  pdfSection(P, title);
  pdfBarStart(P, PDF_COL.border);
  pdfWrite(P, text || "(empty)", { size: 9.5, lh: 13.5, indent: 10 });
  pdfBarEnd(P);
}

function pdfFooters(P) {
  const d = P.doc;
  const total = d.getNumberOfPages();
  for (let i = 1; i <= total; i++) {
    d.setPage(i);
    d.setDrawColor(...PDF_COL.border);
    d.setLineWidth(0.7);
    d.line(P.mx, P.pageH - 34, P.pageW - P.mx, P.pageH - 34);
    d.setFont("helvetica", "normal");
    d.setFontSize(8.5);
    d.setTextColor(...PDF_COL.muted);
    d.text("AI Resume Analyzer", P.mx, P.pageH - 20);
    d.text(`Page ${i} of ${total}`, P.pageW - P.mx, P.pageH - 20, { align: "right" });
  }
}

// Returns ArrayBuffer, or null if jsPDF is not loaded
function buildPdfContent(opts) {
  const lib = window.jspdf && window.jspdf.jsPDF;
  if (!lib) return null;

  const a = lastAnalysis;
  const data = a.data || {};
  const doc = new lib({ unit: "pt", format: "a4", orientation: "portrait" });

  const P = {
    doc,
    pageW: doc.internal.pageSize.getWidth(),
    pageH: doc.internal.pageSize.getHeight(),
    mx: 42,
    top: 48,
    bottom: 52,
    y: 0,
    bar: null,
  };

  doc.setProperties({ title: "AI Resume Analyzer Result", creator: "AI Resume Analyzer" });

  pdfHeader(P, new Date(a.analyzed_at).toLocaleString(), new Date().toLocaleString());

  if (opts.score) pdfScore(P, data);
  if (opts.weak) {
    pdfWeakLines(P, Array.isArray(data.negative_or_weak_lines) ? data.negative_or_weak_lines : []);
  }
  if (opts.order) {
    pdfMisplaced(P, Array.isArray(data.misplaced_lines) ? data.misplaced_lines : []);
  }
  if (opts.keywords) {
    pdfKeywords(P, Array.isArray(data.missing_keywords) ? data.missing_keywords : []);
  }
  if (opts.resume) pdfTextBlock(P, "Resume Text", a.resume_text);
  if (opts.jd) pdfTextBlock(P, "Job Description", a.jd_text);

  pdfFooters(P);
  return doc.output("arraybuffer");
}

/* ---------- Browser download ---------- */

function triggerBrowserDownload(content, mimeType, fileName) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  a.rel = "noopener";
  a.style.display = "none";
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  // Mobile browsers ko download start karne ka time do
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

function handleSaveDownload() {
  if (!lastAnalysis) {
    showModalError("Run the analysis first, then save it.");
    return;
  }

  const opts = getSaveOptions();
  if (!Object.values(opts).some(Boolean)) {
    showModalError("Select at least one thing.");
    return;
  }

  const format = getSelectedFormat();
  const fileName = getNextFileName(format);

  try {
    if (format === "pdf") {
      const pdfData = buildPdfContent(opts);
      if (!pdfData) {
        showModalError("The PDF library did not load. Please check the Internet and reload the page and try again.");
        return;
      }
      triggerBrowserDownload(pdfData, "application/pdf", fileName);
    } else if (format === "txt") {
      triggerBrowserDownload(buildTxtContent(opts), "text/plain;charset=utf-8", fileName);
    } else {
      triggerBrowserDownload(buildJsonContent(opts), "application/json;charset=utf-8", fileName);
    }
  } catch (err) {
    showModalError("Download fail ho gaya: " + (err.message || String(err)));
    return;
  }

  setDownloadCount(format, getDownloadCount(format) + 1);
  closeSaveModal();
  setStaticStatus(`Saved as ${fileName}`, "success");
}

/* ---------- Wire up events ---------- */

function initSaveFeature() {
  const saveBtn = document.getElementById("saveBtn");
  const modal = document.getElementById("saveModal");
  const closeBtn = document.getElementById("saveModalClose");
  const cancelBtn = document.getElementById("saveCancelBtn");
  const downloadBtn = document.getElementById("saveDownloadBtn");

  if (saveBtn) saveBtn.addEventListener("click", openSaveModal);
  if (closeBtn) closeBtn.addEventListener("click", closeSaveModal);
  if (cancelBtn) cancelBtn.addEventListener("click", closeSaveModal);
  if (downloadBtn) downloadBtn.addEventListener("click", handleSaveDownload);

  document.querySelectorAll('input[name="saveFormat"]').forEach((el) => {
    el.addEventListener("change", updateFileNamePreview);
  });

  document.querySelectorAll("#saveModal .check-row input").forEach((el) => {
    el.addEventListener("change", () => showModalError(""));
  });

  if (modal) {
    //Closes when tapping the overlay (outside the popup).
    modal.addEventListener("click", (e) => {
      if (e.target === modal) closeSaveModal();
    });

    // Then it will move around inside the popup itself.
    modal.addEventListener("keydown", (e) => {
      if (e.key !== "Tab") return;
      const focusable = modal.querySelectorAll(
        "button:not([disabled]), input:not([disabled])"
      );
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    });
  }

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeSaveModal();
  });

  setSaveButtonEnabled(false);
}

initSaveFeature();
