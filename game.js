const RARITIES = [
  { key: "common", label: "Common", points: 200, color: "#a79ead", character: "./public/assets/characters/common.png" },
  { key: "uncommon", label: "Uncommon", points: 400, color: "#4d94e8", character: "./public/assets/characters/uncommon.png" },
  { key: "rare", label: "Rare", points: 800, color: "#78ae4f", character: "./public/assets/characters/rare.png" },
  { key: "superRare", label: "Super Rare", points: 1600, color: "#f19a37", character: "./public/assets/characters/super-rare.png" },
  { key: "legendary", label: "Legendary", points: 3200, color: "#a95de3", character: "./public/assets/characters/legendary.png" }
];
const ROUND_SECONDS = 30;

const $ = (selector) => document.querySelector(selector);
const homeScreen = $("#home-screen");
const playScreen = $("#play-screen");
const resultsScreen = $("#results-screen");
const answerInput = $("#answer-input");
const answerFeedback = $("#answer-feedback");
const answerForm = $("#answer-form");
const revealBackdrop = $("#reveal-backdrop");
const revealCard = $("#reveal-card");
const revealCharacter = $("#reveal-character");
const revealCapsule = $("#reveal-capsule");
const machine = $("#machine-image");
const coinFly = $("#coin-fly");
const pullCapsule = $("#pull-capsule");

let questionSet = [];
let currentQuestions = [];
let currentIndex = 0;
let currentMode = "class";
let score = 0;
let secondsLeft = ROUND_SECONDS;
let timerId = null;
let transitionTimer = null;
let machineStartTimer = null;
let capsulePopTimer = null;
let revealOpenTimer = null;
let records = [];
let currentMisses = [];
let soundEnabled = false;
let audioContext = null;
let questionsReadyPromise = null;
let questionLoadError = "";

function setScreen(screen) {
  [homeScreen, playScreen, resultsScreen].forEach((item) => {
    const active = item === screen;
    item.hidden = !active;
    item.classList.toggle("active", active);
  });
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function tierFor(key) {
  return RARITIES.find((tier) => tier.key === key) || RARITIES[0];
}

function renderHomeFriends() {
  const lineup = $("#friend-lineup");
  lineup.innerHTML = RARITIES.map((tier) =>
    '<div class="friend-chip"><img src="' + tier.character + '" alt="" /><span class="friend-name" style="color:' + tier.color + '">' + tier.label.toUpperCase() + '</span></div>'
  ).join("");
}

function renderTierLegend() {
  $("#tier-list").innerHTML = RARITIES.map((tier) =>
    '<div class="tier-pill" style="--tier-color:' + tier.color + '"><b>' + tier.label.toUpperCase() + '</b><span>' + tier.points + '</span></div>'
  ).join("");
}

function renderProgress() {
  $("#round-track").innerHTML = currentQuestions.map((_, index) => {
    let className = "round-step";
    if (index < currentIndex) className += " done";
    if (index === currentIndex) className += " current";
    return '<span class="' + className + '" aria-label="Question ' + (index + 1) + '"></span>';
  }).join("");
  $("#round-label").textContent = "ROUND " + (currentIndex + 1) + " / " + currentQuestions.length;
}

function renderCollectionSlots() {
  const slots = $("#collection-slots");
  slots.innerHTML = "";
  for (let i = 0; i < currentQuestions.length; i += 1) {
    const record = records[i];
    if (record && record.answer) {
      const tier = tierFor(record.answer.tier);
      slots.insertAdjacentHTML("beforeend", '<div class="collection-slot" title="' + tier.label + '"><img src="' + tier.character + '" alt="' + tier.label + ' character" /></div>');
    } else {
      slots.insertAdjacentHTML("beforeend", '<div class="collection-slot" aria-label="Not collected yet"></div>');
    }
  }
}

function renderQuestion() {
  const question = currentQuestions[currentIndex];
  if (!question) return;
  currentMisses = [];
  renderProgress();
  renderCollectionSlots();
  $("#category-name").textContent = question.category;
  $("#question-title").textContent = question.promptEn;
  $("#question-ja").textContent = question.promptJa;
  answerInput.value = "";
  answerInput.disabled = false;
  answerFeedback.textContent = "Small spelling slips are okay. Keep trying until time runs out!";
  answerFeedback.className = "answer-feedback";
  clearTimeout(transitionTimer);
  clearTimeout(machineStartTimer);
  clearTimeout(capsulePopTimer);
  clearTimeout(revealOpenTimer);
  machine.classList.remove("shaking");
  $("#machine-stage").classList.remove("pulling");
  $(".status-light").classList.remove("pulling");
  coinFly.classList.remove("fly");
  pullCapsule.classList.remove("pop");
  $("#timer-box").classList.remove("warning", "urgent");
  secondsLeft = ROUND_SECONDS;
  updateTimerDisplay();
  clearInterval(timerId);
  timerId = window.setInterval(tick, 100);
  window.setTimeout(() => answerInput.focus({ preventScroll: true }), 80);
}

function tick() {
  secondsLeft = Math.max(0, secondsLeft - 0.1);
  updateTimerDisplay();
  if (secondsLeft <= 0) finishRound(null, "timeout");
}

function updateTimerDisplay() {
  const shown = Math.ceil(secondsLeft);
  $("#timer-value").textContent = String(shown);
  const timerBox = $("#timer-box");
  timerBox.classList.toggle("warning", shown <= 10 && shown > 5);
  timerBox.classList.toggle("urgent", shown <= 5);
}

function normalize(value) {
  return String(value || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[’'`]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");
}

function damerauLevenshtein(a, b) {
  const rows = a.length + 1;
  const cols = b.length + 1;
  const matrix = Array.from({ length: rows }, () => Array(cols).fill(0));
  for (let i = 0; i < rows; i += 1) matrix[i][0] = i;
  for (let j = 0; j < cols; j += 1) matrix[0][j] = j;
  for (let i = 1; i < rows; i += 1) {
    for (let j = 1; j < cols; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      matrix[i][j] = Math.min(
        matrix[i - 1][j] + 1,
        matrix[i][j - 1] + 1,
        matrix[i - 1][j - 1] + cost
      );
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        matrix[i][j] = Math.min(matrix[i][j], matrix[i - 2][j - 2] + 1);
      }
    }
  }
  return matrix[a.length][b.length];
}

function acceptedForms(answer) {
  return [answer.word].concat(answer.aliases || []).map(normalize).filter(Boolean);
}

function matchAnswer(input, question) {
  const cleaned = normalize(input);
  if (!cleaned || cleaned.length > 45) return null;
  for (const answer of question.answers) {
    if (acceptedForms(answer).includes(cleaned)) return answer;
  }

  // Fuzzy matching is limited to spelling: short words require an exact match,
  // and a typo must point clearly to one reviewed answer.
  const maxDistance = cleaned.length >= 9 ? 2 : cleaned.length >= 5 ? 1 : 0;
  if (!maxDistance) return null;
  let bestDistance = maxDistance + 1;
  let bestAnswers = new Map();
  for (const answer of question.answers) {
    for (const form of acceptedForms(answer)) {
      if (Math.abs(form.length - cleaned.length) > maxDistance) continue;
      const distance = damerauLevenshtein(cleaned, form);
      if (distance < bestDistance) {
        bestDistance = distance;
        bestAnswers = new Map([[normalize(answer.word), answer]]);
      } else if (distance === bestDistance) {
        bestAnswers.set(normalize(answer.word), answer);
      }
    }
  }
  return bestDistance <= maxDistance && bestAnswers.size === 1 ? [...bestAnswers.values()][0] : null;
}

function addMissedAnswer(raw) {
  const cleaned = String(raw || "").trim();
  if (!cleaned) return;
  const alreadyListed = currentMisses.some((item) => normalize(item) === normalize(cleaned));
  if (!alreadyListed && currentMisses.length < 12) currentMisses.push(cleaned);
}

function submitAnswer(event) {
  event.preventDefault();
  if (answerInput.disabled || secondsLeft <= 0) return;
  const raw = answerInput.value.trim();
  if (!raw) {
    answerFeedback.textContent = "Type a word first! まず英単語を入力してね。";
    answerFeedback.className = "answer-feedback feedback-error";
    answerInput.focus();
    return;
  }
  const answer = matchAnswer(raw, currentQuestions[currentIndex]);
  if (!answer) {
    addMissedAnswer(raw);
    answerFeedback.textContent = "We don't recognize that one yet. Try another word! まだリストにないようです。別の単語を試してね。";
    answerFeedback.className = "answer-feedback feedback-error";
    answerInput.select();
    return;
  }
  answerInput.disabled = true;
  answerFeedback.textContent = "Recognized as “" + answer.word + "” — sending your word coin!";
  answerFeedback.className = "answer-feedback feedback-success";
  finishRound(answer, "answered");
}

function finishRound(answer, status) {
  if (records[currentIndex]) return;
  clearInterval(timerId);
  answerInput.disabled = true;
  const tier = answer ? tierFor(answer.tier) : null;
  const points = tier ? tier.points : 0;
  const record = { question: currentQuestions[currentIndex], answer: answer || null, tier: tier ? tier.key : null, points, status, misses: currentMisses.slice() };
  records[currentIndex] = record;
  score += points;
  $("#score-total").textContent = String(score);
  renderCollectionSlots();
  if (answer) {
    playChime("coin");
    animateGacha(tier, record);
  } else {
    playChime("pass");
    showReveal(record);
  }
}

function animateGacha(tier, record) {
  const stage = $("#machine-stage");
  clearTimeout(transitionTimer);
  clearTimeout(machineStartTimer);
  clearTimeout(capsulePopTimer);
  clearTimeout(revealOpenTimer);
  coinFly.classList.remove("fly");
  pullCapsule.classList.remove("pop");
  pullCapsule.style.setProperty("--capsule-color", tier.color);
  machine.classList.remove("shaking");
  void machine.offsetWidth;
  coinFly.classList.add("fly");
  machineStartTimer = window.setTimeout(() => {
    stage.classList.add("pulling");
    $(".status-light").classList.add("pulling");
    machine.classList.add("shaking");
  }, 680);
  capsulePopTimer = window.setTimeout(() => pullCapsule.classList.add("pop"), 1320);
  transitionTimer = window.setTimeout(() => showReveal(record), 2290);
  stage.setAttribute("aria-label", "The gacha machine is shaking and drawing a " + tier.label + " capsule");
}

function showReveal(record) {
  window.clearTimeout(transitionTimer);
  clearTimeout(machineStartTimer);
  clearTimeout(capsulePopTimer);
  clearTimeout(revealOpenTimer);
  $("#machine-stage").classList.remove("pulling");
  $(".status-light").classList.remove("pulling");
  machine.classList.remove("shaking");
  const answer = record.answer;
  const passed = !answer;
  const tier = record.tier ? tierFor(record.tier) : null;
  const color = tier ? tier.color : "#a79ead";
  revealCard.style.setProperty("--tier-color", color);
  revealCard.classList.toggle("pass-mode", passed);
  $("#reveal-round").textContent = "ROUND " + (currentIndex + 1) + (passed ? " · PASS" : " · WORD FOUND!");
  $("#reveal-rarity").textContent = passed ? "QUESTION PASSED" : tier.label.toUpperCase();
  $("#reveal-rarity").style.backgroundColor = color;
  $("#reveal-word-label").textContent = passed ? "ONE POSSIBLE ANSWER" : "YOUR WORD";
  const sample = passed ? record.question.answers.find((item) => item.tier === "common") || record.question.answers[0] : answer;
  $("#reveal-title").textContent = sample ? sample.word : "Pass";
  $("#reveal-translation").textContent = sample ? sample.ja : "";
  $("#reveal-score-value").textContent = "+" + record.points;
  $("#reveal-score-value").parentElement.lastElementChild.textContent = "POINTS";
  $("#next-button-label").textContent = currentIndex === currentQuestions.length - 1 ? "SEE YOUR RESULTS" : "NEXT QUESTION";
  renderMoreWords(record);
  if (tier) {
    revealCharacter.src = tier.character;
    revealCharacter.alt = tier.label + " character";
    revealCharacter.hidden = false;
    revealCharacter.classList.remove("pop");
    revealCapsule.style.setProperty("--tier-color", tier.color);
    revealCapsule.classList.remove("open");
    $("#reveal-burst").classList.remove("show");
    revealOpenTimer = window.setTimeout(() => {
      revealCapsule.classList.add("open");
      $("#reveal-burst").classList.add("show");
      revealCharacter.classList.add("pop");
    }, 850);
  } else {
    revealCharacter.hidden = true;
    revealCapsule.classList.remove("open");
    $("#reveal-burst").classList.remove("show");
  }
  revealBackdrop.hidden = false;
  $("#next-button").focus({ preventScroll: true });
}

function renderMoreWords(record) {
  const panel = $("#more-words");
  const list = $("#more-words-list");
  const rarityOrder = RARITIES.map((tier) => tier.key).reverse();
  const currentWord = record.answer ? normalize(record.answer.word) : "";
  const alternatives = record.question.answers
    .filter((answer) => normalize(answer.word) !== currentWord)
    .sort((left, right) => rarityOrder.indexOf(left.tier) - rarityOrder.indexOf(right.tier))
    .slice(0, 3);
  list.innerHTML = alternatives.map((answer) => {
    const tier = tierFor(answer.tier);
    return '<div class="more-word-row" style="--tier-color:' + tier.color + '"><span class="more-word-tier">' + escapeHtml(tier.label) + '</span><span class="more-word-name">' + escapeHtml(answer.word) + '</span><span class="more-word-ja" lang="ja">' + escapeHtml(answer.ja || "") + '</span></div>';
  }).join("");
  panel.hidden = alternatives.length === 0;
}

function goNext() {
  clearTimeout(revealOpenTimer);
  revealBackdrop.hidden = true;
  currentIndex += 1;
  if (currentIndex >= currentQuestions.length) {
    renderResults();
    setScreen(resultsScreen);
    return;
  }
  setScreen(playScreen);
  renderQuestion();
}

function stopAfterReveal() {
  clearTimeout(revealOpenTimer);
  revealBackdrop.hidden = true;
  clearInterval(timerId);
  renderResults();
  setScreen(resultsScreen);
}

function renderResults() {
  $("#final-score").textContent = score.toLocaleString("en-US");
  $("#results-mode").textContent = currentMode === "class" ? "CLASS GAME · クラスであそんだよ" : "SOLO GAME · ひとりであそんだよ";
  const collected = records.filter((record) => record && record.answer);
  $("#result-friends").innerHTML = collected.length ? collected.map((record) => {
    const tier = tierFor(record.tier);
    return '<div class="result-friend" style="--tier-color:' + tier.color + '"><img src="' + tier.character + '" alt="" /><b>' + tier.label.toUpperCase() + '</b><small>' + record.answer.word + '</small></div>';
  }).join("") : '<div class="result-empty">No characters this time. Try another round!<br /><span lang="ja">つぎのチャレンジでキャラクターをあつめよう！</span></div>';
  $("#round-recap-list").innerHTML = records.map((record, index) => {
    const tier = record.tier ? tierFor(record.tier) : null;
    const wordText = record.answer ? record.answer.word : "Passed";
    const translation = record.answer ? '<small lang="ja">' + record.answer.ja + '</small>' : '<small lang="ja">パス</small>';
    return '<div class="recap-row" style="--tier-color:' + (tier ? tier.color : "#d3c8b7") + '"><span class="recap-index">' + String(index + 1).padStart(2, "0") + '</span><span class="recap-word">' + escapeHtml(wordText) + translation + '</span><span class="recap-points">+' + record.points + '</span></div>';
  }).join("");
  const allMisses = records.flatMap((record) => record.misses.map((word) => ({ category: record.question.category, word })));
  const reviewNote = $("#review-note");
  if (allMisses.length) {
    reviewNote.hidden = false;
    reviewNote.innerHTML = "<b>TEACHER REVIEW · CHECK THESE WORDS</b><ul>" + allMisses.map((item) => '<li>' + escapeHtml(item.word) + ' <span>(' + escapeHtml(item.category) + ')</span></li>').join("") + "</ul><span>Add any valid missing examples to <code>data/questions.json</code> after checking them.</span>";
  } else {
    reviewNote.hidden = true;
    reviewNote.innerHTML = "";
  }
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char]));
}

async function startGame(mode) {
  if (questionSet.length !== 7) {
    showToast("Loading the word list… one moment!");
    const loaded = questionsReadyPromise ? await questionsReadyPromise : false;
    if (!loaded || questionSet.length !== 7) {
      showToast(questionLoadError || "The word list could not be loaded. Please refresh the page.");
      return;
    }
  }
  currentMode = mode;
  currentQuestions = questionSet.slice();
  currentIndex = 0;
  score = 0;
  records = [];
  currentMisses = [];
  $("#score-total").textContent = "0";
  $("#mode-label").textContent = mode === "class" ? "CLASS GAME" : "SOLO GAME";
  $("#pass-button").disabled = false;
  setScreen(playScreen);
  renderQuestion();
}

function passQuestion() {
  if (answerInput.disabled) return;
  currentMisses = currentMisses.slice();
  finishRound(null, "passed");
}

function showToast(message) {
  const toast = $("#toast");
  toast.textContent = message;
  toast.classList.add("show");
  window.setTimeout(() => toast.classList.remove("show"), 2800);
}

function playChime(kind) {
  if (!soundEnabled) return;
  try {
    audioContext = audioContext || new (window.AudioContext || window.webkitAudioContext)();
    const notes = kind === "coin" ? [660, 880, 1175] : [392, 330];
    notes.forEach((frequency, index) => {
      const oscillator = audioContext.createOscillator();
      const gain = audioContext.createGain();
      oscillator.type = "square";
      oscillator.frequency.value = frequency;
      gain.gain.setValueAtTime(.035, audioContext.currentTime + index * .07);
      gain.gain.exponentialRampToValueAtTime(.001, audioContext.currentTime + index * .07 + .11);
      oscillator.connect(gain);
      gain.connect(audioContext.destination);
      oscillator.start(audioContext.currentTime + index * .07);
      oscillator.stop(audioContext.currentTime + index * .07 + .12);
    });
  } catch (_) {
    // Sound is an optional enhancement; the game remains fully playable without it.
  }
}

async function loadQuestions() {
  try {
    const response = await fetch("./data/questions.json", { cache: "no-store" });
    if (!response.ok) throw new Error("Could not find data/questions.json. Upload that file with the website.");
    const publishedQuestions = await response.json();
    if (!Array.isArray(publishedQuestions)) throw new Error("data/questions.json must contain a list of questions.");
    if (publishedQuestions.length !== 7) throw new Error("Found " + publishedQuestions.length + " questions. The game needs exactly 7 in data/questions.json.");
    questionSet = publishedQuestions;
    const savedDraft = localStorage.getItem("gacha-word-quest-data");
    if (savedDraft) {
      try {
        const parsedDraft = JSON.parse(savedDraft);
        if (Array.isArray(parsedDraft) && parsedDraft.length === 7 && parsedDraft.every((question) => question && Array.isArray(question.answers))) {
          questionSet = parsedDraft;
        }
      } catch (_) {
        // Ignore a damaged local draft and keep the published question file.
      }
    }
    if (questionSet.length !== 7) throw new Error("The content file must contain seven questions.");
    renderHomeFriends();
    renderTierLegend();
    renderCollectionSlots();
    return true;
  } catch (error) {
    console.error(error);
    questionLoadError = error.message || "Could not load the question list.";
    showToast(questionLoadError);
    questionSet = [];
    return false;
  }
}

document.querySelectorAll("[data-mode]").forEach((button) => button.addEventListener("click", () => startGame(button.dataset.mode)));
answerForm.addEventListener("submit", submitAnswer);
$("#pass-button").addEventListener("click", passQuestion);
$("#next-button").addEventListener("click", goNext);
$("#stop-button").addEventListener("click", stopAfterReveal);
$("#play-again").addEventListener("click", () => startGame(currentMode));
$("#sound-toggle").addEventListener("click", (event) => {
  soundEnabled = !soundEnabled;
  event.currentTarget.setAttribute("aria-pressed", String(soundEnabled));
  event.currentTarget.querySelector(".sound-label").textContent = soundEnabled ? "SOUND ON" : "SOUND OFF";
  if (soundEnabled) playChime("coin");
});

renderHomeFriends();
renderTierLegend();
questionsReadyPromise = loadQuestions();
