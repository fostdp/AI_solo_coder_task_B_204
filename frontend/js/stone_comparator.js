class StoneComparator {
    constructor(api, charts) {
        this.api = api;
        this.charts = charts;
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

    init(sliderListener, btnListener) {
        const slider = document.getElementById('stone-sim-time');
        if (slider) {
            slider.addEventListener('input', sliderListener);
        }
        const btn = document.getElementById('btn-compare-stones');
        if (btn) {
            btn.addEventListener('click', btnListener);
        }
    }

    async refresh() {
        try {
            const result = await this.api.compareStones({ sim_time: 0.1 });
            if (result.success && result.data) {
                this.render(result.data);
            } else {
                this.render(this.generateMockStoneComparison());
            }
        } catch (error) {
            this.render(this.generateMockStoneComparison());
        }
    }

    render(data) {
        const canvas = document.getElementById('stone-dist-chart');
        if (canvas && this.charts) {
            if (!this.charts.stoneDist) {
                this.charts.stoneDist = this._createMultiBarChart('stone-dist-chart', data.entries.map(e => e.stone_name), data.entries.map(e => e.final_distribution));
            } else {
                this._updateMultiBarChart(this.charts.stoneDist, data.entries.map(e => e.stone_name), data.entries.map(e => e.final_distribution));
            }
        }

        const tbody = document.getElementById('stone-table-body');
        if (tbody) {
            tbody.innerHTML = '';
            data.entries.forEach((entry) => {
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
                    this.showDetail(entry);
                });
                tbody.appendChild(tr);
            });
        }
    }

    showDetail(entry) {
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

    _createMultiBarChart(canvasId, labels, dataArrays) {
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

    _updateMultiBarChart(chart, labels, dataArrays) {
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
}
