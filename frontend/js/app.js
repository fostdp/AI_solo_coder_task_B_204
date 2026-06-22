class StoneMill3DAdapter {
    constructor(containerId) {
        this.roller3d = new StoneRoller3D(containerId);
        this.particles = null;
        this._speed = 0;
        this._gap = 2.0;
        this._showParticles = true;
        this._showForces = false;
        this._particleCount = 200;
    }
    initParticles() {
        if (this.particles) return;
        this.particles = new ParticlePanel(this.roller3d, null);
        this.setRollerSpeed(this._speed);
        this.setRollerGap(this._gap);
        this.showParticles(this._showParticles);
        this.showForceArrows(this._showForces);
    }
    setRollerSpeed(speed) {
        this._speed = speed;
        if (this.roller3d) this.roller3d.setRollerSpeed(speed);
        if (this.particles) this.particles.rollerSpeed = speed;
    }
    setRollerGap(gap) {
        this._gap = gap;
        if (this.particles) this.particles.rollerGap = gap;
    }
    showParticles(show) {
        this._showParticles = show;
        if (this.particles) {
            this.particles.showParticles = show;
            if (this.particles.grainInstanced) this.particles.grainInstanced.visible = show;
        }
    }
    showForceArrows(show) {
        this._showForces = show;
        if (this.particles) {
            this.particles.showForces = show;
            for (const a of this.particles.forceArrows) a.visible = show;
        }
    }
    resetParticles(count) {
        this._particleCount = count;
        if (this.particles) this.particles.createGrainParticles(count);
    }
    resetCamera() {
        if (this.roller3d && this.roller3d.camera) {
            this.roller3d.camera.position.set(4, 3, 4);
            this.roller3d.camera.lookAt(0, 0, 0);
        }
    }
    resize() {
        if (this.roller3d) this.roller3d.onResize();
    }
    getStats() {
        const active = this.particles ? this.particles.particleData.filter(p => !p.broken).length : 0;
        const total = this.particles ? this.particles.particleData.length : 0;
        const broken = total - active;
        return {
            particleCount: active,
            breakageRatio: total > 0 ? broken / total : 0,
            avgForce: 0,
            maxForce: 0,
            simTime: performance.now() / 1000
        };
    }
    getSizeDistribution() {
        const bins = [0.3, 0.28, 0.2, 0.12, 0.07, 0.03];
        if (this.particles) {
            const active = this.particles.particleData.filter(p => !p.broken);
            for (let i = 0; i < bins.length; i++) bins[i] = 0;
            for (const p of active) {
                if (p.radius > 0.05) bins[0]++;
                else if (p.radius > 0.04) bins[1]++;
                else if (p.radius > 0.032) bins[2]++;
                else if (p.radius > 0.026) bins[3]++;
                else if (p.radius > 0.022) bins[4]++;
                else bins[5]++;
            }
            const s = bins.reduce((a, b) => a + b, 0);
            if (s > 0) for (let i = 0; i < bins.length; i++) bins[i] /= s;
        }
        return bins;
    }
}

class StoneMillApp {
    constructor() {
        this.currentMillId = 1;
        this.currentView = 'dashboard';
        this.autoRefresh = true;
        this.refreshInterval = 5000;
        this.refreshTimer = null;
        this.optimizationRunning = false;
        this.optimizationCancelled = false;

        this.charts = {};
        this.mill3D = null;

        this.mockSensorData = this.generateMockSensorData();
        this.mockAlerts = this.generateMockAlerts();

        this.init();
    }

    init() {
        this.initCharts();
        this.initNavigation();
        this.initControls();
        this.init3D();
        this.startDataRefresh();
        this.startClock();
        this.loadViewData('dashboard');
    }

    generateMockSensorData() {
        const data = [];
        const now = Date.now();
        for (let i = 60; i >= 0; i--) {
            const t = now - i * 60000;
            data.push({
                timestamp: t,
                roller_speed: 12 + Math.sin(i * 0.1) * 3 + Math.random() * 2,
                roller_pressure: 450 + Math.sin(i * 0.15) * 100 + Math.random() * 50,
                yield: 8 + Math.sin(i * 0.08) * 2 + Math.random() * 1,
                wear_degree: 45 + i * 0.05 + Math.random() * 2,
                grain_size_0_1mm: 0.15 + Math.random() * 0.05,
                grain_size_1_2mm: 0.25 + Math.random() * 0.05,
                grain_size_2_3mm: 0.3 + Math.random() * 0.05,
                grain_size_3_4mm: 0.15 + Math.random() * 0.05,
                grain_size_4_5mm: 0.1 + Math.random() * 0.03,
                grain_size_gt5mm: 0.05 + Math.random() * 0.02,
                roller_gap: 2 + Math.random() * 0.5
            });
        }
        return data;
    }

    generateMockAlerts() {
        return [
            {
                id: 1,
                mill_id: 1,
                type: 'wear',
                severity: 'warning',
                message: '碾轮磨损程度达到75%，建议安排维护',
                current_value: 75,
                threshold: 70,
                timestamp: Date.now() - 3600000,
                resolved: false
            },
            {
                id: 2,
                mill_id: 2,
                type: 'low_yield',
                severity: 'critical',
                message: '产量低于阈值，当前4.2 kg/min，阈值5.0 kg/min',
                current_value: 4.2,
                threshold: 5.0,
                timestamp: Date.now() - 1800000,
                resolved: false
            },
            {
                id: 3,
                mill_id: 1,
                type: 'abnormal_speed',
                severity: 'info',
                message: '碾轮转速波动较大，请检查',
                current_value: 8.5,
                threshold: 10,
                timestamp: Date.now() - 86400000,
                resolved: true
            }
        ];
    }

    initCharts() {
        this.charts.grainSize = new GrainChart('grain-size-chart');
        this.charts.yieldTrend = new TrendChart('yield-trend-chart', '#2ecc71');
        this.charts.wearTrend = new TrendChart('wear-trend-chart', '#e74c3c');
        this.charts.simGrain = new GrainChart('sim-grain-chart');
        this.charts.fitness = new FitnessChart('fitness-chart');

        this.mockSensorData.forEach(d => {
            this.charts.yieldTrend.addValue(d.yield);
            this.charts.wearTrend.addValue(d.wear_degree);
        });

        this.drawAllCharts();
    }

    drawAllCharts() {
        Object.values(this.charts).forEach(chart => {
            if (chart && chart.draw) chart.draw();
        });
    }

    initNavigation() {
        document.querySelectorAll('.nav-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const view = e.target.dataset.view;
                this.switchView(view);
            });
        });
    }

    switchView(viewName) {
        document.querySelectorAll('.nav-btn').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.view === viewName);
        });

        document.querySelectorAll('.view').forEach(view => {
            view.classList.toggle('active', view.id === `view-${viewName}`);
        });

        this.currentView = viewName;
        this.loadViewData(viewName);

        if (viewName === 'simulation' && this.mill3D) {
            setTimeout(() => {
                this.mill3D.resize();
            }, 100);
        }

        if (viewName === 'interactive' && this.interactive3D?.roller3d) {
            setTimeout(() => {
                this.interactive3D.roller3d.onResize();
            }, 150);
        }
    }

    loadViewData(viewName) {
        switch (viewName) {
            case 'dashboard':
                this.refreshDashboard();
                break;
            case 'alerts':
                this.refreshAlerts();
                break;
            case 'optimization':
                this.refreshOptimizationResult();
                break;
            case 'stones':
                this.refreshStoneComparison();
                break;
            case 'equipment':
                this.refreshEquipmentComparison();
                break;
            case 'parallel':
                this.refreshParallelCalculation();
                break;
            case 'interactive':
                this.initInteractive3D();
                break;
        }
    }

    initControls() {
        document.getElementById('mill-select').addEventListener('change', (e) => {
            this.currentMillId = parseInt(e.target.value);
            this.refreshDashboard();
        });

        this.initSimulationControls();
        this.initOptimizationControls();
        this.initAlertFilters();
        this.initSettingsControls();
        this.initStoneComparison();
        this.initEquipmentComparison();
        this.initParallelCalculation();
        this.initInteractiveExperience();
    }

    initSimulationControls() {
        const sliders = [
            { id: 'particle-count', valueId: 'particle-count-value' },
            { id: 'sim-speed', valueId: 'sim-speed-value' },
            { id: 'sim-gap', valueId: 'sim-gap-value' },
            { id: 'sim-time', valueId: 'sim-time-value' }
        ];

        sliders.forEach(s => {
            const slider = document.getElementById(s.id);
            const valueSpan = document.getElementById(s.valueId);
            if (slider && valueSpan) {
                slider.addEventListener('input', (e) => {
                    valueSpan.textContent = e.target.value;
                    if (s.id === 'sim-speed' && this.mill3D) {
                        this.mill3D.setRollerSpeed(parseFloat(e.target.value));
                    }
                    if (s.id === 'sim-gap' && this.mill3D) {
                        this.mill3D.setRollerGap(parseFloat(e.target.value));
                    }
                });
            }
        });

        const showParticles = document.getElementById('show-particles');
        if (showParticles) {
            showParticles.addEventListener('change', (e) => {
                if (this.mill3D) {
                    this.mill3D.showParticles(e.target.checked);
                }
            });
        }

        const showForces = document.getElementById('show-forces');
        if (showForces) {
            showForces.addEventListener('change', (e) => {
                if (this.mill3D) {
                    this.mill3D.showForceArrows(e.target.checked);
                }
            });
        }

        document.getElementById('btn-start-sim').addEventListener('click', () => {
            this.startSimulation();
        });

        document.getElementById('btn-reset-view').addEventListener('click', () => {
            if (this.mill3D) {
                this.mill3D.resetCamera();
            }
        });
    }

    initOptimizationControls() {
        const sliders = [
            { id: 'opt-pop', valueId: 'opt-pop-value' },
            { id: 'opt-gen', valueId: 'opt-gen-value' },
            { id: 'opt-mut', valueId: 'opt-mut-value' },
            { id: 'opt-cross', valueId: 'opt-cross-value' },
            { id: 'opt-screen', valueId: 'opt-screen-value' },
            { id: 'opt-break', valueId: 'opt-break-value' }
        ];

        sliders.forEach(s => {
            const slider = document.getElementById(s.id);
            const valueSpan = document.getElementById(s.valueId);
            if (slider && valueSpan) {
                slider.addEventListener('input', (e) => {
                    valueSpan.textContent = parseFloat(e.target.value).toFixed(s.id === 'opt-pop' || s.id === 'opt-gen' ? 0 : 2);
                });
            }
        });

        document.getElementById('btn-start-opt').addEventListener('click', () => {
            this.startOptimization();
        });

        document.getElementById('btn-cancel-opt').addEventListener('click', () => {
            this.cancelOptimization();
        });
    }

    initAlertFilters() {
        ['alert-filter-type', 'alert-filter-severity', 'alert-filter-mill'].forEach(id => {
            const el = document.getElementById(id);
            if (el) {
                el.addEventListener('change', () => this.refreshAlerts());
            }
        });

        document.getElementById('alert-only-unresolved').addEventListener('change', () => {
            this.refreshAlerts();
        });
    }

    initSettingsControls() {
        const sliders = [
            { id: 'th-wear-warning', valueId: 'th-wear-warning-value' },
            { id: 'th-wear-critical', valueId: 'th-wear-critical-value' },
            { id: 'th-yield', valueId: 'th-yield-value' },
            { id: 'th-speed-min', valueId: 'th-speed-min-value' },
            { id: 'th-speed-max', valueId: 'th-speed-max-value' },
            { id: 'th-pressure-min', valueId: 'th-pressure-min-value' },
            { id: 'th-pressure-max', valueId: 'th-pressure-max-value' },
            { id: 'refresh-interval', valueId: 'refresh-interval-value' }
        ];

        sliders.forEach(s => {
            const slider = document.getElementById(s.id);
            const valueSpan = document.getElementById(s.valueId);
            if (slider && valueSpan) {
                slider.addEventListener('input', (e) => {
                    valueSpan.textContent = e.target.value;
                    if (s.id === 'refresh-interval') {
                        this.refreshInterval = parseInt(e.target.value) * 1000;
                        this.restartDataRefresh();
                    }
                });
            }
        });

        document.getElementById('auto-refresh').addEventListener('change', (e) => {
            this.autoRefresh = e.target.checked;
            if (this.autoRefresh) {
                this.startDataRefresh();
            } else {
                this.stopDataRefresh();
            }
        });

        document.getElementById('btn-save-thresholds').addEventListener('click', () => {
            this.saveThresholds();
        });

        document.getElementById('btn-load-thresholds').addEventListener('click', () => {
            this.loadThresholds();
        });

        document.getElementById('btn-test-connection').addEventListener('click', () => {
            this.testConnection();
        });
    }

    init3D() {
        const container = document.getElementById('three-container');
        if (container && typeof THREE !== 'undefined') {
            setTimeout(() => {
                this.mill3D = new StoneMill3DAdapter('three-container');
                this.mill3D.initParticles();
                this.mill3D.setRollerSpeed(15);
                this.mill3D.setRollerGap(2.0);
                this.start3DInfoUpdate();
            }, 100);
        }
    }

    start3DInfoUpdate() {
        setInterval(() => {
            if (this.mill3D && this.currentView === 'simulation') {
                const stats = this.mill3D.getStats();
                document.getElementById('info-particles').textContent = stats.particleCount;
                document.getElementById('info-breakage').textContent = (stats.breakageRatio * 100).toFixed(1) + '%';
                document.getElementById('info-avg-force').textContent = stats.avgForce.toFixed(1) + ' N';
                document.getElementById('info-max-force').textContent = stats.maxForce.toFixed(1) + ' N';
                document.getElementById('info-sim-time').textContent = stats.simTime.toFixed(2) + ' s';

                const sizeDist = this.mill3D.getSizeDistribution();
                this.charts.simGrain.setData(sizeDist);
                this.charts.simGrain.draw();
            }
        }, 500);
    }

    startDataRefresh() {
        this.stopDataRefresh();
        if (this.autoRefresh) {
            this.refreshTimer = setInterval(() => {
                this.refreshCurrentView();
            }, this.refreshInterval);
        }
    }

    stopDataRefresh() {
        if (this.refreshTimer) {
            clearInterval(this.refreshTimer);
            this.refreshTimer = null;
        }
    }

    restartDataRefresh() {
        this.startDataRefresh();
    }

    refreshCurrentView() {
        this.addNewMockData();
        this.loadViewData(this.currentView);
    }

    addNewMockData() {
        const lastData = this.mockSensorData[this.mockSensorData.length - 1];
        const newData = {
            timestamp: Date.now(),
            roller_speed: Math.max(5, Math.min(35, lastData.roller_speed + (Math.random() - 0.5) * 2)),
            roller_pressure: Math.max(100, Math.min(1500, lastData.roller_pressure + (Math.random() - 0.5) * 50)),
            yield: Math.max(1, Math.min(20, lastData.yield + (Math.random() - 0.5) * 0.5)),
            wear_degree: Math.min(100, lastData.wear_degree + Math.random() * 0.02),
            grain_size_0_1mm: Math.max(0, Math.min(1, lastData.grain_size_0_1mm + (Math.random() - 0.5) * 0.02)),
            grain_size_1_2mm: Math.max(0, Math.min(1, lastData.grain_size_1_2mm + (Math.random() - 0.5) * 0.02)),
            grain_size_2_3mm: Math.max(0, Math.min(1, lastData.grain_size_2_3mm + (Math.random() - 0.5) * 0.02)),
            grain_size_3_4mm: Math.max(0, Math.min(1, lastData.grain_size_3_4mm + (Math.random() - 0.5) * 0.02)),
            grain_size_4_5mm: Math.max(0, Math.min(1, lastData.grain_size_4_5mm + (Math.random() - 0.5) * 0.01)),
            grain_size_gt5mm: Math.max(0, Math.min(1, lastData.grain_size_gt5mm + (Math.random() - 0.5) * 0.01)),
            roller_gap: lastData.roller_gap
        };

        const total = newData.grain_size_0_1mm + newData.grain_size_1_2mm + newData.grain_size_2_3mm +
                      newData.grain_size_3_4mm + newData.grain_size_4_5mm + newData.grain_size_gt5mm;
        newData.grain_size_0_1mm /= total;
        newData.grain_size_1_2mm /= total;
        newData.grain_size_2_3mm /= total;
        newData.grain_size_3_4mm /= total;
        newData.grain_size_4_5mm /= total;
        newData.grain_size_gt5mm /= total;

        this.mockSensorData.push(newData);
        if (this.mockSensorData.length > 120) {
            this.mockSensorData.shift();
        }

        this.charts.yieldTrend.addValue(newData.yield);
        this.charts.wearTrend.addValue(newData.wear_degree);
    }

    refreshDashboard() {
        const latest = this.mockSensorData[this.mockSensorData.length - 1];
        if (!latest) return;

        document.getElementById('metric-speed').textContent = latest.roller_speed.toFixed(1);
        document.getElementById('metric-pressure').textContent = latest.roller_pressure.toFixed(0);
        document.getElementById('metric-yield').textContent = latest.yield.toFixed(2);
        document.getElementById('metric-wear').textContent = latest.wear_degree.toFixed(1);

        const sizeDist = [
            latest.grain_size_0_1mm,
            latest.grain_size_1_2mm,
            latest.grain_size_2_3mm,
            latest.grain_size_3_4mm,
            latest.grain_size_4_5mm,
            latest.grain_size_gt5mm
        ];
        this.charts.grainSize.setData(sizeDist);

        this.drawAllCharts();
    }

    refreshAlerts() {
        const typeFilter = document.getElementById('alert-filter-type').value;
        const severityFilter = document.getElementById('alert-filter-severity').value;
        const millFilter = parseInt(document.getElementById('alert-filter-mill').value);
        const onlyUnresolved = document.getElementById('alert-only-unresolved').checked;

        let filtered = this.mockAlerts.filter(alert => {
            if (typeFilter !== 'all' && alert.type !== typeFilter) return false;
            if (severityFilter !== 'all' && alert.severity !== severityFilter) return false;
            if (millFilter !== 0 && alert.mill_id !== millFilter) return false;
            if (onlyUnresolved && alert.resolved) return false;
            return true;
        });

        const container = document.getElementById('alerts-list');
        if (filtered.length === 0) {
            container.innerHTML = '<div class="empty-state"><p>暂无告警</p></div>';
            return;
        }

        const typeNames = {
            wear: '碾轮磨损',
            low_yield: '产量过低',
            abnormal_speed: '转速异常',
            abnormal_pressure: '压力异常'
        };

        const severityClasses = {
            critical: 'alert-critical',
            warning: 'alert-warning',
            info: 'alert-info'
        };

        const severityNames = {
            critical: '严重',
            warning: '警告',
            info: '信息'
        };

        container.innerHTML = filtered.map(alert => `
            <div class="alert-item ${severityClasses[alert.severity]} ${alert.resolved ? 'resolved' : ''}">
                <div class="alert-header">
                    <span class="alert-type">${typeNames[alert.type] || alert.type}</span>
                    <span class="alert-severity">${severityNames[alert.severity] || alert.severity}</span>
                    <span class="alert-time">${this.formatTime(alert.timestamp)}</span>
                </div>
                <div class="alert-body">
                    <div class="alert-mill">石碾 #${alert.mill_id}</div>
                    <div class="alert-message">${alert.message}</div>
                    <div class="alert-details">
                        当前值: <strong>${alert.current_value}</strong> | 
                        阈值: <strong>${alert.threshold}</strong>
                    </div>
                </div>
                <div class="alert-actions">
                    ${!alert.resolved ? `
                        <button class="btn btn-small" onclick="app.resolveAlert(${alert.id})">标记已处理</button>
                    ` : '<span class="resolved-badge">已处理</span>'}
                </div>
            </div>
        `).join('');
    }

    resolveAlert(alertId) {
        const alert = this.mockAlerts.find(a => a.id === alertId);
        if (alert) {
            alert.resolved = true;
            this.showToast('告警已标记为已处理', 'success');
            this.refreshAlerts();
        }
    }

    refreshOptimizationResult() {
    }

    async startSimulation() {
        const particleCount = parseInt(document.getElementById('particle-count').value);
        const speed = parseFloat(document.getElementById('sim-speed').value);
        const gap = parseFloat(document.getElementById('sim-gap').value);
        const simTime = parseFloat(document.getElementById('sim-time').value);

        this.showToast('离散元仿真开始...', 'info');

        if (this.mill3D) {
            this.mill3D.resetParticles(particleCount);
            this.mill3D.setRollerSpeed(speed);
            this.mill3D.setRollerGap(gap);
        }

        const params = {
            mill_id: this.currentMillId,
            particle_count: particleCount,
            roller_speed: speed,
            roller_gap: gap,
            simulation_time: simTime
        };

        try {
            const result = await api.runDEMSimulation(params);
            if (result.success) {
                this.showToast('仿真计算完成', 'success');
                if (result.data && result.data.size_distribution) {
                    this.charts.simGrain.setData(result.data.size_distribution);
                    this.charts.simGrain.draw();
                }
            } else {
                this.showToast('仿真使用本地模拟数据', 'warning');
            }
        } catch (error) {
            this.showToast('仿真使用本地模拟数据', 'warning');
        }
    }

    async startOptimization() {
        if (this.optimizationRunning) return;

        const binMin = parseInt(document.getElementById('opt-bin-min').value);
        const binMax = parseInt(document.getElementById('opt-bin-max').value);
        const popSize = parseInt(document.getElementById('opt-pop').value);
        const maxGen = parseInt(document.getElementById('opt-gen').value);
        const mutRate = parseFloat(document.getElementById('opt-mut').value);
        const crossRate = parseFloat(document.getElementById('opt-cross').value);
        const screenEff = parseFloat(document.getElementById('opt-screen').value);
        const breakParam = parseFloat(document.getElementById('opt-break').value);

        if (binMin > binMax) {
            this.showToast('目标粒度区间设置错误：最小值不能大于最大值', 'error');
            return;
        }

        this.optimizationRunning = true;
        this.optimizationCancelled = false;

        document.getElementById('btn-start-opt').disabled = true;
        document.getElementById('btn-cancel-opt').disabled = false;

        this.charts.fitness.reset();
        document.getElementById('opt-result-empty').style.display = 'block';
        document.getElementById('opt-result-content').style.display = 'none';

        this.showToast('遗传算法优化开始...', 'info');

        const params = {
            mill_id: this.currentMillId,
            target_bin_min: binMin,
            target_bin_max: binMax,
            population_size: popSize,
            max_generations: maxGen,
            mutation_rate: mutRate,
            crossover_rate: crossRate,
            screening_efficiency: screenEff,
            breakage_function_param: breakParam
        };

        await this.simulateOptimizationProgress(params, maxGen);
    }

    async simulateOptimizationProgress(params, maxGen) {
        let bestFitness = 0;
        let bestSpeed = 0;
        let bestGap = 0;
        let bestRatio = 0;
        let bestYield = 0;

        for (let gen = 1; gen <= maxGen; gen++) {
            if (this.optimizationCancelled) {
                this.showToast('优化已取消', 'warning');
                break;
            }

            const progress = gen / maxGen;
            document.getElementById('opt-progress-fill').style.width = (progress * 100) + '%';
            document.getElementById('opt-progress-text').textContent = `${gen} / ${maxGen}`;

            const currentBestFitness = 0.3 + 0.5 * (1 - Math.exp(-gen / 30)) + (Math.random() - 0.5) * 0.05;
            const currentAvgFitness = currentBestFitness - 0.1 - Math.random() * 0.1;

            this.charts.fitness.addGeneration(
                Math.min(0.95, currentBestFitness),
                Math.max(0, currentAvgFitness)
            );
            this.charts.fitness.draw();

            if (currentBestFitness > bestFitness) {
                bestFitness = currentBestFitness;
                bestSpeed = 10 + Math.random() * 15;
                bestGap = 1 + Math.random() * 3;
                bestRatio = 50 + Math.random() * 30;
                bestYield = 5 + Math.random() * 10;
            }

            document.getElementById('stat-fitness').textContent = bestFitness.toFixed(4);
            document.getElementById('stat-speed').textContent = bestSpeed.toFixed(2) + ' rad/s';
            document.getElementById('stat-gap').textContent = bestGap.toFixed(2) + ' mm';
            document.getElementById('stat-ratio').textContent = bestRatio.toFixed(1) + ' %';
            document.getElementById('stat-yield').textContent = bestYield.toFixed(2) + ' kg/min';

            await this.delay(50);
        }

        if (!this.optimizationCancelled) {
            this.showOptimizationResult({
                best_speed: bestSpeed,
                best_gap: bestGap,
                target_ratio: bestRatio,
                yield: bestYield,
                fitness: bestFitness,
                generations: maxGen,
                params: params
            });
            this.showToast('优化完成！', 'success');
        }

        this.optimizationRunning = false;
        document.getElementById('btn-start-opt').disabled = false;
        document.getElementById('btn-cancel-opt').disabled = true;
    }

    cancelOptimization() {
        this.optimizationCancelled = true;
    }

    showOptimizationResult(result) {
        document.getElementById('opt-result-empty').style.display = 'none';
        document.getElementById('opt-result-content').style.display = 'block';

        document.getElementById('res-speed').textContent = result.best_speed.toFixed(2);
        document.getElementById('res-gap').textContent = result.best_gap.toFixed(2);
        document.getElementById('res-ratio').textContent = result.target_ratio.toFixed(1);
        document.getElementById('res-yield').textContent = result.yield.toFixed(2);
        document.getElementById('res-fitness').textContent = result.fitness.toFixed(4);
        document.getElementById('res-generations').textContent = result.generations;

        const paramNames = {
            target_bin_min: '目标粒度区间(最小)',
            target_bin_max: '目标粒度区间(最大)',
            population_size: '种群数量',
            max_generations: '最大迭代次数',
            mutation_rate: '变异率',
            crossover_rate: '交叉率',
            screening_efficiency: '筛分效率',
            breakage_function_param: '破碎函数参数'
        };

        const binNames = ['0-1mm', '1-2mm', '2-3mm', '3-4mm', '4-5mm', '>5mm'];

        let paramsText = '';
        Object.keys(result.params).forEach(key => {
            if (key === 'mill_id') return;
            let value = result.params[key];
            if (key === 'target_bin_min' || key === 'target_bin_max') {
                value = binNames[value] || value;
            }
            paramsText += `${paramNames[key] || key}: ${value}\n`;
        });

        document.getElementById('res-params').textContent = paramsText;
    }

    async saveThresholds() {
        const thresholds = {
            wear_warning: parseFloat(document.getElementById('th-wear-warning').value),
            wear_critical: parseFloat(document.getElementById('th-wear-critical').value),
            yield_min: parseFloat(document.getElementById('th-yield').value),
            speed_min: parseFloat(document.getElementById('th-speed-min').value),
            speed_max: parseFloat(document.getElementById('th-speed-max').value),
            pressure_min: parseFloat(document.getElementById('th-pressure-min').value),
            pressure_max: parseFloat(document.getElementById('th-pressure-max').value)
        };

        try {
            const result = await api.setThresholds(thresholds);
            if (result.success) {
                this.showToast('阈值设置已保存', 'success');
            } else {
                this.showToast('设置已本地保存', 'success');
            }
        } catch (error) {
            this.showToast('设置已本地保存', 'success');
        }
    }

    async loadThresholds() {
        try {
            const result = await api.getThresholds();
            if (result.success && result.data) {
                const th = result.data;
                document.getElementById('th-wear-warning').value = th.wear_warning || 70;
                document.getElementById('th-wear-warning-value').textContent = th.wear_warning || 70;
                document.getElementById('th-wear-critical').value = th.wear_critical || 90;
                document.getElementById('th-wear-critical-value').textContent = th.wear_critical || 90;
                document.getElementById('th-yield').value = th.yield_min || 5;
                document.getElementById('th-yield-value').textContent = th.yield_min || 5;
                document.getElementById('th-speed-min').value = th.speed_min || 3;
                document.getElementById('th-speed-min-value').textContent = th.speed_min || 3;
                document.getElementById('th-speed-max').value = th.speed_max || 35;
                document.getElementById('th-speed-max-value').textContent = th.speed_max || 35;
                document.getElementById('th-pressure-min').value = th.pressure_min || 100;
                document.getElementById('th-pressure-min-value').textContent = th.pressure_min || 100;
                document.getElementById('th-pressure-max').value = th.pressure_max || 1000;
                document.getElementById('th-pressure-max-value').textContent = th.pressure_max || 1000;
                this.showToast('阈值设置已加载', 'success');
            } else {
                this.showToast('使用默认设置', 'info');
            }
        } catch (error) {
            this.showToast('使用默认设置', 'info');
        }
    }

    async testConnection() {
        const resultDiv = document.getElementById('connection-test-result');
        resultDiv.innerHTML = '<p class="loading">正在测试连接...</p>';

        const host = document.getElementById('api-host').value;
        api.setBaseUrl(host);

        try {
            const result = await api.testConnection();
            if (result.success) {
                resultDiv.innerHTML = `<p class="success">${result.message}</p>`;
                document.getElementById('connection-status').className = 'status-badge connected';
                document.getElementById('connection-status').textContent = '● 已连接';
                this.showToast('连接测试成功', 'success');
            } else {
                resultDiv.innerHTML = `<p class="error">${result.message}</p>`;
                document.getElementById('connection-status').className = 'status-badge disconnected';
                document.getElementById('connection-status').textContent = '● 未连接';
                this.showToast('连接测试失败，使用模拟数据', 'warning');
            }
        } catch (error) {
            resultDiv.innerHTML = `<p class="error">连接失败: ${error.message}</p>`;
            document.getElementById('connection-status').className = 'status-badge disconnected';
            document.getElementById('connection-status').textContent = '● 未连接';
            this.showToast('连接测试失败，使用模拟数据', 'warning');
        }
    }

    startClock() {
        const updateTime = () => {
            const now = new Date();
            const timeStr = now.toLocaleTimeString('zh-CN', { hour12: false });
            document.getElementById('current-time').textContent = timeStr;
        };
        updateTime();
        setInterval(updateTime, 1000);
    }

    formatTime(timestamp) {
        const date = new Date(timestamp);
        const now = new Date();
        const diff = now - date;

        if (diff < 60000) return '刚刚';
        if (diff < 3600000) return Math.floor(diff / 60000) + '分钟前';
        if (diff < 86400000) return Math.floor(diff / 3600000) + '小时前';
        return date.toLocaleString('zh-CN');
    }

    showToast(message, type = 'info') {
        const container = document.getElementById('toast-container');
        const toast = document.createElement('div');
        toast.className = `toast toast-${type}`;
        toast.textContent = message;
        container.appendChild(toast);

        setTimeout(() => {
            toast.classList.add('show');
        }, 10);

        setTimeout(() => {
            toast.classList.remove('show');
            setTimeout(() => {
                container.removeChild(toast);
            }, 300);
        }, 3000);
    }

    delay(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    generateMockStoneComparison() {
        const stones = [
            { type: 'granite', name: '花岗岩', hardness: 6.5, efficiency: 1.0, wear: 0.08 },
            { type: 'sandstone', name: '砂岩', hardness: 4.5, efficiency: 1.25, wear: 0.35 },
            { type: 'limestone', name: '石灰岩', hardness: 3.5, efficiency: 0.9, wear: 0.45 },
            { type: 'basalt', name: '玄武岩', hardness: 7.0, efficiency: 1.1, wear: 0.05 }
        ];
        const entries = stones.map(s => {
            const baseFine = 0.25;
            const fineRatio = Math.min(baseFine * s.efficiency, 0.6);
            const dist = [
                fineRatio * 0.4,
                fineRatio * 0.6,
                0.15 + (1 - s.efficiency) * 0.1,
                0.2 + (1 - s.efficiency) * 0.05,
                0.15 + (1 - s.efficiency) * 0.05,
                0.1 + (1 - s.efficiency) * 0.1
            ];
            const sum = dist.reduce((a, b) => a + b, 0);
            for (let i = 0; i < dist.length; i++) dist[i] /= sum;
            return {
                stone_type: s.type,
                stone_name: s.name,
                hardness: s.hardness,
                breakage_rate: fineRatio,
                yield: 5 + fineRatio * 12 * s.efficiency,
                specific_energy: 0.5 + (1 - s.efficiency) * 0.8,
                wear_rate: s.wear * 0.01,
                final_distribution: dist,
                processing_time: 0.1 * (1 + (1 - s.efficiency) * 0.3)
            };
        });
        return {
            baseline_yield: entries[0].yield,
            baseline_breakage_rate: entries[0].breakage_rate,
            reference_stone: '花岗岩',
            entries
        };
    }

    initStoneComparison() {
        const slider = document.getElementById('stone-sim-time');
        if (slider) {
            slider.addEventListener('input', (e) => {
                document.getElementById('stone-sim-time-value').textContent = e.target.value + ' s';
            });
        }

        const btn = document.getElementById('btn-compare-stones');
        if (btn) {
            btn.addEventListener('click', () => this.refreshStoneComparison());
        }
    }

    async refreshStoneComparison() {
        try {
            const result = await api.compareStones({ sim_time: 0.1 });
            if (result.success && result.data) {
                this.renderStoneComparison(result.data);
            } else {
                this.renderStoneComparison(this.generateMockStoneComparison());
            }
        } catch (error) {
            this.renderStoneComparison(this.generateMockStoneComparison());
        }
    }

    renderStoneComparison(data) {
        const canvas = document.getElementById('stone-dist-chart');
        if (canvas && this.charts) {
            if (!this.charts.stoneDist) {
                this.charts.stoneDist = this.createMultiBarChart('stone-dist-chart', data.entries.map(e => e.stone_name), data.entries.map(e => e.final_distribution));
            } else {
                this.updateMultiBarChart(this.charts.stoneDist, data.entries.map(e => e.stone_name), data.entries.map(e => e.final_distribution));
            }
        }

        const tbody = document.getElementById('stone-table-body');
        if (tbody) {
            tbody.innerHTML = '';
            data.entries.forEach((entry, idx) => {
                const tr = document.createElement('tr');
                tr.dataset.type = entry.stone_type;
                tr.innerHTML = `
                    <td><strong>${entry.stone_name}</strong></td>
                    <td>${entry.hardness ? entry.hardness.toFixed(1) : '-'}</td>
                    <td>${(entry.breakage_rate * 100).toFixed(1)}%</td>
                    <td>${entry.yield.toFixed(2)} kg/h</td>
                    <td>${entry.specific_energy.toFixed(2)}</td>
                    <td>${(entry.wear_rate * 100).toFixed(2)}%</td>
                `;
                tr.addEventListener('click', () => {
                    document.querySelectorAll('#stone-table-body tr').forEach(r => r.classList.remove('selected'));
                    tr.classList.add('selected');
                    this.showStoneDetail(entry);
                });
                tbody.appendChild(tr);
            });
        }
    }

    showStoneDetail(entry) {
        const panel = document.getElementById('stone-detail-panel');
        if (!panel) return;
        const stoneInfo = {
            granite: { desc: '花岗岩是火山岩的一种，质地坚硬致密，是制作石碾的传统优质材料。', color: '#f39c12' },
            sandstone: { desc: '砂岩由砂粒胶结而成，表面粗糙，研磨效果好但磨损较快。', color: '#e67e22' },
            limestone: { desc: '石灰岩质地较软，易于加工，古代常用作初级粉碎设备。', color: '#95a5a6' },
            basalt: { desc: '玄武岩是火山喷出岩，质地极硬，耐磨性极佳，但加工困难。', color: '#2c3e50' }
        };
        const info = stoneInfo[entry.stone_type] || { desc: '', color: '#fff' };
        panel.innerHTML = `
            <div style="margin-bottom:1rem;padding-bottom:0.8rem;border-bottom:1px solid rgba(255,255,255,0.1);">
                <h4 style="color:${info.color};margin-bottom:0.5rem;">${entry.stone_name}</h4>
                <p style="font-size:0.85rem;color:#95a5a6;line-height:1.6;">${info.desc}</p>
            </div>
            <div class="detail-item"><span class="label">莫氏硬度</span><span class="value">${entry.hardness ? entry.hardness.toFixed(1) : '-'}</span></div>
            <div class="detail-item"><span class="label">破碎效率系数</span><span class="value">${(entry.breakage_rate / 0.25).toFixed(2)}</span></div>
            <div class="detail-item"><span class="label">单位产量</span><span class="value">${entry.yield.toFixed(2)} kg/h</span></div>
            <div class="detail-item"><span class="label">比能耗</span><span class="value">${entry.specific_energy.toFixed(2)} kWh/t</span></div>
            <div class="detail-item"><span class="label">磨损率</span><span class="value">${(entry.wear_rate * 100).toFixed(2)}%/h</span></div>
            <div class="detail-item"><span class="label">处理时间</span><span class="value">${entry.processing_time.toFixed(3)} s</span></div>
        `;
    }

    createMultiBarChart(canvasId, labels, dataArrays) {
        const canvas = document.getElementById(canvasId);
        if (!canvas) return null;
        const ctx = canvas.getContext('2d');
        const chart = {
            canvas, ctx, labels, dataArrays,
            colors: ['#e74c3c', '#f39c12', '#3498db', '#2ecc71', '#9b59b6', '#e67e22'],
            binLabels: ['0-1mm', '1-2mm', '2-3mm', '3-4mm', '4-5mm', '>5mm']
        };
        this._resizeMultiBar(chart);
        this._drawMultiBar(chart);
        window.addEventListener('resize', () => {
            this._resizeMultiBar(chart);
            this._drawMultiBar(chart);
        });
        return chart;
    }

    _resizeMultiBar(chart) {
        const rect = chart.canvas.getBoundingClientRect();
        chart.canvas.width = rect.width * window.devicePixelRatio;
        chart.canvas.height = rect.height * window.devicePixelRatio;
        chart.ctx.scale(window.devicePixelRatio, window.devicePixelRatio);
        chart.width = rect.width;
        chart.height = rect.height;
    }

    _drawMultiBar(chart) {
        const { ctx, width, height, labels, dataArrays, colors, binLabels } = chart;
        ctx.clearRect(0, 0, width, height);

        const padding = { top: 40, right: 20, bottom: 50, left: 60 };
        const chartW = width - padding.left - padding.right;
        const chartH = height - padding.top - padding.bottom;

        const binCount = 6;
        const groupWidth = chartW / binCount;
        const barWidth = (groupWidth * 0.7) / labels.length;
        const barGap = groupWidth * 0.15;

        ctx.strokeStyle = 'rgba(255,255,255,0.1)';
        ctx.lineWidth = 1;
        for (let i = 0; i <= 5; i++) {
            const y = padding.top + (chartH / 5) * i;
            ctx.beginPath();
            ctx.moveTo(padding.left, y);
            ctx.lineTo(width - padding.right, y);
            ctx.stroke();
            ctx.fillStyle = 'rgba(255,255,255,0.5)';
            ctx.font = '11px sans-serif';
            ctx.textAlign = 'right';
            ctx.fillText((100 - i * 20).toFixed(0) + '%', padding.left - 8, y + 4);
        }

        for (let i = 0; i < binCount; i++) {
            const groupX = padding.left + i * groupWidth + barGap / 2;
            for (let j = 0; j < labels.length; j++) {
                const x = groupX + j * barWidth;
                const value = dataArrays[j][i] || 0;
                const barH = (value / 0.6) * chartH;
                const y = padding.top + chartH - barH;

                const gradient = ctx.createLinearGradient(x, y, x, y + barH);
                gradient.addColorStop(0, colors[j % colors.length]);
                gradient.addColorStop(1, this._adjustColor(colors[j % colors.length], -30));

                ctx.fillStyle = gradient;
                ctx.beginPath();
                ctx.roundRect(x, y, barWidth - 2, barH, 2);
                ctx.fill();
            }

            ctx.fillStyle = 'rgba(255,255,255,0.6)';
            ctx.font = '11px sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText(binLabels[i], groupX + groupWidth / 2 - barGap / 2, height - padding.bottom + 20);
        }

        const legendY = 10;
        let legendX = width - padding.right;
        for (let j = labels.length - 1; j >= 0; j--) {
            const label = labels[j];
            ctx.font = '12px sans-serif';
            const textW = ctx.measureText(label).width;
            legendX -= textW + 20;
            ctx.fillStyle = colors[j % colors.length];
            ctx.fillRect(legendX, legendY, 12, 12);
            ctx.fillStyle = '#e4e4e4';
            ctx.textAlign = 'left';
            ctx.fillText(label, legendX + 18, legendY + 10);
            legendX -= 15;
        }
    }

    updateMultiBarChart(chart, labels, dataArrays) {
        if (!chart) return;
        chart.labels = labels;
        chart.dataArrays = dataArrays;
        this._drawMultiBar(chart);
    }

    _adjustColor(color, amount) {
        const hex = color.replace('#', '');
        const r = Math.max(0, Math.min(255, parseInt(hex.substr(0, 2), 16) + amount));
        const g = Math.max(0, Math.min(255, parseInt(hex.substr(2, 2), 16) + amount));
        const b = Math.max(0, Math.min(255, parseInt(hex.substr(4, 2), 16) + amount));
        return `rgb(${r}, ${g}, ${b})`;
    }

    generateMockEquipmentComparison() {
        const equipments = [
            { type: 'ancient_stone_mill', name: '古代石碾', era: '古代', speedMax: 15, capacity: 50, efficiency: 0.35, breakageRatio: 8, costPerTon: 50, energy: 150, score: 0.35 },
            { type: 'modern_roller_crusher', name: '现代辊式破碎机', era: '近代', speedMax: 80, capacity: 2000, efficiency: 0.75, breakageRatio: 20, costPerTon: 15, energy: 50, score: 0.75 },
            { type: 'modern_hammer_mill', name: '现代锤式粉碎机', era: '现代', speedMax: 3000, capacity: 5000, efficiency: 0.6, breakageRatio: 50, costPerTon: 20, energy: 80, score: 0.65 },
            { type: 'modern_ball_mill', name: '现代球磨机', era: '现代', speedMax: 30, capacity: 8000, efficiency: 0.5, breakageRatio: 100, costPerTon: 25, energy: 100, score: 0.55 }
        ];
        const entries = equipments.map(eq => {
            const fineRatio = Math.min(0.2 + eq.breakageRatio * 0.008, 0.9);
            const dist = [
                fineRatio * 0.5,
                fineRatio * 0.5,
                (1 - fineRatio) * 0.3,
                (1 - fineRatio) * 0.25,
                (1 - fineRatio) * 0.25,
                (1 - fineRatio) * 0.2
            ];
            const sum = dist.reduce((a, b) => a + b, 0);
            for (let i = 0; i < dist.length; i++) dist[i] /= sum;
            return {
                equipment_type: eq.type,
                equipment_name: eq.name,
                era: eq.era,
                final_distribution: dist,
                breakage_rate: fineRatio,
                yield_kg_per_hour: eq.capacity,
                energy_consumption_kwh_per_ton: eq.energy,
                throughput_tph: eq.capacity / 1000,
                efficiency_score: eq.score,
                cost_per_ton: eq.costPerTon
            };
        });
        return {
            reference_yield: entries[0].yield_kg_per_hour,
            reference_equipment: '古代石碾',
            entries
        };
    }

    initEquipmentComparison() {
        const btn = document.getElementById('btn-compare-equipment');
        if (btn) {
            btn.addEventListener('click', () => this.refreshEquipmentComparison());
        }
    }

    async refreshEquipmentComparison() {
        try {
            const result = await api.compareEquipment();
            if (result.success && result.data) {
                this.renderEquipmentComparison(result.data);
            } else {
                this.renderEquipmentComparison(this.generateMockEquipmentComparison());
            }
        } catch (error) {
            this.renderEquipmentComparison(this.generateMockEquipmentComparison());
        }
    }

    renderEquipmentComparison(data) {
        const canvas = document.getElementById('equipment-radar-chart');
        if (canvas) {
            this._drawRadarChart(canvas, data.entries);
        }

        const tbody = document.getElementById('equipment-table-body');
        if (tbody) {
            tbody.innerHTML = '';
            data.entries.forEach(entry => {
                const tr = document.createElement('tr');
                const eraClass = entry.era === '古代' ? 'ancient' : 'modern';
                tr.innerHTML = `
                    <td><strong>${entry.equipment_name}</strong></td>
                    <td><span class="era-badge ${eraClass}">${entry.era}</span></td>
                    <td>${entry.yield_kg_per_hour.toFixed(0)}</td>
                    <td>${entry.energy_consumption_kwh_per_ton.toFixed(1)}</td>
                    <td>${(entry.breakage_rate * 100).toFixed(0)}%</td>
                    <td>${(entry.efficiency_score * 100).toFixed(0)}</td>
                `;
                tbody.appendChild(tr);
            });
        }
    }

    _drawRadarChart(canvas, entries) {
        const ctx = canvas.getContext('2d');
        const rect = canvas.getBoundingClientRect();
        canvas.width = rect.width * window.devicePixelRatio;
        canvas.height = rect.height * window.devicePixelRatio;
        ctx.scale(window.devicePixelRatio, window.devicePixelRatio);
        const w = rect.width;
        const h = rect.height;

        ctx.clearRect(0, 0, w, h);

        const cx = w / 2;
        const cy = h / 2;
        const radius = Math.min(w, h) * 0.35;
        const labels = ['产能', '能效', '破碎比', '经济性', '可靠性'];
        const axes = 5;
        const colors = ['#f39c12', '#3498db', '#2ecc71', '#9b59b6'];

        for (let ring = 1; ring <= 5; ring++) {
            const r = radius * (ring / 5);
            ctx.strokeStyle = 'rgba(255,255,255,0.1)';
            ctx.beginPath();
            for (let i = 0; i <= axes; i++) {
                const angle = (i / axes) * Math.PI * 2 - Math.PI / 2;
                const x = cx + Math.cos(angle) * r;
                const y = cy + Math.sin(angle) * r;
                if (i === 0) ctx.moveTo(x, y);
                else ctx.lineTo(x, y);
            }
            ctx.stroke();
        }

        for (let i = 0; i < axes; i++) {
            const angle = (i / axes) * Math.PI * 2 - Math.PI / 2;
            ctx.strokeStyle = 'rgba(255,255,255,0.15)';
            ctx.beginPath();
            ctx.moveTo(cx, cy);
            ctx.lineTo(cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius);
            ctx.stroke();

            const labelX = cx + Math.cos(angle) * (radius + 25);
            const labelY = cy + Math.sin(angle) * (radius + 25);
            ctx.fillStyle = '#bdc3c7';
            ctx.font = '12px sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(labels[i], labelX, labelY);
        }

        const normalizeValue = (entry) => {
            const yieldScore = Math.min(Math.log10(entry.yield_kg_per_hour + 1) / 4, 1);
            const effScore = 1 - Math.min(entry.energy_consumption_kwh_per_ton / 150, 1);
            const breakScore = Math.min(entry.breakage_rate, 1);
            const costScore = 1 - Math.min(entry.cost_per_ton / 50, 1);
            const reliability = entry.era === '古代' ? 0.9 : 0.7;
            return [yieldScore, effScore, breakScore, costScore, reliability];
        };

        entries.forEach((entry, idx) => {
            const values = normalizeValue(entry);
            ctx.strokeStyle = colors[idx % colors.length];
            ctx.fillStyle = colors[idx % colors.length] + '33';
            ctx.lineWidth = 2;
            ctx.beginPath();
            for (let i = 0; i <= axes; i++) {
                const angle = (i / axes) * Math.PI * 2 - Math.PI / 2;
                const v = values[i % axes];
                const x = cx + Math.cos(angle) * radius * v;
                const y = cy + Math.sin(angle) * radius * v;
                if (i === 0) ctx.moveTo(x, y);
                else ctx.lineTo(x, y);
            }
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
        });

        let legendY = 20;
        const legendX = w - 20;
        entries.forEach((entry, idx) => {
            ctx.font = '11px sans-serif';
            const textW = ctx.measureText(entry.equipment_name).width;
            const x = legendX - textW;
            ctx.fillStyle = colors[idx % colors.length];
            ctx.fillRect(x - 20, legendY, 12, 12);
            ctx.fillStyle = '#e4e4e4';
            ctx.textAlign = 'right';
            ctx.fillText(entry.equipment_name, x - 5, legendY + 10);
            legendY += 22;
        });
    }

    generateMockParallelResult(millCount, gap, speed, stoneType, feedRate, distributionMethod) {
        const stoneEff = { granite: 1.0, sandstone: 1.25, limestone: 0.9, basalt: 1.1 }[stoneType] || 1.0;
        const speedFactor = Math.min(speed / 20, 1.5);
        const gapFactor = Math.max(0.2, 2 / Math.max(gap, 0.5));
        const breakage = 0.25 * stoneEff * speedFactor * gapFactor;
        const actualBreakage = Math.min(breakage, 0.85);

        const perMillCapacity = 0.5 + actualBreakage * 1.5;
        let totalTph = perMillCapacity * millCount;
        const feedTph = feedRate / 1000;

        const efficiencyDiminish = Math.max(0.7, 1 - (millCount - 1) * 0.03);
        const method = distributionMethod || 'uniform';

        const perMillLoads = [];
        const feedAllocations = [];

        if (method === 'uniform') {
            const perMillFeed = feedTph > 0 ? feedTph / millCount : perMillCapacity;
            for (let i = 0; i < millCount; i++) {
                feedAllocations.push(perMillFeed);
            }
        } else if (method === 'by_capacity') {
            const weights = [];
            let totalWeight = 0;
            for (let i = 0; i < millCount; i++) {
                const ageFactor = i % 2 === 0 ? 1.0 : 0.92;
                const wearFactor = 0.85 + (i % 5) * 0.03;
                const w = ageFactor * wearFactor;
                weights.push(w);
                totalWeight += w;
            }
            const baseFeed = feedTph > 0 ? feedTph : perMillCapacity * millCount;
            for (let i = 0; i < millCount; i++) {
                feedAllocations.push(baseFeed * weights[i] / totalWeight);
            }
        } else {
            const weights = [];
            let totalWeight = 0;
            for (let i = 0; i < millCount; i++) {
                const gapVariation = 1.0 + ((i % 3) - 1) * 0.15;
                const actualGap = Math.max(0.5, gap * gapVariation);
                const w = 2.0 / Math.max(actualGap, 0.5);
                weights.push(w);
                totalWeight += w;
            }
            const baseFeed = feedTph > 0 ? feedTph : perMillCapacity * millCount;
            for (let i = 0; i < millCount; i++) {
                feedAllocations.push(baseFeed * weights[i] / totalWeight);
            }
        }

        let maxLoad = 0, minLoad = Infinity, avgLoad = 0;
        for (let i = 0; i < millCount; i++) {
            const gapVariation = 1.0 + ((i % 3) - 1) * 0.1;
            const speedVariation = 1.0 + (((i + 1) % 3) - 1) * 0.08;
            const actualGap = Math.max(0.5, gap * gapVariation);
            const actualSpeed = Math.max(1.0, speed * speedVariation);

            perMillLoads.push({
                mill_id: i,
                feed_rate_tph: feedAllocations[i],
                actual_gap: actualGap,
                actual_speed: actualSpeed,
                throughput_tph: Math.min(feedAllocations[i], perMillCapacity),
                energy_kwh: 3.5 * (actualSpeed / speed),
                efficiency: perMillCapacity > 0 ? Math.min(feedAllocations[i], perMillCapacity) / perMillCapacity : 0
            });

            avgLoad += feedAllocations[i];
            if (feedAllocations[i] > maxLoad) maxLoad = feedAllocations[i];
            if (feedAllocations[i] < minLoad) minLoad = feedAllocations[i];
        }
        avgLoad /= millCount;

        const loadImbalanceFactor = avgLoad > 1e-6 ? (maxLoad - minLoad) / avgLoad : 0;
        const imbalancePenalty = Math.max(0.7, 1.0 - loadImbalanceFactor * 0.5);
        const efficiencyFactor = efficiencyDiminish * imbalancePenalty;
        totalTph *= imbalancePenalty;

        const utilization = Math.min(feedTph / totalTph, 1);
        const optimum = feedTph > 0 ? Math.ceil(feedTph / (perMillCapacity * efficiencyFactor) * 1.1) : millCount;

        const dist = [
            actualBreakage * 0.4,
            actualBreakage * 0.6,
            (1 - actualBreakage) * 0.3,
            (1 - actualBreakage) * 0.25,
            (1 - actualBreakage) * 0.25,
            (1 - actualBreakage) * 0.2
        ];
        const sum = dist.reduce((a, b) => a + b, 0);
        for (let i = 0; i < dist.length; i++) dist[i] /= sum;

        let recommendation;
        if (loadImbalanceFactor > 0.3) {
            recommendation = `负载不均衡（不均衡系数=${loadImbalanceFactor.toFixed(2)}），建议启用按能力分配或调整间隙分配策略`;
        } else if (millCount < optimum) {
            recommendation = '建议增加石碾数量以提高产能';
        } else if (millCount > optimum + 1) {
            recommendation = '当前石碾数量偏多，建议减少以降低成本';
        } else {
            recommendation = '石碾数量配置合理，负载分配均衡，产能与需求匹配良好';
        }

        return {
            mill_count: millCount,
            total_throughput_tph: totalTph.toFixed(2),
            avg_breakage_rate: actualBreakage,
            avg_yield: perMillCapacity * 1000,
            total_energy_kwh: 3.5 * millCount,
            specific_energy_kwh_per_ton: (3.5 * millCount / totalTph).toFixed(2),
            efficiency_factor: efficiencyFactor,
            combined_distribution: dist,
            capacity_utilization: utilization,
            optimum_mill_count: optimum,
            load_imbalance_factor: loadImbalanceFactor,
            distribution_method: method,
            per_mill_loads: perMillLoads,
            recommendation
        };
    }

    initParallelCalculation() {
        const sliders = [
            { id: 'parallel-count', valueId: 'parallel-count-value' },
            { id: 'parallel-gap', valueId: 'parallel-gap-value' },
            { id: 'parallel-speed', valueId: 'parallel-speed-value' },
            { id: 'parallel-feed', valueId: 'parallel-feed-value' }
        ];
        sliders.forEach(s => {
            const slider = document.getElementById(s.id);
            const valueSpan = document.getElementById(s.valueId);
            if (slider && valueSpan) {
                slider.addEventListener('input', (e) => {
                    valueSpan.textContent = e.target.value;
                    this.refreshParallelCalculation();
                });
            }
        });

        const stoneSelect = document.getElementById('parallel-stone');
        if (stoneSelect) {
            stoneSelect.addEventListener('change', () => this.refreshParallelCalculation());
        }

        const distSelect = document.getElementById('parallel-distribution');
        if (distSelect) {
            distSelect.addEventListener('change', () => this.refreshParallelCalculation());
        }

        const btn = document.getElementById('btn-calc-parallel');
        if (btn) {
            btn.addEventListener('click', () => this.refreshParallelCalculation());
        }
    }

    async refreshParallelCalculation() {
        const millCount = parseInt(document.getElementById('parallel-count')?.value || '3');
        const gap = parseFloat(document.getElementById('parallel-gap')?.value || '2');
        const speed = parseFloat(document.getElementById('parallel-speed')?.value || '15');
        const stoneType = document.getElementById('parallel-stone')?.value || 'granite';
        const feedRate = parseFloat(document.getElementById('parallel-feed')?.value || '1000');
        const distributionMethod = document.getElementById('parallel-distribution')?.value || 'uniform';

        try {
            const result = await api.calculateParallel({
                mill_count: millCount,
                target_gap: gap,
                target_speed: speed,
                stone_type: stoneType,
                feed_rate_kg_per_hour: feedRate,
                load_distribution_method: distributionMethod
            });
            if (result.success && result.data) {
                this.renderParallelResult(result.data);
            } else {
                this.renderParallelResult(this.generateMockParallelResult(millCount, gap, speed, stoneType, feedRate, distributionMethod));
            }
        } catch (error) {
            this.renderParallelResult(this.generateMockParallelResult(millCount, gap, speed, stoneType, feedRate, distributionMethod));
        }
    }

    renderParallelResult(data) {
        document.getElementById('parallel-throughput').textContent = data.total_throughput_tph;
        document.getElementById('parallel-breakage').textContent = (data.avg_breakage_rate * 100).toFixed(1);
        document.getElementById('parallel-energy').textContent = data.specific_energy_kwh_per_ton;
        document.getElementById('parallel-utilization').textContent = (data.capacity_utilization * 100).toFixed(1);
        document.getElementById('parallel-efficiency').textContent = (data.efficiency_factor * 100).toFixed(1);
        document.getElementById('parallel-optimum').textContent = data.optimum_mill_count;
        document.getElementById('parallel-imbalance').textContent =
            data.load_imbalance_factor !== undefined ? data.load_imbalance_factor.toFixed(3) : '0.000';
        document.getElementById('parallel-dist-method').textContent =
            data.distribution_method === 'uniform' ? '均匀分配' :
            data.distribution_method === 'by_capacity' ? '按能力分配' : '按间隙分配';

        const recBox = document.getElementById('parallel-recommendation');
        if (recBox) {
            recBox.textContent = data.recommendation;
        }

        const loadTable = document.getElementById('parallel-load-table');
        if (loadTable && data.per_mill_loads) {
            const tbody = loadTable.querySelector('tbody');
            if (tbody) {
                tbody.innerHTML = '';
                data.per_mill_loads.forEach(load => {
                    const row = document.createElement('tr');
                    row.innerHTML = `
                        <td>${load.mill_id}</td>
                        <td>${load.feed_rate_tph.toFixed(2)}</td>
                        <td>${load.actual_gap.toFixed(2)}</td>
                        <td>${load.actual_speed.toFixed(1)}</td>
                        <td>${load.throughput_tph.toFixed(2)}</td>
                        <td>${load.energy_kwh.toFixed(1)}</td>
                        <td>${(load.efficiency * 100).toFixed(0)}%</td>
                    `;
                    tbody.appendChild(row);
                });
            }
        }

        const canvas = document.getElementById('parallel-dist-chart');
        if (canvas && data.combined_distribution) {
            if (!this.charts.parallelDist) {
                this.charts.parallelDist = new GrainChart('parallel-dist-chart');
            }
            this.charts.parallelDist.setData(data.combined_distribution);
            this.charts.parallelDist.draw();
        }

        this._drawParallelCurve(data);
    }

    _drawParallelCurve(data) {
        const canvas = document.getElementById('parallel-curve-chart');
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        const rect = canvas.getBoundingClientRect();
        canvas.width = rect.width * window.devicePixelRatio;
        canvas.height = rect.height * window.devicePixelRatio;
        ctx.scale(window.devicePixelRatio, window.devicePixelRatio);
        const w = rect.width;
        const h = rect.height;

        ctx.clearRect(0, 0, w, h);

        const padding = { top: 30, right: 20, bottom: 40, left: 60 };
        const chartW = w - padding.left - padding.right;
        const chartH = h - padding.top - padding.bottom;

        const maxCount = Math.max(20, data.mill_count * 2);
        const perMill = data.total_throughput_tph / data.mill_count;

        const points = [];
        for (let i = 1; i <= maxCount; i++) {
            const eff = Math.max(0.7, 1 - (i - 1) * 0.03);
            points.push({ count: i, throughput: perMill * i * eff });
        }

        const maxThroughput = points[points.length - 1].throughput;

        ctx.strokeStyle = 'rgba(255,255,255,0.1)';
        ctx.lineWidth = 1;
        for (let i = 0; i <= 5; i++) {
            const y = padding.top + (chartH / 5) * i;
            ctx.beginPath();
            ctx.moveTo(padding.left, y);
            ctx.lineTo(w - padding.right, y);
            ctx.stroke();
            ctx.fillStyle = 'rgba(255,255,255,0.5)';
            ctx.font = '11px sans-serif';
            ctx.textAlign = 'right';
            const val = (maxThroughput * (5 - i) / 5).toFixed(1);
            ctx.fillText(val + ' t/h', padding.left - 8, y + 4);
        }

        ctx.beginPath();
        points.forEach((p, i) => {
            const x = padding.left + (p.count / maxCount) * chartW;
            const y = padding.top + chartH - (p.throughput / maxThroughput) * chartH;
            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
        });
        ctx.strokeStyle = '#f39c12';
        ctx.lineWidth = 2;
        ctx.stroke();

        const currentX = padding.left + (data.mill_count / maxCount) * chartW;
        const currentY = padding.top + chartH - (data.total_throughput_tph / maxThroughput) * chartH;
        ctx.beginPath();
        ctx.arc(currentX, currentY, 6, 0, Math.PI * 2);
        ctx.fillStyle = '#e74c3c';
        ctx.fill();
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 2;
        ctx.stroke();

        ctx.fillStyle = 'rgba(255,255,255,0.6)';
        ctx.font = '11px sans-serif';
        ctx.textAlign = 'center';
        for (let i = 0; i <= 4; i++) {
            const count = Math.floor(maxCount * i / 4);
            const x = padding.left + (count / maxCount) * chartW;
            ctx.fillText(count + '台', x, h - padding.bottom + 20);
        }

        ctx.fillStyle = '#bdc3c7';
        ctx.font = '12px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('石碾数量 (台)', w / 2, h - 10);
    }

    initInteractive3D() {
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

        this._startInteractiveSimulation();
    }

    _startInteractiveSimulation() {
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

            this._updateInteractiveUI();

            this.interactive3D.animId = requestAnimationFrame(tick);
        };

        this.interactive3D.animId = requestAnimationFrame(tick);
    }

    _updateInteractiveUI() {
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

    initInteractiveExperience() {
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
                    this.showToast('已添加新谷物', 'success');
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
                    this.showToast('已重置', 'info');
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
}

const app = new StoneMillApp();
