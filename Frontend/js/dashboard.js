// ===== CONFIGURATION =====
const CONFIG = {
    API_BASE_URL: 'http://localhost:8000',
    POLL_INTERVAL: 2000, // 2 seconds
    MAX_FEED_ITEMS: 50,
    MAX_CHART_POINTS: 60,
    MAX_IP_ENTRIES: 10,
    DEMO_MODE: false // Set to true for demo, false for real backend
};

// ===== STATE =====
const state = {
    isConnected: false,
    chartData: [],
    ipMap: new Map(),
    feedItems: [],
    stats: {
        totalPackets: 0,
        totalAnomalies: 0,
        startTime: Date.now()
    },
    chart: null
};

// ===== PARTICLE BACKGROUND =====
function initParticles() {
    const canvas = document.getElementById('particleCanvas');
    if (!canvas) return;
    
    const ctx = canvas.getContext('2d');
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    
    const particles = [];
    const particleCount = 50;
    
    class Particle {
        constructor() {
            this.reset();
        }
        
        reset() {
            this.x = Math.random() * canvas.width;
            this.y = Math.random() * canvas.height;
            this.vx = (Math.random() - 0.5) * 0.5;
            this.vy = (Math.random() - 0.5) * 0.5;
            this.size = Math.random() * 2 + 1;
            this.opacity = Math.random() * 0.5 + 0.2;
        }
        
        update() {
            this.x += this.vx;
            this.y += this.vy;
            
            if (this.x < 0 || this.x > canvas.width) this.vx *= -1;
            if (this.y < 0 || this.y > canvas.height) this.vy *= -1;
        }
        
        draw() {
            ctx.beginPath();
            ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
            ctx.fillStyle = `rgba(244, 213, 141, ${this.opacity})`;
            ctx.fill();
        }
    }
    
    for (let i = 0; i < particleCount; i++) {
        particles.push(new Particle());
    }
    
    function animate() {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        
        particles.forEach(particle => {
            particle.update();
            particle.draw();
        });
        
        // Draw connections
        particles.forEach((p1, i) => {
            particles.slice(i + 1).forEach(p2 => {
                const dx = p1.x - p2.x;
                const dy = p1.y - p2.y;
                const distance = Math.sqrt(dx * dx + dy * dy);
                
                if (distance < 150) {
                    ctx.beginPath();
                    ctx.moveTo(p1.x, p1.y);
                    ctx.lineTo(p2.x, p2.y);
                    ctx.strokeStyle = `rgba(244, 213, 141, ${0.15 * (1 - distance / 150)})`;
                    ctx.lineWidth = 1;
                    ctx.stroke();
                }
            });
        });
        
        requestAnimationFrame(animate);
    }
    
    animate();
    
    window.addEventListener('resize', () => {
        canvas.width = window.innerWidth;
        canvas.height = window.innerHeight;
    });
}

// ===== CHART SETUP =====
function initChart() {
    const canvas = document.getElementById('trendChart');
    const ctx = canvas.getContext('2d');
    
    state.chart = {
        canvas,
        ctx,
        data: [],
        maxPoints: CONFIG.MAX_CHART_POINTS,
        padding: { top: 20, right: 20, bottom: 40, left: 60 },
        scrollOffset: 0,
        
        draw() {
            const { width, height } = canvas;
            canvas.width = width;
            canvas.height = height;
            
            this.ctx.clearRect(0, 0, width, height);
            
            if (this.data.length === 0) {
                this.drawPlaceholder();
                return;
            }
            
            this.drawGrid();
            this.drawAxes();
            this.drawLine();
            this.drawPoints();
        },
        
        drawGrid() {
            const { width, height } = this.canvas;
            const { top, right, bottom, left } = this.padding;
            
            this.ctx.strokeStyle = 'rgba(244, 213, 141, 0.1)';
            this.ctx.lineWidth = 1;
            
            // Horizontal grid lines
            for (let i = 0; i <= 5; i++) {
                const y = top + (height - top - bottom) * (i / 5);
                this.ctx.beginPath();
                this.ctx.moveTo(left, y);
                this.ctx.lineTo(width - right, y);
                this.ctx.stroke();
            }
            
            // Vertical grid lines - fixed spacing for scrolling effect
            const gridSpacing = 60; // pixels between grid lines
            const visibleWidth = width - left - right;
            const numLines = Math.ceil(visibleWidth / gridSpacing);
            
            for (let i = 0; i <= numLines; i++) {
                const x = width - right - (i * gridSpacing) + (this.scrollOffset % gridSpacing);
                if (x >= left && x <= width - right) {
                    this.ctx.beginPath();
                    this.ctx.moveTo(x, top);
                    this.ctx.lineTo(x, height - bottom);
                    this.ctx.stroke();
                }
            }
        },
        
        drawAxes() {
            const { width, height } = this.canvas;
            const { top, right, bottom, left } = this.padding;
            
            this.ctx.strokeStyle = 'rgba(244, 213, 141, 0.3)';
            this.ctx.lineWidth = 2;
            
            // Y-axis
            this.ctx.beginPath();
            this.ctx.moveTo(left, top);
            this.ctx.lineTo(left, height - bottom);
            this.ctx.stroke();
            
            // X-axis
            this.ctx.beginPath();
            this.ctx.moveTo(left, height - bottom);
            this.ctx.lineTo(width - right, height - bottom);
            this.ctx.stroke();
            
            // Y-axis labels
            this.ctx.fillStyle = '#708d81';
            this.ctx.font = '11px JetBrains Mono';
            this.ctx.textAlign = 'right';
            
            const minScore = Math.min(...this.data.map(d => d.score));
            const maxScore = Math.max(...this.data.map(d => d.score));
            const range = maxScore - minScore || 1;
            
            for (let i = 0; i <= 5; i++) {
                const value = minScore + (range * (5 - i) / 5);
                const y = top + (height - top - bottom) * (i / 5);
                this.ctx.fillText(value.toFixed(2), left - 10, y + 4);
            }
            
            // X-axis labels - show most recent times on the right
            this.ctx.textAlign = 'center';
            this.ctx.fillStyle = '#708d81';
            
            if (this.data.length > 0) {
                // Show last 6 time labels
                const labelCount = Math.min(6, this.data.length);
                const step = Math.max(1, Math.floor(this.data.length / labelCount));
                
                for (let i = 0; i < labelCount; i++) {
                    const dataIndex = Math.max(0, this.data.length - 1 - (i * step));
                    const x = width - right - (i * ((width - left - right) / (labelCount - 1)));
                    
                    if (this.data[dataIndex]) {
                        const time = new Date(this.data[dataIndex].timestamp).toLocaleTimeString('en-US', { 
                            hour: '2-digit', 
                            minute: '2-digit',
                            second: '2-digit',
                            hour12: false
                        });
                        this.ctx.fillText(time, x, height - bottom + 20);
                    }
                }
            }
        },
        
        drawLine() {
            if (this.data.length < 2) return;
            
            const { width, height } = this.canvas;
            const { top, right, bottom, left } = this.padding;
            
            const minScore = Math.min(...this.data.map(d => d.score));
            const maxScore = Math.max(...this.data.map(d => d.score));
            const range = maxScore - minScore || 1;
            
            const visibleWidth = width - left - right;
            const pointSpacing = visibleWidth / (this.maxPoints - 1);
            
            // Create gradient
            const gradient = this.ctx.createLinearGradient(0, top, 0, height - bottom);
            gradient.addColorStop(0, 'rgba(191, 6, 3, 0.9)');
            gradient.addColorStop(0.5, 'rgba(244, 213, 141, 0.7)');
            gradient.addColorStop(1, 'rgba(0, 255, 136, 0.8)');
            
            // Draw area fill
            this.ctx.beginPath();
            
            // Start from bottom right
            const startIndex = Math.max(0, this.data.length - this.maxPoints);
            const visibleData = this.data.slice(startIndex);
            
            visibleData.forEach((point, i) => {
                const x = width - right - ((visibleData.length - 1 - i) * pointSpacing);
                const normalizedScore = (point.score - minScore) / range;
                const y = height - bottom - (height - top - bottom) * normalizedScore;
                
                if (i === 0) {
                    this.ctx.moveTo(x, y);
                } else {
                    this.ctx.lineTo(x, y);
                }
            });
            
            // Close the path for fill
            const lastX = width - right;
            this.ctx.lineTo(lastX, height - bottom);
            this.ctx.lineTo(width - right - ((visibleData.length - 1) * pointSpacing), height - bottom);
            this.ctx.closePath();
            
            const fillGradient = this.ctx.createLinearGradient(0, top, 0, height - bottom);
            fillGradient.addColorStop(0, 'rgba(191, 6, 3, 0.3)');
            fillGradient.addColorStop(0.5, 'rgba(244, 213, 141, 0.15)');
            fillGradient.addColorStop(1, 'rgba(0, 255, 136, 0.1)');
            this.ctx.fillStyle = fillGradient;
            this.ctx.fill();
            
            // Draw line
            this.ctx.beginPath();
            visibleData.forEach((point, i) => {
                const x = width - right - ((visibleData.length - 1 - i) * pointSpacing);
                const normalizedScore = (point.score - minScore) / range;
                const y = height - bottom - (height - top - bottom) * normalizedScore;
                
                if (i === 0) {
                    this.ctx.moveTo(x, y);
                } else {
                    this.ctx.lineTo(x, y);
                }
            });
            
            this.ctx.strokeStyle = gradient;
            this.ctx.lineWidth = 3;
            this.ctx.stroke();
        },
        
        drawPoints() {
            const { width, height } = this.canvas;
            const { top, right, bottom, left } = this.padding;
            
            const minScore = Math.min(...this.data.map(d => d.score));
            const maxScore = Math.max(...this.data.map(d => d.score));
            const range = maxScore - minScore || 1;
            
            const visibleWidth = width - left - right;
            const pointSpacing = visibleWidth / (this.maxPoints - 1);
            
            const startIndex = Math.max(0, this.data.length - this.maxPoints);
            const visibleData = this.data.slice(startIndex);
            
            visibleData.forEach((point, i) => {
                const x = width - right - ((visibleData.length - 1 - i) * pointSpacing);
                const normalizedScore = (point.score - minScore) / range;
                const y = height - bottom - (height - top - bottom) * normalizedScore;
                
                // Determine color based on threat level
                let color = '#00ff88';
                if (point.threatLevel === 'CATASTROPHIC' || point.threatLevel === 'HIGH') {
                    color = '#bf0603';
                } else if (point.threatLevel === 'UNKNOWN') {
                    color = '#F4D58D';
                }
                
                // Draw point
                this.ctx.beginPath();
                this.ctx.arc(x, y, 4, 0, Math.PI * 2);
                this.ctx.fillStyle = color;
                this.ctx.fill();
                
                // Glow effect for anomalies
                if (point.status === 'ANOMALY') {
                    this.ctx.beginPath();
                    this.ctx.arc(x, y, 8, 0, Math.PI * 2);
                    this.ctx.strokeStyle = color;
                    this.ctx.lineWidth = 2;
                    this.ctx.globalAlpha = 0.4;
                    this.ctx.stroke();
                    this.ctx.globalAlpha = 1;
                }
            });
        },
        
        drawPlaceholder() {
            const { width, height } = this.canvas;
            this.ctx.fillStyle = '#708d81';
            this.ctx.font = '14px Archivo Narrow';
            this.ctx.textAlign = 'center';
            this.ctx.fillText('Awaiting data stream...', width / 2, height / 2);
        },
        
        addPoint(data) {
            this.data.push(data);
            
            // Animate scroll effect when new point arrives
            if (this.data.length > this.maxPoints) {
                this.scrollOffset += 2;
            }
            
            this.draw();
        },
        
        resize() {
            const container = this.canvas.parentElement;
            this.canvas.width = container.clientWidth;
            this.canvas.height = container.clientHeight;
            this.draw();
        }
    };
    
    // Handle resize
    window.addEventListener('resize', () => state.chart.resize());
    state.chart.resize();
}

// ===== DEMO DATA GENERATOR =====
function generateDemoData() {
    const rand = Math.random();
    const isAnomaly = rand > 0.7;
    
    let threatLevel, score;
    if (isAnomaly) {
        if (rand > 0.95) {
            threatLevel = 'CATASTROPHIC';
            score = -2.5 - Math.random() * 1.5;
        } else if (rand > 0.85) {
            threatLevel = 'HIGH';
            score = -1.5 - Math.random();
        } else {
            threatLevel = 'UNKNOWN';
            score = -0.5 - Math.random() * 0.5;
        }
    } else {
        threatLevel = 'SAFE';
        score = Math.random() * 2;
    }
    
    const ips = [
        '192.168.1.23', '10.0.0.45', '172.16.0.89',
        '192.168.1.156', '10.0.0.234', '172.16.0.12',
        '192.168.1.78', '10.0.0.99'
    ];
    
    return {
        status: isAnomaly ? 'ANOMALY' : 'NORMAL',
        threat_level: threatLevel,
        decision_score: score,
        potential_attacker: isAnomaly ? ips[Math.floor(Math.random() * ips.length)] : null
    };
}

// ===== API FUNCTIONS =====
async function fetchLatestData() {
    // Demo mode for testing without backend
    if (CONFIG.DEMO_MODE) {
        await new Promise(resolve => setTimeout(resolve, 100)); // Simulate network delay
        updateConnectionStatus(true);
        return generateDemoData();
    }
    
    try {
        const response = await fetch(`${CONFIG.API_BASE_URL}/inference/latest`, {
            method: 'GET',
            headers: {
                'Content-Type': 'application/json',
            },
        });
        
        if (!response.ok) {
            if (response.status === 409) {
                // No data available yet - this is normal, just wait for next poll
                console.log('No data available yet, waiting for traffic...');
                return null;
            }
            throw new Error(`HTTP ${response.status}: ${response.statusText}`);
        }
        
        const data = await response.json();
        console.log('Received data from backend:', data);
        updateConnectionStatus(true);
        return data;
    } catch (error) {
        console.error('API Error:', error.message);
        updateConnectionStatus(false);
        return null;
    }
}

// ===== UPDATE FUNCTIONS =====
function updateConnectionStatus(connected) {
    state.isConnected = connected;
    const statusEl = document.getElementById('connectionStatus');
    
    if (connected) {
        statusEl.innerHTML = '<span class="pulse-dot"></span><span>LIVE</span>';
        statusEl.style.color = 'var(--accent-green)';
    } else {
        statusEl.innerHTML = '<span class="pulse-dot" style="background: var(--accent-red);"></span><span>OFFLINE</span>';
        statusEl.style.color = 'var(--accent-red)';
    }
}

function updateSystemStatus(threatLevel) {
    const statusEl = document.getElementById('systemStatus');
    const indicator = statusEl.querySelector('.status-indicator');
    const text = statusEl.querySelector('.status-text');
    
    statusEl.className = 'system-status';
    
    if (threatLevel === 'CATASTROPHIC' || threatLevel === 'HIGH') {
        statusEl.classList.add('critical');
        text.textContent = 'INTRUSION DETECTED';
    } else if (threatLevel === 'UNKNOWN') {
        statusEl.classList.add('warning');
        text.textContent = 'SUSPICIOUS ACTIVITY';
    } else {
        text.textContent = 'MONITORING';
    }
}

function updateThreatGauge(score, threatLevel) {
    const gaugeFill = document.getElementById('gaugeFill');
    const threatLevelText = document.getElementById('threatLevelText');
    const threatScoreEl = document.getElementById('threatScore');
    
    // Normalize score to 0-1 range (assuming scores range from -3 to 1)
    const normalizedScore = Math.max(0, Math.min(1, (score + 3) / 4));
    const dashOffset = 251.2 * (1 - normalizedScore);
    
    gaugeFill.style.strokeDashoffset = dashOffset;
    
    // Animate score with counting effect
    const currentScore = parseFloat(threatScoreEl.textContent) || 0;
    const targetScore = score;
    const duration = 800;
    const startTime = Date.now();
    
    function animateScore() {
        const elapsed = Date.now() - startTime;
        const progress = Math.min(elapsed / duration, 1);
        const eased = 1 - Math.pow(1 - progress, 3); // Ease out cubic
        const value = currentScore + (targetScore - currentScore) * eased;
        
        threatScoreEl.textContent = value.toFixed(2);
        
        if (progress < 1) {
            requestAnimationFrame(animateScore);
        }
    }
    
    animateScore();
    
    // Update text with fade effect
    threatLevelText.style.opacity = '0';
    setTimeout(() => {
        threatLevelText.textContent = threatLevel;
        threatLevelText.style.opacity = '1';
    }, 200);
    
    // Update colors
    let color = '#00ff88';
    if (threatLevel === 'CATASTROPHIC' || threatLevel === 'HIGH') {
        color = '#bf0603';
    } else if (threatLevel === 'UNKNOWN') {
        color = '#F4D58D';
    }
    
    threatLevelText.style.color = color;
    threatLevelText.style.transition = 'color 0.5s ease, opacity 0.3s ease';
}

function updateIPTable(ip, threatLevel, score, status) {
    if (!ip || ip === 'None') return;
    
    const tableBody = document.getElementById('ipTableBody');
    const existingRow = state.ipMap.get(ip);
    
    if (existingRow) {
        // Update existing row
        existingRow.data = { ip, threatLevel, score, status, lastSeen: Date.now() };
        existingRow.element.cells[1].innerHTML = `<span class="threat-badge ${getThreatClass(threatLevel)}">${threatLevel}</span>`;
        existingRow.element.cells[2].textContent = score.toFixed(2);
    } else {
        // Add new row
        const row = tableBody.insertRow(0);
        row.innerHTML = `
            <td>${ip}</td>
            <td><span class="threat-badge ${getThreatClass(threatLevel)}">${threatLevel}</span></td>
            <td>${score.toFixed(2)}</td>
        `;
        
        state.ipMap.set(ip, {
            element: row,
            data: { ip, threatLevel, score, status, lastSeen: Date.now() }
        });
        
        // Remove placeholder
        const placeholder = tableBody.querySelector('.no-data');
        if (placeholder) placeholder.remove();
        
        // Limit table size
        if (state.ipMap.size > CONFIG.MAX_IP_ENTRIES) {
            const oldestIP = Array.from(state.ipMap.entries())
                .sort((a, b) => a[1].data.lastSeen - b[1].data.lastSeen)[0][0];
            const oldRow = state.ipMap.get(oldestIP);
            oldRow.element.remove();
            state.ipMap.delete(oldestIP);
        }
    }
}

function getThreatClass(threatLevel) {
    if (threatLevel === 'CATASTROPHIC' || threatLevel === 'HIGH') return 'critical';
    if (threatLevel === 'UNKNOWN') return 'high';
    return 'safe';
}

function addFeedItem(data) {
    const feedContainer = document.getElementById('feedContainer');
    const time = new Date().toLocaleTimeString('en-US', { hour12: false });
    
    const feedItem = document.createElement('div');
    feedItem.className = `feed-item ${data.status === 'ANOMALY' ? 'anomaly' : ''}`;
    
    let message = '';
    if (data.status === 'ANOMALY') {
        message = `<span class="feed-threat">ANOMALY DETECTED</span> | Threat: ${data.threat_level}`;
        if (data.potential_attacker) {
            message += ` | IP: <span class="feed-ip">${data.potential_attacker}</span>`;
        }
        message += ` | Score: ${data.decision_score.toFixed(2)}`;
    } else {
        message = `Traffic normal | Score: ${data.decision_score.toFixed(2)}`;
    }
    
    feedItem.innerHTML = `
        <span class="feed-time">${time}</span>
        <span class="feed-separator">|</span>
        <span class="feed-content">${message}</span>
    `;
    
    // Remove placeholder
    const placeholder = feedContainer.querySelector('.feed-placeholder');
    if (placeholder) placeholder.remove();
    
    feedContainer.insertBefore(feedItem, feedContainer.firstChild);
    
    // Limit feed items
    while (feedContainer.children.length > CONFIG.MAX_FEED_ITEMS) {
        feedContainer.removeChild(feedContainer.lastChild);
    }
}

function updateStats(data) {
    state.stats.totalPackets++;
    if (data.status === 'ANOMALY') {
        state.stats.totalAnomalies++;
    }
    
    document.getElementById('totalPackets').textContent = state.stats.totalPackets.toLocaleString();
    document.getElementById('totalAnomalies').textContent = state.stats.totalAnomalies.toLocaleString();
    
    const now = new Date();
    document.getElementById('lastUpdate').textContent = now.toLocaleTimeString('en-US', { hour12: false });
}

function updateUptime() {
    const elapsed = Date.now() - state.stats.startTime;
    const hours = Math.floor(elapsed / 3600000);
    const minutes = Math.floor((elapsed % 3600000) / 60000);
    const seconds = Math.floor((elapsed % 60000) / 1000);
    
    document.getElementById('uptime').textContent = 
        `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

function updateClock() {
    const now = new Date();
    document.getElementById('currentTime').textContent = 
        now.toLocaleString('en-US', { 
            month: 'short', 
            day: 'numeric', 
            hour: '2-digit', 
            minute: '2-digit',
            second: '2-digit',
            hour12: false 
        });
}

// ===== MAIN POLLING LOOP =====
async function pollData() {
    const data = await fetchLatestData();
    
    if (data) {
        // Update all components
        updateSystemStatus(data.threat_level);
        updateThreatGauge(data.decision_score, data.threat_level);
        updateIPTable(data.potential_attacker, data.threat_level, data.decision_score, data.status);
        addFeedItem(data);
        updateStats(data);
        
        // Add to chart
        state.chart.addPoint({
            timestamp: Date.now(),
            score: data.decision_score,
            status: data.status,
            threatLevel: data.threat_level
        });
    }
    // If data is null, just wait for next poll - don't show errors
}

// ===== INITIALIZATION =====
function init() {
    console.log('Initializing BlackTrace HIDS Dashboard...');
    
    // Show demo mode badge if enabled
    if (CONFIG.DEMO_MODE) {
        const demoBadge = document.getElementById('demoMode');
        if (demoBadge) {
            demoBadge.style.display = 'flex';
        }
        console.log('🎮 Running in DEMO MODE - generating simulated data');
    }
    
    initParticles();
    initChart();
    updateClock();
    updateUptime();
    
    // Start polling
    setInterval(pollData, CONFIG.POLL_INTERVAL);
    setInterval(updateClock, 1000);
    setInterval(updateUptime, 1000);
    
    // Initial poll
    pollData();
    
    console.log('Dashboard initialized successfully');
    console.log(`Polling interval: ${CONFIG.POLL_INTERVAL}ms`);
    console.log(`API Base URL: ${CONFIG.API_BASE_URL}`);
}

// Start when DOM is ready
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
} else {
    init();
}
