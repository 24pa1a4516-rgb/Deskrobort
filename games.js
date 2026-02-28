// Voice Controlled Games - T-Rex Runner
class GameSystem {
    constructor() {
        this.activeGame = null;
        this.container = document.getElementById('face-game-container');
        this.gameLoop = null;
        this.canvas = null;
        this.ctx = null;

        // T-Rex Game State
        this.dino = null;
        this.obstacles = [];
        this.score = 0;
        this.gameSpeed = 3;
        this.isGameOver = false;

        // Bind keyboard events - using document level for better capture
        document.addEventListener('keydown', (e) => this.handleKeyDown(e));

        // Bind click/touch events to the container for mobile/easier jumping
        this.container.addEventListener('mousedown', () => this.dinoJump());
        this.container.addEventListener('touchstart', (e) => {
            e.preventDefault();
            this.dinoJump();
        });
    }

    startGame(gameName) {
        this.activeGame = gameName;
        window.robot.setMode('game');

        if (gameName === 'TREX') {
            this.startTRex();
        }
    }

    closeGame() {
        if (this.gameLoop) {
            cancelAnimationFrame(this.gameLoop);
            this.gameLoop = null;
        }
        this.activeGame = null;
        this.isGameOver = false;
        window.robot.setMode('idle');
        this.container.innerHTML = '';
        window.terminal.log(`Game session ended. Final Score: ${this.score}`, 'info');
    }

    handleKeyDown(e) {
        // Don't jump if typing in an input field
        if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;

        // Space bar (multiple detection methods)
        if (this.activeGame === 'TREX' && (e.code === 'Space' || e.key === ' ' || e.keyCode === 32)) {
            e.preventDefault();
            this.dinoJump();
        }
    }

    handleVoiceCommand(text) {
        if (!this.activeGame) return;

        if (text.includes('quit') || text.includes('stop') || text.includes('exit')) {
            this.closeGame();
            window.app.speak("Game Over.");
            return;
        }

        if (this.activeGame === 'TREX') {
            if (text.includes('jump') || text.includes('up')) {
                this.dinoJump();
            }
            if (text.includes('restart') || text.includes('again')) {
                if (this.isGameOver) {
                    this.startTRex();
                }
            }
        }
    }

    // --- T-REX RUNNER GAME ---
    startTRex() {
        // Reset state
        this.score = 0;
        this.gameSpeed = 1;  // Reduced from 3
        this.obstacles = [];
        this.isGameOver = false;
        this.startTime = Date.now(); // Track when the game starts

        // Tunable jump physics (increase airtime by making jump stronger and gravity lighter)
        this.jumpStrength = -12; // more negative = higher/longer jump
        this.gravity = 0.47; // lower gravity = longer airtime
        // Obstacle spawn tuning — lower spawn chance and require minimum gap
        this.spawnChance = 0.006; // per-frame probability to attempt spawning
        this.obstacleMinGap = 140; // minimum horizontal gap (pixels) between obstacles

        // Create canvas
        this.container.innerHTML = `
            <canvas id="trex-canvas" width="180" height="140"></canvas>
            <div id="trex-score" style="font-size: 0.9rem; color: #0aff0a; margin-top: 5px;">SCORE: 0</div>
        `;

        this.canvas = document.getElementById('trex-canvas');
        this.ctx = this.canvas.getContext('2d');

        // Initialize dinosaur
        this.dino = {
            x: 20,
            y: 100,
            width: 20,
            height: 30,
            velocityY: 0,
            isJumping: false,
            groundY: 100
        };

        window.terminal.log('T-REX Runner Started! Say "jump" or press SPACE', 'success');

        // Start game loop
        this.runTRexLoop();
    }

    dinoJump() {
        if (this.dino && !this.dino.isJumping && !this.isGameOver) {
            this.dino.velocityY = this.jumpStrength;
            this.dino.isJumping = true;
            window.terminal.log('Jump command received!', 'info');
        }
    }

    runTRexLoop() {
        if (this.isGameOver) return;

        const ctx = this.ctx;
        const canvas = this.canvas;

        // Clear canvas
        ctx.fillStyle = '#000';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        // Draw ground
        ctx.strokeStyle = '#444';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, 130);
        ctx.lineTo(canvas.width, 130);
        ctx.stroke();

        // Update and draw dinosaur
        this.updateDino();
        this.drawDino();

        // Spawn obstacles after 3 seconds, but enforce a minimum gap
        const elapsed = Date.now() - this.startTime;
        if (elapsed > 3000 && Math.random() < this.spawnChance) {
            const lastObs = this.obstacles.length ? this.obstacles[this.obstacles.length - 1] : null;
            if (!lastObs || lastObs.x < this.canvas.width - this.obstacleMinGap) {
                this.spawnObstacle();
            }
        }

        // Update and draw obstacles
        this.updateObstacles();
        this.drawObstacles();

        // Check collisions
        if (this.checkCollision()) {
            this.gameOver();
            return;
        }

        // Update score
        this.score++;
        document.getElementById('trex-score').textContent = `SCORE: ${this.score}`;

        // Increase speed over time
        if (this.score % 500 === 0) {
            this.gameSpeed += 0.5;
        }

        // Continue loop
        this.gameLoop = requestAnimationFrame(() => this.runTRexLoop());
    }

    updateDino() {
        const gravity = this.gravity;
        this.dino.velocityY += gravity;
        this.dino.y += this.dino.velocityY;

        // Ground collision
        if (this.dino.y >= this.dino.groundY) {
            this.dino.y = this.dino.groundY;
            this.dino.velocityY = 0;
            this.dino.isJumping = false;
        }
    }

    drawDino() {
        const ctx = this.ctx;
        const d = this.dino;

        // Body
        ctx.fillStyle = '#00F3FF';
        ctx.fillRect(d.x, d.y, d.width, d.height);

        // Eye
        ctx.fillStyle = '#000';
        ctx.fillRect(d.x + 12, d.y + 5, 5, 5);

        // Legs (simple)
        ctx.fillStyle = '#00F3FF';
        const legOffset = (this.score % 10 < 5) ? 0 : 3;
        ctx.fillRect(d.x + 3, d.y + d.height, 5, 8 + legOffset);
        ctx.fillRect(d.x + 12, d.y + d.height, 5, 8 - legOffset);
    }

    spawnObstacle() {
        const types = [
            { width: 15, height: 25 },  // Small cactus
            { width: 20, height: 35 },  // Tall cactus
            { width: 30, height: 20 }   // Wide cactus
        ];
        const type = types[Math.floor(Math.random() * types.length)];

        this.obstacles.push({
            x: this.canvas.width,
            y: 130 - type.height,
            width: type.width,
            height: type.height
        });
    }

    updateObstacles() {
        this.obstacles = this.obstacles.filter(obs => {
            obs.x -= this.gameSpeed;
            return obs.x + obs.width > 0;
        });
    }

    drawObstacles() {
        const ctx = this.ctx;
        ctx.fillStyle = '#FF4757';

        this.obstacles.forEach(obs => {
            ctx.fillRect(obs.x, obs.y, obs.width, obs.height);
            // Cactus details
            ctx.fillStyle = '#d63447';
            ctx.fillRect(obs.x + 2, obs.y + 2, obs.width - 4, 3);
            ctx.fillStyle = '#FF4757';
        });
    }

    checkCollision() {
        const d = this.dino;
        return this.obstacles.some(obs => {
            return d.x < obs.x + obs.width &&
                d.x + d.width > obs.x &&
                d.y < obs.y + obs.height &&
                d.y + d.height > obs.y;
        });
    }

    gameOver() {
        this.isGameOver = true;
        cancelAnimationFrame(this.gameLoop);

        const ctx = this.ctx;

        // Flash effect
        ctx.fillStyle = 'rgba(255, 71, 87, 0.3)';
        ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

        // Game over text
        ctx.fillStyle = '#FF4757';
        ctx.font = '16px VT323';
        ctx.textAlign = 'center';
        ctx.fillText('GAME OVER', this.canvas.width / 2, 60);

        ctx.fillStyle = '#fff';
        ctx.font = '12px VT323';
        ctx.fillText(`Score: ${this.score}`, this.canvas.width / 2, 80);
        ctx.fillText('Say "restart" or "quit"', this.canvas.width / 2, 100);

        window.terminal.log(`GAME OVER! Score: ${this.score}`, 'error');
        window.app.speak(`Game over! You scored ${this.score} points.`);
    }
}
