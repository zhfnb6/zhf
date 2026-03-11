// 吃什么选择器 - 主逻辑

class FoodSelector {
    constructor() {
        this.options = ['火锅', '烧烤', '披萨', '寿司', '汉堡', '面条'];
        this.colors = [
            '#FF9AA2', '#FFB7B2', '#FFDAC1', '#E2F0CB', '#B5EAD7',
            '#C7CEEA', '#F8B195', '#F67280', '#C06C84', '#6C5B7B'
        ];
        this.canvas = document.getElementById('wheel');
        this.ctx = this.canvas.getContext('2d');
        this.currentRotation = 0;
        this.isSpinning = false;
        this.recognizer = null;
        this.isRecording = false;
        
        // 音效相关
        this.soundEnabled = false;
        this.audioContext = null;
        this.spinOscillator = null;
        this.spinGainNode = null;
        
        // 选中状态
        this.selectedIndex = -1;
        this.highlightProgress = 0;
        this.isHighlighting = false;
        this.isResetting = false;
        
        this.init();
        this.initVoiceRecognizer();
    }
    
    // 初始化语音识别器（只创建一次）
    initVoiceRecognizer() {
        if ('SpeechRecognition' in window || 'webkitSpeechRecognition' in window) {
            this.recognizer = new (window.SpeechRecognition || window.webkitSpeechRecognition)();
            this.recognizer.lang = 'zh-CN';
            this.recognizer.continuous = true;
            this.recognizer.interimResults = true;
            this.finalTranscript = '';
            
            this.recognizer.onstart = () => {
                this.isRecording = true;
                document.getElementById('voiceBtn').classList.add('recording');
                document.getElementById('voiceBtn').title = '点击停止';
                document.getElementById('voiceStatus').classList.remove('hidden');
                document.querySelector('.recognized-text').textContent = '';
                this.finalTranscript = '';
            };
            
            this.recognizer.onresult = (event) => {
                let interimTranscript = '';
                
                for (let i = event.resultIndex; i < event.results.length; i++) {
                    const transcript = event.results[i][0].transcript;
                    if (event.results[i].isFinal) {
                        this.finalTranscript += transcript;
                    } else {
                        interimTranscript += transcript;
                    }
                }
                
                document.querySelector('.recognized-text').textContent = this.finalTranscript + interimTranscript;
            };
            
            this.recognizer.onerror = (event) => {
                console.error('语音识别错误:', event.error);
            };
            
            this.recognizer.onend = () => {
            };
        }
    }
    
    init() {
        this.renderOptionsList();
        this.drawWheel();
        this.bindEvents();
    }
    
    // 绑定事件
    bindEvents() {
        document.getElementById('spinBtn').addEventListener('click', () => this.spin());
        document.getElementById('addBtn').addEventListener('click', () => this.addOption());
        document.getElementById('newOption').addEventListener('keypress', (e) => {
            if (e.key === 'Enter') this.addOption();
        });
        document.getElementById('voiceBtn').addEventListener('click', () => this.toggleVoiceInput());
        document.getElementById('soundToggle').addEventListener('click', () => this.toggleSound());
        
        document.querySelectorAll('.preset-btn').forEach(btn => {
            btn.addEventListener('click', (e) => this.loadPreset(e.target.dataset.preset));
        });
        
        document.getElementById('quickDecideBtn').addEventListener('click', () => this.quickDecide());
    }
    
    // 切换音效
    toggleSound() {
        this.soundEnabled = !this.soundEnabled;
        const btn = document.getElementById('soundToggle');
        if (this.soundEnabled) {
            btn.textContent = '🔊';
            btn.classList.add('active');
            btn.title = '关闭音效';
            // 初始化音频上下文
            if (!this.audioContext) {
                this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
            }
        } else {
            btn.textContent = '🔇';
            btn.classList.remove('active');
            btn.title = '开启音效';
        }
    }
    
    // 绘制转盘
    drawWheel() {
        const ctx = this.ctx;
        const canvas = this.canvas;
        const centerX = canvas.width / 2;
        const centerY = canvas.height / 2;
        const radius = 180;
        
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        
        if (this.options.length === 0) {
            ctx.beginPath();
            ctx.arc(centerX, centerY, radius, 0, 2 * Math.PI);
            ctx.fillStyle = '#f0f0f0';
            ctx.fill();
            ctx.strokeStyle = '#ddd';
            ctx.lineWidth = 2;
            ctx.stroke();
            
            ctx.fillStyle = '#999';
            ctx.font = '16px sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText('请添加选项', centerX, centerY);
            return;
        }
        
        const anglePerSector = (2 * Math.PI) / this.options.length;
        
        this.options.forEach((option, index) => {
            const startAngle = index * anglePerSector;
            const endAngle = (index + 1) * anglePerSector;
            
            // 计算凸起效果
            let highlightScale = 1;
            if (index === this.selectedIndex && (this.isHighlighting || this.isResetting)) {
                highlightScale = 1 + (0.05 * this.highlightProgress);
            }
            
            const sectorRadius = radius * highlightScale;
            
            ctx.save();
            
            // 绘制扇形
            ctx.beginPath();
            ctx.moveTo(centerX, centerY);
            ctx.arc(centerX, centerY, sectorRadius, startAngle, endAngle);
            ctx.closePath();
            
            // 渐变填充
            const gradient = ctx.createRadialGradient(centerX, centerY, 0, centerX, centerY, sectorRadius);
            const baseColor = this.colors[index % this.colors.length];
            gradient.addColorStop(0, this.lightenColor(baseColor, 20));
            gradient.addColorStop(1, baseColor);
            ctx.fillStyle = gradient;
            ctx.fill();
            
            // 边界线
            ctx.strokeStyle = '#fff';
            ctx.lineWidth = 3;
            ctx.stroke();
            
            // 选中状态的阴影效果
            if (index === this.selectedIndex && (this.isHighlighting || this.isResetting)) {
                ctx.shadowColor = 'rgba(0, 0, 0, 0.3)';
                ctx.shadowBlur = 15 * this.highlightProgress;
                ctx.shadowOffsetX = 0;
                ctx.shadowOffsetY = 5 * this.highlightProgress;
            }
            
            // 绘制文字
            ctx.translate(centerX, centerY);
            ctx.rotate(startAngle + anglePerSector / 2);
            ctx.fillStyle = '#fff';
            ctx.font = 'bold 16px sans-serif';
            ctx.textAlign = 'center';
            ctx.shadowColor = 'rgba(0, 0, 0, 0.3)';
            ctx.shadowBlur = 2;
            ctx.fillText(option, sectorRadius * 0.65, 5);
            
            ctx.restore();
        });
        
        // 绘制中心圆
        ctx.beginPath();
        ctx.arc(centerX, centerY, 30, 0, 2 * Math.PI);
        ctx.fillStyle = '#fff';
        ctx.fill();
        ctx.strokeStyle = '#667eea';
        ctx.lineWidth = 3;
        ctx.stroke();
    }
    
    // 颜色变亮
    lightenColor(color, percent) {
        const num = parseInt(color.replace('#', ''), 16);
        const amt = Math.round(2.55 * percent);
        const R = (num >> 16) + amt;
        const G = (num >> 8 & 0x00FF) + amt;
        const B = (num & 0x0000FF) + amt;
        return '#' + (0x1000000 + (R < 255 ? R < 1 ? 0 : R : 255) * 0x10000 +
            (G < 255 ? G < 1 ? 0 : G : 255) * 0x100 +
            (B < 255 ? B < 1 ? 0 : B : 255)).toString(16).slice(1);
    }
    
    // 转动转盘
    spin() {
        if (this.isSpinning || this.options.length === 0) return;
        
        // 如果有选中的扇形，先回落
        if (this.selectedIndex !== -1) {
            this.resetHighlight(() => this.startSpin());
        } else {
            this.startSpin();
        }
    }
    
    startSpin() {
        this.isSpinning = true;
        this.selectedIndex = -1;
        document.getElementById('spinBtn').disabled = true;
        document.getElementById('result').classList.add('hidden');
        
        // 播放转动音效
        this.playMechanicalSpinSound();
        
        const spins = 5 + Math.random() * 3; // 5-8圈
        const finalAngle = Math.random() * 2 * Math.PI;
        const totalRotation = spins * 2 * Math.PI + finalAngle;
        const duration = 5000 + Math.random() * 1500; // 5-6.5秒
        const startTime = Date.now();
        const startRotation = this.currentRotation;
        
        const animate = () => {
            const elapsed = Date.now() - startTime;
            const progress = Math.min(elapsed / duration, 1);
            
            // 物理阻尼曲线：先快后慢，最后轻微晃动
            let easeOut;
            if (progress < 0.8) {
                // 前80%快速旋转
                easeOut = 1 - Math.pow(1 - progress / 0.8, 3);
            } else {
                // 后20%减速并轻微晃动
                const remaining = (progress - 0.8) / 0.2;
                easeOut = 0.8 + 0.2 * (1 - Math.pow(1 - remaining, 2));
                
                // 添加轻微晃动
                if (remaining > 0.7 && remaining < 0.95) {
                    const wobble = Math.sin(remaining * Math.PI * 10) * 0.01 * (1 - remaining);
                    easeOut += wobble;
                }
            }
            
            this.currentRotation = startRotation + totalRotation * easeOut;
            this.canvas.style.transform = `rotate(${-this.currentRotation}rad)`;
            
            // 更新音效频率（随速度降低）
            if (this.spinOscillator && this.soundEnabled) {
                const speed = 1 - progress;
                const frequency = 200 + speed * 600;
                this.spinOscillator.frequency.setValueAtTime(frequency, this.audioContext.currentTime);
                
                // 音量渐弱
                if (this.spinGainNode) {
                    const volume = 0.2 * speed;
                    this.spinGainNode.gain.setValueAtTime(volume, this.audioContext.currentTime);
                }
            }
            
            if (progress < 1) {
                requestAnimationFrame(animate);
            } else {
                this.onSpinComplete();
            }
        };
        
        animate();
    }
    
    // 播放机械旋转音效
    playMechanicalSpinSound() {
        if (!this.soundEnabled || !this.audioContext) return;
        
        // 停止之前的音效
        this.stopSpinSound();
        
        this.spinOscillator = this.audioContext.createOscillator();
        this.spinGainNode = this.audioContext.createGain();
        
        this.spinOscillator.connect(this.spinGainNode);
        this.spinGainNode.connect(this.audioContext.destination);
        
        // 机械摩擦声
        this.spinOscillator.type = 'sawtooth';
        this.spinOscillator.frequency.setValueAtTime(800, this.audioContext.currentTime);
        
        this.spinGainNode.gain.setValueAtTime(0.2, this.audioContext.currentTime);
        
        this.spinOscillator.start();
    }
    
    // 停止旋转音效
    stopSpinSound() {
        if (this.spinOscillator) {
            try {
                this.spinOscillator.stop();
            } catch (e) {}
            this.spinOscillator = null;
        }
    }
    
    // 播放咔哒定位音效
    playClickSound() {
        if (!this.soundEnabled || !this.audioContext) return;
        
        const oscillator = this.audioContext.createOscillator();
        const gainNode = this.audioContext.createGain();
        
        oscillator.connect(gainNode);
        gainNode.connect(this.audioContext.destination);
        
        // 咔哒声
        oscillator.type = 'square';
        oscillator.frequency.setValueAtTime(150, this.audioContext.currentTime);
        oscillator.frequency.exponentialRampToValueAtTime(50, this.audioContext.currentTime + 0.1);
        
        gainNode.gain.setValueAtTime(0.3, this.audioContext.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.01, this.audioContext.currentTime + 0.1);
        
        oscillator.start();
        oscillator.stop(this.audioContext.currentTime + 0.1);
    }
    
    // 播放凸起音效
    playPopUpSound() {
        if (!this.soundEnabled || !this.audioContext) return;
        
        const oscillator = this.audioContext.createOscillator();
        const gainNode = this.audioContext.createGain();
        
        oscillator.connect(gainNode);
        gainNode.connect(this.audioContext.destination);
        
        oscillator.type = 'sine';
        oscillator.frequency.setValueAtTime(400, this.audioContext.currentTime);
        oscillator.frequency.exponentialRampToValueAtTime(600, this.audioContext.currentTime + 0.15);
        
        gainNode.gain.setValueAtTime(0.1, this.audioContext.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.01, this.audioContext.currentTime + 0.15);
        
        oscillator.start();
        oscillator.stop(this.audioContext.currentTime + 0.15);
    }
    
    // 播放回落音效
    playPopDownSound() {
        if (!this.soundEnabled || !this.audioContext) return;
        
        const oscillator = this.audioContext.createOscillator();
        const gainNode = this.audioContext.createGain();
        
        oscillator.connect(gainNode);
        gainNode.connect(this.audioContext.destination);
        
        oscillator.type = 'sine';
        oscillator.frequency.setValueAtTime(500, this.audioContext.currentTime);
        oscillator.frequency.exponentialRampToValueAtTime(300, this.audioContext.currentTime + 0.2);
        
        gainNode.gain.setValueAtTime(0.08, this.audioContext.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.01, this.audioContext.currentTime + 0.2);
        
        oscillator.start();
        oscillator.stop(this.audioContext.currentTime + 0.2);
    }
    
    // 转动完成
    onSpinComplete() {
        this.isSpinning = false;
        this.stopSpinSound();
        
        // 播放咔哒声
        this.playClickSound();
        
        // 计算结果
        const anglePerSector = (2 * Math.PI) / this.options.length;
        const normalizedAngle = ((2 * Math.PI) - (this.currentRotation % (2 * Math.PI))) % (2 * Math.PI);
        const winningIndex = Math.floor(normalizedAngle / anglePerSector);
        const winner = this.options[winningIndex];
        
        this.selectedIndex = winningIndex;
        
        // 凸起动画
        this.highlightSector();
        
        // 显示结果
        const resultEl = document.getElementById('result');
        const resultTextEl = document.getElementById('resultText');
        resultTextEl.textContent = winner;
        resultEl.classList.remove('hidden');
        
        document.getElementById('spinBtn').disabled = false;
        
        resultEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
    
    // 扇形凸起动画
    highlightSector() {
        this.isHighlighting = true;
        this.isResetting = false;
        this.highlightProgress = 0;
        
        // 播放凸起音效
        this.playPopUpSound();
        
        const animate = () => {
            if (!this.isHighlighting) return;
            
            this.highlightProgress += 0.05;
            if (this.highlightProgress >= 1) {
                this.highlightProgress = 1;
                this.isHighlighting = false;
            }
            
            // 阻尼曲线
            const easeOut = 1 - Math.pow(1 - this.highlightProgress, 3);
            this.highlightProgress = easeOut;
            
            this.drawWheel();
            
            if (this.isHighlighting || this.highlightProgress < 1) {
                requestAnimationFrame(animate);
            }
        };
        
        animate();
    }
    
    // 扇形回落动画
    resetHighlight(callback) {
        this.isResetting = true;
        this.isHighlighting = false;
        
        // 播放回落音效
        this.playPopDownSound();
        
        const startProgress = this.highlightProgress;
        
        const animate = () => {
            if (!this.isResetting) return;
            
            this.highlightProgress -= 0.08;
            if (this.highlightProgress <= 0) {
                this.highlightProgress = 0;
                this.isResetting = false;
                this.selectedIndex = -1;
                this.drawWheel();
                if (callback) callback();
                return;
            }
            
            this.drawWheel();
            requestAnimationFrame(animate);
        };
        
        animate();
    }
    
    // 渲染选项列表
    renderOptionsList() {
        const listEl = document.getElementById('optionsList');
        
        if (this.options.length === 0) {
            listEl.innerHTML = '<span class="empty-state">暂无选项，请添加一些美食吧~</span>';
            return;
        }
        
        listEl.innerHTML = this.options.map((option, index) => `
            <span class="option-tag" style="border-color: ${this.colors[index % this.colors.length]}">
                ${option}
                <span class="remove" data-index="${index}">×</span>
            </span>
        `).join('');
        
        listEl.querySelectorAll('.remove').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const index = parseInt(e.target.dataset.index);
                this.removeOption(index);
            });
        });
    }
    
    // 添加选项
    addOption() {
        const input = document.getElementById('newOption');
        const value = input.value.trim();
        
        if (!value) return;
        
        if (this.options.includes(value)) {
            alert('该选项已存在！');
            return;
        }
        
        if (this.options.length >= 12) {
            alert('选项最多12个，请先删除一些~');
            return;
        }
        
        this.options.push(value);
        input.value = '';
        this.renderOptionsList();
        this.drawWheel();
    }
    
    // 删除选项
    removeOption(index) {
        this.options.splice(index, 1);
        this.renderOptionsList();
        this.drawWheel();
        document.getElementById('result').classList.add('hidden');
        this.selectedIndex = -1;
        this.highlightProgress = 0;
    }
    
    // 加载预设
    loadPreset(preset) {
        const presets = {
            chinese: ['火锅', '烧烤', '川菜', '粤菜', '湘菜', '东北菜', '麻辣烫', '小龙虾'],
            western: ['披萨', '汉堡', '牛排', '意面', '沙拉', '三明治', '炸鸡', '烤肉'],
            fastfood: ['麦当劳', '肯德基', '汉堡王', '必胜客', 'Subway', '真功夫', '吉野家', '永和大王'],
            snack: ['煎饼果子', '肉夹馍', '烤冷面', '臭豆腐', '烤串', '奶茶', '鸡蛋灌饼', '手抓饼']
        };
        
        this.options = presets[preset] || [];
        this.selectedIndex = -1;
        this.highlightProgress = 0;
        this.renderOptionsList();
        this.drawWheel();
        document.getElementById('result').classList.add('hidden');
    }
    
    // 快速二选一
    quickDecide() {
        const optionA = document.getElementById('optionA').value.trim();
        const optionB = document.getElementById('optionB').value.trim();
        const resultEl = document.getElementById('quickResult');
        
        if (!optionA || !optionB) {
            resultEl.textContent = '请填写两个选项！';
            resultEl.style.color = '#ff4757';
            return;
        }
        
        let count = 0;
        const maxCount = 10;
        const interval = setInterval(() => {
            resultEl.textContent = count % 2 === 0 ? optionA : optionB;
            resultEl.style.color = 'white';
            count++;
            
            if (count >= maxCount) {
                clearInterval(interval);
                const winner = Math.random() < 0.5 ? optionA : optionB;
                resultEl.innerHTML = `🎉 选 <strong>${winner}</strong>！`;
            }
        }, 100);
    }
    
    // 切换语音输入
    toggleVoiceInput() {
        if (this.isRecording) {
            this.stopVoiceInput();
            if (this.finalTranscript.trim()) {
                this.processVoiceResult(this.finalTranscript);
            }
        } else {
            this.startVoiceInput();
        }
    }
    
    // 开始语音输入
    startVoiceInput() {
        if (!('SpeechRecognition' in window) && !('webkitSpeechRecognition' in window)) {
            alert('您的浏览器不支持语音识别功能，请使用Chrome浏览器！');
            return;
        }
        
        if (!this.recognizer) {
            this.initVoiceRecognizer();
        }
        
        if (this.recognizer) {
            this.recognizer.start();
        }
    }
    
    // 停止语音输入
    stopVoiceInput() {
        if (this.recognizer) {
            this.recognizer.stop();
        }
        this.isRecording = false;
        document.getElementById('voiceBtn').classList.remove('recording');
        document.getElementById('voiceBtn').title = '语音输入';
        document.getElementById('voiceStatus').classList.add('hidden');
    }
    
    // 处理语音识别结果
    processVoiceResult(transcript) {
        const foodPatterns = [
            '牛肉', '鸡肉', '羊肉', '鸭肉', '猪肉', '鱼肉', '虾', '蟹', '海鲜',
            '火锅', '烧烤', '川菜', '粤菜', '湘菜', '东北菜', '麻辣烫', '小龙虾',
            '包子', '饺子', '馄饨', '米饭', '炒菜', '汤', '面条', '拉面', '炒饭',
            '炒面', '盖浇饭', '砂锅', '煲仔饭', '粥', '油条', '豆浆',
            '披萨', '汉堡', '牛排', '意面', '沙拉', '三明治', '炸鸡', '烤肉',
            '薯条', '热狗', '面包', '蛋糕', '甜点',
            '麦当劳', '肯德基', '汉堡王', '必胜客', 'Subway', '真功夫', '吉野家', '永和大王',
            '沙县小吃', '兰州拉面', '黄焖鸡', '麻辣烫', '冒菜',
            '煎饼果子', '肉夹馍', '烤冷面', '臭豆腐', '烤串', '奶茶', '鸡蛋灌饼', '手抓饼',
            '关东煮', '章鱼小丸子', '糖葫芦', '爆米花', '冰淇淋',
            '寿司', '刺身', '拉面', '天妇罗', '烤肉', '石锅拌饭', '泡菜', '年糕',
            '水果', '蔬菜', '沙拉', '酸奶', '咖啡', '茶', '果汁', '可乐'
        ];
        
        let extractedFoods = [];
        
        for (const food of foodPatterns) {
            if (transcript.includes(food)) {
                extractedFoods.push(food);
            }
        }
        
        const separators = /[,，、\s]+|和|或者|还是|与|跟/;
        const parts = transcript.split(separators).filter(p => p.trim());
        
        for (const part of parts) {
            const trimmed = part.trim();
            const nonFoodWords = ['我想吃', '我要吃', '吃', '我想', '我要', '今天', '明天', '晚上', '中午', '早上', '夜宵'];
            let isFood = true;
            for (const word of nonFoodWords) {
                if (trimmed === word || trimmed.startsWith(word)) {
                    isFood = false;
                    break;
                }
            }
            
            if (isFood && trimmed.length >= 2 && trimmed.length <= 10 && !extractedFoods.includes(trimmed)) {
                const foodKeywords = ['肉', '饭', '面', '菜', '汤', '饼', '包', '饺', '鱼', '鸡', '牛', '羊', '猪', '鸭', '虾', '蟹', '薯', '条', '汉', '堡', '披', '萨', '寿', '司', '烧', '烤', '火', '锅', '奶', '茶', '果', '蔬'];
                for (const keyword of foodKeywords) {
                    if (trimmed.includes(keyword)) {
                        extractedFoods.push(trimmed);
                        break;
                    }
                }
            }
        }
        
        const eatPatterns = [
            /我想吃(.+)/,
            /我要吃(.+)/,
            /吃(.+)/,
            /来份(.+)/,
            /来(.+)/
        ];
        
        for (const pattern of eatPatterns) {
            const match = transcript.match(pattern);
            if (match && match[1]) {
                const food = match[1].trim();
                if (food && !extractedFoods.includes(food)) {
                    const subFoods = food.split(separators).filter(f => f.trim());
                    for (const subFood of subFoods) {
                        const trimmed = subFood.trim();
                        if (trimmed.length >= 2 && trimmed.length <= 10 && !extractedFoods.includes(trimmed)) {
                            extractedFoods.push(trimmed);
                        }
                    }
                }
            }
        }
        
        extractedFoods = [...new Set(extractedFoods)];
        
        if (extractedFoods.length > 0) {
            const input = document.getElementById('newOption');
            let addedCount = 0;
            
            extractedFoods.forEach(food => {
                if (!this.options.includes(food)) {
                    if (this.options.length < 12) {
                        this.options.push(food);
                        addedCount++;
                    }
                }
            });
            
            input.value = '';
            this.renderOptionsList();
            this.drawWheel();
            
            if (addedCount > 0) {
                this.showToast(`已添加 ${addedCount} 个选项：${extractedFoods.slice(0, 3).join('、')}${extractedFoods.length > 3 ? '...' : ''}`);
            } else if (extractedFoods.length > 0) {
                this.showToast('这些选项已经存在啦！');
            }
        } else {
            this.showToast('没有识别到食物名称，请重试');
        }
    }
    
    // 显示提示信息
    showToast(message) {
        const existingToast = document.querySelector('.toast');
        if (existingToast) {
            existingToast.remove();
        }
        
        const toast = document.createElement('div');
        toast.className = 'toast';
        toast.textContent = message;
        document.body.appendChild(toast);
        
        setTimeout(() => toast.classList.add('show'), 10);
        
        setTimeout(() => {
            toast.classList.remove('show');
            setTimeout(() => toast.remove(), 300);
        }, 3000);
    }
}

// 初始化
document.addEventListener('DOMContentLoaded', () => {
    new FoodSelector();
});
