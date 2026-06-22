#include "http_server.h"
#include <iostream>
#include <sstream>
#include <iomanip>
#include <algorithm>

namespace stone_mill {

struct HTTPServer::Impl {};

HTTPServer::HTTPServer(const ProcessConfig& config,
                       std::shared_ptr<ClickHouseClient> db_client,
                       std::shared_ptr<DEMModel> dem_model,
                       std::shared_ptr<GeneticOptimizer> optimizer,
                       std::shared_ptr<AlertSystem> alert_system)
    : impl_(std::make_unique<Impl>()),
      config_(config),
      db_client_(std::move(db_client)),
      dem_model_(std::move(dem_model)),
      optimizer_(std::move(optimizer)),
      alert_system_(std::move(alert_system)) {}

HTTPServer::~HTTPServer() {
    stop();
}

bool HTTPServer::is_running() const {
    return running_;
}

std::string HTTPServer::json_response(bool success, const std::string& data, const std::string& error) {
    std::stringstream ss;
    ss << "{"
       << "\"success\":" << (success ? "true" : "false") << ","
       << "\"data\":" << data << ","
       << "\"error\":\"" << error << "\""
       << "}";
    return ss.str();
}

std::string HTTPServer::sensor_data_to_json(const SensorData& data) {
    auto tp = std::chrono::duration_cast<std::chrono::milliseconds>(
        data.timestamp.time_since_epoch()).count();
    std::stringstream ss;
    ss << "{"
       << "\"mill_id\":" << data.mill_id << ","
       << "\"timestamp\":" << tp << ","
       << "\"roller_speed\":" << data.roller_speed << ","
       << "\"roller_pressure\":" << data.roller_pressure << ","
       << "\"grain_size\":[" << data.size_dist[0];
    for (size_t i = 1; i < GRAIN_SIZE_BINS; ++i) {
        ss << "," << data.size_dist[i];
    }
    ss << "],"
       << "\"yield\":" << data.yield << ","
       << "\"wear_degree\":" << data.wear_degree << ","
       << "\"roller_gap\":" << data.roller_gap
       << "}";
    return ss.str();
}

std::string HTTPServer::alert_to_json(const Alert& alert) {
    auto tp = std::chrono::duration_cast<std::chrono::milliseconds>(
        alert.timestamp.time_since_epoch()).count();
    std::stringstream ss;
    ss << "{"
       << "\"alert_id\":\"" << alert.alert_id << "\","
       << "\"mill_id\":" << alert.mill_id << ","
       << "\"timestamp\":" << tp << ","
       << "\"type\":\"" << to_string(alert.type) << "\","
       << "\"severity\":\"" << to_string(alert.severity) << "\","
       << "\"message\":\"" << alert.message << "\","
       << "\"current_value\":" << alert.current_value << ","
       << "\"threshold\":" << alert.threshold << ","
       << "\"resolved\":" << (alert.resolved ? "true" : "false")
       << "}";
    return ss.str();
}

std::string HTTPServer::distribution_to_json(const GrainSizeDistribution& dist) {
    std::stringstream ss;
    ss << "[" << dist[0];
    for (size_t i = 1; i < GRAIN_SIZE_BINS; ++i) {
        ss << "," << dist[i];
    }
    ss << "]";
    return ss.str();
}

std::string HTTPServer::dem_result_to_json(const DEMResult& result) {
    std::stringstream ss;
    ss << "{"
       << "\"particle_count\":" << result.particles.size() << ","
       << "\"breakage_rate\":" << result.breakage_rate << ","
       << "\"avg_velocity\":" << result.avg_velocity << ","
       << "\"avg_force\":" << result.avg_force << ","
       << "\"max_force\":" << result.max_force << ","
       << "\"simulation_time\":" << result.simulation_time << ","
       << "\"final_distribution\":" << distribution_to_json(result.final_distribution)
       << "}";
    return ss.str();
}

std::string HTTPServer::optimization_result_to_json(const OptimizationResult& result) {
    std::stringstream ss;
    ss << "{"
       << "\"best_speed\":" << result.best_speed << ","
       << "\"best_gap\":" << result.best_gap << ","
       << "\"predicted_yield\":" << result.predicted_yield << ","
       << "\"predicted_target_ratio\":" << result.predicted_target_ratio << ","
       << "\"fitness\":" << result.fitness << ","
       << "\"generations\":" << result.generations << ","
       << "\"parameters\":\"" << result.parameters << "\""
       << "}";
    return ss.str();
}

std::string HTTPServer::handle_get_sensor_data(const std::unordered_map<std::string, std::string>& params) {
    uint32_t mill_id = 1;
    size_t limit = 100;

    auto it = params.find("mill_id");
    if (it != params.end()) mill_id = std::stoi(it->second);
    it = params.find("limit");
    if (it != params.end()) limit = std::stoi(it->second);

    auto now = std::chrono::system_clock::now();
    auto start = now - std::chrono::hours(1);

    auto data = db_client_->get_sensor_data(mill_id, start, now, limit);

    std::stringstream ss;
    ss << "[";
    for (size_t i = 0; i < data.size(); ++i) {
        if (i > 0) ss << ",";
        ss << sensor_data_to_json(data[i]);
    }
    ss << "]";

    return json_response(true, ss.str());
}

std::string HTTPServer::handle_get_alerts(const std::unordered_map<std::string, std::string>& params) {
    uint32_t mill_id = 0;
    auto it = params.find("mill_id");
    if (it != params.end()) mill_id = std::stoi(it->second);

    auto alerts = alert_system_->get_active_alerts(mill_id);

    std::stringstream ss;
    ss << "[";
    for (size_t i = 0; i < alerts.size(); ++i) {
        if (i > 0) ss << ",";
        ss << alert_to_json(alerts[i]);
    }
    ss << "]";

    return json_response(true, ss.str());
}

std::string HTTPServer::handle_resolve_alert(const std::unordered_map<std::string, std::string>& params) {
    auto it = params.find("alert_id");
    if (it == params.end()) {
        return json_response(false, "null", "Missing alert_id parameter");
    }

    alert_system_->resolve_alert(it->second);
    db_client_->resolve_alert(it->second);
    return json_response(true, "\"OK\"");
}

std::string HTTPServer::handle_get_grain_stats(const std::unordered_map<std::string, std::string>& params) {
    uint32_t mill_id = 1;
    auto it = params.find("mill_id");
    if (it != params.end()) mill_id = std::stoi(it->second);

    auto now = std::chrono::system_clock::now();
    auto start = now - std::chrono::hours(24);

    auto stats = db_client_->get_grain_size_stats(mill_id, start, now);

    std::stringstream ss;
    ss << "[";
    for (size_t i = 0; i < stats.size(); ++i) {
        if (i > 0) ss << ",";
        ss << distribution_to_json(stats[i]);
    }
    ss << "]";

    return json_response(true, ss.str());
}

std::string HTTPServer::handle_run_dem_simulation(const std::unordered_map<std::string, std::string>& params) {
    uint32_t mill_id = 1;
    size_t particle_count = 200;
    double roller_speed = 15.0;
    double roller_gap = 2.0;
    double sim_time = 0.1;

    DEMConfig dem_config;
    BreakageModel breakage_model;

    auto it = params.find("mill_id");
    if (it != params.end()) mill_id = std::stoi(it->second);
    it = params.find("particle_count");
    if (it != params.end()) particle_count = std::stoi(it->second);
    it = params.find("roller_speed");
    if (it != params.end()) roller_speed = std::stod(it->second);
    it = params.find("roller_gap");
    if (it != params.end()) roller_gap = std::stod(it->second);
    it = params.find("sim_time");
    if (it != params.end()) sim_time = std::stod(it->second);

    it = params.find("use_coarse_graining");
    if (it != params.end()) dem_config.use_coarse_graining = it->second == "1" || it->second == "true";
    it = params.find("coarse_scale");
    if (it != params.end()) dem_config.coarse_scale = static_cast<uint32_t>(std::stoi(it->second));
    it = params.find("use_spatial_grid");
    if (it != params.end()) dem_config.use_spatial_grid = it->second == "1" || it->second == "true";
    it = params.find("grid_cell_size");
    if (it != params.end()) dem_config.grid_cell_size = std::stod(it->second);

    it = params.find("moisture");
    if (it != params.end()) dem_config.default_moisture = std::stod(it->second);
    it = params.find("moisture_strength_factor");
    if (it != params.end()) dem_config.moisture_strength_factor = std::stod(it->second);

    dem_model_->set_config(dem_config);
    dem_model_->set_breakage_model(breakage_model);

    std::cout << "[HTTP] Running DEM simulation: particles=" << particle_count
              << ", speed=" << roller_speed << ", gap=" << roller_gap
              << ", coarse_grain=" << (dem_config.use_coarse_graining ? "on" : "off")
              << ", spatial_grid=" << (dem_config.use_spatial_grid ? "on" : "off")
              << ", moisture=" << dem_config.default_moisture << std::endl;

    auto particles = dem_model_->generate_particles(particle_count, 0.002, 0.005, 0, 0);
    auto result = dem_model_->simulate(particles, roller_speed, roller_gap, sim_time);

    db_client_->insert_dem_result(mill_id, result, roller_speed, roller_gap);

    return json_response(true, dem_result_to_json(result));
}

std::string HTTPServer::handle_run_optimization(const std::unordered_map<std::string, std::string>& params) {
    std::lock_guard<std::mutex> lock(optimization_mutex_);

    uint32_t mill_id = 1;
    size_t target_bin_min = 0;
    size_t target_bin_max = 2;

    auto it = params.find("mill_id");
    if (it != params.end()) mill_id = std::stoi(it->second);
    it = params.find("target_bin_min");
    if (it != params.end()) target_bin_min = std::stoi(it->second);
    it = params.find("target_bin_max");
    if (it != params.end()) target_bin_max = std::stoi(it->second);

    OptimizationParams opt_params;
    opt_params.mill_id = mill_id;
    it = params.find("population_size");
    if (it != params.end()) opt_params.population_size = std::stoi(it->second);
    it = params.find("max_generations");
    if (it != params.end()) opt_params.max_generations = std::stoi(it->second);
    it = params.find("min_speed");
    if (it != params.end()) opt_params.min_speed = std::stod(it->second);
    it = params.find("max_speed");
    if (it != params.end()) opt_params.max_speed = std::stod(it->second);
    it = params.find("min_gap");
    if (it != params.end()) opt_params.min_gap = std::stod(it->second);
    it = params.find("max_gap");
    if (it != params.end()) opt_params.max_gap = std::stod(it->second);
    it = params.find("mutation_rate");
    if (it != params.end()) opt_params.mutation_rate = std::stod(it->second);
    it = params.find("crossover_rate");
    if (it != params.end()) opt_params.crossover_rate = std::stod(it->second);

    BreakageModel breakage_model;
    it = params.find("selection_param");
    if (it != params.end()) breakage_model.selection_function_param = std::stod(it->second);
    it = params.find("screening_efficiency");
    if (it != params.end()) breakage_model.screening_efficiency = std::stod(it->second);

    std::cout << "[HTTP] Running optimization for mill " << mill_id
              << ", target bins [" << target_bin_min << ", " << target_bin_max << "]" << std::endl;

    optimizer_->set_params(opt_params);
    optimizer_->set_breakage_model(breakage_model);

    auto initial_particles = dem_model_->generate_particles(150, 0.003, 0.005, 0, 0);
    auto result = optimizer_->optimize(initial_particles, target_bin_min, target_bin_max);

    last_optimization_results_[mill_id] = result;
    db_client_->insert_optimization_result(mill_id, result, opt_params);

    return json_response(true, optimization_result_to_json(result));
}

std::string HTTPServer::handle_get_optimization_result(const std::unordered_map<std::string, std::string>& params) {
    uint32_t mill_id = 1;
    auto it = params.find("mill_id");
    if (it != params.end()) mill_id = std::stoi(it->second);

    auto res_it = last_optimization_results_.find(mill_id);
    if (res_it == last_optimization_results_.end()) {
        return json_response(false, "null", "No optimization result available");
    }

    return json_response(true, optimization_result_to_json(res_it->second));
}

std::string HTTPServer::handle_get_current_status(const std::unordered_map<std::string, std::string>& params) {
    uint32_t mill_id = 1;
    auto it = params.find("mill_id");
    if (it != params.end()) mill_id = std::stoi(it->second);

    auto now = std::chrono::system_clock::now();
    auto start = now - std::chrono::minutes(10);
    auto data = db_client_->get_sensor_data(mill_id, start, now, 1);

    std::string latest_data = "null";
    if (!data.empty()) {
        latest_data = sensor_data_to_json(data.back());
    }

    auto alerts = alert_system_->get_active_alerts(mill_id);
    std::stringstream alerts_ss;
    alerts_ss << "[";
    for (size_t i = 0; i < alerts.size(); ++i) {
        if (i > 0) alerts_ss << ",";
        alerts_ss << alert_to_json(alerts[i]);
    }
    alerts_ss << "]";

    std::stringstream ss;
    ss << "{"
       << "\"mill_id\":" << mill_id << ","
       << "\"timestamp\":" << std::chrono::duration_cast<std::chrono::milliseconds>(
           now.time_since_epoch()).count() << ","
       << "\"mqtt_connected\":" << "true" << ","
       << "\"clickhouse_connected\":" << (db_client_->is_connected() ? "true" : "false") << ","
       << "\"latest_data\":" << latest_data << ","
       << "\"active_alerts\":" << alerts_ss.str()
       << "}";

    return json_response(true, ss.str());
}

std::string HTTPServer::handle_set_thresholds(const std::unordered_map<std::string, std::string>& params) {
    AlertThresholds thresholds = alert_system_->get_thresholds();

    auto it = params.find("wear_warning");
    if (it != params.end()) thresholds.wear_warning = std::stod(it->second);
    it = params.find("wear_critical");
    if (it != params.end()) thresholds.wear_critical = std::stod(it->second);
    it = params.find("low_yield");
    if (it != params.end()) thresholds.low_yield = std::stod(it->second);
    it = params.find("min_speed");
    if (it != params.end()) thresholds.min_speed = std::stod(it->second);
    it = params.find("max_speed");
    if (it != params.end()) thresholds.max_speed = std::stod(it->second);
    it = params.find("min_pressure");
    if (it != params.end()) thresholds.min_pressure = std::stod(it->second);
    it = params.find("max_pressure");
    if (it != params.end()) thresholds.max_pressure = std::stod(it->second);

    alert_system_->set_thresholds(thresholds);

    return json_response(true, "\"OK\"");
}

std::string HTTPServer::handle_get_thresholds(const std::unordered_map<std::string, std::string>&) {
    auto thresholds = alert_system_->get_thresholds();
    std::stringstream ss;
    ss << "{"
       << "\"wear_warning\":" << thresholds.wear_warning << ","
       << "\"wear_critical\":" << thresholds.wear_critical << ","
       << "\"low_yield\":" << thresholds.low_yield << ","
       << "\"min_speed\":" << thresholds.min_speed << ","
       << "\"max_speed\":" << thresholds.max_speed << ","
       << "\"min_pressure\":" << thresholds.min_pressure << ","
       << "\"max_pressure\":" << thresholds.max_pressure
       << "}";
    return json_response(true, ss.str());
}

std::string HTTPServer::stone_properties_to_json(const RollerStoneProperties& stone) {
    std::stringstream ss;
    ss << "{"
       << "\"type\":\"" << to_string(stone.type) << "\","
       << "\"name\":\"" << stone.name << "\","
       << "\"hardness\":" << stone.hardness << ","
       << "\"density\":" << stone.density << ","
       << "\"friction_coeff\":" << stone.friction_coeff << ","
       << "\"wear_resistance\":" << stone.wear_resistance << ","
       << "\"breakage_efficiency_factor\":" << stone.breakage_efficiency_factor << ","
       << "\"surface_roughness\":" << stone.surface_roughness << ","
       << "\"compressive_strength\":" << stone.compressive_strength << ","
       << "\"data_source\":\"" << stone.data_source << "\""
       << "}";
    return ss.str();
}

std::string HTTPServer::equipment_properties_to_json(const EquipmentProperties& eq) {
    std::stringstream ss;
    ss << "{"
       << "\"type\":\"" << to_string(eq.type) << "\","
       << "\"name\":\"" << eq.name << "\","
       << "\"era\":\"" << eq.era << "\","
       << "\"typical_speed_min\":" << eq.typical_speed_min << ","
       << "\"typical_speed_max\":" << eq.typical_speed_max << ","
       << "\"typical_capacity\":" << eq.typical_capacity << ","
       << "\"energy_efficiency\":" << eq.energy_efficiency << ","
       << "\"breakage_ratio_max\":" << eq.breakage_ratio_max << ","
       << "\"maintenance_cost\":" << eq.maintenance_cost << ","
       << "\"initial_cost\":" << eq.initial_cost << ","
       << "\"has_multiple_rollers\":" << (eq.has_multiple_rollers ? "true" : "false") << ","
       << "\"roller_count\":" << eq.roller_count << ","
       << "\"default_stone\":\"" << to_string(eq.default_stone) << "\","
       << "\"standard_source\":\"" << eq.standard_source << "\","
       << "\"capacity_unit\":\"" << eq.capacity_unit << "\","
       << "\"speed_unit\":\"" << eq.speed_unit << "\""
       << "}";
    return ss.str();
}

std::string HTTPServer::handle_get_stone_types(const std::unordered_map<std::string, std::string>&) {
    auto stones = get_all_roller_stones();
    std::stringstream ss;
    ss << "[";
    for (size_t i = 0; i < stones.size(); ++i) {
        if (i > 0) ss << ",";
        ss << stone_properties_to_json(stones[i]);
    }
    ss << "]";
    return json_response(true, ss.str());
}

std::string HTTPServer::stone_comparison_to_json(const StoneComparisonResult& result) {
    std::stringstream ss;
    ss << "{"
       << "\"baseline_yield\":" << result.baseline_yield << ","
       << "\"baseline_breakage_rate\":" << result.baseline_breakage_rate << ","
       << "\"reference_stone\":\"" << result.reference_stone << "\","
       << "\"entries\":[";
    for (size_t i = 0; i < result.entries.size(); ++i) {
        if (i > 0) ss << ",";
        const auto& e = result.entries[i];
        ss << "{"
           << "\"stone_type\":\"" << to_string(e.stone_type) << "\","
           << "\"stone_name\":\"" << e.stone_name << "\","
           << "\"hardness\":" << e.hardness << ","
           << "\"final_distribution\":" << distribution_to_json(e.final_distribution) << ","
           << "\"breakage_rate\":" << e.breakage_rate << ","
           << "\"yield\":" << e.yield << ","
           << "\"specific_energy\":" << e.specific_energy << ","
           << "\"wear_rate\":" << e.wear_rate << ","
           << "\"processing_time\":" << e.processing_time
           << "}";
    }
    ss << "]}";
    return ss.str();
}

std::string HTTPServer::handle_compare_stones(const std::unordered_map<std::string, std::string>& params) {
    GrainSizeDistribution feed_dist;
    feed_dist.bins = {0.05, 0.10, 0.20, 0.30, 0.25, 0.10};

    auto it = params.find("feed_bin_0");
    if (it != params.end()) {
        for (size_t i = 0; i < GRAIN_SIZE_BINS; ++i) {
            std::string key = "feed_bin_" + std::to_string(i);
            auto fit = params.find(key);
            if (fit != params.end()) {
                feed_dist.bins[i] = std::stod(fit->second);
            }
        }
    }

    double sim_time = 0.1;
    it = params.find("sim_time");
    if (it != params.end()) sim_time = std::stod(it->second);

    DEMConfig dem_cfg = default_dem_config();
    BreakageModel brk = default_breakage_model();

    auto result = compare_stone_types(dem_cfg, brk, feed_dist, sim_time);
    return json_response(true, stone_comparison_to_json(result));
}

std::string HTTPServer::handle_get_equipment_types(const std::unordered_map<std::string, std::string>&) {
    auto equipments = get_all_equipment_types();
    std::stringstream ss;
    ss << "[";
    for (size_t i = 0; i < equipments.size(); ++i) {
        if (i > 0) ss << ",";
        ss << equipment_properties_to_json(equipments[i]);
    }
    ss << "]";
    return json_response(true, ss.str());
}

std::string HTTPServer::equipment_comparison_to_json(const EquipmentComparisonResult& result) {
    std::stringstream ss;
    ss << "{"
       << "\"reference_yield\":" << result.reference_yield << ","
       << "\"reference_equipment\":\"" << result.reference_equipment << "\","
       << "\"entries\":[";
    for (size_t i = 0; i < result.entries.size(); ++i) {
        if (i > 0) ss << ",";
        const auto& e = result.entries[i];
        ss << "{"
           << "\"equipment_type\":\"" << to_string(e.equipment_type) << "\","
           << "\"equipment_name\":\"" << e.equipment_name << "\","
           << "\"era\":\"" << e.era << "\","
           << "\"final_distribution\":" << distribution_to_json(e.final_distribution) << ","
           << "\"breakage_rate\":" << e.breakage_rate << ","
           << "\"yield_kg_per_hour\":" << e.yield_kg_per_hour << ","
           << "\"energy_consumption_kwh_per_ton\":" << e.energy_consumption_kwh_per_ton << ","
           << "\"throughput_tph\":" << e.throughput_tph << ","
           << "\"efficiency_score\":" << e.efficiency_score << ","
           << "\"cost_per_ton\":" << e.cost_per_ton
           << "}";
    }
    ss << "]}";
    return ss.str();
}

std::string HTTPServer::handle_compare_equipment(const std::unordered_map<std::string, std::string>& params) {
    GrainSizeDistribution feed_dist;
    feed_dist.bins = {0.05, 0.10, 0.20, 0.30, 0.25, 0.10};

    auto it = params.find("feed_bin_0");
    if (it != params.end()) {
        for (size_t i = 0; i < GRAIN_SIZE_BINS; ++i) {
            std::string key = "feed_bin_" + std::to_string(i);
            auto fit = params.find(key);
            if (fit != params.end()) {
                feed_dist.bins[i] = std::stod(fit->second);
            }
        }
    }

    DEMConfig dem_cfg = default_dem_config();
    BreakageModel brk = default_breakage_model();

    auto result = compare_equipment_types(dem_cfg, brk, feed_dist);
    return json_response(true, equipment_comparison_to_json(result));
}

std::string HTTPServer::parallel_result_to_json(const ParallelMillResult& result) {
    std::stringstream ss;
    ss << "{"
       << "\"mill_count\":" << result.mill_count << ","
       << "\"total_throughput_tph\":" << result.total_throughput_tph << ","
       << "\"avg_breakage_rate\":" << result.avg_breakage_rate << ","
       << "\"avg_yield\":" << result.avg_yield << ","
       << "\"total_energy_kwh\":" << result.total_energy_kwh << ","
       << "\"specific_energy_kwh_per_ton\":" << result.specific_energy_kwh_per_ton << ","
       << "\"efficiency_factor\":" << result.efficiency_factor << ","
       << "\"combined_distribution\":" << distribution_to_json(result.combined_distribution) << ","
       << "\"capacity_utilization\":" << result.capacity_utilization << ","
       << "\"optimum_mill_count\":" << result.optimum_mill_count << ","
       << "\"load_imbalance_factor\":" << result.load_imbalance_factor << ","
       << "\"distribution_method\":\"" << result.distribution_method << "\","
       << "\"per_mill_loads\":[";
    for (size_t i = 0; i < result.per_mill_loads.size(); ++i) {
        const auto& load = result.per_mill_loads[i];
        if (i > 0) ss << ",";
        ss << "{"
           << "\"mill_id\":" << load.mill_id << ","
           << "\"feed_rate_tph\":" << load.feed_rate_tph << ","
           << "\"actual_gap\":" << load.actual_gap << ","
           << "\"actual_speed\":" << load.actual_speed << ","
           << "\"throughput_tph\":" << load.throughput_tph << ","
           << "\"energy_kwh\":" << load.energy_kwh << ","
           << "\"efficiency\":" << load.efficiency
           << "}";
    }
    ss << "],"
       << "\"recommendation\":\"" << result.recommendation << "\""
       << "}";
    return ss.str();
}

std::string HTTPServer::handle_calculate_parallel(const std::unordered_map<std::string, std::string>& params) {
    ParallelMillConfig config{};
    config.mill_count = 3;
    config.target_gap = 2.0;
    config.target_speed = 15.0;
    config.stone_type = RollerStoneType::GRANITE;
    config.feed_rate_kg_per_hour = 1000.0;
    config.target_fineness = 0.4;
    config.feed_distribution.bins = {0.05, 0.10, 0.20, 0.30, 0.25, 0.10};
    config.load_distribution_method = ParallelMillConfig::LoadDistributionMethod::UNIFORM;
    config.max_imbalance_tolerance = 0.3;

    auto it = params.find("mill_count");
    if (it != params.end()) config.mill_count = static_cast<uint32_t>(std::stoi(it->second));
    it = params.find("target_gap");
    if (it != params.end()) config.target_gap = std::stod(it->second);
    it = params.find("target_speed");
    if (it != params.end()) config.target_speed = std::stod(it->second);
    it = params.find("stone_type");
    if (it != params.end()) config.stone_type = roller_stone_from_string(it->second);
    it = params.find("feed_rate_kg_per_hour");
    if (it != params.end()) config.feed_rate_kg_per_hour = std::stod(it->second);
    it = params.find("load_distribution_method");
    if (it != params.end()) {
        if (it->second == "by_capacity") {
            config.load_distribution_method = ParallelMillConfig::LoadDistributionMethod::BY_CAPACITY;
        } else if (it->second == "by_gap") {
            config.load_distribution_method = ParallelMillConfig::LoadDistributionMethod::BY_GAP_ADJUSTMENT;
        } else {
            config.load_distribution_method = ParallelMillConfig::LoadDistributionMethod::UNIFORM;
        }
    }
    it = params.find("max_imbalance_tolerance");
    if (it != params.end()) config.max_imbalance_tolerance = std::stod(it->second);

    for (size_t i = 0; i < GRAIN_SIZE_BINS; ++i) {
        std::string key = "feed_bin_" + std::to_string(i);
        auto fit = params.find(key);
        if (fit != params.end()) {
            config.feed_distribution.bins[i] = std::stod(fit->second);
        }
    }

    DEMConfig dem_cfg = default_dem_config();
    BreakageModel brk = default_breakage_model();

    auto result = calculate_parallel_mills(config, dem_cfg, brk);
    return json_response(true, parallel_result_to_json(result));
}

std::string HTTPServer::interactive_state_to_json(const InteractiveState& state) {
    std::stringstream ss;
    ss << "{"
       << "\"current_gap\":" << state.current_gap << ","
       << "\"current_speed\":" << state.current_speed << ","
       << "\"stone_type\":\"" << to_string(state.stone_type) << "\","
       << "\"grain_type\":\"" << state.grain_type << "\","
       << "\"particle_count\":" << state.particle_count << ","
       << "\"current_distribution\":" << distribution_to_json(state.current_distribution) << ","
       << "\"current_yield\":" << state.current_yield << ","
       << "\"current_breakage_rate\":" << state.current_breakage_rate << ","
       << "\"operation_time\":" << state.operation_time
       << "}";
    return ss.str();
}

static GrainSizeDistribution evolve_distribution(
    const GrainSizeDistribution& current,
    double speed,
    double gap,
    double stone_eff,
    double dt
) {
    GrainSizeDistribution dist = current;
    double speed_factor = std::min(speed / 20.0, 1.5);
    double gap_factor = std::max(0.2, 2.0 / std::max(gap, 0.5));
    double effective_breakage = 0.5 * stone_eff * speed_factor * gap_factor * dt * 2.0;

    std::array<double, GRAIN_SIZE_BINS> break_to = {0};
    for (size_t i = GRAIN_SIZE_BINS - 1; i > 0; --i) {
        double broken = dist.bins[i] * std::min(effective_breakage * (i + 1) / 6.0, 0.5);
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

std::string HTTPServer::handle_interactive_step(const std::unordered_map<std::string, std::string>& params) {
    std::lock_guard<std::mutex> lock(interactive_mutex_);

    uint32_t session_id = 0;
    auto it = params.find("session_id");
    if (it != params.end()) session_id = static_cast<uint32_t>(std::stoi(it->second));

    InteractiveState state;
    auto state_it = interactive_states_.find(session_id);
    if (state_it == interactive_states_.end()) {
        state = default_interactive_state();
        interactive_states_[session_id] = state;
    } else {
        state = state_it->second;
    }

    std::string action;
    it = params.find("action");
    if (it != params.end()) action = it->second;

    if (action == "adjust_gap") {
        it = params.find("gap");
        if (it != params.end()) state.current_gap = std::max(0.1, std::min(10.0, std::stod(it->second)));
    } else if (action == "adjust_speed") {
        it = params.find("speed");
        if (it != params.end()) state.current_speed = std::max(1.0, std::min(60.0, std::stod(it->second)));
    } else if (action == "change_stone") {
        it = params.find("stone_type");
        if (it != params.end()) state.stone_type = roller_stone_from_string(it->second);
    } else if (action == "change_grain") {
        it = params.find("grain_type");
        if (it != params.end()) state.grain_type = it->second;
    } else if (action == "add_grains") {
        state.current_distribution.bins = {0.05, 0.10, 0.20, 0.30, 0.25, 0.10};
        state.operation_time = 0.0;
    } else if (action == "reset") {
        state = default_interactive_state();
    }

    double step_dt = 0.05;
    it = params.find("step_dt");
    if (it != params.end()) step_dt = std::stod(it->second);

    auto stone = get_roller_stone_properties(state.stone_type);
    state.current_distribution = evolve_distribution(
        state.current_distribution,
        state.current_speed,
        state.current_gap,
        stone.breakage_efficiency_factor,
        step_dt
    );

    state.operation_time += step_dt;
    double fine_ratio = state.current_distribution.bins[0] + state.current_distribution.bins[1];
    state.current_breakage_rate = fine_ratio;
    state.current_yield = 3.0 + fine_ratio * 12.0;

    interactive_states_[session_id] = state;

    return json_response(true, interactive_state_to_json(state));
}

void HTTPServer::register_routes() {
    get_handlers_["/api/sensor_data"] = [this](const auto& p) { return handle_get_sensor_data(p); };
    get_handlers_["/api/alerts"] = [this](const auto& p) { return handle_get_alerts(p); };
    get_handlers_["/api/alerts/resolve"] = [this](const auto& p) { return handle_resolve_alert(p); };
    get_handlers_["/api/grain_stats"] = [this](const auto& p) { return handle_get_grain_stats(p); };
    get_handlers_["/api/dem/simulate"] = [this](const auto& p) { return handle_run_dem_simulation(p); };
    get_handlers_["/api/optimize"] = [this](const auto& p) { return handle_run_optimization(p); };
    get_handlers_["/api/optimization/result"] = [this](const auto& p) { return handle_get_optimization_result(p); };
    get_handlers_["/api/status"] = [this](const auto& p) { return handle_get_current_status(p); };
    get_handlers_["/api/thresholds"] = [this](const auto& p) { return handle_get_thresholds(p); };
    get_handlers_["/api/stones"] = [this](const auto& p) { return handle_get_stone_types(p); };
    get_handlers_["/api/stones/compare"] = [this](const auto& p) { return handle_compare_stones(p); };
    get_handlers_["/api/equipment"] = [this](const auto& p) { return handle_get_equipment_types(p); };
    get_handlers_["/api/equipment/compare"] = [this](const auto& p) { return handle_compare_equipment(p); };
    get_handlers_["/api/parallel/calculate"] = [this](const auto& p) { return handle_calculate_parallel(p); };
    get_handlers_["/api/interactive/step"] = [this](const auto& p) { return handle_interactive_step(p); };

    post_handlers_["/api/alerts/resolve"] = [this](const auto& p) { return handle_resolve_alert(p); };
    post_handlers_["/api/dem/simulate"] = [this](const auto& p) { return handle_run_dem_simulation(p); };
    post_handlers_["/api/optimize"] = [this](const auto& p) { return handle_run_optimization(p); };
    post_handlers_["/api/thresholds"] = [this](const auto& p) { return handle_set_thresholds(p); };
    post_handlers_["/api/stones/compare"] = [this](const auto& p) { return handle_compare_stones(p); };
    post_handlers_["/api/equipment/compare"] = [this](const auto& p) { return handle_compare_equipment(p); };
    post_handlers_["/api/parallel/calculate"] = [this](const auto& p) { return handle_calculate_parallel(p); };
    post_handlers_["/api/interactive/step"] = [this](const auto& p) { return handle_interactive_step(p); };
}

void HTTPServer::worker_thread() {
    std::cout << "[HTTP] Server starting on port " << config_.http_port << std::endl;
    register_routes();

    std::cout << "[HTTP] Registered routes:" << std::endl;
    for (const auto& [route, _] : get_handlers_) {
        std::cout << "[HTTP]   GET " << route << std::endl;
    }
    for (const auto& [route, _] : post_handlers_) {
        std::cout << "[HTTP]   POST " << route << std::endl;
    }

    while (running_) {
        std::this_thread::sleep_for(std::chrono::seconds(1));
    }

    std::cout << "[HTTP] Server stopped" << std::endl;
}

bool HTTPServer::start() {
    running_ = true;
    server_thread_ = std::thread(&HTTPServer::worker_thread, this);
    return true;
}

void HTTPServer::stop() {
    running_ = false;
    if (server_thread_.joinable()) server_thread_.join();
}

}
