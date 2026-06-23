/* ==========================================================
   حاسبة نقاط الدومينو - منطق اللعبة (JavaScript)
   هيكل البيانات مهيأ للتكامل المستقبلي مع Supabase
   ========================================================== */

(function () {
  'use strict';

  // ============================================================
  // 1.  الحالة العامة للتطبيق (State)
  //     مصفوفات اللاعبين وسجل الفائزين جاهزة لربطها بقاعدة بيانات
  // ============================================================
  const state = {
    mode: '1v1',             // '1v1' | 'teams'
    targetScore: 101,
    players: [],             // [{ id, name, members, scores[], total, isTeam }]
    matchHistory: [],        // [{ winnerName, winnerScore, mode, targetScore, players, date }]
    isGameOver: false,
    gameStarted: false,
    theme: 'dark',           // 'dark' | 'light'
  };

  // عدد اللاعبين في الوضع الفردي (٢-٤)
  let individualPlayerCount = 2;

  // ============================================================
  // 2.  مراجع عناصر DOM
  // ============================================================
  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => document.querySelectorAll(sel);

  const dom = {};

  // شاشة الإعدادات
  dom.setupSection        = $('#setupSection');
  dom.gameSection         = $('#gameSection');
  dom.targetScore         = $('#targetScore');
  dom.mode1v1             = $('#mode1v1');
  dom.modeTeams           = $('#modeTeams');
  dom.playersInput        = $('#playersInput');
  dom.teamsInput          = $('#teamsInput');
  dom.playerInputsContainer = $('#playerInputsContainer');
  dom.addPlayerBtn        = $('#addPlayerBtn');
  dom.maxPlayersMsg       = $('#maxPlayersMsg');
  dom.team1Name           = $('#team1Name');
  dom.team2Name           = $('#team2Name');
  dom.team1Members        = $('#team1Members');
  dom.team2Members        = $('#team2Members');
  dom.startGameBtn        = $('#startGameBtn');

  // شاشة اللعب
  dom.scoreboard          = $('#scoreboard');
  dom.resetScoresBtn      = $('#resetScoresBtn');
  dom.backToSetupBtn      = $('#backToSetupBtn');
  dom.matchHistoryList    = $('#matchHistoryList');
  dom.clearHistoryBtn     = $('#clearHistoryBtn');

  // إعلان الفائز
  dom.winnerOverlay       = $('#winnerOverlay');
  dom.winnerNameDisplay   = $('#winnerNameDisplay');
  dom.winnerScoreDisplay  = $('#winnerScoreDisplay');
  dom.winnerNewGameBtn    = $('#winnerNewGameBtn');
  dom.winnerSetupBtn      = $('#winnerSetupBtn');
  dom.confettiContainer   = $('#confettiContainer');

  // الوضع المظلم
  dom.darkModeToggle      = $('#darkModeToggle');

  // ============================================================
  // 3.  إدارة الوضع المظلم / الفاتح
  // ============================================================
  function initTheme() {
    const saved = localStorage.getItem('dominoes_theme');
    if (saved === 'light' || saved === 'dark') {
      state.theme = saved;
    } else {
      state.theme = window.matchMedia?.('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
    }
    applyTheme();
  }

  function applyTheme() {
    document.documentElement.setAttribute('data-theme', state.theme);
    localStorage.setItem('dominoes_theme', state.theme);
  }

  function toggleTheme() {
    state.theme = state.theme === 'dark' ? 'light' : 'dark';
    applyTheme();
  }

  // ============================================================
  // 4.  دوال الإعدادات
  // ============================================================

  // تفعيل وضع اللعب (فردي / فريق ضد فريق)
  function setMode(mode) {
    state.mode = mode;
    dom.mode1v1.classList.toggle('active', mode === '1v1');
    dom.modeTeams.classList.toggle('active', mode === 'teams');
    dom.playersInput.classList.toggle('hidden', mode !== '1v1');
    dom.teamsInput.classList.toggle('hidden', mode !== 'teams');

    if (mode === '1v1') {
      renderPlayerInputs();
    }
  }

  // ============================================================
  // 5.  إدارة مدخلات أسماء اللاعبين الديناميكية
  // ============================================================

  // رسم حقول إدخال أسماء اللاعبين
  function renderPlayerInputs() {
    const container = dom.playerInputsContainer;
    container.innerHTML = '';

    for (let i = 0; i < individualPlayerCount; i++) {
      const row = document.createElement('div');
      row.className = 'player-input-row';

      const input = document.createElement('input');
      input.type = 'text';
      input.className = 'form-input player-name-input';
      input.placeholder = `اسم اللاعب ${i + 1}`;
      input.maxLength = 20;
      row.appendChild(input);

      // زر الحذف يظهر فقط حين يكون العدد أكبر من ٢
      if (individualPlayerCount > 2) {
        const removeBtn = document.createElement('button');
        removeBtn.className = 'remove-player-btn';
        removeBtn.textContent = '✕';
        removeBtn.setAttribute('aria-label', `حذف اللاعب ${i + 1}`);
        removeBtn.addEventListener('click', function () {
          removePlayerInput(i);
        });
        row.appendChild(removeBtn);
      }

      container.appendChild(row);
    }

    // ربط Enter على آخر حقل
    const allInputs = container.querySelectorAll('.player-name-input');
    const lastInput = allInputs[allInputs.length - 1];
    if (lastInput) {
      lastInput.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') startGame();
      });
    }

    updatePlayerActions();
  }

  // إضافة لاعب جديد
  function addPlayerInput() {
    if (individualPlayerCount >= 4) return;
    individualPlayerCount++;
    renderPlayerInputs();
  }

  // حذف لاعب
  function removePlayerInput(index) {
    if (individualPlayerCount <= 2) return;
    individualPlayerCount--;
    renderPlayerInputs();
  }

  // تحديث حالة زر الإضافة والرسالة
  function updatePlayerActions() {
    if (individualPlayerCount >= 4) {
      dom.addPlayerBtn.classList.add('hidden');
      dom.maxPlayersMsg.classList.remove('hidden');
    } else {
      dom.addPlayerBtn.classList.remove('hidden');
      dom.maxPlayersMsg.classList.add('hidden');
    }
  }

  // جمع أسماء اللاعبين من الحقول
  function getPlayerNames() {
    const inputs = dom.playerInputsContainer.querySelectorAll('.player-name-input');
    return Array.from(inputs).map((inp, i) => inp.value.trim() || `اللاعب ${i + 1}`);
  }

  // بدء لعبة جديدة من الإعدادات
  function startGame() {
    const target = parseInt(dom.targetScore.value, 10);
    if (isNaN(target) || target < 1) {
      alert('يرجى اختيار نقاط نهاية صحيحة');
      return;
    }

    const players = [];

    if (state.mode === '1v1') {
      const names = getPlayerNames();
      names.forEach(name => {
        players.push(createPlayer(name, '', false));
      });
    } else {
      const t1 = dom.team1Name.value.trim() || 'الفريق الأول';
      const m1 = dom.team1Members.value.trim();
      const t2 = dom.team2Name.value.trim() || 'الفريق الثاني';
      const m2 = dom.team2Members.value.trim();
      players.push(createPlayer(t1, m1, true));
      players.push(createPlayer(t2, m2, true));
    }

    state.targetScore = target;
    state.players = players;
    state.isGameOver = false;
    state.gameStarted = true;

    enterGameView();
  }

  // إنشاء كائن لاعب
  function createPlayer(name, members, isTeam) {
    return {
      id: Date.now() + Math.random().toString(36).slice(2, 6),
      name,
      members,
      scores: [],
      total: 0,
      isTeam,
    };
  }

  // ============================================================
  // 6.  التنقل بين الشاشات
  // ============================================================
  function enterSetupView() {
    dom.setupSection.classList.add('active');
    dom.gameSection.classList.remove('active');
  }

  function enterGameView() {
    dom.setupSection.classList.remove('active');
    dom.gameSection.classList.add('active');
    renderScoreboard();
    renderHistory();
  }

  function showWinnerOverlay() {
    dom.winnerOverlay.classList.remove('hidden');
    generateConfetti();
  }

  function hideWinnerOverlay() {
    dom.winnerOverlay.classList.add('hidden');
    dom.confettiContainer.innerHTML = '';
  }

  // ============================================================
  // 7.  دوال اللعبة الأساسية
  // ============================================================

  // إضافة نقاط للاعب بعد كل شوط
  function addScore(playerId, points) {
    if (state.isGameOver) return;

    const cleaned = parseInt(points, 10);
    if (isNaN(cleaned) || cleaned <= 0) {
      alert('يرجى إدخال رقم صحيح أكبر من صفر');
      return;
    }

    const player = state.players.find(p => p.id === playerId);
    if (!player) return;

    player.scores.push(cleaned);
    player.total += cleaned;

    renderScoreboard();

    // التحقق من الفوز
    if (player.total >= state.targetScore) {
      state.isGameOver = true;
      declareWinner(player);
      saveMatchToHistory(player);
    }
  }

  // إعادة تعيين النقاط (بداية جولة جديدة بنفس اللاعبين)
  function resetScores() {
    if (!state.gameStarted) return;
    state.players.forEach(p => {
      p.scores = [];
      p.total = 0;
    });
    state.isGameOver = false;
    renderScoreboard();
  }

  // إعلان الفائز
  function declareWinner(player) {
    dom.winnerNameDisplay.textContent = player.name;
    dom.winnerScoreDisplay.textContent = `${player.total} نقطة من أصل ${state.targetScore}`;
    showWinnerOverlay();
  }

  // ============================================================
  // 8.  حفظ المباراة في سجل الفائزين
  //     - مصفوفة جاهزة للتكامل مع Supabase لاحقاً
  // ============================================================
  function saveMatchToHistory(winner) {
    const record = {
      id: Date.now(),
      date: new Date().toISOString(),
      mode: state.mode,
      targetScore: state.targetScore,
      winnerName: winner.name,
      winnerTotal: winner.total,
      players: state.players.map(p => ({
        name: p.name,
        total: p.total,
        rounds: [...p.scores],
        isTeam: p.isTeam,
      })),
    };

    state.matchHistory.push(record);

    // حفظ في localStorage
    try {
      localStorage.setItem('dominoes_history', JSON.stringify(state.matchHistory));
    } catch (_) { /* تجاهل أخطاء التخزين */ }

    renderHistory();
  }

  // تحميل السجل من localStorage
  function loadHistory() {
    try {
      const saved = localStorage.getItem('dominoes_history');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          state.matchHistory = parsed;
        }
      }
    } catch (_) { /* تجاهل */ }
  }

  // حذف السجل
  function clearHistory() {
    if (state.matchHistory.length === 0) return;
    if (!confirm('هل أنت متأكد من حذف سجل الفائزين بالكامل؟')) return;
    state.matchHistory = [];
    localStorage.removeItem('dominoes_history');
    renderHistory();
  }

  // ============================================================
  // 9.  عرض واجهة المستخدم (Rendering)
  // ============================================================

  // رسم لوحة النتائج
  function renderScoreboard() {
    dom.scoreboard.innerHTML = '';

    const count = state.players.length;
    dom.scoreboard.className = 'scoreboard';
    if (count === 3) dom.scoreboard.classList.add('players-3');

    state.players.forEach(player => {
      const card = document.createElement('div');
      card.className = `player-card ${player.isTeam ? 'team-card' : ''}`;
      card.dataset.playerId = player.id;

      const progressPct = Math.min((player.total / state.targetScore) * 100, 100);

      const membersHtml = player.members
        ? `<p class="player-members">${player.members}</p>`
        : '';

      // بناء تاريخ الجولات
      let roundsHtml = '';
      if (player.scores.length > 0) {
        roundsHtml = player.scores.map((s, i) => {
          const isLast = i === player.scores.length - 1;
          return `<span class="round-badge ${isLast ? 'winning' : ''}">${s}</span>`;
        }).join('');
      } else {
        roundsHtml = '<span class="no-rounds">لا توجد جولات بعد</span>';
      }

      card.innerHTML = `
        <div class="player-card-header">
          <div>
            <span class="player-name">${escapeHtml(player.name)}</span>
            ${membersHtml}
          </div>
        </div>
        <div class="player-total ${!state.isGameOver ? 'score-flash' : ''}">${player.total}</div>
        <div class="player-progress">
          <div class="player-progress-bar" style="width: ${progressPct}%"></div>
        </div>
        <div class="add-score-area">
          <input type="number" id="scoreInput-${player.id}" min="1" step="1"
                 placeholder="النقاط" ${state.isGameOver ? 'disabled' : ''} />
          <button class="add-score-btn" data-player-id="${player.id}"
                  ${state.isGameOver ? 'disabled' : ''}>➕ إضافة</button>
        </div>
        <div class="rounds-history">${roundsHtml}</div>
      `;

      dom.scoreboard.appendChild(card);
    });

    // ربط أحداث أزرار الإضافة
    dom.scoreboard.querySelectorAll('.add-score-btn').forEach(btn => {
      btn.addEventListener('click', function () {
        const pid = this.dataset.playerId;
        const input = document.getElementById(`scoreInput-${pid}`);
        const val = input ? input.value : '';
        addScore(pid, val);
        if (input && !state.isGameOver) input.value = '';
      });
    });

    // إدخال النقاط عبر زر Enter
    dom.scoreboard.querySelectorAll('.add-score-area input').forEach(inp => {
      inp.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') {
          const pid = this.id.replace('scoreInput-', '');
          const btn = document.querySelector(`.add-score-btn[data-player-id="${pid}"]`);
          if (btn && !btn.disabled) btn.click();
        }
      });
    });
  }

  // عرض سجل الفائزين
  function renderHistory() {
    const list = dom.matchHistoryList;
    list.innerHTML = '';

    if (state.matchHistory.length === 0) {
      list.innerHTML = '<p class="empty-state">لا توجد مباريات مسجلة بعد</p>';
      dom.clearHistoryBtn.classList.add('hidden');
      return;
    }

    // عرض آخر ١٠ مباريات
    const recent = [...state.matchHistory].reverse().slice(0, 10);

    recent.forEach(rec => {
      const item = document.createElement('div');
      item.className = 'history-item';

      const dateStr = new Date(rec.date).toLocaleDateString('ar-SA', {
        day: 'numeric', month: 'short', year: 'numeric',
      });

      const detailParts = rec.players.map(p => `${p.name}: ${p.total}`).join(' | ');

      item.innerHTML = `
        <div>
          <span class="history-winner">🏆 ${escapeHtml(rec.winnerName)}</span>
          <span class="history-detail"> — ${escapeHtml(detailParts)}</span>
        </div>
        <span class="history-date">${dateStr}</span>
      `;

      list.appendChild(item);
    });

    dom.clearHistoryBtn.classList.remove('hidden');
  }

  // ============================================================
  // 10. جزيئات الاحتفال (Confetti)
  // ============================================================
  function generateConfetti() {
    const container = dom.confettiContainer;
    container.innerHTML = '';

    const colors = ['#7c6af0', '#f5a623', '#4ecdc4', '#ff6b6b', '#ff85a2', '#45b7d1', '#f9ca24'];

    for (let i = 0; i < 60; i++) {
      const piece = document.createElement('div');
      piece.className = 'confetti-piece';

      const color = colors[Math.floor(Math.random() * colors.length)];
      const left = Math.random() * 100;
      const size = 6 + Math.random() * 8;
      const delay = Math.random() * 2;
      const duration = 2 + Math.random() * 2;
      const isCircle = Math.random() > 0.5;
      const rotation = Math.random() * 360;

      piece.style.cssText = `
        left: ${left}%;
        top: -10px;
        width: ${size}px;
        height: ${size}px;
        background: ${color};
        border-radius: ${isCircle ? '50%' : '2px'};
        animation-delay: ${delay}s;
        animation-duration: ${duration}s;
        transform: rotate(${rotation}deg);
      `;

      container.appendChild(piece);
    }
  }

  // ============================================================
  // 11. دوال مساعدة
  // ============================================================
  function escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  }

  // ============================================================
  // 12. ربط الأحداث (Event Listeners)
  // ============================================================

  // أزرار وضع اللعب
  dom.mode1v1.addEventListener('click', () => setMode('1v1'));
  dom.modeTeams.addEventListener('click', () => setMode('teams'));

  // إضافة / حذف لاعبين
  dom.addPlayerBtn.addEventListener('click', addPlayerInput);

  // بدء اللعبة
  dom.startGameBtn.addEventListener('click', startGame);

  // إدخال Enter في آخر حقول الفريق لبدء اللعبة
  [dom.team2Name, dom.team2Members].forEach(el => {
    if (el) {
      el.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') startGame();
      });
    }
  });

  // أزرار التحكم في اللعبة
  dom.resetScoresBtn.addEventListener('click', resetScores);
  dom.backToSetupBtn.addEventListener('click', () => {
    if (state.gameStarted && state.players.some(p => p.total > 0)) {
      if (!confirm('سيتم فقدان النقاط الحالية. هل تريد العودة للإعدادات؟')) return;
    }
    resetScores();
    state.gameStarted = false;
    enterSetupView();
  });

  // أزرار overlay الفائز
  dom.winnerNewGameBtn.addEventListener('click', () => {
    hideWinnerOverlay();
    resetScores();
    state.isGameOver = false;
    renderScoreboard();
  });

  dom.winnerSetupBtn.addEventListener('click', () => {
    hideWinnerOverlay();
    state.gameStarted = false;
    enterSetupView();
  });

  // حذف السجل
  dom.clearHistoryBtn.addEventListener('click', clearHistory);

  // تبديل الوضع المظلم
  dom.darkModeToggle.addEventListener('click', toggleTheme);

  // ============================================================
  // 13. تهيئة التطبيق
  // ============================================================
  function init() {
    initTheme();
    loadHistory();
    setMode('1v1');
    enterSetupView();
  }

  init();

})();
