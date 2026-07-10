/* ==========================================================================
   SUSHI TIC-TAC-TOE - GAME ENGINE & CORE LOGIC
   ========================================================================== */

// Global Game Settings & State
const gameSettings = {
    soundEnabled: true,
    difficulty: 'easy', // 'easy', 'medium', 'hard'
    playerMark: 'X',
    aiMark: 'O'
};

const gameState = {
    board: Array(9).fill(""),
    currentPlayer: 'X', // 'X' is Player, 'O' is Sushi
    scores: { player: 0, ai: 0, ties: 0 },
    isGameOver: false,
    isAiThinking: false,
    activeWinningCombo: null
};

// Sound Synthesizer via Web Audio API
const SoundSynth = (function() {
    let audioCtx = null;

    function getAudioContext() {
        if (!audioCtx) {
            audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        }
        if (audioCtx.state === 'suspended') {
            audioCtx.resume();
        }
        return audioCtx;
    }

    function playTone(freq, type, duration, delay = 0, endFreq = null) {
        if (!gameSettings.soundEnabled) return;
        try {
            const ctx = getAudioContext();
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();

            osc.type = type;
            osc.frequency.setValueAtTime(freq, ctx.currentTime + delay);
            
            if (endFreq) {
                osc.frequency.exponentialRampToValueAtTime(endFreq, ctx.currentTime + delay + duration);
            }

            gain.gain.setValueAtTime(0.12, ctx.currentTime + delay);
            gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + delay + duration);

            osc.connect(gain);
            gain.connect(ctx.destination);

            osc.start(ctx.currentTime + delay);
            osc.stop(ctx.currentTime + delay + duration);
        } catch (e) {
            console.warn("Audio Synthesis failed (waiting for user interaction)", e);
        }
    }

    return {
        playClick: () => {
            playTone(800, 'sine', 0.08);
        },
        playAiMove: () => {
            playTone(550, 'triangle', 0.12);
        },
        playThinking: () => {
            playTone(329.63, 'sine', 0.18);
            playTone(440.00, 'sine', 0.18, 0.15);
        },
        playWin: () => {
            // Major arpeggio for win: C5 -> E5 -> G5 -> C6
            const dur = 0.14;
            playTone(523.25, 'triangle', dur, 0);
            playTone(659.25, 'triangle', dur, 0.1);
            playTone(783.99, 'triangle', dur, 0.2);
            playTone(1046.50, 'triangle', dur * 2.5, 0.3);
        },
        playLose: () => {
            // Sad sliding tone: C4 -> G3 slide
            const dur = 0.35;
            playTone(329.63, 'sawtooth', dur, 0, 220.00);
            playTone(220.00, 'sawtooth', dur, 0.3, 164.81);
        },
        playDraw: () => {
            playTone(440, 'sine', 0.15, 0);
            playTone(349, 'sine', 0.22, 0.12);
        },
        playToggle: () => {
            playTone(600, 'sine', 0.05, 0);
            playTone(850, 'sine', 0.05, 0.06);
        }
    };
})();

// Confetti Celebration Engine
const Confetti = (function() {
    let canvas, ctx;
    let particles = [];
    let animationId = null;
    let isCelebrating = false;

    function init() {
        canvas = document.getElementById('confetti-canvas');
        ctx = canvas.getContext('2d');
        resize();
        window.addEventListener('resize', resize);
    }

    function resize() {
        canvas.width = window.innerWidth;
        canvas.height = window.innerHeight;
    }

    class Particle {
        constructor() {
            this.x = Math.random() * canvas.width;
            this.y = Math.random() * -canvas.height - 20;
            this.size = 5 + Math.random() * 7;
            this.color = `hsl(${Math.random() * 360}, 90%, 65%)`;
            this.speedY = 2 + Math.random() * 3.5;
            this.speedX = -1.2 + Math.random() * 2.4;
            this.rotation = Math.random() * 360;
            this.rotationSpeed = -1.5 + Math.random() * 3;
        }

        update() {
            this.y += this.speedY;
            this.x += this.speedX;
            this.rotation += this.rotationSpeed;
        }

        draw() {
            ctx.save();
            ctx.translate(this.x, this.y);
            ctx.rotate((this.rotation * Math.PI) / 180);
            ctx.fillStyle = this.color;
            ctx.fillRect(-this.size / 2, -this.size / 2, this.size, this.size);
            ctx.restore();
        }
    }

    function loop() {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        
        if (particles.length < 80 && isCelebrating) {
            particles.push(new Particle());
        }

        for (let i = particles.length - 1; i >= 0; i--) {
            particles[i].update();
            particles[i].draw();

            if (particles[i].y > canvas.height) {
                if (isCelebrating) {
                    particles[i] = new Particle(); // recycle
                } else {
                    particles.splice(i, 1);
                }
            }
        }

        if (particles.length > 0) {
            animationId = requestAnimationFrame(loop);
        } else {
            animationId = null;
        }
    }

    return {
        init: init,
        start: () => {
            isCelebrating = true;
            particles = [];
            if (!animationId) {
                loop();
            }
        },
        stop: () => {
            isCelebrating = false;
            particles = [];
            if (ctx && canvas) {
                ctx.clearRect(0, 0, canvas.width, canvas.height);
            }
            if (animationId) {
                cancelAnimationFrame(animationId);
                animationId = null;
            }
        }
    };
})();

// Core Game Controller Module
document.addEventListener('DOMContentLoaded', () => {
    // DOM Cache
    const cells = document.querySelectorAll('.board-cell');
    const restartBtn = document.getElementById('restart-btn');
    const difficultyBtns = document.querySelectorAll('.diff-btn');
    const soundToggle = document.getElementById('sound-toggle');
    const soundIcon = document.getElementById('sound-icon');
    const themeToggle = document.getElementById('theme-toggle');
    const themeIcon = document.getElementById('theme-icon');
    
    const scorePlayerEl = document.getElementById('score-player');
    const scoreTiesEl = document.getElementById('score-ties');
    const scoreAiEl = document.getElementById('score-ai');
    
    const playerCard = document.getElementById('player-score-card');
    const aiCard = document.getElementById('ai-score-card');
    
    const turnStatusText = document.getElementById('turn-status-text');
    const winLine = document.getElementById('win-line');
    let aiThinkingTimeout = null;

    // Winning Line Configurations (Simplified Index Combinations)
    const WIN_COMBOS = [
        [0, 1, 2], [3, 4, 5], [6, 7, 8], // Rows
        [0, 3, 6], [1, 4, 7], [2, 5, 8], // Columns
        [0, 4, 8], [2, 4, 6]             // Diagonals
    ];

    // Initializations
    Sushi.init();
    Confetti.init();
    loadSettings();
    resetGame(true); // Quiet reset on load

    // Add cell click listeners
    cells.forEach(cell => {
        cell.addEventListener('click', () => handleCellClick(cell));
    });

    // Window resize handler to recalculate coordinates on the fly for win strike lines
    window.addEventListener('resize', () => {
        if (gameState.isGameOver && gameState.activeWinningCombo) {
            const firstCell = document.querySelector(`.board-cell[data-index="${gameState.activeWinningCombo[0]}"]`);
            const lastCell = document.querySelector(`.board-cell[data-index="${gameState.activeWinningCombo[2]}"]`);
            const board = document.getElementById('game-board');
            
            if (firstCell && lastCell && board) {
                const rectFirst = firstCell.getBoundingClientRect();
                const rectLast = lastCell.getBoundingClientRect();
                const rectBoard = board.getBoundingClientRect();
                
                const x1 = rectFirst.left + rectFirst.width / 2 - rectBoard.left;
                const y1 = rectFirst.top + rectFirst.height / 2 - rectBoard.top;
                const x2 = rectLast.left + rectLast.width / 2 - rectBoard.left;
                const y2 = rectLast.top + rectLast.height / 2 - rectBoard.top;
                
                const distance = Math.hypot(x2 - x1, y2 - y1);
                const angle = Math.atan2(y2 - y1, x2 - x1) * (180 / Math.PI);
                
                const lineHeight = winLine.offsetHeight || 6;
                const yOffset = lineHeight / 2;

                winLine.style.transition = 'none';
                winLine.style.width = `${distance}px`;
                winLine.style.left = `${x1}px`;
                winLine.style.top = `${y1 - yOffset}px`;
                winLine.style.transform = `rotate(${angle}deg)`;
            }
        }
    });

    // Button controls
    restartBtn.addEventListener('click', () => {
        SoundSynth.playClick();
        resetGame();
        Sushi.react('play_again', "Let's play again! 🎮");
    });

    difficultyBtns.forEach(btn => {
        btn.addEventListener('click', (e) => {
            SoundSynth.playClick();
            difficultyBtns.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            gameSettings.difficulty = btn.dataset.difficulty;
            localStorage.setItem('sushi_difficulty', gameSettings.difficulty);
            
            // Sushi reacts to difficulty change
            let line = "";
            if (gameSettings.difficulty === 'easy') {
                line = "Easy mode? I'll go easy on you! 😊";
                Sushi.react('waiting', line);
            } else if (gameSettings.difficulty === 'medium') {
                line = "Medium! Let's see what you've got! 😄";
                Sushi.react('waiting', line);
            } else {
                line = "Hard mode activated! Prepare to be out-calculated! 😎";
                Sushi.react('confident', line);
            }
        });
    });

    soundToggle.addEventListener('click', () => {
        gameSettings.soundEnabled = !gameSettings.soundEnabled;
        localStorage.setItem('sushi_sound', gameSettings.soundEnabled);
        updateSoundButton();
        SoundSynth.playToggle();
    });

    themeToggle.addEventListener('click', () => {
        document.body.classList.toggle('dark-mode');
        document.body.classList.toggle('light-mode');
        const isDark = document.body.classList.contains('dark-mode');
        localStorage.setItem('sushi_theme', isDark ? 'dark' : 'light');
        updateThemeIcon(isDark);
        SoundSynth.playToggle();
    });

    /* --- Core Gameplay Functions --- */

    function handleCellClick(cell) {
        const index = parseInt(cell.dataset.index);

        // Block clicks if AI is thinking or game is over
        if (gameState.isGameOver || gameState.isAiThinking || gameState.board[index] !== "") {
            return;
        }

        // Player turn
        gameState.board[index] = gameSettings.playerMark;
        cell.classList.add('x');
        SoundSynth.playClick();

        // Check if player won
        const playerWinResult = checkWinner(gameState.board);
        if (playerWinResult) {
            handleGameEnd(playerWinResult);
            return;
        }

        // Shift turn to AI
        gameState.currentPlayer = gameSettings.aiMark;
        gameState.isAiThinking = true;
        updateTurnDisplay();

        // Check for special speech reactions
        const isAiNearingWin = checkNearWin(gameState.board, gameSettings.aiMark);
        const isPlayerNearingWin = checkNearWin(gameState.board, gameSettings.playerMark);

        let thinkingPhrase = "Hmm... let me think 🤔";
        let reactionExpression = 'thinking';

        if (isAiNearingWin && gameSettings.difficulty === 'hard') {
            thinkingPhrase = "I think I've got you! 😎";
            reactionExpression = 'confident';
        } else if (isPlayerNearingWin) {
            thinkingPhrase = "Oh! You're close to winning! 😲";
            reactionExpression = 'surprised';
        }

        Sushi.react(reactionExpression, thinkingPhrase);
        SoundSynth.playThinking();

        // Trigger AI Turn
        aiThinkingTimeout = setTimeout(() => {
            aiThinkingTimeout = null;
            if (gameState.isGameOver) return; // safeguard

            const aiMove = getAiMove();
            gameState.board[aiMove] = gameSettings.aiMark;
            
            const cellEl = document.querySelector(`.board-cell[data-index="${aiMove}"]`);
            cellEl.classList.add('o');
            SoundSynth.playAiMove();

            const aiWinResult = checkWinner(gameState.board);
            if (aiWinResult) {
                handleGameEnd(aiWinResult);
                return;
            }

            // Return turn to player
            gameState.currentPlayer = gameSettings.playerMark;
            gameState.isAiThinking = false;
            updateTurnDisplay();
            
            // Random cute waiting messages
            const waitingPhrases = [
                "Your turn!",
                "Show me what you got!",
                "Make your move! 😊",
                "Where will you play next?",
                "Interesting... your turn!"
            ];
            const phrase = waitingPhrases[Math.floor(Math.random() * waitingPhrases.length)];
            Sushi.react('waiting', phrase);
        }, 1100); // 1.1s thinking delay
    }

    function getAiMove() {
        const boardCopy = [...gameState.board];
        
        if (gameSettings.difficulty === 'easy') {
            return getRandomMove(boardCopy);
        } else if (gameSettings.difficulty === 'medium') {
            // Smart block / win, otherwise random
            const immediateWin = findWinningMove(boardCopy, gameSettings.aiMark);
            if (immediateWin !== null) return immediateWin;
            
            const immediateBlock = findWinningMove(boardCopy, gameSettings.playerMark);
            if (immediateBlock !== null) return immediateBlock;

            // 60% chance to make random move, 40% chance optimal minimax
            if (Math.random() < 0.6) {
                return getRandomMove(boardCopy);
            }
        }

        // Hard (optimal minimax) or Medium (40% chance fallback)
        let bestScore = -Infinity;
        let bestMove = null;

        for (let i = 0; i < 9; i++) {
            if (boardCopy[i] === "") {
                boardCopy[i] = gameSettings.aiMark;
                let score = minimax(boardCopy, 0, false);
                boardCopy[i] = "";
                if (score > bestScore) {
                    bestScore = score;
                    bestMove = i;
                }
            }
        }
        return bestMove;
    }

    // Minimax recursive search
    function minimax(tempBoard, depth, isMaximizing) {
        const scores = {
            'O': 10,
            'X': -10,
            'tie': 0
        };

        const result = checkWinState(tempBoard);
        if (result !== null) {
            // Prioritize quicker wins and slower losses
            if (result === gameSettings.aiMark) {
                return scores['O'] - depth;
            } else if (result === gameSettings.playerMark) {
                return scores['X'] + depth;
            }
            return scores['tie'];
        }

        if (isMaximizing) {
            let bestScore = -Infinity;
            for (let i = 0; i < 9; i++) {
                if (tempBoard[i] === "") {
                    tempBoard[i] = gameSettings.aiMark;
                    let score = minimax(tempBoard, depth + 1, false);
                    tempBoard[i] = "";
                    bestScore = Math.max(score, bestScore);
                }
            }
            return bestScore;
        } else {
            let bestScore = Infinity;
            for (let i = 0; i < 9; i++) {
                if (tempBoard[i] === "") {
                    tempBoard[i] = gameSettings.playerMark;
                    let score = minimax(tempBoard, depth + 1, true);
                    tempBoard[i] = "";
                    bestScore = Math.min(score, bestScore);
                }
            }
            return bestScore;
        }
    }

    // Helper to check terminal states in Minimax
    function checkWinState(b) {
        for (let combo of WIN_COMBOS) {
            const [c1, c2, c3] = combo;
            if (b[c1] !== "" && b[c1] === b[c2] && b[c1] === b[c3]) {
                return b[c1];
            }
        }
        if (b.every(cell => cell !== "")) {
            return 'tie';
        }
        return null;
    }

    // Heuristics for Medium Mode
    function findWinningMove(b, mark) {
        for (let i = 0; i < 9; i++) {
            if (b[i] === "") {
                b[i] = mark;
                if (checkWinState(b) === mark) {
                    b[i] = "";
                    return i;
                }
                b[i] = "";
            }
        }
        return null;
    }

    // Heuristic for AI Confidence (Sushi detects she will win on next move)
    function checkNearWin(b, mark) {
        return findWinningMove(b, mark) !== null;
    }

    function getRandomMove(b) {
        const available = [];
        for (let i = 0; i < 9; i++) {
            if (b[i] === "") available.push(i);
        }
        return available[Math.floor(Math.random() * available.length)];
    }

    function checkWinner(b) {
        for (let combo of WIN_COMBOS) {
            const [c1, c2, c3] = combo;
            if (b[c1] !== "" && b[c1] === b[c2] && b[c1] === b[c3]) {
                return { winner: b[c1], winningLine: combo };
            }
        }
        if (b.every(cell => cell !== "")) {
            return { winner: 'tie' };
        }
        return null;
    }

    function handleGameEnd(result) {
        gameState.isGameOver = true;
        gameState.isAiThinking = false;
        
        playerCard.classList.remove('active-turn');
        aiCard.classList.remove('active-turn');

        if (result.winner === 'tie') {
            gameState.scores.ties++;
            scoreTiesEl.innerText = gameState.scores.ties;
            turnStatusText.innerText = "It's a tie!";
            SoundSynth.playDraw();
            
            const drawPhrases = [
                "Phew, that was close! A draw! 😊",
                "Equally matched! Want to break the tie? 🎮",
                "A draw! You're getting better! ❤️"
            ];
            Sushi.react('encouraging', drawPhrases[Math.floor(Math.random() * drawPhrases.length)]);
        } else if (result.winner === gameSettings.playerMark) {
            gameState.scores.player++;
            scorePlayerEl.innerText = gameState.scores.player;
            turnStatusText.innerText = "You Win!";
            
            // Draw Win Line
            gameState.activeWinningCombo = result.winningLine;
            drawWinningLine(result.winningLine);
            SoundSynth.playWin();
            Confetti.start();

            const winPhrases = [
                "Oh no, you beat me! 😭",
                "Oops! Did I make a mistake? 😭",
                "Nice one! You're really improving! ❤️"
            ];
            Sushi.react('sad', winPhrases[Math.floor(Math.random() * winPhrases.length)]);
        } else {
            gameState.scores.ai++;
            scoreAiEl.innerText = gameState.scores.ai;
            turnStatusText.innerText = "Sushi Wins!";
            
            // Draw Win Line
            gameState.activeWinningCombo = result.winningLine;
            drawWinningLine(result.winningLine);
            SoundSynth.playLose();

            const losePhrases = [
                "Woohoo! I got you! 😎",
                "Yes! Victory is mine! 😄",
                "Good try, but AI calculation wins! 😎"
            ];
            Sushi.react('happy', losePhrases[Math.floor(Math.random() * losePhrases.length)]);
        }
    }

    function drawWinningLine(winningCombo) {
        if (!winningCombo) return;
        
        const firstCell = document.querySelector(`.board-cell[data-index="${winningCombo[0]}"]`);
        const lastCell = document.querySelector(`.board-cell[data-index="${winningCombo[2]}"]`);
        const board = document.getElementById('game-board');
        
        if (!firstCell || !lastCell || !board) return;

        const rectFirst = firstCell.getBoundingClientRect();
        const rectLast = lastCell.getBoundingClientRect();
        const rectBoard = board.getBoundingClientRect();
        
        // Calculate center coordinates relative to board:
        const x1 = rectFirst.left + rectFirst.width / 2 - rectBoard.left;
        const y1 = rectFirst.top + rectFirst.height / 2 - rectBoard.top;
        
        const x2 = rectLast.left + rectLast.width / 2 - rectBoard.left;
        const y2 = rectLast.top + rectLast.height / 2 - rectBoard.top;
        
        const distance = Math.hypot(x2 - x1, y2 - y1);
        const angle = Math.atan2(y2 - y1, x2 - x1) * (180 / Math.PI);
        
        // Offset top position by half of the line's height to vertically center the stroke
        const lineHeight = winLine.offsetHeight || 6;
        const yOffset = lineHeight / 2;

        // Reset positions without transition first
        winLine.style.transition = 'none';
        winLine.style.opacity = '0';
        winLine.style.width = '0px';
        winLine.style.left = `${x1}px`;
        winLine.style.top = `${y1 - yOffset}px`;
        winLine.style.transform = `rotate(${angle}deg)`;
        winLine.style.transformOrigin = 'left center';
        
        // Force reflow
        void winLine.offsetWidth;
        
        // Apply transitions and set target width/opacity to draw line smoothly
        winLine.style.transition = 'width 0.4s cubic-bezier(0.25, 0.46, 0.45, 0.94), opacity 0.2s ease';
        winLine.style.opacity = '1';
        winLine.style.width = `${distance}px`;
        winLine.classList.add('active');

        // Apply glow classes to cells
        winningCombo.forEach(idx => {
            const cellEl = document.querySelector(`.board-cell[data-index="${idx}"]`);
            if (cellEl) cellEl.classList.add('win-glow');
        });
    }

    function resetGameUI() {
        // Clear any pending AI thinking timeouts
        if (aiThinkingTimeout) {
            clearTimeout(aiThinkingTimeout);
            aiThinkingTimeout = null;
        }

        // Reset game state variables
        gameState.board = Array(9).fill("");
        gameState.currentPlayer = gameSettings.playerMark;
        gameState.isGameOver = false;
        gameState.isAiThinking = false;
        gameState.activeWinningCombo = null;

        // Strip winning line inline styles and active classes
        winLine.removeAttribute('style');
        winLine.classList.remove('active');

        // Reset all board cell classes to original state
        cells.forEach(cell => {
            cell.className = 'board-cell';
        });

        // Immediately stop and clear confetti
        Confetti.stop();

        // Reset scoreboard active styling
        playerCard.classList.remove('active-turn');
        aiCard.classList.remove('active-turn');

        // Reset status texts
        turnStatusText.innerText = "Your Turn";
        updateTurnDisplay();
    }

    /* --- Display Update & Helper Operations --- */

    function resetGame(quiet = false) {
        resetGameUI();

        if (!quiet) {
            // Restore default welcoming state
            Sushi.react('waiting', "Your turn!");
        }
    }

    function updateTurnDisplay() {
        if (gameState.isGameOver) return;

        if (gameState.currentPlayer === gameSettings.playerMark) {
            playerCard.classList.add('active-turn');
            aiCard.classList.remove('active-turn');
            turnStatusText.innerText = "Your Turn";
        } else {
            aiCard.classList.add('active-turn');
            playerCard.classList.remove('active-turn');
            turnStatusText.innerText = "Sushi is thinking...";
        }
    }

    function updateSoundButton() {
        if (gameSettings.soundEnabled) {
            soundIcon.className = "fa-solid fa-volume-high";
        } else {
            soundIcon.className = "fa-solid fa-volume-xmark";
        }
    }

    function updateThemeIcon(isDark) {
        if (isDark) {
            themeIcon.className = "fa-solid fa-sun";
        } else {
            themeIcon.className = "fa-solid fa-moon";
        }
    }

    function loadSettings() {
        // Sound
        const savedSound = localStorage.getItem('sushi_sound');
        if (savedSound !== null) {
            gameSettings.soundEnabled = savedSound === 'true';
        }
        updateSoundButton();

        // Theme
        const savedTheme = localStorage.getItem('sushi_theme');
        const systemPrefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
        
        const applyDark = savedTheme === 'dark' || (savedTheme === null && systemPrefersDark);
        if (applyDark) {
            document.body.classList.remove('light-mode');
            document.body.classList.add('dark-mode');
            updateThemeIcon(true);
        } else {
            document.body.classList.remove('dark-mode');
            document.body.classList.add('light-mode');
            updateThemeIcon(false);
        }

        // Difficulty
        const savedDiff = localStorage.getItem('sushi_difficulty');
        if (savedDiff !== null) {
            gameSettings.difficulty = savedDiff;
            difficultyBtns.forEach(btn => {
                btn.classList.remove('active');
                if (btn.dataset.difficulty === savedDiff) {
                    btn.classList.add('active');
                }
            });
        }
    }
});
