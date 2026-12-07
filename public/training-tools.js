/* DFR session learning aids. All participant drafts stay in this browser. */
(function () {
  'use strict';
  const KEY = 'dfr-learning-2026-v1';
  let state = {};
  try { state = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (_) {}
  if (!state || typeof state !== 'object' || Array.isArray(state)) state = {};
  const exercises = [
    {
      id: 'plan', title: '1. Appraisee: draft a target', duration: '8 minutes', step: 'targets',
      prompt: 'Use your DFR job schedule to write one target for the next agreed planning cycle. Name the output, quantity, recipient, deadline, resources and evidence. Use fictional details here.',
      checks: ['My output belongs to my role and unit action plan.', 'I included a quantity, recipient and calendar deadline.', 'I identified resources and the evidence my appraiser can review.'],
      model: 'Index and digitise 200 assigned DFR project files and submit the searchable register and a quality-check report to the Supervisor by 30 June 2027, using the approved scanner, file store and two hours of weekly records support. Agree feasibility and the file-selection criteria with the Supervisor.'
    },
    {
      id: 'midyear', title: '2. Appraisee: prepare a mid-year update', duration: '8 minutes', step: 'midyear',
      prompt: 'Scenario: your target is to digitise 200 assigned project files by 31 December 2027. At 30 June, 90 files are complete and indexed. A shared scanner has been unavailable for two weeks. Draft a factual update, name the evidence, quantify the gap and request support. The appraiser reviews it and records the agreed way forward.',
      checks: ['I reported 90 of 200 files (45%) and 110 remaining.', 'I named the indexed register as evidence and explained the scanner constraint.', 'I proposed support and a review date without changing the agreed target myself.'],
      model: 'At 30 June 2027, 90 of 200 assigned project files (45%) have been digitised and indexed; 110 remain. The indexed register is available for review. The shared scanner was unavailable for two weeks. Request access to an alternative scanner and agree a catch-up schedule with the appraiser, to be reviewed on 31 July 2027. The appraiser records any approved adjustment and support.'
    },
    {
      id: 'assessment', title: '3. Appraiser: assess evidence and award scores', duration: '12 minutes', step: 'assessment',
      prompt: 'Scenario: the agreed target is 12 maintenance-site inspections with reports by 31 December 2027. All 12 inspections were completed; 10 reports met their agreed submission dates and 2 were late. Signed inspection records and all reports are available. The officer demonstrated all three Professionalism descriptions. Write the assessment, distinguish completion from timeliness, award an illustrative target score out of 6 and Professionalism score out of 6, and explain your judgement. This six-mark target scale belongs to this exercise.',
      checks: ['I assessed 12 of 12 inspections and disclosed the two late reports.', 'I justified my target score from the evidence and used 6/6 for the three demonstrated Professionalism descriptions.', 'I wrote an appraiser comment and a specific development or follow-up action.'],
      model: 'All 12 inspections were completed with signed records and reports; 10 reports met the agreed dates and 2 were late. Illustrative target score: 5/6, recognising full output with a timeliness shortfall. Professionalism: 6/6 for the three demonstrated descriptions. Agree a report-submission tracker and review compliance at the next supervisory meeting. The target score is a reasoned example, not a mandatory conversion or official DFR rating; discuss applicable guidance with the facilitator.'
    },
    {
      id: 'response', title: '4. Appraisee: respond to the assessment', duration: '4 minutes', step: 'response',
      prompt: 'Using the inspection assessment above, write a brief response agreeing with the assessment or requesting a review with a specific reason and evidence. The appraiser awards the official scores; your response does not overwrite them.',
      checks: ['I clearly stated agreement or a specific point for review.', 'I referred to evidence or an agreed corrective action.', 'I did not present my response as an official score change.'],
      model: 'I agree that all 12 inspections were completed and two reports were submitted late. I accept the assessment and will maintain a submission tracker and discuss any anticipated delays with my appraiser before the deadline.'
    }
  ];
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); return true; }
    catch (_) { return false; }
  }
  function card(markup) {
    const el = document.createElement('section');
    el.className = 'training-tool'; el.innerHTML = markup; return el;
  }
  function emitStep(id, complete) {
    document.dispatchEvent(new CustomEvent('dfr-practical-step', { detail: { id, complete } }));
  }
  function download(name, content) {
    const url = URL.createObjectURL(new Blob([content], { type: 'text/plain;charset=utf-8' }));
    const a = document.createElement('a'); a.href = url; a.download = name; a.click();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }
  const welcome = document.querySelector('[data-ch="0"] .training-plan');
  const status = card('<h2>Your learning progress</h2><div class="training-status" aria-live="polite"><span id="dfrExercisesStatus"></span><span id="dfrChecklistStatus"></span><span id="dfrQuizStatus"></span></div><p class="training-note">The header shows modules explored. Practice steps are self-reported; the Knowledge Check is scored. These indicators do not verify attendance or activity inside the separate e-SPAR portal. Progress is saved in this browser only.</p><div class="tool-actions"><button type="button" class="btn green" id="dfrContinue">Continue the practical</button><button type="button" class="btn ghost green" id="dfrReviewQuiz">Open Knowledge Check</button></div>');
  welcome.after(status);
  status.querySelector('#dfrContinue').addEventListener('click', function () { go(12); document.getElementById('dfrExercises').scrollIntoView(); });
  status.querySelector('#dfrReviewQuiz').addEventListener('click', function () { go(9); });
  function updateStatus() {
    document.getElementById('dfrExercisesStatus').textContent = exercises.filter(function (e) { return state[e.id] && state[e.id].complete; }).length + ' / 4 exercises reviewed';
    const buttons = document.querySelectorAll('.pp-step');
    document.getElementById('dfrChecklistStatus').textContent = document.querySelectorAll('.pp-step.done').length + ' / ' + buttons.length + ' practice steps marked';
    document.getElementById('dfrQuizStatus').textContent = quizState && quizState.passed ? 'Knowledge Check: passed (' + quizState.score + '/8)' : 'Knowledge Check: not yet passed';
    const comparison = document.getElementById('dfrLearningComparison');
    if (comparison && typeof state.baseline === 'number' && quizState && quizState.score !== null && quizState.instance) {
      let matched = 0; let correct = 0;
      [5, 13, 2, 16, 6].forEach(function (bankIndex) {
        const index = quizState.instance.findIndex(function (q) { return q.q === QUIZ_BANK[bankIndex].q; });
        if (index >= 0) { matched++; if (quizState.answers[index] === quizState.instance[index].a) correct++; }
      });
      comparison.textContent = matched === 5 ? 'Your five shared topics: starting point ' + state.baseline + '/5; latest Knowledge Check ' + correct + '/5. This comparison supports reflection and includes repeat exposure to questions; it is not an independent measure of job performance.' : 'The previous quiz attempt used a different question set. Retake the Knowledge Check for a comparison on the five shared topics.';
    }
  }
  document.addEventListener('dfr-progress', updateStatus);

  // An entry diagnostic identifies topics for discussion; it is not a certificate gate.
  const diagnostic = card('<h2>Before Day 1: check your starting point</h2><p>Allow 3 minutes. Answer five questions before the lessons, then note the topics to discuss. This diagnostic does not affect your certificate.</p><details><summary>Open the five-question starting-point check</summary><form id="dfrDiagnostic"></form></details><p id="dfrDiagnosticResult" class="tool-status" role="status"></p>');
  status.after(diagnostic);
  const diagnosticForm = diagnostic.querySelector('form');
  const anchors = [5, 13, 2, 16, 6];
  anchors.forEach(function (index, n) {
    const item = QUIZ_BANK[index];
    const field = document.createElement('fieldset');
    const legend = document.createElement('legend'); legend.textContent = (n + 1) + '. ' + item.q; field.appendChild(legend);
    item.o.forEach(function (option, optionIndex) {
      const label = document.createElement('label');
      const radio = document.createElement('input'); radio.type = 'radio'; radio.name = 'diagnostic-' + n; radio.value = optionIndex; radio.required = true;
      label.append(radio, document.createTextNode(' ' + option)); field.appendChild(label);
    });
    diagnosticForm.appendChild(field);
  });
  const diagnosticSubmit = document.createElement('button'); diagnosticSubmit.type = 'submit'; diagnosticSubmit.className = 'btn green'; diagnosticSubmit.textContent = 'Check starting point'; diagnosticForm.appendChild(diagnosticSubmit);
  function showBaseline() {
    if (typeof state.baseline === 'number') diagnostic.querySelector('#dfrDiagnosticResult').textContent = 'Starting-point score: ' + state.baseline + '/5. ' + (state.baselineTopics || []).join(' ');
  }
  diagnosticForm.addEventListener('submit', function (event) {
    event.preventDefault();
    const data = new FormData(diagnosticForm); const gaps = []; let score = 0;
    anchors.forEach(function (index, n) { if (Number(data.get('diagnostic-' + n)) === QUIZ_BANK[index].a) score++; else gaps.push(QUIZ_BANK[index].fb); });
    if (typeof state.baseline !== 'number') { state.baseline = score; state.baselineTopics = gaps; save(); }
    diagnostic.querySelector('#dfrDiagnosticResult').textContent = 'This attempt: ' + score + '/5. ' + (gaps.length ? gaps.join(' ') : 'Discuss any practical uncertainties with the facilitator.') + ' Your first starting-point score is retained for comparison.';
  });
  showBaseline();
  const comparison = document.createElement('p'); comparison.id = 'dfrLearningComparison'; comparison.className = 'training-note'; comparison.setAttribute('role', 'status');
  document.getElementById('quizResult').appendChild(comparison);

  const practice = document.querySelector('.chapter[data-ch="12"]');
  const exerciseArea = card('<h2 id="dfrExercisesTitle">Your turn: practise the appraisal cycle</h2><p>Draft before opening the model answer. In pairs, take turns as appraisee and appraiser. Only the appraiser assesses performance and awards official end-year scores. The appraisee supplies required inputs and responds.</p><p class="training-note">Use fictional information. Drafts stay on this device; do not enter personal staff records or confidential project information.</p><div id="dfrExerciseCards"></div><div class="tool-actions"><button type="button" class="btn green" id="dfrExportExercises">Download my practice responses</button></div>');
  exerciseArea.id = 'dfrExercises'; exerciseArea.setAttribute('aria-labelledby', 'dfrExercisesTitle');
  practice.querySelector('.footnav').before(exerciseArea);
  exercises.forEach(function (exercise) {
    let entry = state[exercise.id];
    if (!entry || typeof entry !== 'object') entry = state[exercise.id] = { draft: '', checked: [], complete: false };
    const el = document.createElement('article'); el.className = 'training-exercise';
    el.innerHTML = '<h3>' + exercise.title + '</h3><p class="training-note">Suggested activity time: ' + exercise.duration + '</p><p>' + exercise.prompt + '</p><label for="draft-' + exercise.id + '">Your response</label><textarea id="draft-' + exercise.id + '" maxlength="4000"></textarea><button type="button" class="btn green compare-answer">Compare with a model answer</button><div class="exercise-checks" hidden><details><summary>Model answer and discussion</summary><p>' + exercise.model + '</p></details><fieldset><legend>Review your response</legend></fieldset><button type="button" class="btn green mark-exercise">Mark reviewed</button></div><p class="tool-status" role="status"></p>';
    exerciseArea.querySelector('#dfrExerciseCards').appendChild(el);
    const input = el.querySelector('textarea'); input.value = typeof entry.draft === 'string' ? entry.draft : '';
    const review = el.querySelector('.exercise-checks'); const message = el.querySelector('.tool-status');
    const enough = function () { return input.value.trim().split(/\s+/).filter(Boolean).length >= 15; };
    exercise.checks.forEach(function (text, index) {
      const label = document.createElement('label'); const check = document.createElement('input'); check.type = 'checkbox'; check.checked = !!(entry.checked && entry.checked[index]);
      check.addEventListener('change', function () { entry.checked = Array.from(el.querySelectorAll('input[type=checkbox]')).map(function (c) { return c.checked; }); entry.complete = false; save(); emitStep(exercise.step, false); updateStatus(); message.textContent = 'Review changed. Mark the response reviewed when ready.'; });
      label.append(check, document.createTextNode(text)); el.querySelector('fieldset').appendChild(label);
    });
    if (entry.complete && enough()) { review.hidden = false; message.textContent = 'Response reviewed. Discuss any uncertainty with the facilitator.'; }
    input.addEventListener('input', function () { entry.draft = input.value; entry.complete = false; const stored = save(); emitStep(exercise.step, false); updateStatus(); message.textContent = stored ? 'Draft saved in this browser. Review it again after editing.' : 'Browser storage is unavailable. Download your responses before leaving.'; });
    el.querySelector('.compare-answer').addEventListener('click', function () {
      if (!enough()) { message.textContent = 'Write at least 15 words before comparing your response.'; input.focus(); return; }
      review.hidden = false; review.querySelector('details').open = true; message.textContent = 'Compare the reasoning and check each review point. Revise your response where needed.';
    });
    el.querySelector('.mark-exercise').addEventListener('click', function () {
      if (!enough() || !Array.from(el.querySelectorAll('input[type=checkbox]')).every(function (c) { return c.checked; })) { message.textContent = 'Complete your draft and all three review points first.'; return; }
      entry.complete = true; save(); emitStep(exercise.step, true); updateStatus(); message.textContent = 'Response reviewed. This is self-reported practice, not a verified portal submission.';
    });
  });
  document.getElementById('dfrExportExercises').addEventListener('click', function () { download('DFR-e-SPAR-my-practice.txt', 'DFR e-SPAR virtual training, 8–9 December 2026\nPractice responses — not official appraisal records\n\n' + exercises.map(function (e) { return e.title + '\n' + ((state[e.id] && state[e.id].draft) || '(Not drafted)'); }).join('\n\n')); });

  const technical = card('<h2>A technical officer’s full-cycle example</h2><p><b>Planning:</b> Inspect 12 assigned feeder road maintenance sites and submit signed inspection reports with defects and recommended actions to the Regional Engineer by 31 December 2027, using approved transport and inspection resources. Agree individual report submission dates with the appraiser.</p><p><b>Mid-year:</b> Six of 12 inspections completed; six reports submitted by their agreed dates. Signed records are available. Agree transport for the remaining six visits.</p><p><b>End-year — appraiser:</b> Twelve inspections completed and evidenced. Ten reports met the agreed submission dates; two were late. Assess both output and timeliness, justify the score and agree a reporting improvement.</p><p><b>End-year — appraisee:</b> Review the appraiser’s assessment and record agreement or a specific evidence-backed request for review.</p><p class="training-note">Fictional teaching example; dates and resources require agreement for an actual appraisal.</p>');
  exerciseArea.before(technical);
  const help = card('<h2>When you get stuck</h2><details><summary>I cannot log in, or my account is locked</summary><p>Check whether you are using the training or live portal. Ask the facilitator for the approved training account process. For a real account issue, use your institution’s HR or IT support route. Do not share passwords or one-time codes.</p></details><details><summary>My supervisor is wrong, or the appraisal phase is unavailable</summary><p>Check the assigned supervisor with HR. Ask your appraiser whether the relevant phase has been released. Report the account and phase affected privately to the authorised support officer; do not create a duplicate account to work around the issue.</p></details><details><summary>My connection dropped or my work seems missing</summary><p>Rejoin the virtual meeting and reopen the current module. This course saves drafts in this browser, not across devices. Download your workbook and practice responses before changing devices or clearing browser data. In the external portal, confirm the saved status before submitting again.</p></details><details><summary>The AI helper is unavailable</summary><p>Continue with the manual SMART checker, model answers and workbook. AI suggestions are optional; check feasibility, evidence and dates with your supervisor.</p></details><details><summary>How do I ask for help?</summary><p>Use the support contact or meeting chat announced by the organisers. State the portal, phase, action attempted and exact error message. Share screenshots privately with passwords and personal appraisal details removed. No support number has been assumed on this page.</p></details><h3>Keep after the training</h3><div class="tool-actions"><a class="resource-link" href="dfr-quick-reference.html" target="_blank" rel="noopener">Open printable quick reference</a><a class="resource-link" href="dfr-practice-worksheet.txt" download>Download blank worksheet</a></div>');
  exerciseArea.after(help);
  const shortcuts = document.createElement('div'); shortcuts.className = 'tool-actions practical-shortcuts';
  [['Go to worked example', document.getElementById('workedExample')], ['Go to your exercises', exerciseArea], ['Troubleshooting and resources', help]].forEach(function (item) {
    const button = document.createElement('button'); button.type = 'button'; button.className = 'btn ghost green'; button.textContent = item[0];
    button.addEventListener('click', function () { item[1].scrollIntoView({ block: 'start' }); const heading = item[1].querySelector('h2,h3'); if (heading) { heading.tabIndex = -1; heading.focus({ preventScroll: true }); } }); shortcuts.appendChild(button);
  });
  practice.querySelector('.lead').after(shortcuts);
  const dayOnePractice = document.createElement('button'); dayOnePractice.type = 'button'; dayOnePractice.className = 'btn green'; dayOnePractice.textContent = 'Your turn: draft a DFR target';
  dayOnePractice.addEventListener('click', function () { go(12); document.getElementById('draft-plan').scrollIntoView({ block: 'center' }); document.getElementById('draft-plan').focus({ preventScroll: true }); });
  document.querySelector('.chapter[data-ch="4"] .footnav').before(dayOnePractice);
  const session = card('<h2>During the virtual sessions</h2><p><b>Day 1, 8 December:</b> framework, cycle, competencies and scoring. Pause after the cycle for the target-drafting exercise (8 minutes).</p><p><b>Day 2, 9 December:</b> portal roles and guided practical. Allow 8 minutes for a mid-year update, 12 minutes for appraiser assessment, and 4 minutes for the appraisee’s response; discuss answers before the Knowledge Check.</p><p>Session start times, breaks, meeting link and support contact: use the confirmed joining instructions from the organisers. All announced times should be read in <b>Ghana time (GMT)</b>.</p><p class="training-note">Activity durations are suggestions for the facilitator, not the confirmed session timetable. If disconnected, rejoin the meeting and use the module sidebar to return to the current activity.</p>');
  diagnostic.after(session);

  // Native controls and explicit label relationships for existing interactive content.
  document.querySelectorAll('.sb-field').forEach(function (field, i) { const label = field.querySelector('label'); const input = field.querySelector('input,textarea,select'); if (label && input) { if (!input.id) input.id = 'dfr-field-' + i; label.htmlFor = input.id; } });
  document.querySelectorAll('.acc-h,.flip,.tabs .tab').forEach(function (el) { el.tabIndex = 0; el.setAttribute('role', 'button'); el.addEventListener('keydown', function (event) { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); el.click(); } }); });
  document.querySelectorAll('.acc-h,.flip').forEach(function (el) { const expanded = function () { el.setAttribute('aria-expanded', String(el.classList.contains('flip') ? el.classList.contains('on') : el.parentElement.classList.contains('open'))); }; el.addEventListener('click', expanded); expanded(); });
  document.querySelectorAll('.mytabs').forEach(function (list) {
    const tabs = Array.from(list.querySelectorAll('[role=tab]'));
    tabs.forEach(function (tab, i) { const panelId = (tab.getAttribute('onclick') || '').match(/'(.*?)'/); if (panelId) { tab.id = 'tab-' + panelId[1]; tab.setAttribute('aria-controls', panelId[1]); document.getElementById(panelId[1]).setAttribute('aria-labelledby', tab.id); } tab.addEventListener('keydown', function (event) { const offsets = { ArrowRight: 1, ArrowLeft: -1, Home: -i, End: tabs.length - 1 - i }; if (Object.hasOwn(offsets, event.key)) { event.preventDefault(); const next = tabs[(i + offsets[event.key] + tabs.length) % tabs.length]; next.click(); next.focus(); } }); });
  });
  const navtoggle = document.getElementById('navtoggle'); navtoggle.setAttribute('aria-label', 'Toggle training modules'); navtoggle.setAttribute('aria-controls', 'nav');
  const refreshNav = function () { navtoggle.setAttribute('aria-expanded', String(document.getElementById('nav').classList.contains('open'))); };
  new MutationObserver(refreshNav).observe(document.getElementById('nav'), { attributes: true, attributeFilter: ['class'] }); refreshNav();
  updateStatus();
})();
