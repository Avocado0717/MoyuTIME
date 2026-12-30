import { countryCodes, minimumRankedGames } from './country-rules.mjs';

(() => {
  const $ = id => document.getElementById(id);
  const t = (zh, en) => siteLanguage.text(zh, en);
  const endpoint = '/.netlify/functions/onepiece-match';
  const form = $('quiz-form');
  const options = $('quiz-options');
  const choices = $('quiz-choices');
  const optionTemplate = $('quiz-option-template');
  const quizImage = $('quiz-image');
  const feedback = $('quiz-feedback');
  const join = $('quiz-join');
  const cancel = $('quiz-cancel');
  const submit = $('quiz-submit');
  const replay = $('quiz-replay');
  const standingsOpen = $('standings-open');
  const standingsDialog = $('standings-dialog');
  const flagIndices = new Map(countryCodes.map((code, index) => [code, index]));
  const flagColumns = 16;
  const rankNames = { 三等兵: 'Seaman Recruit', 少尉: 'Ensign', 上校: 'Captain', 中将: 'Vice Admiral', 大将: 'Admiral' };

  let game = { phase: 'idle' };
  let serverOffset = 0;
  let ready = false;
  let busy = false;
  let failed = false;
  let notice = '';
  let poll;
  let requestNumber = 0;
  let leaderboard = null;
  let regionNames;
  let shortNames;
  let questionKey;
  let reviewKey;
  let preloadKey;
  let preloaded = [];
  let imageFailed = false;
  let sendingReady = false;

  function playerToken() {
    const key = 'moyu-onepiece-player';
    let saved;
    try { saved = sessionStorage.getItem(key); } catch { /* Play in memory when storage is disabled. */ }
    if (/^[a-f0-9]{64}$/.test(saved ?? '')) return saved;
    const bytes = crypto.getRandomValues(new Uint8Array(32));
    const token = Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
    try { sessionStorage.setItem(key, token); } catch { /* Keep the token for this page. */ }
    return token;
  }

  const authorization = 'Bearer ' + playerToken();

  function regionName(code) {
    return code ? regionNames.of(code) : t('未识别', 'Unknown');
  }

  function renderCountryRules() {
    regionNames = new Intl.DisplayNames(t('zh-CN', 'en'), { type: 'region' });
    shortNames = new Intl.DisplayNames(t('zh-CN', 'en'), { type: 'region', style: 'short' });
    $('standings-rules').textContent = t(
      `至少 ${minimumRankedGames} 场有效对局后上榜。排位分 =（比赛积分 + 5）÷（场次 + 10）× 100。`,
      `Ranked after ${minimumRankedGames} eligible games. Rating = (points + 5) ÷ (games + 10) × 100.`,
    );
  }

  function countryLabel(code, compact = false) {
    const label = document.createElement('span');
    label.className = 'onepiece-region';
    const index = flagIndices.get(code);
    if (index !== undefined) {
      const icon = document.createElement('span');
      icon.className = 'onepiece-flag';
      icon.setAttribute('aria-hidden', 'true');
      // The image is a 16 by 16 grid in the order of countryCodes.
      const x = (index % flagColumns) * 100 / (flagColumns - 1);
      const y = Math.floor(index / flagColumns) * 100 / (flagColumns - 1);
      icon.style.backgroundPosition = `${x}% ${y}%`;
      label.append(icon);
    }
    const name = document.createElement('span');
    name.textContent = compact ? shortNames.of(code) : regionName(code);
    if (compact) label.title = regionName(code);
    label.append(name);
    return label;
  }

  function renderCountry(id, code, prefix = '') {
    const element = $(id);
    const text = prefix + regionName(code);
    if (element.textContent !== text) element.replaceChildren(prefix, countryLabel(code));
  }

  function renderLeaderboard() {
    const top = $('standings-top');
    const rating = new Intl.NumberFormat(t('zh-CN', 'en'), {
      minimumFractionDigits: 1, maximumFractionDigits: 1,
    });
    const leaders = (leaderboard ?? []).filter(entry => entry.rank !== null).slice(0, 3);
    const medals = ['🥇', '🥈', '🥉'];
    top.replaceChildren(...medals.map((symbol, i) => {
      const entry = leaders[i];
      const row = document.createElement('span');
      row.className = 'leaderboard-entry';
      row.setAttribute('role', 'listitem');
      const medal = document.createElement('span');
      medal.className = 'leaderboard-rank';
      const rank = entry?.rank ?? i + 1;
      medal.textContent = medals[rank - 1] ?? symbol;
      medal.setAttribute('role', 'img');
      medal.setAttribute('aria-label', t(`第 ${rank} 名`, `Rank ${rank}`));
      const points = document.createElement('strong');
      points.className = 'leaderboard-score';
      points.textContent = entry ? rating.format(entry.score) : '—';
      row.toggleAttribute('data-you', Boolean(entry && entry.country === game.yourCountry));
      row.append(medal, entry ? countryLabel(entry.country, true) : document.createElement('span'), points);
      return row;
    }));

    const status = $('standings-status');
    const table = $('standings-table');
    const ownCountry = game.yourCountry;
    table.hidden = !leaderboard?.length;
    status.textContent = leaderboard
      ? leaderboard.length ? '' : t('还没有计入总榜的对局。', 'No eligible games yet.')
      : failed ? t('暂时无法读取总榜。', 'Standings are temporarily unavailable.') : t('正在读取总榜…', 'Loading standings…');
    if (!leaderboard?.length) return;

    $('standings-rows').replaceChildren(...leaderboard.map(entry => {
      const row = document.createElement('tr');
      row.toggleAttribute('data-you', ownCountry === entry.country);
      const name = document.createElement('th');
      name.scope = 'row';
      name.append(countryLabel(entry.country));
      if (ownCountry === entry.country) {
        const you = document.createElement('span');
        you.className = 'onepiece-you';
        you.textContent = t('你', 'You');
        name.append(you);
      }
      row.insertCell().textContent = entry.rank ?? '—';
      row.append(name);
      row.insertCell().textContent = entry.games;
      row.insertCell().textContent = `${entry.wins} / ${entry.draws} / ${entry.losses}`;
      row.insertCell().textContent = entry.score === null ? '—' : rating.format(entry.score);
      return row;
    }));
  }

  function renderQuestion() {
    const { question, matchId, index } = game;
    const key = matchId + ':' + index;
    $('submit-label').textContent = index + 1 === game.total
      ? t('交卷', 'Finish') : t('提交并下一题', 'Submit & continue');
    // Switching language changes labels in place, preserving the selected radio and the timer.
    if (questionKey === key) return;
    questionKey = key;
    choices.replaceChildren(...question.options.map(({ value }, i) => {
      const option = optionTemplate.content.firstElementChild.cloneNode(true);
      option.querySelector('input').value = value;
      option.querySelector('.onepiece-letter').textContent = 'ABCD'[i];
      return option;
    }));
    translateQuestion();
  }

  function translateQuestion() {
    const { question } = game;
    $('question-title').textContent = t(question.prompt, question.promptEn);
    question.options.forEach(({ label, labelEn }, i) => {
      choices.children[i].lastElementChild.textContent = t(label, labelEn);
    });
  }

  function renderReview() {
    const key = game.matchId + document.documentElement.lang;
    if (reviewKey === key) return;
    reviewKey = key;
    $('result-review').replaceChildren(...game.review.map((item, i) => {
      const q = t(item, item.en);
      const row = document.createElement('li');
      const title = document.createElement('strong');
      title.textContent = (i + 1) + '. ' + q.prompt;
      row.append(title);
      if (item.image) {
        const image = document.createElement('img');
        image.src = item.image;
        image.alt = t('题目图片', 'Question image');
        image.draggable = false;
        row.append(image);
      }
      for (const [label, answer] of [[t('你', 'You'), q.yours], [t('对手', 'Opponent'), q.theirs]]) {
        const choice = document.createElement('span');
        choice.textContent = label + ' · ' + (answer ?? t('超时', 'Timeout')) + (answer === q.correct ? ' ✓' : ' ✗');
        choice.className = answer === q.correct ? 'is-correct' : 'is-wrong';
        row.append(choice);
      }
      const correct = document.createElement('span');
      correct.textContent = t('正确答案 · ', 'Answer · ') + q.correct;
      row.append(correct);
      return row;
    }));
  }

  function renderImage(inRound) {
    if (game.phase === 'preparing' && preloadKey !== game.matchId) {
      preloadKey = game.matchId;
      imageFailed = false;
      preloaded = game.images.map(path => {
        const image = new Image();
        image.onload = () => { if (canSendReady()) refresh(); };
        image.onerror = () => {
          if (preloaded.includes(image) && game.phase === 'preparing') {
            imageFailed = true;
            render();
          }
        };
        image.src = path;
        return image;
      });
    }
    const path = inRound && game.question.image;
    if (path && quizImage.getAttribute('src') !== path) quizImage.src = path;
    quizImage.hidden = !path;
    quizImage.alt = t('题目图片', 'Question image');
    $('quiz-chart').hidden = Boolean(path);
    $('quiz-visual').hidden = !path && !['idle', 'queued', 'preparing'].includes(game.phase);
  }

  function estimatedServerTime() {
    return performance.now() + serverOffset;
  }

  function roundStarted() {
    return game.phase === 'round' && (game.startedAt ?? 0) <= estimatedServerTime();
  }

  function renderClock() {
    if (!roundStarted()) return;
    if (form.hidden) {
      render();
      return;
    }
    const seconds = Math.max(0, Math.ceil((game.deadline - estimatedServerTime()) / 1000));
    const label = t(seconds + ' 秒', seconds + 's');
    if ($('quiz-seconds').textContent !== label) $('quiz-seconds').textContent = label;
    options.disabled = busy || seconds === 0;
    submit.disabled = options.disabled || !form.elements.answer?.value;
  }

  function statusText() {
    if (failed) return t('连接暂时中断，正在重试。', 'Connection interrupted. Retrying…');
    if (busy) return t('正在同步…', 'Syncing…');
    if (!ready) return t('正在连接对战服务…', 'Connecting to matchmaking…');
    if (game.phase === 'queued') {
      return t('正在等待来自其他国家或地区的玩家…', 'Waiting for a player from another country or region…');
    }
    if (game.phase === 'preparing') {
      if (imageFailed) return t('题图加载失败，正在等待本局结束。', 'The question image failed to load. Waiting for the round to close.');
      if (game.ready) return t('题目已就绪，等待对手。', 'Question ready. Waiting for your opponent.');
      return t('已匹配到对手，正在准备题目…', 'Opponent found. Preparing the question…');
    }
    if (game.phase === 'round') {
      if (!roundStarted()) return t('双方已就绪，即将开始。', 'Both players are ready. Starting soon.');
      return '';
    }
    if (game.phase === 'waiting' || game.phase === 'result') return '';
    if (!game.connectionCountry) {
      return t('无法识别当前网络的国家或地区，暂时无法匹配。', 'Your network’s country or region could not be detected. Matchmaking is unavailable.');
    }
    if (notice === 'expired') return t('暂未找到来自其他国家或地区的玩家，可以再试一次。', 'No player from another country or region was found. Try again.');
    return '';
  }

  function rankingNote(ranking) {
    switch (ranking) {
      case 'counted': return t('本局已计入国家和地区总榜。', 'This match counts toward the country and region standings.');
      case 'same-country': return t('双方代表同一国家或地区，本局只记对战比分。', 'Both players represented the same country or region. Only the match result is recorded.');
      case 'incomplete': return t('有玩家未交卷，本局只记对战比分。', 'A player did not submit an answer. Only the match result is recorded.');
      default: return t('有玩家的国家或地区未能识别，本局只记对战比分。', 'A player’s country or region could not be detected. Only the match result is recorded.');
    }
  }

  function resultReason(reason) {
    switch (reason) {
      case 'speed': return t('双方得分相同，总用时更短的一方获胜。', 'Scores were equal. Lower total time won.');
      case 'order': return t('总分和用时相同，按服务器确认顺序判胜。', 'Submission times were identical. The first accepted answer won.');
      case 'timeout': return t('仅一方提交过答案，作答方获胜。', 'Only one player submitted in time and won.');
      case 'no-answers': return t('双方均未提交答案。', 'Neither player submitted in time.');
      case 'load-timeout': return t('双方未能在限时内准备好题目。', 'Both players could not get the question ready in time.');
      default: return '';
    }
  }

  function timeLabel(time) {
    if (time == null) return '—';
    const seconds = (time / 1000).toFixed(3);
    return t(`${seconds} 秒`, `${seconds}s`);
  }

  function render() {
    const { phase, yourScore, opponentScore, yourCountry, opponentCountry } = game;
    const inRound = roundStarted();
    const finished = phase === 'result';
    const queued = phase === 'queued';
    const matched = phase === 'preparing' || phase === 'round' || phase === 'waiting';
    const enteringRound = inRound && (form.hidden || questionKey !== game.matchId + ':' + game.index);
    $('quiz-lobby').hidden = matched || finished;
    $('quiz-clock').hidden = !inRound;
    const rank = inRound && game.question.rank;
    $('quiz-rank').hidden = !rank;
    if (rank) $('quiz-rank').textContent = t(rank, rankNames[rank] ?? rank);
    renderImage(inRound);
    if (inRound) renderQuestion();
    $('quiz-waiting').hidden = phase !== 'waiting';
    if (phase === 'waiting') {
      $('waiting-score').textContent = `${yourScore} / ${game.total}`;
      $('waiting-time').textContent = timeLabel(game.yourTime);
    }
    $('quiz-progress').hidden = !inRound && phase !== 'waiting';
    if (inRound || phase === 'waiting') {
      const n = inRound ? game.index + 1 : game.total;
      $('quiz-position').textContent = inRound
        ? t(`第 ${n} / ${game.total} 题`, `Question ${n} / ${game.total}`)
        : t(`已完成 ${n} / ${game.total}`, `Finished ${n} / ${game.total}`);
      $('quiz-opponent-progress').textContent = t('对手已完成 ', 'Opponent finished ') + game.opponentIndex + ' / ' + game.total;
    }
    $('country-field').hidden = matched || finished;
    if (yourCountry !== undefined) renderCountry('quiz-country', yourCountry);
    $('quiz-matchup').hidden = !matched;
    if (matched) {
      renderCountry('match-your-country', yourCountry);
      renderCountry('match-opponent-country', opponentCountry);
    }
    form.hidden = !inRound;
    $('quiz-result').hidden = !finished;
    join.hidden = queued;
    join.disabled = !ready || busy || !game.connectionCountry;
    cancel.hidden = !queued;
    cancel.disabled = busy;
    replay.disabled = busy || !game.connectionCountry;
    options.disabled = !inRound || busy;
    if (finished) {
      const outcome = game.outcome ?? (yourScore > opponentScore ? 'win' : yourScore < opponentScore ? 'loss' : 'void');
      $('result-title').textContent = outcome === 'win' ? t('你赢了！', 'You win!')
        : outcome === 'loss' ? t('对手获胜', 'Opponent wins')
          : game.outcome === 'void' ? t('本局作废', 'Round void') : t('本局结束', 'Round over');
      $('your-score').textContent = yourScore;
      $('opponent-score').textContent = opponentScore;
      renderCountry('your-result-label', yourCountry, t('你 · ', 'You · '));
      renderCountry('opponent-result-label', opponentCountry, t('对手 · ', 'Opponent · '));
      $('your-time').textContent = timeLabel(game.yourTime);
      $('opponent-time').textContent = timeLabel(game.opponentTime);
      renderReview();
      const reason = resultReason(game.reason);
      $('result-reason').textContent = reason;
      $('result-reason').hidden = !reason;
      $('result-ranking').textContent = game.outcome === 'void'
        ? t('本局不计入总榜。', 'This round does not count toward the standings.')
        : rankingNote(game.ranking);
    }

    const status = statusText();
    if (feedback.textContent !== status) feedback.textContent = status;
    renderClock();
    if (enteringRound) {
      $('question-title').focus({ preventScroll: true });
      const board = form.closest('.onepiece-board');
      if (board.getBoundingClientRect().bottom > window.innerHeight || board.getBoundingClientRect().top < 0) board.scrollIntoView({ block: 'start' });
    }
  }

  function canSendReady() {
    return game.phase === 'preparing' && !game.ready && !imageFailed &&
      preloaded.every(image => image.complete && image.naturalWidth > 0);
  }

  function schedulePoll() {
    clearTimeout(poll);
    if (!failed && canSendReady()) {
      poll = setTimeout(refresh, 0);
    } else if (failed || ['queued', 'preparing', 'round', 'waiting'].includes(game.phase)) {
      const remaining = game.phase === 'round' ? game.deadline - estimatedServerTime() + 5 : 1100;
      poll = setTimeout(refresh, failed ? 1500 : game.phase === 'preparing' ? 450 : Math.min(1100, Math.max(20, remaining)));
    } else if (!document.hidden) {
      poll = setTimeout(refresh, 30_000);
    }
  }

  async function request(move, userAction = false) {
    const number = ++requestNumber;
    sendingReady = move?.action === 'ready';
    clearTimeout(poll);
    if (userAction) {
      busy = true;
      failed = false;
      notice = '';
      render();
    }
    let focus;
    let boardChanged = false;
    try {
      const response = await fetch(leaderboard ? endpoint : endpoint + '?standings=1', {
        method: move ? 'POST' : 'GET',
        headers: move ? { authorization, 'content-type': 'application/json' } : { authorization },
        body: move ? JSON.stringify(move) : undefined,
        cache: 'no-store',
        signal: AbortSignal.timeout(8000),
      });
      if (!response.ok) throw new Error('Match request failed');
      const next = await response.json();
      if (number !== requestNumber) return;
      if (next.leaderboard) {
        leaderboard = next.leaderboard;
        boardChanged = true;
      }
      serverOffset = next.serverTime - performance.now();
      if ((next.phase === 'round' || next.phase === 'preparing') && next.matchId !== game.matchId) {
        if (standingsDialog.open) standingsDialog.close();
      } else if (next.phase === 'result' && (game.phase !== 'result' || next.matchId !== game.matchId)) {
        focus = $('result-title');
      } else if (next.phase === 'queued' && game.phase !== 'queued') {
        focus = cancel;
      } else if (next.phase === 'idle' && game.phase === 'queued') {
        if (move?.action !== 'cancel') notice = 'expired';
        focus = join;
      } else if (next.phase === 'waiting' && game.phase !== 'waiting') {
        focus = $('quiz-waiting');
      }
      game = next;
      failed = false;
    } catch {
      if (number !== requestNumber) return;
      failed = true;
    } finally {
      if (number === requestNumber) {
        sendingReady = false;
        ready = true;
        busy = false;
        render();
        if (boardChanged || !leaderboard || userAction) renderLeaderboard();
        focus?.focus();
        schedulePoll();
      }
    }
  }

  function refresh() {
    if (busy || sendingReady) return;
    if (canSendReady()) {
      request({ action: 'ready', matchId: game.matchId });
      return;
    }
    const needsLease = game.phase === 'queued' && game.leaseUntil - estimatedServerTime() < 6000;
    request(needsLease ? { action: 'heartbeat' } : null);
  }

  join.addEventListener('click', () => request({ action: 'join' }, true));
  standingsOpen.addEventListener('click', () => {
    standingsDialog.showModal();
    standingsDialog.scrollTop = 0;
  });
  cancel.addEventListener('click', () => request({ action: 'cancel' }, true));
  replay.addEventListener('click', () => request({ action: 'join', matchId: game.matchId }, true));
  form.addEventListener('change', renderClock);
  form.addEventListener('submit', event => {
    event.preventDefault();
    if (!roundStarted() || estimatedServerTime() >= game.deadline || submit.disabled || busy) return;
    request({ action: 'answer', matchId: game.matchId, index: game.index, answer: form.elements.answer.value }, true);
  });
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) refresh();
  });
  siteLanguage.onChange(() => {
    renderCountryRules();
    if (roundStarted() && questionKey === game.matchId + ':' + game.index) translateQuestion();
    render();
    renderLeaderboard();
  });
  setInterval(renderClock, 100);
  renderCountryRules();
  render();
  renderLeaderboard();
  standingsOpen.disabled = false;
  refresh();
})();
