class ParallelOptimizer {
    constructor(api, charts) {
        this.api = api;
        this.charts = charts;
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
            for (let i = 0; i < millCount; i++) feedAllocations.push(perMillFeed);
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
            for (let i = 0; i < millCount; i++) feedAllocations.push(baseFeed * weights[i] / totalWeight);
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
            for (let i = 0; i < millCount; i++) feedAllocations.push(baseFeed * weights[i] / totalWeight);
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
            actualBreakage * 0.4, actualBreakage * 0.6,
            (1 - actualBreakage) * 0.3, (1 - actualBreakage) * 0.25,
            (1 - actualBreakage) * 0.25, (1 - actualBreakage) * 0.2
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

    init(changeListener, btnListener) {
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
                    changeListener();
                });
            }
        });

        const stoneSelect = document.getElementById('parallel-stone');
        if (stoneSelect) stoneSelect.addEventListener('change', changeListener);

        const distSelect = document.getElementById('parallel-distribution');
        if (distSelect) distSelect.addEventListener('change', changeListener);

        const btn = document.getElementById('btn-calc-parallel');
        if (btn) btn.addEventListener('click', btnListener);
    }

    async refresh() {
        const millCount = parseInt(document.getElementById('parallel-count')?.value || '3');
        const gap = parseFloat(document.getElementById('parallel-gap')?.value || '2');
        const speed = parseFloat(document.getElementById('parallel-speed')?.value || '15');
        const stoneType = document.getElementById('parallel-stone')?.value || 'granite';
        const feedRate = parseFloat(document.getElementById('parallel-feed')?.value || '1000');
        const distributionMethod = document.getElementById('parallel-distribution')?.value || 'uniform';

        try {
            const result = await this.api.calculateParallel({
                mill_count: millCount,
                target_gap: gap,
                target_speed: speed,
                stone_type: stoneType,
                feed_rate_kg_per_hour: feedRate,
                load_distribution_method: distributionMethod
            });
            if (result.success && result.data) {
                this.render(result.data);
            } else {
                this.render(this.generateMockParallelResult(millCount, gap, speed, stoneType, feedRate, distributionMethod));
            }
        } catch (error) {
            this.render(this.generateMockParallelResult(millCount, gap, speed, stoneType, feedRate, distributionMethod));
        }
    }

    render(data) {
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
        if (recBox) recBox.textContent = data.recommendation;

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
}
