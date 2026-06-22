class EraComparator {
    constructor(api, charts) {
        this.api = api;
        this.charts = charts;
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

    init(btnListener) {
        const btn = document.getElementById('btn-compare-equipment');
        if (btn) {
            btn.addEventListener('click', btnListener);
        }
    }

    async refresh() {
        try {
            const result = await this.api.compareEquipment();
            if (result.success && result.data) {
                this.render(result.data);
            } else {
                this.render(this.generateMockEquipmentComparison());
            }
        } catch (error) {
            this.render(this.generateMockEquipmentComparison());
        }
    }

    render(data) {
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
}
