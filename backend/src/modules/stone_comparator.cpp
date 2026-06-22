#include "modules/stone_comparator.h"
#include <sstream>
#include <algorithm>

namespace stone_mill {

std::string StoneComparator::stone_properties_to_json(const RollerStoneProperties& stone) {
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

std::string StoneComparator::stone_comparison_to_json(const StoneComparisonResult& result) {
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

std::string StoneComparator::handle_get_stone_types(const std::unordered_map<std::string, std::string>&) {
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

std::string StoneComparator::handle_compare_stones(const std::unordered_map<std::string, std::string>& params) {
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

}
