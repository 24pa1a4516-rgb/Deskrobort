class TerminalManager {
    constructor() {
        this.container = document.getElementById('terminal-logs');
        this.log("System Initializing...", "info");
    }

    log(message, type = 'info') {
        const entry = document.createElement('div');
        entry.className = `log-entry ${type}`;

        const time = new Date().toLocaleTimeString('en-US', { hour12: false });
        entry.textContent = `[${time}] ${message}`;

        this.container.appendChild(entry);
        this.container.scrollTop = this.container.scrollHeight;
    }
}

class RobotController {
    constructor() {
        // We now control DOM eyes, not SVG eyes directly for color
        this.eyesContainer = document.getElementById('eyes-container');
        this.eyes = document.querySelectorAll('.eye');
        this.gameContainer = document.getElementById('face-game-container');
        this.mode = 'idle'; // idle, game, thinking
    }

    setMode(mode) {
        this.mode = mode;
        if (mode === 'game') {
            this.eyesContainer.style.display = 'none';
            this.gameContainer.style.display = 'flex';
        } else {
            this.eyesContainer.style.display = 'flex';
            this.gameContainer.style.display = 'none';
        }
    }

    triggerAnimation(type) {
        window.terminal.log(`Robot State: ${type.toUpperCase()}`, 'thought');

        if (type === 'happy') {
            this.setEyeColor('#0aff0a');
            this.bounce();
            setTimeout(() => this.resetState(), 3000);
        } else if (type === 'thinking') {
            this.setEyeColor('#FFC107');
            this.blinkFast();
            setTimeout(() => this.resetState(), 4000);
        } else if (type === 'cheeky') {
            this.setEyeColor('#FF4757');
            setTimeout(() => this.resetState(), 3000);
        }
    }

    setEyeColor(color) {
        this.eyes.forEach(eye => {
            eye.style.backgroundColor = color;
            eye.style.boxShadow = `0 0 15px ${color}`;
        });
    }

    bounce() {
        document.getElementById('robot-body').style.animation = 'breathe-body 0.5s ease-in-out infinite';
        setTimeout(() => {
            document.getElementById('robot-body').style.animation = 'breathe-body 6s ease-in-out infinite';
        }, 1500);
    }

    blinkFast() {
        this.eyes.forEach(eye => eye.style.animation = 'blink 0.5s infinite');
        setTimeout(() => {
            this.eyes.forEach(eye => eye.style.animation = '');
        }, 2000);
    }

    resetState() {
        this.setEyeColor('#00F3FF');
        this.eyes.forEach(eye => eye.style.animation = '');
    }
}

class BackendClient {
    async chat(message) {
        try {
            const res = await fetch('http://localhost:5000/chat', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ message })
            });
            const data = await res.json();
            return data.reply;
        } catch (e) {
            window.terminal.log("Backend Offline.", "error");
            return "I can't reach my brain server. Is it running?";
        }
    }
}

class VoiceManager {
    constructor(callback) {
        this.active = false;
        if ('webkitSpeechRecognition' in window) {
            this.recognition = new webkitSpeechRecognition();
            this.recognition.continuous = true;
            this.recognition.interimResults = false;

            this.recognition.onstart = () => {
                this.active = true;
                document.getElementById('voice-indicator').classList.add('active');
                window.terminal.log("Voice Input Active", "info");
            };

            this.recognition.onend = () => {
                this.active = false; // Auto-restart checks can go here
                document.getElementById('voice-indicator').classList.remove('active');
                if (this.shouldRestart) this.recognition.start();
            };

            this.recognition.onresult = (event) => {
                const transcript = event.results[event.results.length - 1][0].transcript;
                callback(transcript);
            };

            this.shouldRestart = true;
            this.recognition.start();
        } else {
            console.log("Web Speech API not supported");
        }
    }
}

class App {
    constructor() {
        window.terminal = new TerminalManager();
        window.robot = new RobotController();
        window.games = new GameSystem();
        window.backend = new BackendClient();

        // Voice Control
        this.voice = new VoiceManager((text) => this.handleInput(text));

        // Text Input Control
        this.setupTextInput();

        window.terminal.log("Core Systems Online.", "success");
    }

    setupTextInput() {
        const input = document.getElementById('text-input');
        const sendBtn = document.getElementById('send-btn');

        if (input && sendBtn) {
            // Send on Enter key
            input.addEventListener('keydown', (e) => {
                if (e.key === 'Enter' && input.value.trim()) {
                    this.handleInput(input.value.trim());
                    input.value = '';
                }
            });

            // Send on button click
            sendBtn.addEventListener('click', () => {
                if (input.value.trim()) {
                    this.handleInput(input.value.trim());
                    input.value = '';
                }
            });

            window.terminal.log("Text input enabled.", "info");
        }
    }

    async handleInput(text) {
        const lower = text.toLowerCase().trim();
        window.terminal.log(`Heard: "${lower}"`, 'info');

        // Game Controls Override
        if (window.games.activeGame) {
            window.games.handleVoiceCommand(lower);
            return;
        }

        // Commands - Game triggers
        if (lower.includes('play') || lower.includes('game') || lower.includes('dino') || lower.includes('trex') || lower.includes('dinosaur')) {
            window.games.startGame('TREX');
            this.speak("Starting T-Rex Runner. Say jump or press spacebar!");

            // Blur the input so spacebar works for jumping immediately
            const input = document.getElementById('text-input');
            if (input) {
                input.blur();
                input.value = ''; // Clear input to prevent any focus issues
            }

            // Force focus away from any input elements
            document.activeElement.blur();

            return;
        }

        window.robot.triggerAnimation('thinking');
        const reply = await window.backend.chat(text);
        this.speak(reply);
    }

    speak(text) {
        window.terminal.log(`Bot: ${text}`, 'success');
        // Speech Synthesis
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.rate = 1.1;
        utterance.pitch = 0.9;
        window.speechSynthesis.speak(utterance);
    }
}

document.addEventListener('DOMContentLoaded', () => {
    window.app = new App();
});