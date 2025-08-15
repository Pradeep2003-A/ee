/* ===================== Utilities ===================== */
    const $ = (sel, parent=document) => parent.querySelector(sel);
    const $$ = (sel, parent=document) => [...parent.querySelectorAll(sel)];
    const store = {
      get(k, d){ try{ return JSON.parse(localStorage.getItem(k)) ?? d }catch{ return d } },
      set(k, v){ localStorage.setItem(k, JSON.stringify(v)) }
    };
    const toast = (msg) => { const t=$('#toast'); t.textContent = msg; t.classList.add('show'); setTimeout(()=>t.classList.remove('show'), 1600); };

    /* ===================== Global State ===================== */
    const state = {
      mode: 'memory',
      level: 1,
      score: 0,
      best: store.get('mind.best', 0),
      lives: 3,
      timer: null,
      timeLeft: 0,
      playing: false,
    };

    const COLORS = ['RED','GREEN','BLUE','YELLOW','PURPLE','ORANGE'];
  const COLOR_MAP = {
  RED: '#ff3a5c',       // More vibrant red (original: #ff5c7a)
  GREEN: '#1ed96a',     // Brighter green (original: #39d98a)
  BLUE: '#5c7bff',      // Deeper blue (original: #7c9bff)
  YELLOW: '#ffd130',    // More intense yellow (original: #ffdb6e)
  PURPLE: '#9a5bff',    // Richer purple (original: #b07cff)
  ORANGE: '#ff9e1f'     // Stronger orange (original: #ffb347)
};

    /* ===================== UI Bindings ===================== */
    const modeName = $('#modeName');
    const levelEl = $('#level');
    const scoreEl = $('#score');
    const bestEl = $('#best');
    const livesEl = $('#lives');
    const timerEl = $('#timer');
    const startBtn = $('#startBtn');
    const resetBtn = $('#resetBtn');

    function syncUI(){
      modeName.textContent = state.mode === 'memory' ? 'Memory Grid' : 'Stroop Focus';
      levelEl.textContent = state.level;
      scoreEl.textContent = state.score;
      bestEl.textContent = state.best;
      livesEl.textContent = state.lives;
      timerEl.textContent = state.timeLeft>0? state.timeLeft+'s' : '—';
      $$('.tab').forEach(t => t.classList.toggle('active', t.dataset.mode===state.mode));
      $('#memoryBoard').style.display = state.mode==='memory' ? 'block' : 'none';
      $('#stroopBoard').style.display = state.mode==='stroop' ? 'block' : 'none';
      $('.hint').textContent = state.mode==='memory' ? 'Tip: Watch the sequence, then repeat it!' : 'Tip: Tap the INK color, not the word!';
    }

    $$('.tab').forEach(tab => tab.addEventListener('click', () => {
      if(state.playing) { toast('Finish current round first'); return; }
      state.mode = tab.dataset.mode;
      state.level = 1; state.score = 0; state.lives = 3; state.timeLeft = 0;
      syncUI();
      renderBoards();
    }));

resetBtn.addEventListener('click', () => {
  showNotification({
    title: 'Reset Progress',
    message: 'Reset all progress (best scores) on this device?',
    type: 'warning',
    duration: 0, // Persistent until dismissed
    actions: [
      {
        text: 'Cancel',
        handler: () => console.log('Cancelled reset')
      },
      {
        text: 'OK',
        handler: () => {
          localStorage.removeItem('mind.best');
          state.best = 0;
          syncUI();
          showNotification('Progress reset', 'success');
        }
      }
    ]
  });
});

    $('#howBtn').addEventListener('click', () => {
      const msg = state.mode==='memory'
        ? `MEMORY GRID\n\n1) Watch the flashing tiles.\n2) Repeat the sequence by tapping the same tiles in order.\n3) Levels grow longer; 3 lives.\n4) Score = longest correct sequence.`
        : `STROOP FOCUS\n\n1) A color word appears with colored ink.\n2) Tap the button matching the INK color, ignoring the word.\n3) 60s timer — faster = more points.\n4) Accuracy matters!`;
      showNotification(msg);
    });

    /* ===================== Memory Grid Game ===================== */
    const memory = {
      sequence: [],
      inputIndex: 0,
      size: 3, // grid size (3x3); can increase with level if desired
      rendering: false,
      nextLevel(){
        state.level++;
        const add = Math.min(1 + Math.floor((state.level-1)/2), 2); // sometimes add 2 for difficulty later
        for(let i=0;i<add;i++) this.sequence.push(Math.floor(Math.random()*(this.size*this.size)));
        showSequence();
      },
      start(){
        state.playing = true; state.level = 1; state.score = 0; state.lives = 3;
        this.size = 3; this.sequence = [];
        const baseLen = 3; for(let i=0;i<baseLen;i++) this.sequence.push(Math.floor(Math.random()*(this.size*this.size)));
        this.inputIndex = 0;
        showSequence();
      }
    };

    function renderMemoryBoard(){
      const board = $('#memoryBoard');
      const n = memory.size;
      board.innerHTML = '';
      const grid = document.createElement('div');
      grid.className = 'grid';
      grid.style.gridTemplateColumns = `repeat(${n}, 1fr)`;
      for(let i=0;i<n*n;i++){
        const cell = document.createElement('div');
        cell.className = 'cell';
        cell.dataset.idx = i;
        cell.addEventListener('click', onCellClick);
        grid.appendChild(cell);
      }
      board.appendChild(grid);
    }

    function sleep(ms){ return new Promise(r=>setTimeout(r, ms)); }

    async function showSequence(){
      memory.rendering = true;
      syncUI();
      const cells = $$('.cell');
      for(const c of cells){ c.style.pointerEvents = 'none'; }
      await sleep(400);
      for(const idx of memory.sequence){
        const c = cells[idx]; c.classList.add('flash'); await sleep(450); c.classList.remove('flash'); await sleep(180);
      }
      for(const c of cells){ c.style.pointerEvents = 'auto'; }
      memory.rendering = false; memory.inputIndex = 0;
      toast('Your turn!');
    }

function shuffleCells() {
  const cells = Array.from(document.querySelectorAll('.cell'));
  const container = cells[0].parentNode;

  // Create a map of oldIndex -> cell
  const indexMap = cells.map((cell, i) => ({ oldIndex: i, cell }));

  // Shuffle the map
  indexMap.sort(() => Math.random() - 0.5);

  // Append in new order & update dataset
  indexMap.forEach((entry, newIndex) => {
    entry.cell.dataset.idx = newIndex;
    container.appendChild(entry.cell);
  });

  // Update the stored sequence to match new shuffled positions
  memory.sequence = memory.sequence.map(oldIdx =>
    indexMap.findIndex(entry => entry.oldIndex === oldIdx)
  );
}



function onCellClick(e) {
  if (!state.playing || memory.rendering) return;
  const idx = Number(e.currentTarget.dataset.idx);
  const expected = memory.sequence[memory.inputIndex];
  const cell = e.currentTarget;

  if (idx === expected) {
    cell.classList.add('correct');
    setTimeout(() => cell.classList.remove('correct'), 250);

    memory.inputIndex++;

    if (memory.inputIndex >= memory.sequence.length) {
      state.score = Math.max(state.score, memory.sequence.length);
      state.best = Math.max(state.best, state.score);
      store.set('mind.best', state.best);
      syncUI();

      memory.sequence.push(Math.floor(Math.random() * (memory.size * memory.size)));

      showNotification('Great! Next round starts in 2s...');

      shuffleCells(); // shuffle AFTER finishing round

      // prevent early clicks
      memory.rendering = true;
      setTimeout(() => {
        showSequence();
      }, 2000);
    }
  } else {
    cell.classList.add('wrong');
    setTimeout(() => cell.classList.remove('wrong'), 300);
    state.lives--;
    syncUI();

    if (state.lives <= 0) {
      endGame('Out of lives!');
    } else {
      toast('Oops! Watch again');
      showSequence();
    }
  }
}



    /* ===================== Stroop Game ===================== */
    const stroop = {
      time: 60,
      wordEl: null,
      choicesEl: null,
      currentInk: null,
      start(){
        state.playing = true; state.level = 1; state.score = 0; state.lives = 3; state.timeLeft = this.time; syncUI();
        renderStroopRound();
        runTimer(() => endGame('Time up!'));
      }
    };

    function renderStroopBoard(){
      const area = $('#stroopBoard');
      area.innerHTML = '';
      const word = document.createElement('div'); word.className = 'word'; area.appendChild(word);
      const tip = document.createElement('div'); tip.textContent = 'Tap the INK color, ignore the word.'; tip.style.color = 'var(--muted)'; area.appendChild(tip);
      const choices = document.createElement('div'); choices.className = 'choices'; area.appendChild(choices);
      stroop.wordEl = word; stroop.choicesEl = choices;
      // Buttons
      for(const c of COLORS){
        const b = document.createElement('button'); b.textContent = c; b.dataset.color = c; b.addEventListener('click', onStroopChoice);
        choices.appendChild(b);
      }
    }

    function randFrom(arr){ return arr[Math.floor(Math.random()*arr.length)] }

    function renderStroopRound(){
      const ink = randFrom(COLORS); // ink color to match
      const wordText = randFrom(COLORS); // word can be congruent or not
      stroop.currentInk = ink;
      stroop.wordEl.textContent = wordText;
      stroop.wordEl.style.color = COLOR_MAP[ink];
      // Slight difficulty scaling with score
      state.level = 1 + Math.floor(state.score/10);
      syncUI();
    }

    function onStroopChoice(e){
      if(!state.playing) return;
      const pick = e.currentTarget.dataset.color;
      if(pick === stroop.currentInk){ state.score++; toast('+1'); }
      else { state.lives--; toast('−1 life'); if(state.lives<=0){ endGame('Out of lives!'); return; } }
      syncUI();
      renderStroopRound();
    }

    /* ===================== Timer / Flow ===================== */
    function runTimer(onEnd){
      clearInterval(state.timer);
      state.timer = setInterval(()=>{
        state.timeLeft--; timerEl.textContent = state.timeLeft+'s';
        if(state.timeLeft<=0){ clearInterval(state.timer); onEnd && onEnd(); }
      }, 1000);
    }

    function endGame(reason){
      state.playing = false; clearInterval(state.timer); state.timeLeft = 0; syncUI();
      showNotification(`${reason}\n\nYour score: ${state.score}`);
    }

    function renderBoards(){
      if(state.mode==='memory') renderMemoryBoard(); else renderStroopBoard();
    }

    startBtn.addEventListener('click', () => {
      if(state.playing) return;
      if(state.mode==='memory') memory.start(); else stroop.start();
      syncUI();
    });

    // Initialize
    renderBoards(); syncUI();



   










































    



    // Replace all notification/alert/toast functions with this single system
function showNotification(options, type = 'info', duration = 3000) {
  // Handle both object and string parameters
  if (typeof options === 'string') {
    options = { message: options, type, duration };
  }

  // Destructure with defaults
  const {
    title = '',
    message = '',
    type: notificationType = 'info',
    duration: notificationDuration = 3000,
    actions = []
  } = options;

  // Ensure valid notification type
  const validTypes = ['success', 'error', 'warning', 'info'];
  const finalType = validTypes.includes(notificationType) ? notificationType : 'info';

  // Notification icons
  const icons = {
    success: '✓',
    error: '✕',
    warning: '⚠',
    info: 'ℹ'
  };

  // Get or create container
  let container = document.querySelector('.notification-container');
  if (!container) {
    container = document.createElement('div');
    container.className = 'notification-container';
    document.body.appendChild(container);
  }

  // Create notification element
  const notification = document.createElement('div');
  notification.className = `notification ${finalType}`;
  notification.style.setProperty('--progress-color', `var(--${finalType})`);

  // Determine if we should show title
  const showTitle = title || (message.includes('\n') || actions.length > 0);
  const displayTitle = title || (message.includes('\n') ? message.split('\n')[0] : '');
  const displayMessage = title ? message : (message.includes('\n') ? message.split('\n').slice(1).join('\n') : message);

  // Set notification content
  notification.innerHTML = `
    <div class="notification-icon">${icons[finalType]}</div>
    <div class="notification-content">
      ${showTitle ? `<div class="notification-title">${displayTitle}</div>` : ''}
      <div class="notification-message">${displayMessage}</div>
      ${actions.length ? `
        <div class="notification-actions">
          ${actions.map(action => 
            `<button class="action-btn ${action.primary ? 'primary' : ''}">
              ${action.text}
            </button>`
          ).join('')}
        </div>
      ` : ''}
    </div>
    <button class="notification-close">&times;</button>
  `;

  // Add action handlers
  notification.querySelectorAll('.action-btn').forEach((btn, index) => {
    btn.addEventListener('click', () => {
      actions[index].handler();
      closeNotification(notification);
    });
  });

  // Add to container
  container.appendChild(notification);

  // Trigger animation
  setTimeout(() => notification.classList.add('show'), 10);

  // Close button handler
  notification.querySelector('.notification-close').addEventListener('click', () => {
    closeNotification(notification);
  });

  // Auto-close if duration is positive
  if (notificationDuration > 0) {
    setTimeout(() => closeNotification(notification), notificationDuration);
  }

  return notification;
}

function closeNotification(notification) {
  notification.classList.remove('show');
  notification.classList.add('hide');
  notification.addEventListener('transitionend', () => {
    notification.remove();
  });
}











function selectGame(game) {
    const homeEl = document.getElementById('homeScreen'); // Home
    const flipEl = document.getElementById('Flip');       // Flip game
    const memoryEl = document.querySelector('.app.glass'); // First game

    // Hide everything
    if (homeEl) homeEl.style.display = 'none';
    if (flipEl) flipEl.style.display = 'none';
    if (memoryEl) memoryEl.style.display = 'none';

    // Show only the selected one
    if (game === 'memory') {
        if (memoryEl) memoryEl.style.display = 'block';
    } 
    else if (game === 'stroop') {
        if (flipEl) flipEl.style.display = 'block';
    } 
    else if (game === 'reaction') {
        window.location.href = "eg.html";
    } 
    else if (game === 'pattern') {
        window.location.href = "eeg.html";
    }
}
























const gridElement = document.getElementById("grid");
const message = document.getElementById("message");
const sizeSelect = document.getElementById("size");
const newGameBtn = document.getElementById("newGame");

let gridSize = parseInt(sizeSelect.value);
let gridState = [];

function initGrid() {
    message.style.display = "none";
    gridSize = parseInt(sizeSelect.value);
    gridElement.style.gridTemplateColumns = `repeat(${gridSize}, 60px)`;
    gridState = Array.from({ length: gridSize }, () => 
        Array.from({ length: gridSize }, () => Math.random() > 0.5)
    );
    renderGrid();
}

function renderGrid() {
    gridElement.innerHTML = "";
    for (let r = 0; r < gridSize; r++) {
        for (let c = 0; c < gridSize; c++) {
            const tile = document.createElement("div");
            tile.className = "tile" + (gridState[r][c] ? " on" : "");
            tile.addEventListener("click", () => flipTiles(r, c));
            gridElement.appendChild(tile);
        }
    }
}

function flipTiles(r, c) {
    const positions = [
        [r, c],
        [r - 1, c],
        [r + 1, c],
        [r, c - 1],
        [r, c + 1],
    ];

    positions.forEach(([row, col]) => {
        if (row >= 0 && row < gridSize && col >= 0 && col < gridSize) {
            gridState[row][col] = !gridState[row][col];
        }
    });

    renderGrid();
    checkWin();
}

function checkWin() {
    if (gridState.every(row => row.every(cell => !cell))) {
        message.style.display = "block";
    }
}

newGameBtn.addEventListener("click", initGrid);
sizeSelect.addEventListener("change", initGrid);

initGrid();

