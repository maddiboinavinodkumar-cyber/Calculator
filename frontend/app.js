// --- FRONTEND APP CONTROLLER ---

document.addEventListener('DOMContentLoaded', () => {
    // Initialize CDNs and elements
    lucide.createIcons();
    initThree();
    initCardParallax();
    initCalculator();
    initVoice();
    initDrawersAndModals();
});

// ==========================================
// 1. THREE.JS 3D PARTICLE STARFIELD
// ==========================================
let scene, camera, renderer, starGeo, stars;
let mouseX = 0, mouseY = 0;

function initThree() {
    const canvas = document.getElementById('bg-canvas');
    scene = new THREE.Scene();
    
    camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 1, 1000);
    camera.position.z = 1;
    camera.rotation.x = Math.PI / 2;

    renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, alpha: true });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

    // Dynamic Star coordinates
    starGeo = new THREE.BufferGeometry();
    const starCount = 1000;
    const positions = new Float32Array(starCount * 3);
    const velocities = new Float32Array(starCount);

    for (let i = 0; i < starCount; i++) {
        positions[i * 3] = (Math.random() - 0.5) * 600;     // x
        positions[i * 3 + 1] = (Math.random() - 0.5) * 600; // y
        positions[i * 3 + 2] = (Math.random() - 0.5) * 600; // z
        velocities[i] = 0.05 + Math.random() * 0.1;
    }

    starGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));

    // Generate circle glowing particle texture on-the-fly to avoid assets loader issues
    const starCanvas = document.createElement('canvas');
    starCanvas.width = 16;
    starCanvas.height = 16;
    const ctx = starCanvas.getContext('2d');
    const grad = ctx.createRadialGradient(8, 8, 0, 8, 8, 8);
    grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
    grad.addColorStop(0.3, 'rgba(0, 229, 255, 0.8)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 16, 16);
    
    const starTexture = new THREE.CanvasTexture(starCanvas);

    const starMaterial = new THREE.PointsMaterial({
        color: 0xffffff,
        size: 2.0,
        map: starTexture,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false
    });

    stars = new THREE.Points(starGeo, starMaterial);
    scene.add(stars);

    // Mouse movement binding
    window.addEventListener('mousemove', (e) => {
        mouseX = (e.clientX - window.innerWidth / 2) / 100;
        mouseY = (e.clientY - window.innerHeight / 2) / 100;
    });

    // Resize viewport binding
    window.addEventListener('resize', () => {
        camera.aspect = window.innerWidth / window.innerHeight;
        camera.updateProjectionMatrix();
        renderer.setSize(window.innerWidth, window.innerHeight);
    });

    animateThree();
}

function animateThree() {
    requestAnimationFrame(animateThree);

    // Starfield rotation
    stars.rotation.y += 0.0004;
    stars.rotation.x += 0.0001;

    // Shift camera space coordinates slightly with mouse easing
    camera.position.x += (mouseX * 0.04 - camera.position.x) * 0.05;
    camera.position.y += (-mouseY * 0.04 - camera.position.y) * 0.05;
    camera.lookAt(scene.position);

    // Floating drift
    const positions = starGeo.attributes.position.array;
    for (let i = 0; i < positions.length; i += 3) {
        positions[i + 1] -= 0.08; // drift speed
        if (positions[i + 1] < -300) {
            positions[i + 1] = 300;
        }
    }
    starGeo.attributes.position.needsUpdate = true;

    renderer.render(scene, camera);
}

// ==========================================
// 2. GSAP INTERACTIVE 3D CARD TILT
// ==========================================
function initCardParallax() {
    const cardWrapper = document.getElementById('calculator-card-wrapper');
    const card = document.getElementById('calculator-card');
    const cardGlow = document.getElementById('card-glow');

    // Float by default
    cardWrapper.classList.add('floating');

    cardWrapper.addEventListener('mousemove', (e) => {
        cardWrapper.classList.remove('floating');

        const rect = card.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;

        const centerX = rect.width / 2;
        const centerY = rect.height / 2;

        // Rotation angles
        const rotateX = -(y - centerY) / (rect.height / 2) * 10;
        const rotateY = (x - centerX) / (rect.width / 2) * 10;

        gsap.to(cardWrapper, {
            rotationX: rotateX,
            rotationY: rotateY,
            transformPerspective: 1000,
            ease: "power2.out",
            duration: 0.4
        });

        // Reflection shift
        const pctX = (x / rect.width) * 100;
        const pctY = (y / rect.height) * 100;
        gsap.to(cardGlow, {
            background: `radial-gradient(circle at ${pctX}% ${pctY}%, rgba(0, 229, 255, 0.45) 0%, rgba(123, 97, 255, 0.25) 50%, transparent 100%)`,
            opacity: 0.6,
            duration: 0.2
        });
    });

    cardWrapper.addEventListener('mouseleave', () => {
        cardWrapper.classList.add('floating');

        gsap.to(cardWrapper, {
            rotationX: 0,
            rotationY: 0,
            ease: "power3.out",
            duration: 0.8
        });

        gsap.to(cardGlow, {
            background: 'linear-gradient(to right, #00E5FF, #7B61FF)',
            opacity: 0.2,
            duration: 0.8
        });
    });
}

// ==========================================
// 3. CORE CALCULATOR LOGIC
// ==========================================
let currentExpr = '';
let lastResult = '';
let angleMode = 'rad'; // 'rad' or 'deg'
let memoryValue = 0;

const displayMain = document.getElementById('display-main');
const displayExpr = document.getElementById('display-expr');

function initCalculator() {
    // 3D Press effect & input capture
    const buttons = document.querySelectorAll('.calc-btn');
    buttons.forEach(btn => {
        btn.addEventListener('click', (e) => {
            const val = btn.getAttribute('data-val');
            
            // Generate ripple animation
            createButtonRipple(btn, e);

            if (val === 'deg-rad-switch') {
                toggleAngleMode();
            } else {
                handleCalculatorInput(val);
            }
        });
    });

    // Keyboard bindings
    window.addEventListener('keydown', (e) => {
        // Stop calculations when searching history
        if (document.activeElement === document.getElementById('history-search')) return;

        const key = e.key;
        let btnVal = null;

        if (key >= '0' && key <= '9') btnVal = key;
        else if (key === '.') btnVal = '.';
        else if (key === '+') btnVal = '+';
        else if (key === '-') btnVal = '-';
        else if (key === '*') btnVal = '×';
        else if (key === '/') btnVal = '÷';
        else if (key === '(') btnVal = '(';
        else if (key === ')') btnVal = ')';
        else if (key === '^') btnVal = '^';
        else if (key === '%') btnVal = '%';
        else if (key === 'Enter') btnVal = '=';
        else if (key === 'Backspace') btnVal = 'C';
        else if (key === 'Escape') btnVal = 'AC';
        else if (key.toLowerCase() === 'p') btnVal = 'pi';
        else if (key.toLowerCase() === 'e') btnVal = 'e';

        if (btnVal) {
            e.preventDefault();
            // Highlight button
            const selector = `.calc-btn[data-val="${btnVal}"], .calc-btn[data-val="${key}"]`;
            const btnEl = document.querySelector(selector);
            if (btnEl) {
                btnEl.classList.add('pressed');
                setTimeout(() => btnEl.classList.remove('pressed'), 120);
            }
            handleCalculatorInput(btnVal);
        }
    });

    // Angle Mode Indicator click handler
    document.getElementById('angle-mode-btn').addEventListener('click', toggleAngleMode);

    // Memory operations
    const memButtons = document.querySelectorAll('.mem-btn');
    memButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            const action = btn.innerText;
            handleMemory(action);
        });
    });
}

function handleCalculatorInput(val) {
    if (!val) return;

    if (val === 'AC') {
        currentExpr = '';
        lastResult = '';
        displayExpr.innerText = '';
        updateMainDisplay('0');
    } else if (val === 'C') {
        if (currentExpr.length > 0) {
            currentExpr = currentExpr.slice(0, -1);
            updateMainDisplay(currentExpr || '0');
        }
    } else if (val === '=') {
        evaluateExpression();
    } else {
        // If there was a previous error display, clean it
        if (displayMain.innerText === 'Error') {
            currentExpr = '';
        }
        // Handle trig function names automatically appending parenthesis
        currentExpr += val;
        updateMainDisplay(currentExpr);
    }
}

function updateMainDisplay(text) {
    displayMain.innerText = text;
    const len = text.length;
    
    // Auto-resize font length limits
    displayMain.className = "text-brand-primary font-bold tracking-normal break-all max-w-full origin-right transition-all";
    if (len <= 11) {
        displayMain.classList.add("text-3xl");
    } else if (len <= 15) {
        displayMain.classList.add("text-2xl");
    } else if (len <= 20) {
        displayMain.classList.add("text-xl");
    } else {
        displayMain.classList.add("text-lg");
    }
}

async function evaluateExpression() {
    if (!currentExpr) return;

    displayExpr.innerText = currentExpr + " =";
    updateMainDisplay("Calculating...");

    try {
        const response = await fetch('/calculate', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ expression: currentExpr, mode: angleMode })
        });
        const data = await response.json();
        
        if (response.ok) {
            const resVal = data.result;
            updateMainDisplay(resVal);
            
            // Text to speech vocalization
            speakText("equals " + resVal);

            lastResult = resVal;
            currentExpr = resVal;

            // Reload panels if active
            const historyDrawer = document.getElementById('history-drawer');
            const statsDrawer = document.getElementById('stats-drawer');
            
            if (!historyDrawer.classList.contains('translate-x-full')) {
                loadHistory(document.getElementById('history-search').value);
            }
            if (!statsDrawer.classList.contains('-translate-x-full')) {
                loadStats();
            }
        } else {
            const errMsg = data.error || "Syntax Error";
            updateMainDisplay("Error");
            displayExpr.innerText = errMsg;
            speakText(errMsg);
        }
    } catch (err) {
        updateMainDisplay("Error");
        displayExpr.innerText = "Server Unreachable";
        speakText("Connection error");
    }
}

function toggleAngleMode() {
    angleMode = angleMode === 'rad' ? 'deg' : 'rad';
    const badge = document.getElementById('angle-mode-btn');
    badge.innerText = angleMode.toUpperCase();
    
    // Subtle bounce animation on mode toggle
    gsap.fromTo(badge, { scale: 0.8 }, { scale: 1, duration: 0.2 });
}

function handleMemory(action) {
    const val = parseFloat(displayMain.innerText) || 0;

    switch (action) {
        case 'MC':
            memoryValue = 0;
            speakText("Memory Cleared");
            break;
        case 'MR':
            currentExpr = memoryValue.toString();
            updateMainDisplay(currentExpr);
            speakText("Memory Recalled: " + memoryValue);
            break;
        case 'M+':
            memoryValue += val;
            speakText("Added to Memory");
            break;
        case 'M-':
            memoryValue -= val;
            speakText("Subtracted from Memory");
            break;
        case 'MS':
            memoryValue = val;
            speakText("Stored in Memory");
            break;
    }
}

// 3D Ripple click handler
function createButtonRipple(btn, e) {
    const circle = document.createElement('span');
    const size = Math.max(btn.clientWidth, btn.clientHeight);
    const rect = btn.getBoundingClientRect();
    
    circle.style.width = circle.style.height = `${size}px`;
    circle.style.left = `${e.clientX - rect.left - size/2}px`;
    circle.style.top = `${e.clientY - rect.top - size/2}px`;
    circle.classList.add('ripple');
    
    const existing = btn.querySelector('.ripple');
    if (existing) {
        existing.remove();
    }
    
    btn.appendChild(circle);
}

// ==========================================
// 4. VOICE SPEECH API INTEGRATION
// ==========================================
let recognition;
let voiceEnabled = false;
let voiceSynthEnabled = true;

function initVoice() {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    const voiceBtn = document.getElementById('voice-btn');
    const voiceIndicator = document.getElementById('voice-indicator');

    if (!SpeechRecognition) {
        voiceBtn.style.display = 'none';
        return;
    }

    recognition = new SpeechRecognition();
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.lang = 'en-US';

    recognition.onstart = () => {
        voiceEnabled = true;
        voiceIndicator.classList.remove('hidden');
        gsap.to('#voice-overlay', { y: 0, opacity: 1, duration: 0.3 });
        document.getElementById('voice-text').innerText = "Listening for formula...";
    };

    recognition.onresult = (event) => {
        const text = event.results[0][0].transcript;
        processVoiceExpression(text);
    };

    recognition.onerror = (e) => {
        console.error(e);
        stopVoiceListening();
    };

    recognition.onend = () => {
        stopVoiceListening();
    };

    voiceBtn.addEventListener('click', () => {
        if (voiceEnabled) {
            recognition.stop();
        } else {
            recognition.start();
        }
    });
}

function stopVoiceListening() {
    voiceEnabled = false;
    document.getElementById('voice-indicator').classList.add('hidden');
    gsap.to('#voice-overlay', { y: 100, opacity: 0, duration: 0.3 });
}

function speakText(text) {
    if (!voiceSynthEnabled) return;
    const synth = window.speechSynthesis;
    if (!synth) return;

    synth.cancel();
    // Replace math characters with readable strings
    const readable = text
        .replace(/\+/g, ' plus ')
        .replace(/-/g, ' minus ')
        .replace(/\*/g, ' times ')
        .replace(/\//g, ' divided by ')
        .replace(/pi/g, ' pi ')
        .replace(/e/g, ' e ');
        
    const utterance = new SpeechSynthesisUtterance(readable);
    utterance.rate = 1.0;
    synth.speak(utterance);
}

function processVoiceExpression(phrase) {
    let clean = phrase.toLowerCase().trim();
    console.log("Voice Command: ", clean);

    // Map spoken phrases to formulas
    clean = clean
        .replace(/plus/g, '+')
        .replace(/minus/g, '-')
        .replace(/times/g, '*')
        .replace(/multiplied by/g, '*')
        .replace(/multiplied/g, '*')
        .replace(/divided by/g, '/')
        .replace(/divided/g, '/')
        .replace(/point/g, '.')
        .replace(/decimal/g, '.')
        .replace(/open parenthesis/g, '(')
        .replace(/close parenthesis/g, ')')
        .replace(/sine/g, 'sin(')
        .replace(/cosine/g, 'cos(')
        .replace(/tangent/g, 'tan(')
        .replace(/square root/g, 'sqrt(')
        .replace(/cube root/g, 'cbrt(')
        .replace(/factorial/g, 'fact(')
        .replace(/absolute value/g, 'abs(')
        .replace(/absolute/g, 'abs(')
        .replace(/modulus/g, '%')
        .replace(/modulo/g, '%')
        .replace(/power/g, '^')
        .replace(/constant pi/g, 'pi')
        .replace(/constant e/g, 'e')
        .replace(/percent/g, '%');

    let shouldEvaluate = false;
    if (clean.includes('equals') || clean.includes('calculate') || clean.includes('equal')) {
        shouldEvaluate = true;
        clean = clean.replace(/equals/g, '').replace(/calculate/g, '').replace(/equal/g, '');
    }

    // Filter characters
    clean = clean.replace(/[^0-9+\-*/%^()a-z.πe]/g, '').trim();

    if (clean) {
        currentExpr += clean;
        updateMainDisplay(currentExpr);
        if (shouldEvaluate) {
            evaluateExpression();
        }
    } else {
        speakText("Sorry, I could not parse that mathematical instruction.");
    }
}

// ==========================================
// 5. DRAWERS & MODALS ROUTINES
// ==========================================
function initDrawersAndModals() {
    const historyDrawer = document.getElementById('history-drawer');
    const statsDrawer = document.getElementById('stats-drawer');
    
    // History panel toggles
    document.getElementById('history-panel-btn').addEventListener('click', () => {
        historyDrawer.classList.toggle('translate-x-full');
        // Close other drawer
        statsDrawer.classList.add('-translate-x-full');
        if (!historyDrawer.classList.contains('translate-x-full')) {
            loadHistory();
        }
    });

    document.getElementById('close-history-btn').addEventListener('click', () => {
        historyDrawer.classList.add('translate-x-full');
    });

    // Stats panel toggles
    document.getElementById('stats-panel-btn').addEventListener('click', () => {
        statsDrawer.classList.toggle('-translate-x-full');
        historyDrawer.classList.add('translate-x-full');
        if (!statsDrawer.classList.contains('-translate-x-full')) {
            loadStats();
        }
    });

    document.getElementById('close-stats-btn').addEventListener('click', () => {
        statsDrawer.classList.add('-translate-x-full');
    });

    // Settings dialog toggles
    const settingsDialog = document.getElementById('settings-dialog');
    document.getElementById('settings-btn').addEventListener('click', () => {
        settingsDialog.classList.remove('opacity-0', 'pointer-events-none');
    });

    document.getElementById('close-settings-btn-modal').addEventListener('click', () => {
        settingsDialog.classList.add('opacity-0', 'pointer-events-none');
    });

    // About dialog
    const aboutDialog = document.getElementById('about-dialog');
    document.getElementById('about-btn').addEventListener('click', () => {
        settingsDialog.classList.add('opacity-0', 'pointer-events-none');
        aboutDialog.classList.remove('opacity-0', 'pointer-events-none');
    });

    document.getElementById('close-about-btn').addEventListener('click', () => {
        aboutDialog.classList.add('opacity-0', 'pointer-events-none');
    });

    // Close on dialog clicking outside container
    window.addEventListener('click', (e) => {
        if (e.target === settingsDialog) settingsDialog.classList.add('opacity-0', 'pointer-events-none');
        if (e.target === aboutDialog) aboutDialog.classList.add('opacity-0', 'pointer-events-none');
    });

    // Toggle Settings Presets
    initSettingsToggles();
    
    // Tab switching (Basic / Scientific)
    initTabNavigation();

    // Export binds
    initExportActions();
}

function initSettingsToggles() {
    // Theme Switcher
    const themeToggle = document.getElementById('theme-toggle');
    const themeToggleDot = document.getElementById('theme-toggle-dot');
    themeToggle.addEventListener('click', () => {
        document.body.classList.toggle('light-mode');
        const isLight = document.body.classList.contains('light-mode');
        themeToggleDot.style.transform = isLight ? 'translateX(1.25rem)' : 'translateX(0)';
        themeToggle.classList.toggle('bg-brand-primary', isLight);
        themeToggle.classList.toggle('bg-white/10', !isLight);
    });

    // Voice Feedback Switcher
    const synthToggle = document.getElementById('voice-synth-toggle');
    const synthToggleDot = document.getElementById('voice-synth-dot');
    synthToggle.addEventListener('click', () => {
        voiceSynthEnabled = !voiceSynthEnabled;
        synthToggleDot.style.transform = voiceSynthEnabled ? 'translateX(1.25rem)' : 'translateX(0)';
        synthToggle.classList.toggle('bg-brand-primary', voiceSynthEnabled);
        synthToggle.classList.toggle('bg-white/10', !voiceSynthEnabled);
    });

    // High Contrast Switcher
    const contrastToggle = document.getElementById('contrast-toggle');
    const contrastToggleDot = document.getElementById('contrast-toggle-dot');
    contrastToggle.addEventListener('click', () => {
        document.body.classList.toggle('high-contrast');
        const isContrast = document.body.classList.contains('high-contrast');
        contrastToggleDot.style.transform = isContrast ? 'translateX(1.25rem)' : 'translateX(0)';
        contrastToggle.classList.toggle('bg-brand-primary', isContrast);
        contrastToggle.classList.toggle('bg-white/10', !isContrast);
    });
}

function initTabNavigation() {
    const tabBasic = document.getElementById('tab-basic-btn');
    const tabSci = document.getElementById('tab-sci-btn');
    const panelBasic = document.getElementById('panel-basic');
    const panelSci = document.getElementById('panel-sci');

    tabBasic.addEventListener('click', () => {
        tabBasic.className = "flex-1 pb-2 border-b-2 border-brand-primary text-white tracking-wider uppercase";
        tabSci.className = "flex-1 pb-2 border-b-2 border-transparent hover:text-white text-white/50 tracking-wider uppercase";
        
        // GSAP animate panel slide
        gsap.to(panelBasic, { x: 0, opacity: 1, pointerEvents: 'auto', duration: 0.3 });
        gsap.to(panelSci, { x: '100%', opacity: 0, pointerEvents: 'none', duration: 0.3 });
    });

    tabSci.addEventListener('click', () => {
        tabSci.className = "flex-1 pb-2 border-b-2 border-brand-primary text-white tracking-wider uppercase";
        tabBasic.className = "flex-1 pb-2 border-b-2 border-transparent hover:text-white text-white/50 tracking-wider uppercase";
        
        // GSAP animate panel slide
        gsap.to(panelBasic, { x: '-100%', opacity: 0, pointerEvents: 'none', duration: 0.3 });
        gsap.to(panelSci, { x: 0, opacity: 1, pointerEvents: 'auto', duration: 0.3 });
    });
}

// ==========================================
// 6. DB AND SEARCH INTEGRATION (GLOBAL SCOPE)
// ==========================================

async function loadHistory(query = '') {
    const historyList = document.getElementById('history-list');
    let url = '/history';
    if (query) url += '?q=' + encodeURIComponent(query);
    
    try {
        const res = await fetch(url);
        const history = await res.json();
        
        if (!history || history.length === 0) {
            historyList.innerHTML = `<div class="text-center text-white/40 py-8 text-sm">No calculations recorded.</div>`;
            return;
        }

        historyList.innerHTML = history.map(item => {
            const date = new Date(item.created_at);
            const timeStr = date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
            const dateStr = date.toLocaleDateString([], { month: 'short', day: 'numeric' });
            
            return `
                <div class="relative group bg-white/5 border border-white/5 p-3 rounded-2xl flex flex-col gap-1 hover:border-brand-primary/20 transition-all duration-300">
                    <div class="flex items-center justify-between text-[10px] text-white/30">
                        <span>${dateStr} at ${timeStr}</span>
                        <div class="flex items-center gap-1.5 opacity-0 group-hover:opacity-100 transition-opacity">
                            <button onclick="toggleHistoryFavorite(${item.id})" class="p-1 rounded hover:bg-white/10 hover:text-pink-400 ${item.is_favorite ? 'text-pink-500 opacity-100' : ''}" title="Favorite">
                                <i data-lucide="heart" class="w-3 h-3 ${item.is_favorite ? 'fill-pink-500 text-pink-500' : ''}"></i>
                            </button>
                            <button onclick="toggleHistoryPin(${item.id})" class="p-1 rounded hover:bg-white/10 hover:text-yellow-400 ${item.is_pinned ? 'text-yellow-500 opacity-100' : ''}" title="Pin">
                                <i data-lucide="pin" class="w-3 h-3 ${item.is_pinned ? 'fill-yellow-500 text-yellow-500' : ''}"></i>
                            </button>
                            <button onclick="deleteHistoryItem(${item.id})" class="p-1 rounded hover:bg-white/10 text-red-400 hover:text-red-500" title="Delete">
                                <i data-lucide="trash" class="w-3 h-3"></i>
                            </button>
                        </div>
                    </div>
                    
                    <div class="text-white/60 text-xs truncate cursor-pointer font-digital" onclick="useHistoryExpression('${item.expression}')">
                        ${item.expression}
                    </div>
                    
                    <div class="flex items-center justify-between">
                        <div class="text-brand-primary font-bold text-sm font-digital cursor-pointer truncate pr-4" onclick="useHistoryExpression('${item.result}')">
                            = ${item.result}
                        </div>
                        <div class="flex gap-1">
                            <button onclick="copyToClipboard('${item.result}')" class="p-1 rounded hover:bg-white/10 text-white/40 hover:text-brand-primary transition-all" title="Copy Result">
                                <i data-lucide="copy" class="w-3.5 h-3.5"></i>
                            </button>
                            <button onclick="shareResult('${item.expression}', '${item.result}')" class="p-1 rounded hover:bg-white/10 text-white/40 hover:text-brand-secondary transition-all" title="Share">
                                <i data-lucide="share-2" class="w-3.5 h-3.5"></i>
                            </button>
                        </div>
                    </div>
                </div>
            `;
        }).join('');
        
        lucide.createIcons();
    } catch (err) {
        console.error("Failed to load history", err);
    }
}

// Global actions exposed to onclick attributes
window.useHistoryExpression = (expr) => {
    currentExpr = expr;
    updateMainDisplay(currentExpr);
};

window.copyToClipboard = (text) => {
    navigator.clipboard.writeText(text).then(() => {
        speakText("Copied result " + text);
        const orig = displayMain.innerText;
        updateMainDisplay("Copied!");
        setTimeout(() => updateMainDisplay(orig), 800);
    });
};

window.shareResult = (expr, res) => {
    const text = `3D Smart Calculator: ${expr} = ${res}`;
    if (navigator.share) {
        navigator.share({
            title: 'Calculator Result',
            text: text,
            url: window.location.href
        }).catch(console.error);
    } else {
        navigator.clipboard.writeText(text).then(() => {
            speakText("Copied sharing text");
            const orig = displayMain.innerText;
            updateMainDisplay("Link Copied!");
            setTimeout(() => updateMainDisplay(orig), 800);
        });
    }
};

window.toggleHistoryFavorite = async (id) => {
    try {
        const res = await fetch(`/history/${id}/favorite`, { method: 'POST' });
        if (res.ok) loadHistory(document.getElementById('history-search').value);
    } catch (err) { console.error(err); }
};

window.toggleHistoryPin = async (id) => {
    try {
        const res = await fetch(`/history/${id}/pin`, { method: 'POST' });
        if (res.ok) loadHistory(document.getElementById('history-search').value);
    } catch (err) { console.error(err); }
};

window.deleteHistoryItem = async (id) => {
    try {
        const res = await fetch(`/history/${id}`, { method: 'DELETE' });
        if (res.ok) {
            loadHistory(document.getElementById('history-search').value);
            // Refresh stats if drawer open
            if (!document.getElementById('stats-drawer').classList.contains('-translate-x-full')) {
                loadStats();
            }
        }
    } catch (err) { console.error(err); }
};

// Bind history search input keyup
let searchDebounce;
document.getElementById('history-search').addEventListener('keyup', (e) => {
    clearTimeout(searchDebounce);
    searchDebounce = setTimeout(() => {
        loadHistory(e.target.value);
    }, 250);
});

// Clear all history bind
document.getElementById('clear-all-history-btn').addEventListener('click', async () => {
    if (confirm("Clear all calculation records permanently? This cannot be undone.")) {
        try {
            const res = await fetch('/history', { method: 'DELETE' });
            if (res.ok) {
                loadHistory();
                if (!document.getElementById('stats-drawer').classList.contains('-translate-x-full')) {
                    loadStats();
                }
            }
        } catch (err) { console.error(err); }
    }
});

// ==========================================
// 7. ANALYTICS & AREA GRAPH RENDERING
// ==========================================
async function loadStats() {
    try {
        const res = await fetch('/history/stats');
        const stats = await res.json();

        document.getElementById('stat-total').innerText = stats.total_calculations;
        document.getElementById('stat-favs').innerText = stats.favorite_calculations;
        document.getElementById('stat-pinned').innerText = stats.pinned_calculations;
        document.getElementById('stat-fav-op').innerText = stats.most_used_operator || 'None';
        document.getElementById('stat-fav-op-count').innerText = `(${stats.most_used_operator_count || 0} runs)`;

        renderOperatorBars(stats.operator_distribution || {});
        renderSVGUsageChart(stats.daily_report || []);
    } catch (err) {
        console.error(err);
    }
}

function renderOperatorBars(distribution) {
    const listEl = document.getElementById('operator-list');
    const entries = Object.entries(distribution);

    if (entries.length === 0) {
        listEl.innerHTML = `<div class="text-xs text-white/40 text-center py-4">No operations logged.</div>`;
        return;
    }

    // Sort descending
    entries.sort((a, b) => b[1] - a[1]);
    const maxVal = entries[0][1];

    listEl.innerHTML = entries.slice(0, 5).map(([op, val]) => {
        const pct = maxVal > 0 ? (val / maxVal) * 100 : 0;
        return `
            <div class="space-y-1">
                <div class="flex items-center justify-between text-[11px]">
                    <span class="font-mono text-white/80 font-semibold">${op}</span>
                    <span class="text-white/40">${val} runs</span>
                </div>
                <div class="w-full h-1.5 bg-white/5 rounded-full overflow-hidden">
                    <div class="h-full bg-gradient-to-r from-brand-secondary to-brand-primary rounded-full" style="width: ${pct}%"></div>
                </div>
            </div>
        `;
    }).join('');
}

function renderSVGUsageChart(report) {
    const svg = document.getElementById('usage-svg');
    const dotsGroup = document.getElementById('chart-dots');
    const labelsGroup = document.getElementById('chart-labels');

    dotsGroup.innerHTML = '';
    labelsGroup.innerHTML = '';

    if (!report || report.length === 0) return;

    const counts = report.map(r => r.count);
    const maxCount = Math.max(...counts, 4); // minimum ceiling for display scaling

    const width = 300;
    const height = 100;
    const padding = 15;

    const points = [];
    const step = (width - padding * 2) / (report.length - 1);

    for (let i = 0; i < report.length; i++) {
        const x = padding + i * step;
        const y = height - padding - (report[i].count / maxCount) * (height - padding * 2);
        points.push({ x, y, label: report[i].label, count: report[i].count, date: report[i].date });
    }

    // SVG Line string
    let lineStr = `M ${points[0].x} ${points[0].y}`;
    for (let i = 1; i < points.length; i++) {
        lineStr += ` L ${points[i].x} ${points[i].y}`;
    }
    document.getElementById('chart-line').setAttribute('d', lineStr);

    // SVG Gradient Fill string
    let fillStr = `${lineStr} L ${points[points.length - 1].x} ${height - padding} L ${points[0].x} ${height - padding} Z`;
    document.getElementById('chart-area').setAttribute('d', fillStr);

    const tooltip = document.getElementById('chart-tooltip');

    points.forEach((p, idx) => {
        // Label node
        const txt = document.createElementNS("http://www.w3.org/2000/svg", "text");
        txt.setAttribute("x", p.x);
        txt.setAttribute("y", height);
        txt.setAttribute("text-anchor", "middle");
        txt.textContent = p.label;
        labelsGroup.appendChild(txt);

        // Dot node
        const circle = document.createElementNS("http://www.w3.org/2000/svg", "circle");
        circle.setAttribute("cx", p.x);
        circle.setAttribute("cy", p.y);
        circle.setAttribute("r", 4.5);
        circle.setAttribute("fill", "#00E5FF");
        circle.setAttribute("stroke", "#050816");
        circle.setAttribute("stroke-width", 1.5);
        circle.setAttribute("class", "cursor-pointer hover:r-[6] transition-all");

        // Tooltip logic
        circle.addEventListener('mouseenter', (e) => {
            const svgRect = svg.getBoundingClientRect();
            const dotRect = e.target.getBoundingClientRect();
            
            tooltip.style.left = `${dotRect.left - svgRect.left - 10}px`;
            tooltip.style.top = `${dotRect.top - svgRect.top - 35}px`;
            tooltip.innerHTML = `<strong>${p.count}</strong> calc on ${p.label}`;
            tooltip.classList.remove('hidden');
            
            // GSAP zoom dot
            gsap.to(circle, { attr: { r: 6 }, duration: 0.1 });
        });

        circle.addEventListener('mouseleave', () => {
            tooltip.classList.add('hidden');
            gsap.to(circle, { attr: { r: 4.5 }, duration: 0.1 });
        });

        dotsGroup.appendChild(circle);
    });
}

// ==========================================
// 8. EXPORTS FUNCTIONALITY
// ==========================================
function initExportActions() {
    // PDF Export
    document.getElementById('export-pdf-btn').addEventListener('click', async () => {
        try {
            const res = await fetch('/history');
            const data = await res.json();
            
            if (data.length === 0) {
                alert("History is empty. Nothing to export.");
                return;
            }

            const { jsPDF } = window.jspdf;
            const doc = new jsPDF();

            // Header Banner
            doc.setFillColor(5, 8, 22);
            doc.rect(0, 0, 210, 42, 'F');
            doc.setTextColor(0, 229, 255);
            doc.setFont("Helvetica", "bold");
            doc.setFontSize(22);
            doc.text("3D SMART CALCULATOR", 20, 25);
            doc.setTextColor(255, 255, 255);
            doc.setFontSize(10);
            doc.text("CALCULATION HISTORY REPORT", 140, 25);

            // Report info
            doc.setTextColor(100, 100, 100);
            doc.setFontSize(8);
            doc.text(`Generated on ${new Date().toLocaleString()}`, 20, 49);

            // Main items
            doc.setTextColor(50, 50, 50);
            doc.setFontSize(10);
            let y = 60;

            data.forEach((item, idx) => {
                if (y > 270) {
                    doc.addPage();
                    y = 20;
                }
                
                doc.setFont("Helvetica", "bold");
                doc.text(`Calculation #${idx + 1} - [${item.created_at}]`, 20, y);
                
                doc.setFont("Helvetica", "normal");
                doc.text(`Expression:  ${item.expression}`, 25, y + 6);
                
                doc.setTextColor(0, 150, 200);
                doc.text(`Result:          = ${item.result}`, 25, y + 12);
                doc.setTextColor(50, 50, 50);
                
                doc.setDrawColor(220, 220, 220);
                doc.line(20, y + 17, 190, y + 17);
                y += 26;
            });

            doc.save(`calculator_history_${new Date().toISOString().slice(0,10)}.pdf`);
            speakText("Downloaded history as PDF");
        } catch (err) {
            console.error(err);
            alert("Failed to export PDF");
        }
    });

    // CSV Export
    document.getElementById('export-csv-btn').addEventListener('click', async () => {
        try {
            const res = await fetch('/history');
            const data = await res.json();
            
            if (data.length === 0) {
                alert("History is empty. Nothing to export.");
                return;
            }

            const rows = ['ID,Expression,Result,Timestamp,Favorite,Pinned'];
            data.forEach(item => {
                rows.push(`${item.id},"${item.expression.replace(/"/g, '""')}","${item.result.replace(/"/g, '""')}",${item.created_at},${item.is_favorite ? 1 : 0},${item.is_pinned ? 1 : 0}`);
            });

            const blob = new Blob([rows.join('\n')], { type: 'text/csv;charset=utf-8;' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `calculator_history_${new Date().toISOString().slice(0,10)}.csv`;
            a.click();
            URL.revokeObjectURL(url);
            speakText("Downloaded history as CSV");
        } catch (err) {
            console.error(err);
        }
    });

    // JSON Export
    document.getElementById('export-json-btn').addEventListener('click', async () => {
        try {
            const res = await fetch('/history');
            const data = await res.json();
            
            if (data.length === 0) {
                alert("History is empty. Nothing to export.");
                return;
            }

            const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `calculator_history_${new Date().toISOString().slice(0,10)}.json`;
            a.click();
            URL.revokeObjectURL(url);
            speakText("Downloaded history as JSON");
        } catch (err) {
            console.error(err);
        }
    });
}
