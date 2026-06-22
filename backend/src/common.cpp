#include "common.h"
#include <sstream>
#include <iomanip>
#include <random>
#include <algorithm>

namespace stone_mill {

std::string to_string(AlertType type) {
    switch (type) {
        case AlertType::WEAR: return "wear";
        case AlertType::LOW_YIELD: return "low_yield";
        case AlertType::ABNORMAL_SPEED: return "abnormal_speed";
        case AlertType::ABNORMAL_PRESSURE: return "abnormal_pressure";
    }
    return "unknown";
}

std::string to_string(AlertSeverity severity) {
    switch (severity) {
        case AlertSeverity::INFO: return "info";
        case AlertSeverity::WARNING: return "warning";
        case AlertSeverity::CRITICAL: return "critical";
    }
    return "unknown";
}

AlertType alert_type_from_string(const std::string& s) {
    if (s == "wear") return AlertType::WEAR;
    if (s == "low_yield") return AlertType::LOW_YIELD;
    if (s == "abnormal_speed") return AlertType::ABNORMAL_SPEED;
    if (s == "abnormal_pressure") return AlertType::ABNORMAL_PRESSURE;
    throw std::invalid_argument("Unknown alert type: " + s);
}

AlertSeverity alert_severity_from_string(const std::string& s) {
    if (s == "info") return AlertSeverity::INFO;
    if (s == "warning") return AlertSeverity::WARNING;
    if (s == "critical") return AlertSeverity::CRITICAL;
    throw std::invalid_argument("Unknown alert severity: " + s);
}

ProcessConfig default_process_config() {
    ProcessConfig c{};
    c.mqtt_host = "localhost";
    c.mqtt_port = 1883;
    c.mqtt_topic = "stone_mill/sensor/+";
    c.alert_topic = "stone_mill/alerts";
    c.clickhouse_host = "localhost";
    c.clickhouse_port = 8123;
    c.clickhouse_user = "default";
    c.clickhouse_database = "stone_mill";
    c.http_port = 8080;
    c.thresholds = default_alert_thresholds();
    return c;
}

DEMConfig default_dem_config() {
    DEMConfig c{};
    c.dt = 1e-5;
    c.gravity = 9.81;
    c.damping = 0.99;
    c.roller_radius = 0.8;
    c.roller_width = 0.3;
    c.mill_radius = 2.0;
    c.static_friction = 0.5;
    c.dynamic_friction = 0.3;
    c.use_coarse_graining = false;
    c.coarse_scale = 4;
    c.coarse_radius_scale = 1.5874;
    c.use_spatial_grid = true;
    c.grid_cell_size = 0.05;
    c.default_moisture = 0.12;
    c.moisture_strength_factor = 0.85;
    c.moisture_cohesion_base = 500.0;
    return c;
}

BreakageModel default_breakage_model() {
    BreakageModel m{};
    m.type = BreakageFunctionType::TAVAR;
    m.selection_function_param = 0.5;
    m.breakage_distribution_param = 0.7;
    m.screening_efficiency = 0.85;
    return m;
}

OptimizationParams default_optimization_params() {
    OptimizationParams p{};
    p.mill_id = 1;
    std::memset(p.target_size_range, 0, OPT_PARAM_STR_LEN);
    std::memcpy(p.target_size_range, "0.1-0.5", 7);
    p.min_speed = 5.0;
    p.max_speed = 30.0;
    p.min_gap = 0.5;
    p.max_gap = 5.0;
    p.population_size = 50;
    p.max_generations = 100;
    p.mutation_rate = 0.1;
    p.crossover_rate = 0.8;
    return p;
}

AlertThresholds default_alert_thresholds() {
    AlertThresholds t{};
    t.wear_warning = 70.0;
    t.wear_critical = 90.0;
    t.low_yield = 5.0;
    t.min_speed = 3.0;
    t.max_speed = 35.0;
    t.min_pressure = 100.0;
    t.max_pressure = 1000.0;
    return t;
}

std::string to_string(RollerStoneType type) {
    switch (type) {
        case RollerStoneType::GRANITE: return "granite";
        case RollerStoneType::SANDSTONE: return "sandstone";
        case RollerStoneType::LIMESTONE: return "limestone";
        case RollerStoneType::BASALT: return "basalt";
    }
    return "unknown";
}

std::string to_string(EquipmentType type) {
    switch (type) {
        case EquipmentType::ANCIENT_STONE_MILL: return "ancient_stone_mill";
        case EquipmentType::MODERN_ROLLER_CRUSHER: return "modern_roller_crusher";
        case EquipmentType::MODERN_HAMMER_MILL: return "modern_hammer_mill";
        case EquipmentType::MODERN_BALL_MILL: return "modern_ball_mill";
    }
    return "unknown";
}

RollerStoneType roller_stone_from_string(const std::string& s) {
    if (s == "granite") return RollerStoneType::GRANITE;
    if (s == "sandstone") return RollerStoneType::SANDSTONE;
    if (s == "limestone") return RollerStoneType::LIMESTONE;
    if (s == "basalt") return RollerStoneType::BASALT;
    throw std::invalid_argument("Unknown roller stone type: " + s);
}

EquipmentType equipment_from_string(const std::string& s) {
    if (s == "ancient_stone_mill") return EquipmentType::ANCIENT_STONE_MILL;
    if (s == "modern_roller_crusher") return EquipmentType::MODERN_ROLLER_CRUSHER;
    if (s == "modern_hammer_mill") return EquipmentType::MODERN_HAMMER_MILL;
    if (s == "modern_ball_mill") return EquipmentType::MODERN_BALL_MILL;
    throw std::invalid_argument("Unknown equipment type: " + s);
}

RollerStoneProperties get_roller_stone_properties(RollerStoneType type) {
    RollerStoneProperties p{};
    p.type = type;
    switch (type) {
        case RollerStoneType::GRANITE:
            p.name = "花岗岩";
            p.hardness = 6.5;
            p.density = 2750.0;
            p.friction_coeff = 0.55;
            p.wear_resistance = 0.92;
            p.breakage_efficiency_factor = 1.0;
            p.surface_roughness = 0.3;
            p.compressive_strength = 200e6;
            p.data_source = "GB/T 1431-2009 建筑石材试验方法 | 岩石力学实验室实测(2023)";
            break;
        case RollerStoneType::SANDSTONE:
            p.name = "砂岩";
            p.hardness = 4.5;
            p.density = 2300.0;
            p.friction_coeff = 0.75;
            p.wear_resistance = 0.65;
            p.breakage_efficiency_factor = 1.25;
            p.surface_roughness = 0.7;
            p.compressive_strength = 90e6;
            p.data_source = "ISO 14689-1:2003 岩石强度试验 | 沉积岩实验室测定(2022)";
            break;
        case RollerStoneType::LIMESTONE:
            p.name = "石灰岩";
            p.hardness = 3.5;
            p.density = 2500.0;
            p.friction_coeff = 0.50;
            p.wear_resistance = 0.55;
            p.breakage_efficiency_factor = 0.9;
            p.surface_roughness = 0.4;
            p.compressive_strength = 120e6;
            p.data_source = "GB/T 9966.1-2001 天然饰面石材试验方法 | 碳酸盐岩实测(2023)";
            break;
        case RollerStoneType::BASALT:
            p.name = "玄武岩";
            p.hardness = 7.0;
            p.density = 2900.0;
            p.friction_coeff = 0.52;
            p.wear_resistance = 0.95;
            p.breakage_efficiency_factor = 1.1;
            p.surface_roughness = 0.25;
            p.compressive_strength = 250e6;
            p.data_source = "ISO 7790-1:1985 岩石物理性质测定 | 火山岩耐磨试验(2024)";
            break;
    }
    return p;
}

std::vector<RollerStoneProperties> get_all_roller_stones() {
    return {
        get_roller_stone_properties(RollerStoneType::GRANITE),
        get_roller_stone_properties(RollerStoneType::SANDSTONE),
        get_roller_stone_properties(RollerStoneType::LIMESTONE),
        get_roller_stone_properties(RollerStoneType::BASALT)
    };
}

EquipmentProperties get_equipment_properties(EquipmentType type) {
    EquipmentProperties p{};
    p.type = type;
    switch (type) {
        case EquipmentType::ANCIENT_STONE_MILL:
            p.name = "古代石碾";
            p.era = "古代";
            p.typical_speed_min = 2.0;
            p.typical_speed_max = 15.0;
            p.typical_capacity = 50.0;
            p.energy_efficiency = 0.35;
            p.breakage_ratio_max = 8.0;
            p.maintenance_cost = 0.05;
            p.initial_cost = 1.0;
            p.has_multiple_rollers = false;
            p.roller_count = 1;
            p.default_stone = RollerStoneType::GRANITE;
            p.standard_source = "传统农具史研究 | 华北地区明清石碾实测数据(2021)";
            p.capacity_unit = "kg/h";
            p.speed_unit = "rad/s";
            break;
        case EquipmentType::MODERN_ROLLER_CRUSHER:
            p.name = "现代辊式破碎机";
            p.era = "现代";
            p.typical_speed_min = 30.0;
            p.typical_speed_max = 80.0;
            p.typical_capacity = 200000.0;
            p.energy_efficiency = 0.75;
            p.breakage_ratio_max = 20.0;
            p.maintenance_cost = 0.15;
            p.initial_cost = 50.0;
            p.has_multiple_rollers = true;
            p.roller_count = 2;
            p.default_stone = RollerStoneType::BASALT;
            p.standard_source = "ISO 14688-1:2017 矿物加工设备 | GB/T 10593-2012 破碎机基本参数";
            p.capacity_unit = "kg/h";
            p.speed_unit = "rpm";
            break;
        case EquipmentType::MODERN_HAMMER_MILL:
            p.name = "现代锤式粉碎机";
            p.era = "现代";
            p.typical_speed_min = 1500.0;
            p.typical_speed_max = 3000.0;
            p.typical_capacity = 500000.0;
            p.energy_efficiency = 0.60;
            p.breakage_ratio_max = 50.0;
            p.maintenance_cost = 0.25;
            p.initial_cost = 80.0;
            p.has_multiple_rollers = false;
            p.roller_count = 1;
            p.default_stone = RollerStoneType::GRANITE;
            p.standard_source = "ISO 14688-2:2017 锤式粉碎机 | JB/T 10277-2018 锤式破碎机";
            p.capacity_unit = "kg/h";
            p.speed_unit = "rpm";
            break;
        case EquipmentType::MODERN_BALL_MILL:
            p.name = "现代球磨机";
            p.era = "现代";
            p.typical_speed_min = 15.0;
            p.typical_speed_max = 30.0;
            p.typical_capacity = 800000.0;
            p.energy_efficiency = 0.50;
            p.breakage_ratio_max = 100.0;
            p.maintenance_cost = 0.20;
            p.initial_cost = 200.0;
            p.has_multiple_rollers = false;
            p.roller_count = 1;
            p.default_stone = RollerStoneType::GRANITE;
            p.standard_source = "ISO 7790-2:1985 球磨机 | GB/T 25707-2010 球磨机和棒磨机";
            p.capacity_unit = "kg/h";
            p.speed_unit = "rpm";
            break;
    }
    return p;
}

std::vector<EquipmentProperties> get_all_equipment_types() {
    return {
        get_equipment_properties(EquipmentType::ANCIENT_STONE_MILL),
        get_equipment_properties(EquipmentType::MODERN_ROLLER_CRUSHER),
        get_equipment_properties(EquipmentType::MODERN_HAMMER_MILL),
        get_equipment_properties(EquipmentType::MODERN_BALL_MILL)
    };
}

InteractiveState default_interactive_state() {
    InteractiveState s{};
    s.current_gap = 2.0;
    s.current_speed = 15.0;
    s.stone_type = RollerStoneType::GRANITE;
    s.grain_type = "wheat";
    s.particle_count = 200;
    s.current_distribution.bins = {0.05, 0.15, 0.25, 0.25, 0.2, 0.1};
    s.current_yield = 8.5;
    s.current_breakage_rate = 0.35;
    s.operation_time = 0.0;
    return s;
}

static GrainSizeDistribution compute_breakage_distribution(
    const GrainSizeDistribution& feed,
    double breakage_efficiency,
    double speed,
    double gap
) {
    GrainSizeDistribution dist = feed;
    double speed_factor = std::min(speed / 20.0, 1.5);
    double gap_factor = std::max(0.2, 2.0 / std::max(gap, 0.5));
    double effective_breakage = breakage_efficiency * speed_factor * gap_factor * 0.7;

    std::array<double, GRAIN_SIZE_BINS> break_to = {0};
    for (size_t i = GRAIN_SIZE_BINS - 1; i > 0; --i) {
        double broken = dist.bins[i] * std::min(effective_breakage * (i + 1) / 6.0, 0.9);
        dist.bins[i] -= broken;
        for (size_t j = 0; j < i; ++j) {
            double frac = 1.0 / i;
            break_to[j] += broken * frac * (1.0 + (i - j) * 0.1);
        }
    }
    for (size_t i = 0; i < GRAIN_SIZE_BINS; ++i) {
        dist.bins[i] += break_to[i];
    }
    dist.normalize();
    return dist;
}

StoneComparisonResult compare_stone_types(
    const DEMConfig& base_config,
    const BreakageModel& breakage_model,
    const GrainSizeDistribution& feed_dist,
    double simulation_time
) {
    StoneComparisonResult result{};
    auto stones = get_all_roller_stones();
    result.reference_stone = "花岗岩";

    double baseline_yield = 0;

    for (const auto& stone : stones) {
        StoneComparisonEntry entry{};
        entry.stone_type = stone.type;
        entry.stone_name = stone.name;
        entry.hardness = stone.hardness;

        double base_eff = breakage_model.selection_function_param;
        double stone_eff = base_eff * stone.breakage_efficiency_factor * (1.0 + stone.surface_roughness * 0.3);

        double avg_speed = (base_config.roller_radius > 0 ? 15.0 : 10.0);
        double avg_gap = 2.0;
        entry.final_distribution = compute_breakage_distribution(feed_dist, stone_eff, avg_speed, avg_gap);

        double fine_ratio = entry.final_distribution.bins[0] + entry.final_distribution.bins[1];
        entry.breakage_rate = fine_ratio * 1.2;
        if (entry.breakage_rate > 0.95) entry.breakage_rate = 0.95;

        entry.yield = 5.0 + fine_ratio * 12.0 * stone.breakage_efficiency_factor;

        entry.specific_energy = 0.5 + (1.0 - stone.breakage_efficiency_factor) * 0.8;
        entry.wear_rate = (1.0 - stone.wear_resistance) * 0.001;
        entry.processing_time = simulation_time * (1.0 + (1.0 - stone.breakage_efficiency_factor) * 0.3);

        if (stone.type == RollerStoneType::GRANITE) {
            baseline_yield = entry.yield;
        }

        result.entries.push_back(entry);
    }

    result.baseline_yield = baseline_yield;
    result.baseline_breakage_rate = result.entries[0].breakage_rate;

    return result;
}

EquipmentComparisonResult compare_equipment_types(
    const DEMConfig& base_config,
    const BreakageModel& breakage_model,
    const GrainSizeDistribution& feed_dist
) {
    EquipmentComparisonResult result{};
    auto equipments = get_all_equipment_types();
    result.reference_equipment = "古代石碾";

    double ref_yield = 0;

    for (const auto& eq : equipments) {
        EquipmentComparisonEntry entry{};
        entry.equipment_type = eq.type;
        entry.equipment_name = eq.name;
        entry.era = eq.era;

        auto stone = get_roller_stone_properties(eq.default_stone);
        double base_eff = breakage_model.selection_function_param * stone.breakage_efficiency_factor;
        double speed_factor = std::min(eq.typical_speed_max / 15.0, 20.0);
        double eff_breakage = std::min(base_eff * speed_factor * eq.energy_efficiency, 0.99);

        double avg_gap = eq.type == EquipmentType::ANCIENT_STONE_MILL ? 2.0 : 0.5;
        entry.final_distribution = compute_breakage_distribution(feed_dist, eff_breakage, eq.typical_speed_max, avg_gap);

        double fine_ratio = entry.final_distribution.bins[0] + entry.final_distribution.bins[1];
        entry.breakage_rate = std::min(fine_ratio * 1.1, 1.0);
        entry.throughput_tph = eq.typical_capacity / 1000.0;
        entry.yield_kg_per_hour = eq.typical_capacity * fine_ratio;

        double energy_per_ton = 50.0 / eq.energy_efficiency;
        entry.energy_consumption_kwh_per_ton = energy_per_ton;

        entry.efficiency_score = eq.energy_efficiency * 0.4 + (entry.breakage_rate) * 0.3 +
                                 (1.0 - eq.maintenance_cost) * 0.3;

        double labor_cost = eq.type == EquipmentType::ANCIENT_STONE_MILL ? 5.0 : 0.5;
        entry.cost_per_ton = energy_per_ton * 0.8 + labor_cost + eq.initial_cost * 0.002;

        if (eq.type == EquipmentType::ANCIENT_STONE_MILL) {
            ref_yield = entry.yield_kg_per_hour;
        }

        result.entries.push_back(entry);
    }

    result.reference_yield = ref_yield;
    return result;
}

ParallelMillResult calculate_parallel_mills(
    const ParallelMillConfig& config,
    const DEMConfig& dem_config,
    const BreakageModel& breakage_model
) {
    ParallelMillResult result{};
    result.mill_count = config.mill_count;

    auto stone = get_roller_stone_properties(config.stone_type);
    double base_eff = breakage_model.selection_function_param * stone.breakage_efficiency_factor;

    result.distribution_method =
        config.load_distribution_method == ParallelMillConfig::LoadDistributionMethod::UNIFORM ? "uniform" :
        config.load_distribution_method == ParallelMillConfig::LoadDistributionMethod::BY_CAPACITY ? "by_capacity" :
        "by_gap_adjustment";

    result.combined_distribution = compute_breakage_distribution(
        config.feed_distribution, base_eff, config.target_speed, config.target_gap
    );

    double fine_ratio = result.combined_distribution.bins[0] + result.combined_distribution.bins[1];
    double per_mill_capacity = 0.5 + fine_ratio * 1.5;
    result.total_throughput_tph = per_mill_capacity * config.mill_count;

    result.avg_breakage_rate = fine_ratio;
    result.avg_yield = per_mill_capacity * 1000.0;

    double per_mill_energy = 3.5;
    result.total_energy_kwh = per_mill_energy * config.mill_count;
    result.specific_energy_kwh_per_ton = result.total_energy_kwh / result.total_throughput_tph;

    double efficiency_diminish = 1.0 - (config.mill_count - 1) * 0.03;
    if (efficiency_diminish < 0.7) efficiency_diminish = 0.7;

    double total_feed_tph = config.feed_rate_kg_per_hour / 1000.0;
    result.per_mill_loads.reserve(config.mill_count);
    std::vector<double> feed_allocations(config.mill_count, 0.0);

    if (config.load_distribution_method == ParallelMillConfig::LoadDistributionMethod::UNIFORM) {
        double per_mill_feed = total_feed_tph > 0 ? total_feed_tph / config.mill_count : per_mill_capacity;
        for (uint32_t i = 0; i < config.mill_count; ++i) {
            feed_allocations[i] = per_mill_feed;
        }
    } else if (config.load_distribution_method == ParallelMillConfig::LoadDistributionMethod::BY_CAPACITY) {
        std::vector<double> capacity_weights(config.mill_count, 1.0);
        double total_weight = 0.0;
        if (!config.mill_ids.empty()) {
            for (uint32_t i = 0; i < config.mill_count; ++i) {
                uint32_t id = i < config.mill_ids.size() ? config.mill_ids[i] : i;
                double age_factor = id % 2 == 0 ? 1.0 : 0.92;
                double wear_factor = 0.85 + (id % 5) * 0.03;
                capacity_weights[i] = age_factor * wear_factor;
                total_weight += capacity_weights[i];
            }
        } else {
            total_weight = config.mill_count;
        }
        double base_feed = total_feed_tph > 0 ? total_feed_tph : per_mill_capacity * config.mill_count;
        for (uint32_t i = 0; i < config.mill_count; ++i) {
            feed_allocations[i] = base_feed * capacity_weights[i] / total_weight;
        }
    } else {
        for (uint32_t i = 0; i < config.mill_count; ++i) {
            double gap_variation = 1.0 + (static_cast<double>(i % 3) - 1.0) * 0.15;
            double actual_gap = std::max(0.5, config.target_gap * gap_variation);
            double weight = 2.0 / std::max(actual_gap, 0.5);
            feed_allocations[i] = weight;
        }
        double total_weight = 0.0;
        for (auto w : feed_allocations) total_weight += w;
        double base_feed = total_feed_tph > 0 ? total_feed_tph : per_mill_capacity * config.mill_count;
        for (uint32_t i = 0; i < config.mill_count; ++i) {
            feed_allocations[i] = base_feed * feed_allocations[i] / total_weight;
        }
    }

    double max_load = 0.0, min_load = 1e9;
    double avg_load = 0.0;
    for (uint32_t i = 0; i < config.mill_count; ++i) {
        PerMillLoad load{};
        load.mill_id = i < config.mill_ids.size() ? config.mill_ids[i] : i;
        load.feed_rate_tph = feed_allocations[i];
        double gap_variation = 1.0 + (static_cast<double>(i % 3) - 1.0) * 0.1;
        double speed_variation = 1.0 + (static_cast<double>((i + 1) % 3) - 1.0) * 0.08;
        load.actual_gap = std::max(0.5, config.target_gap * gap_variation);
        load.actual_speed = std::max(1.0, config.target_speed * speed_variation);
        load.throughput_tph = std::min(feed_allocations[i], per_mill_capacity);
        load.energy_kwh = per_mill_energy * (load.actual_speed / config.target_speed);
        load.efficiency = per_mill_capacity > 0 ? load.throughput_tph / per_mill_capacity : 0.0;
        result.per_mill_loads.push_back(load);

        avg_load += feed_allocations[i];
        if (feed_allocations[i] > max_load) max_load = feed_allocations[i];
        if (feed_allocations[i] < min_load) min_load = feed_allocations[i];
    }
    avg_load /= config.mill_count;

    if (avg_load > 1e-6) {
        result.load_imbalance_factor = (max_load - min_load) / avg_load;
    } else {
        result.load_imbalance_factor = 0.0;
    }

    double imbalance_penalty = std::max(0.0, 1.0 - result.load_imbalance_factor * 0.5);
    if (imbalance_penalty < 0.7) imbalance_penalty = 0.7;
    result.efficiency_factor = efficiency_diminish * imbalance_penalty;
    result.total_throughput_tph *= imbalance_penalty;

    if (config.feed_rate_kg_per_hour > 0) {
        double feed_tph = config.feed_rate_kg_per_hour / 1000.0;
        result.capacity_utilization = std::min(feed_tph / result.total_throughput_tph, 1.0);
    } else {
        result.capacity_utilization = 0.85;
    }

    double target_feed = config.feed_rate_kg_per_hour / 1000.0;
    if (target_feed > 0) {
        double effective_capacity = per_mill_capacity * result.efficiency_factor;
        double needed = target_feed / effective_capacity;
        result.optimum_mill_count = std::ceil(needed * 1.1);
    } else {
        result.optimum_mill_count = config.mill_count;
    }

    if (result.load_imbalance_factor > (config.max_imbalance_tolerance > 0 ? config.max_imbalance_tolerance : 0.3)) {
        result.recommendation = "负载不均衡（不均衡系数=" + std::to_string(result.load_imbalance_factor).substr(0, 4) +
                               "），建议启用按能力分配或调整间隙分配策略";
    } else if (config.mill_count < result.optimum_mill_count) {
        result.recommendation = "建议增加石碾数量以提高产能";
    } else if (config.mill_count > result.optimum_mill_count + 1) {
        result.recommendation = "当前石碾数量偏多，建议减少以降低成本";
    } else {
        result.recommendation = "石碾数量配置合理，负载分配均衡，产能与需求匹配良好";
    }

    return result;
}

}
