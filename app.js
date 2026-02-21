(function () {
  const messages = {
    cs: {
      title: 'Piškvorky',
      subtitle: 'Retro pixel duel',
      mode: 'Režim',
      modePvp: 'Hráč vs Hráč',
      modeAi: 'Hráč vs AI',
      boardSize: 'Velikost pole',
      aiLevel: 'Obtížnost AI',
      aiEasy: 'Lehká',
      aiMedium: 'Střední',
      aiHard: 'Těžká',
      language: 'Jazyk',
      sound: 'Zvuk',
      soundOn: 'Zapnuto',
      soundOff: 'Vypnuto',
      newRound: 'Nové kolo',
      resetScore: 'Vynulovat skóre',
      currentTurn: 'Tah: {player}',
      winner: 'Vyhrál: {player}',
      draw: 'Remíza',
      scorePvp: 'Skóre PvP',
      scoreAi: 'Skóre vs AI',
      xWins: 'X výhry: {count}',
      oWins: 'O výhry: {count}',
      humanWins: 'Hráč výhry: {count}',
      aiWins: 'AI výhry: {count}',
      draws: 'Remízy: {count}'
    },
    en: {
      title: 'Tic-Tac-Toe',
      subtitle: 'Retro pixel duel',
      mode: 'Mode',
      modePvp: 'Player vs Player',
      modeAi: 'Player vs AI',
      boardSize: 'Board size',
      aiLevel: 'AI level',
      aiEasy: 'Easy',
      aiMedium: 'Medium',
      aiHard: 'Hard',
      language: 'Language',
      sound: 'Sound',
      soundOn: 'On',
      soundOff: 'Off',
      newRound: 'New round',
      resetScore: 'Reset score',
      currentTurn: 'Turn: {player}',
      winner: 'Winner: {player}',
      draw: 'Draw',
      scorePvp: 'PvP score',
      scoreAi: 'Vs AI score',
      xWins: 'X wins: {count}',
      oWins: 'O wins: {count}',
      humanWins: 'Player wins: {count}',
      aiWins: 'AI wins: {count}',
      draws: 'Draws: {count}'
    }
  };

  function t(locale, key, vars) {
    const dict = messages[locale] || messages.cs;
    const template = dict[key] || messages.en[key] || key;
    return template.replace(/\{(\w+)\}/g, function (_, name) {
      return String((vars && vars[name]) || '');
    });
  }

  const PREFS_KEY = 'piskvorky.preferences.v1';
  const SCORE_KEY = 'piskvorky.score.v1';

  const defaultPreferences = {
    locale: 'cs',
    soundEnabled: true,
    defaultMode: 'ai',
    defaultBoardSize: 3,
    defaultAiLevel: 'medium'
  };

  const defaultScore = {
    pvp: { xWins: 0, oWins: 0, draws: 0 },
    pve: { humanWins: 0, aiWins: 0, draws: 0 }
  };

  function deepClone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function safeLoad(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return deepClone(fallback);
      return Object.assign(deepClone(fallback), JSON.parse(raw));
    } catch (e) {
      return deepClone(fallback);
    }
  }

  function loadPreferences() {
    const data = safeLoad(PREFS_KEY, defaultPreferences);
    return Object.assign({}, defaultPreferences, data);
  }

  function savePreferences(prefs) {
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  }

  function loadScore() {
    const data = safeLoad(SCORE_KEY, defaultScore);
    return {
      pvp: Object.assign({}, defaultScore.pvp, data.pvp || {}),
      pve: Object.assign({}, defaultScore.pve, data.pve || {})
    };
  }

  function saveScore(score) {
    localStorage.setItem(SCORE_KEY, JSON.stringify(score));
  }

  function clearScore() {
    localStorage.removeItem(SCORE_KEY);
    return deepClone(defaultScore);
  }

  let audioCtx;
  function ensureCtx() {
    if (!audioCtx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (Ctx) audioCtx = new Ctx();
    }
    return audioCtx;
  }

  function beep(freq, duration, type, gain) {
    const ctx = ensureCtx();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type || 'square';
    osc.frequency.value = freq;
    amp.gain.value = gain || 0.03;
    osc.connect(amp);
    amp.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + duration);
  }

  function playMoveSound(enabled) {
    if (!enabled) return;
    beep(480, 0.05, 'square', 0.03);
  }

  function playWinSound(enabled) {
    if (!enabled) return;
    beep(520, 0.06, 'square', 0.03);
    setTimeout(function () { beep(660, 0.08, 'square', 0.03); }, 70);
    setTimeout(function () { beep(880, 0.1, 'square', 0.03); }, 150);
  }

  function playDrawSound(enabled) {
    if (!enabled) return;
    beep(340, 0.1, 'triangle', 0.03);
    setTimeout(function () { beep(280, 0.12, 'triangle', 0.03); }, 90);
  }

  function getWinLength(boardSize) {
    return boardSize === 5 ? 4 : 3;
  }

  function createGameState(config) {
    const boardSize = (config && config.boardSize) || 3;
    const mode = (config && config.mode) || 'ai';
    const aiLevel = (config && config.aiLevel) || 'medium';
    const startingPlayer = (config && config.startingPlayer) || 'X';
    return {
      boardSize: boardSize,
      winLength: getWinLength(boardSize),
      board: new Array(boardSize * boardSize).fill(null),
      currentPlayer: startingPlayer,
      status: 'playing',
      winner: null,
      winningLine: [],
      mode: mode,
      aiLevel: aiLevel
    };
  }

  function getAvailableMoves(board) {
    const moves = [];
    for (let i = 0; i < board.length; i += 1) {
      if (!board[i]) moves.push(i);
    }
    return moves;
  }

  function getWinner(board, boardSize, winLength) {
    const directions = [
      { dr: 0, dc: 1 },
      { dr: 1, dc: 0 },
      { dr: 1, dc: 1 },
      { dr: 1, dc: -1 }
    ];

    for (let row = 0; row < boardSize; row += 1) {
      for (let col = 0; col < boardSize; col += 1) {
        const player = board[row * boardSize + col];
        if (!player) continue;

        for (let d = 0; d < directions.length; d += 1) {
          const dr = directions[d].dr;
          const dc = directions[d].dc;
          const line = [];
          let ok = true;

          for (let step = 0; step < winLength; step += 1) {
            const nr = row + dr * step;
            const nc = col + dc * step;
            if (nr < 0 || nr >= boardSize || nc < 0 || nc >= boardSize) {
              ok = false;
              break;
            }
            const idx = nr * boardSize + nc;
            if (board[idx] !== player) {
              ok = false;
              break;
            }
            line.push(idx);
          }

          if (ok) return { player: player, line: line };
        }
      }
    }
    return null;
  }

  function makeMove(state, index, player) {
    if (state.status !== 'playing') return state;
    if (index < 0 || index >= state.board.length) return state;
    if (state.board[index]) return state;
    if (player !== state.currentPlayer) return state;

    const next = Object.assign({}, state, { board: state.board.slice() });
    next.board[index] = player;

    const winnerData = getWinner(next.board, next.boardSize, next.winLength);
    if (winnerData) {
      next.status = 'won';
      next.winner = winnerData.player;
      next.winningLine = winnerData.line;
      return next;
    }

    if (getAvailableMoves(next.board).length === 0) {
      next.status = 'draw';
      next.winner = null;
      next.winningLine = [];
      return next;
    }

    next.currentPlayer = player === 'X' ? 'O' : 'X';
    return next;
  }

  function randomMove(board) {
    const moves = getAvailableMoves(board);
    if (moves.length === 0) return -1;
    return moves[Math.floor(Math.random() * moves.length)];
  }

  function findImmediate(board, boardSize, winLength, player) {
    const moves = getAvailableMoves(board);
    for (let i = 0; i < moves.length; i += 1) {
      const move = moves[i];
      const next = board.slice();
      next[move] = player;
      const winner = getWinner(next, boardSize, winLength);
      if (winner && winner.player === player) return move;
    }
    return -1;
  }

  function mediumMove(state, aiPlayer, humanPlayer) {
    const winNow = findImmediate(state.board, state.boardSize, state.winLength, aiPlayer);
    if (winNow !== -1) return winNow;

    const blockNow = findImmediate(state.board, state.boardSize, state.winLength, humanPlayer);
    if (blockNow !== -1) return blockNow;

    const center = Math.floor(state.board.length / 2);
    if (!state.board[center]) return center;
    return randomMove(state.board);
  }

  function evaluateLine(line, aiPlayer, humanPlayer) {
    let aiCount = 0;
    let humanCount = 0;
    for (let i = 0; i < line.length; i += 1) {
      if (line[i] === aiPlayer) aiCount += 1;
      if (line[i] === humanPlayer) humanCount += 1;
    }
    if (aiCount > 0 && humanCount > 0) return 0;
    if (aiCount === 0 && humanCount === 0) return 1;
    if (aiCount > 0) return Math.pow(3, aiCount);
    return -Math.pow(3, humanCount);
  }

  function generateLines(boardSize, winLength) {
    const lines = [];
    const dirs = [[0, 1], [1, 0], [1, 1], [1, -1]];
    for (let r = 0; r < boardSize; r += 1) {
      for (let c = 0; c < boardSize; c += 1) {
        for (let d = 0; d < dirs.length; d += 1) {
          const dr = dirs[d][0];
          const dc = dirs[d][1];
          const line = [];
          for (let i = 0; i < winLength; i += 1) {
            const nr = r + dr * i;
            const nc = c + dc * i;
            if (nr < 0 || nr >= boardSize || nc < 0 || nc >= boardSize) {
              line.length = 0;
              break;
            }
            line.push(nr * boardSize + nc);
          }
          if (line.length) lines.push(line);
        }
      }
    }
    return lines;
  }

  function heuristic(board, lines, aiPlayer, humanPlayer) {
    let score = 0;
    for (let i = 0; i < lines.length; i += 1) {
      const line = lines[i].map(function (idx) { return board[idx]; });
      score += evaluateLine(line, aiPlayer, humanPlayer);
    }
    return score;
  }

  function minimax(node, aiPlayer, humanPlayer, depth, maxDepth, lines, alpha, beta) {
    const winner = getWinner(node.board, node.boardSize, node.winLength);
    if (winner && winner.player === aiPlayer) return { score: 1000 - depth, move: -1 };
    if (winner && winner.player === humanPlayer) return { score: depth - 1000, move: -1 };

    const moves = getAvailableMoves(node.board);
    if (moves.length === 0) return { score: 0, move: -1 };
    if (depth >= maxDepth) {
      return { score: heuristic(node.board, lines, aiPlayer, humanPlayer), move: -1 };
    }

    let bestMove = moves[0];

    if (node.currentPlayer === aiPlayer) {
      let bestScore = -Infinity;
      for (let i = 0; i < moves.length; i += 1) {
        const move = moves[i];
        const nextBoard = node.board.slice();
        nextBoard[move] = node.currentPlayer;
        const result = minimax(
          { board: nextBoard, boardSize: node.boardSize, winLength: node.winLength, currentPlayer: humanPlayer },
          aiPlayer,
          humanPlayer,
          depth + 1,
          maxDepth,
          lines,
          alpha,
          beta
        );
        if (result.score > bestScore) {
          bestScore = result.score;
          bestMove = move;
        }
        alpha = Math.max(alpha, bestScore);
        if (beta <= alpha) break;
      }
      return { score: bestScore, move: bestMove };
    }

    let bestScore = Infinity;
    for (let i = 0; i < moves.length; i += 1) {
      const move = moves[i];
      const nextBoard = node.board.slice();
      nextBoard[move] = node.currentPlayer;
      const result = minimax(
        { board: nextBoard, boardSize: node.boardSize, winLength: node.winLength, currentPlayer: aiPlayer },
        aiPlayer,
        humanPlayer,
        depth + 1,
        maxDepth,
        lines,
        alpha,
        beta
      );
      if (result.score < bestScore) {
        bestScore = result.score;
        bestMove = move;
      }
      beta = Math.min(beta, bestScore);
      if (beta <= alpha) break;
    }
    return { score: bestScore, move: bestMove };
  }

  function hardMove(state, aiPlayer, humanPlayer) {
    const maxDepth = state.boardSize === 3 ? 9 : 4;
    const lines = generateLines(state.boardSize, state.winLength);
    const result = minimax(
      {
        board: state.board.slice(),
        boardSize: state.boardSize,
        winLength: state.winLength,
        currentPlayer: aiPlayer
      },
      aiPlayer,
      humanPlayer,
      0,
      maxDepth,
      lines,
      -Infinity,
      Infinity
    );
    return result.move;
  }

  function computeAiMove(state, aiLevel, aiPlayer, humanPlayer) {
    if (aiLevel === 'easy') return randomMove(state.board);
    if (aiLevel === 'medium') return mediumMove(state, aiPlayer, humanPlayer);

    const winNow = findImmediate(state.board, state.boardSize, state.winLength, aiPlayer);
    if (winNow !== -1) return winNow;
    const blockNow = findImmediate(state.board, state.boardSize, state.winLength, humanPlayer);
    if (blockNow !== -1) return blockNow;
    return hardMove(state, aiPlayer, humanPlayer);
  }

  function createStore() {
    const preferences = loadPreferences();
    const persistedStarter = preferences.nextStarter;
    const initialStarter = persistedStarter === 'X' || persistedStarter === 'O'
      ? persistedStarter
      : (Math.random() < 0.5 ? 'X' : 'O');

    const state = {
      preferences: preferences,
      score: loadScore(),
      nextStarter: initialStarter,
      game: null
    };

    function persist() {
      savePreferences(state.preferences);
      saveScore(state.score);
    }

    function createRound() {
      const starter = state.nextStarter;
      state.game = createGameState({
        boardSize: Number(state.preferences.defaultBoardSize),
        mode: state.preferences.defaultMode,
        aiLevel: state.preferences.defaultAiLevel,
        startingPlayer: starter
      });
      state.nextStarter = starter === 'X' ? 'O' : 'X';
      state.preferences.nextStarter = state.nextStarter;
    }

    function startNewRound() {
      createRound();
      tryAiTurn();
      persist();
    }

    function applyResultToScore() {
      if (state.game.status === 'draw') {
        if (state.game.mode === 'pvp') state.score.pvp.draws += 1;
        else state.score.pve.draws += 1;
        return;
      }

      if (state.game.status !== 'won') return;

      if (state.game.mode === 'pvp') {
        if (state.game.winner === 'X') state.score.pvp.xWins += 1;
        if (state.game.winner === 'O') state.score.pvp.oWins += 1;
      } else {
        if (state.game.winner === 'X') state.score.pve.humanWins += 1;
        if (state.game.winner === 'O') state.score.pve.aiWins += 1;
      }
    }

    function tryAiTurn() {
      if (state.game.mode !== 'ai') return;
      if (state.game.status !== 'playing') return;
      if (state.game.currentPlayer !== 'O') return;

      const move = computeAiMove(state.game, state.preferences.defaultAiLevel, 'O', 'X');
      if (move < 0) return;
      state.game = makeMove(state.game, move, 'O');
      if (state.game.status !== 'playing') applyResultToScore();
      persist();
    }

    createRound();
    tryAiTurn();
    persist();

    return {
      getState: function () {
        return state;
      },
      setPreference: function (key, value) {
        state.preferences[key] = value;
        if (key === 'defaultBoardSize' || key === 'defaultMode' || key === 'defaultAiLevel') {
          startNewRound();
        } else {
          persist();
        }
      },
      playerMove: function (index) {
        const player = state.game.currentPlayer;
        state.game = makeMove(state.game, index, player);
        if (state.game.status !== 'playing') {
          applyResultToScore();
          persist();
          return;
        }
        if (state.game.mode === 'ai') tryAiTurn();
        if (state.game.status !== 'playing') applyResultToScore();
        persist();
      },
      newRound: function () {
        startNewRound();
      },
      resetScore: function () {
        state.score = clearScore();
        persist();
      }
    };
  }

  function option(value, label, current) {
    const selected = value === current ? 'selected' : '';
    return '<option value="' + value + '" ' + selected + '>' + label + '</option>';
  }

  function statusText(state) {
    const locale = state.preferences.locale;
    if (state.game.status === 'draw') return t(locale, 'draw');
    if (state.game.status === 'won') {
      if (state.game.mode === 'ai' && state.game.winner === 'O') {
        return t(locale, 'winner', { player: 'AI' });
      }
      return t(locale, 'winner', { player: state.game.winner });
    }
    if (state.game.mode === 'ai' && state.game.currentPlayer === 'O') {
      return t(locale, 'currentTurn', { player: 'AI' });
    }
    return t(locale, 'currentTurn', { player: state.game.currentPlayer });
  }

  function renderScore(state) {
    const locale = state.preferences.locale;
    return (
      '<div class="score-grid">' +
      '<section class="score-card">' +
      '<h3>' + t(locale, 'scorePvp') + '</h3>' +
      '<div class="score-line">' + t(locale, 'xWins', { count: state.score.pvp.xWins }) + '</div>' +
      '<div class="score-line">' + t(locale, 'oWins', { count: state.score.pvp.oWins }) + '</div>' +
      '<div class="score-line">' + t(locale, 'draws', { count: state.score.pvp.draws }) + '</div>' +
      '</section>' +
      '<section class="score-card">' +
      '<h3>' + t(locale, 'scoreAi') + '</h3>' +
      '<div class="score-line">' + t(locale, 'humanWins', { count: state.score.pve.humanWins }) + '</div>' +
      '<div class="score-line">' + t(locale, 'aiWins', { count: state.score.pve.aiWins }) + '</div>' +
      '<div class="score-line">' + t(locale, 'draws', { count: state.score.pve.draws }) + '</div>' +
      '</section>' +
      '</div>'
    );
  }

  function renderApp(root, state) {
    const locale = state.preferences.locale;
    const boardStyle = 'grid-template-columns: repeat(' + state.game.boardSize + ', var(--cell-size));';

    const cells = state.game.board
      .map(function (value, index) {
        const symbol = value || '';
        const cls = value ? value.toLowerCase() : '';
        const winning = state.game.winningLine.indexOf(index) !== -1 ? 'winning' : '';
        const disabled = value || state.game.status !== 'playing' || (state.game.mode === 'ai' && state.game.currentPlayer === 'O');
        return '<button class="cell ' + cls + ' ' + winning + '" data-cell="' + index + '" ' + (disabled ? 'disabled' : '') + ' aria-label="Cell ' + (index + 1) + '">' + symbol + '</button>';
      })
      .join('');

    root.innerHTML =
      '<main class="panel">' +
      '<h1>' + t(locale, 'title') + '</h1>' +
      '<p class="subtitle">' + t(locale, 'subtitle') + '</p>' +
      '<section class="controls">' +
      '<div class="control"><label for="mode">' + t(locale, 'mode') + '</label><select id="mode" data-control="mode">' +
      option('pvp', t(locale, 'modePvp'), state.preferences.defaultMode) +
      option('ai', t(locale, 'modeAi'), state.preferences.defaultMode) +
      '</select></div>' +
      '<div class="control"><label for="board-size">' + t(locale, 'boardSize') + '</label><select id="board-size" data-control="boardSize">' +
      option('3', '3x3', String(state.preferences.defaultBoardSize)) +
      option('5', '5x5', String(state.preferences.defaultBoardSize)) +
      '</select></div>' +
      '<div class="control"><label for="ai-level">' + t(locale, 'aiLevel') + '</label><select id="ai-level" data-control="aiLevel" ' + (state.preferences.defaultMode === 'pvp' ? 'disabled' : '') + '>' +
      option('easy', t(locale, 'aiEasy'), state.preferences.defaultAiLevel) +
      option('medium', t(locale, 'aiMedium'), state.preferences.defaultAiLevel) +
      option('hard', t(locale, 'aiHard'), state.preferences.defaultAiLevel) +
      '</select></div>' +
      '<div class="control"><label for="language">' + t(locale, 'language') + '</label><select id="language" data-control="language">' +
      option('cs', 'Čeština', locale) +
      option('en', 'English', locale) +
      '</select></div>' +
      '<div class="control"><label for="sound">' + t(locale, 'sound') + '</label><select id="sound" data-control="sound">' +
      option('on', t(locale, 'soundOn'), state.preferences.soundEnabled ? 'on' : 'off') +
      option('off', t(locale, 'soundOff'), state.preferences.soundEnabled ? 'on' : 'off') +
      '</select></div>' +
      '</section>' +
      '<section class="actions">' +
      '<button data-action="new-round">' + t(locale, 'newRound') + '</button>' +
      '<button data-action="reset-score">' + t(locale, 'resetScore') + '</button>' +
      '</section>' +
      '<section class="board" style="' + boardStyle + '" aria-label="Game board">' + cells + '</section>' +
      '<div class="status">' + statusText(state) + '</div>' +
      renderScore(state) +
      '</main>';
  }

  function bindEvents(root, handlers) {
    root.addEventListener('click', function (event) {
      const actionNode = event.target.closest('[data-action]');
      if (actionNode) {
        const action = actionNode.getAttribute('data-action');
        if (action === 'new-round') handlers.onNewRound();
        if (action === 'reset-score') handlers.onResetScore();
      }

      const cellNode = event.target.closest('[data-cell]');
      if (cellNode) handlers.onCell(Number(cellNode.getAttribute('data-cell')));
    });

    root.addEventListener('change', function (event) {
      const control = event.target.getAttribute('data-control');
      if (!control) return;
      handlers.onControlChange(control, event.target.value);
    });
  }

  const root = document.getElementById('app');
  const store = createStore();

  function boardFingerprint(board) {
    return board.map(function (v) { return v || '-'; }).join('');
  }

  function maybePlayStateSound(prevState, nextState) {
    const enabled = nextState.preferences.soundEnabled;
    if (boardFingerprint(prevState.game.board) !== boardFingerprint(nextState.game.board)) {
      playMoveSound(enabled);
    }
    if (prevState.game.status === 'playing' && nextState.game.status === 'won') {
      playWinSound(enabled);
    }
    if (prevState.game.status === 'playing' && nextState.game.status === 'draw') {
      playDrawSound(enabled);
    }
  }

  function render() {
    renderApp(root, store.getState());
  }

  function update(mutator) {
    const prev = deepClone(store.getState());
    mutator();
    const next = store.getState();
    maybePlayStateSound(prev, next);
    render();
  }

  bindEvents(root, {
    onCell: function (index) {
      update(function () {
        store.playerMove(index);
      });
    },
    onNewRound: function () {
      update(function () {
        store.newRound();
      });
    },
    onResetScore: function () {
      update(function () {
        store.resetScore();
      });
    },
    onControlChange: function (control, value) {
      update(function () {
        if (control === 'mode') store.setPreference('defaultMode', value);
        if (control === 'boardSize') store.setPreference('defaultBoardSize', Number(value));
        if (control === 'aiLevel') store.setPreference('defaultAiLevel', value);
        if (control === 'language') {
          store.setPreference('locale', value);
          document.documentElement.lang = value;
        }
        if (control === 'sound') store.setPreference('soundEnabled', value === 'on');
      });
    }
  });

  document.documentElement.lang = store.getState().preferences.locale;
  render();
})();
