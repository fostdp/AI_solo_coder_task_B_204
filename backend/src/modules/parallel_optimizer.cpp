#include "modules/parallel_optimizer.h"
#include <sstream>
#include <algorithm>

namespace stone_mill {

static std::string distribution_to_json(const GrainSizeDistribution& dist) {
    std::stringstream ss;
    ss << "[" << dist[0];
    for (size_t i = 1; i < GRAIN_SIZE_BINS; ++i) {
        ss << "," << dist[i];
    }
    ss << "]";
    return ss.str();
}

static std::string json_response(bool success, const std::string& data, const std::string& error = "") {
    std::stringstream ss;
    ss << "{"
       << "\"success\":" << (success ? "true" : "false") << ","
       << "\"data\":" << data << ","
       << "\"error\":\"" << error << "\""
       << "}";
    return ss.str();
}

std::string ParallelOptimizer::parallel_result_to_json(const ParallelMillResult& result) {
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

std::string ParallelOptimizer::handle_calculate_parallel(const std::unordered_map<std::string, std::string>& params) {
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

}
