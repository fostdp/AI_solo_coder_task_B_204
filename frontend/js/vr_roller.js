class VRRoller {
    constructor(api, charts) {
        this.api = api;
        this.charts = charts;
        this.interactive3D = null;
    }

    calculateForceFeedback(gap, speed, stoneType) {
        const GAP_REF = 2.0;
        const hardnessMap = {
            granite: 1.0,
            sandstone: 0.65,
            limestone: 0.75,
            basalt: 1.15
        };
        const hardness = hardnessMap[stoneType] || 1.0;
        const k = 20.0 * hardness;
        const mu = 0.35 * hardness;
        const gapComponent = k * (GAP_REF - gap);
        const speedComponent = mu * speed * hardness;
        const force = Math.max(0.5, gapComponent + speedComponent);
        return {
            force_kN: force,
            percentage: Math.min(100, (force / 100.0) * 100)
        };
    }

    updateForceDisplay(gap, speed, stoneType) {
        const result = this.calculateForceFeedback(gap, speed, stoneType);
        const forceValueEl = document.getElementById('inter-force-value');
        const forceBarEl = document.getElementById('inter-force-bar');

        if (forceValueEl) {
            forceValueEl.textContent = result.force_kN.toFixed(2) + ' kN';
            if (result.percentage < 33) {
                forceValueEl.style.color = '#10b981';
            } else if (result.percentage < 66) {
                forceValueEl.style.color = '#f59e0b';
            } else {
                forceValueEl.style.color = '#ef4444';
            }
        }

        if (forceBarEl) {
            forceBarEl.style.width = result.percentage + '%';
        }
    }

    init3D() {
        if (this.interactive3D) return;
        const container = document.getElementById('interactive-three-container');
        if (!container) return;

        this.interactive3D = {
            roller3d: new StoneRoller3D('interactive-three-container'),
            particles: null,
            state: {
                gap: 2.0,
                speed: 15,
                stone: 'granite',
                grain: 'wheat',
                distribution: [0.05, 0.10, 0.20, 0.30, 0.25, 0.10],
                breakageRate: 0.2,
                yield: 8.5,
                time: 0
            },
            running: false,
            animId: null
        };

        setTimeout(() => {
            if (this.interactive3D?.roller3d) {
                this.interactive3D.roller3d.onResize();
                this.interactive3D.roller3d.setRollerSpeed(15);
            }
        }, 200);

        this._startSimulation();
    }

    _startSimulation() {
        if (this.interactive3D?.running) return;
        this.interactive3D.running = true;

        const tick = () => {
            if (!this.interactive3D?.running) return;

            const st = this.interactive3D.state;
            const stoneEff = { granite: 1.0, sandstone: 1.25, limestone: 0.9, basalt: 1.1 }[st.stone] || 1.0;
            const speedFactor = Math.min(st.speed / 20, 1.5);
            const gapFactor = Math.max(0.2, 2 / Math.max(st.gap, 0.5));
            const breakPerTick = 0.005 * stoneEff * speedFactor * gapFactor;

            const newDist = [...st.distribution];
            for (let i = newDist.length - 1; i > 0; i--) {
                const broken = newDist[i] * Math.min(breakPerTick * (i + 1) / 6, 0.3);
                newDist[i] -= broken;
                const targetBin = Math.max(0, i - 1 - Math.floor(Math.random() * 2));
                newDist[targetBin] += broken;
            }

            const sum = newDist.reduce((a, b) => a + b, 0);
            for (let i = 0; i < newDist.length; i++) newDist[i] /= sum;

            st.distribution = newDist;
            st.breakageRate = newDist[0] + newDist[1];
            st.yield = 3 + st.breakageRate * 12;
            st.time += 0.05;

            this._updateUI();

            this.interactive3D.animId = requestAnimationFrame(tick);
        };

        this.interactive3D.animId = requestAnimationFrame(tick);
    }

    _updateUI() {
        const st = this.interactive3D?.state;
        if (!st) return;

        const fineEl = document.getElementById('inter-fine');
        if (fineEl) fineEl.textContent = (st.breakageRate * 100).toFixed(1) + '%';
        const yieldEl = document.getElementById('inter-yield');
        if (yieldEl) yieldEl.textContent = st.yield.toFixed(1) + ' kg/h';
        const timeEl = document.getElementById('inter-time');
        if (timeEl) timeEl.textContent = st.time.toFixed(1) + ' s';

        if (this.charts.interDist && st.distribution) {
            this.charts.interDist.setData(st.distribution);
            this.charts.interDist.draw();
        }
    }

    init(showToast) {
        this.showToast = showToast;

        const gapSlider = document.getElementById('inter-gap');
        const gapValue = document.getElementById('inter-gap-value');
        if (gapSlider && gapValue) {
            gapSlider.addEventListener('input', (e) => {
                gapValue.textContent = e.target.value;
                const gap = parseFloat(e.target.value);
                const speed = parseFloat(document.getElementById('inter-speed')?.value || '15');
                const stone = document.getElementById('inter-stone')?.value || 'granite';
                this.updateForceDisplay(gap, speed, stone);
                if (this.interactive3D) {
                    this.interactive3D.state.gap = gap;
                }
            });
        }

        const speedSlider = document.getElementById('inter-speed');
        const speedValue = document.getElementById('inter-speed-value');
        if (speedSlider && speedValue) {
            speedSlider.addEventListener('input', (e) => {
                speedValue.textContent = e.target.value;
                const speed = parseFloat(e.target.value);
                const gap = parseFloat(document.getElementById('inter-gap')?.value || '2');
                const stone = document.getElementById('inter-stone')?.value || 'granite';
                this.updateForceDisplay(gap, speed, stone);
                if (this.interactive3D) {
                    this.interactive3D.state.speed = speed;
                    if (this.interactive3D.roller3d) {
                        this.interactive3D.roller3d.setRollerSpeed(speed);
                    }
                }
            });
        }

        const stoneSelect = document.getElementById('inter-stone');
        if (stoneSelect) {
            stoneSelect.addEventListener('change', (e) => {
                const stone = e.target.value;
                const gap = parseFloat(document.getElementById('inter-gap')?.value || '2');
                const speed = parseFloat(document.getElementById('inter-speed')?.value || '15');
                this.updateForceDisplay(gap, speed, stone);
                if (this.interactive3D) {
                    this.interactive3D.state.stone = stone;
                }
            });
        }

        const grainSelect = document.getElementById('inter-grain');
        if (grainSelect) {
            grainSelect.addEventListener('change', (e) => {
                if (this.interactive3D) {
                    this.interactive3D.state.grain = e.target.value;
                }
            });
        }

        const addBtn = document.getElementById('btn-inter-add');
        if (addBtn) {
            addBtn.addEventListener('click', () => {
                if (this.interactive3D) {
                    this.interactive3D.state.distribution = [0.05, 0.10, 0.20, 0.30, 0.25, 0.10];
                    this.interactive3D.state.time = 0;
                    if (this.showToast) this.showToast('已添加新谷物', 'success');
                }
            });
        }

        const resetBtn = document.getElementById('btn-inter-reset');
        if (resetBtn) {
            resetBtn.addEventListener('click', () => {
                if (this.interactive3D) {
                    this.interactive3D.state = {
                        gap: 2.0,
                        speed: 15,
                        stone: 'granite',
                        grain: 'wheat',
                        distribution: [0.05, 0.10, 0.20, 0.30, 0.25, 0.10],
                        breakageRate: 0.2,
                        yield: 8.5,
                        time: 0
                    };
                    document.getElementById('inter-gap').value = 2;
                    document.getElementById('inter-gap-value').textContent = '2.0';
                    document.getElementById('inter-speed').value = 15;
                    document.getElementById('inter-speed-value').textContent = '15';
                    document.getElementById('inter-stone').value = 'granite';
                    document.getElementById('inter-grain').value = 'wheat';
                    this.updateForceDisplay(2.0, 15, 'granite');
                    if (this.interactive3D.roller3d) {
                        this.interactive3D.roller3d.setRollerSpeed(15);
                    }
                    if (this.showToast) this.showToast('已重置', 'info');
                }
            });
        }

        this.updateForceDisplay(2.0, 15, 'granite');

        this.charts.interDist = new GrainChart('inter-dist-chart');
        if (this.charts.interDist) {
            this.charts.interDist.setData([0.05, 0.10, 0.20, 0.30, 0.25, 0.10]);
            this.charts.interDist.draw();
        }
    }

    resize3D() {
        if (this.interactive3D?.roller3d) {
            this.interactive3D.roller3d.onResize();
        }
    }
}
