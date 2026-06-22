#include "modules/era_comparator.h"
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

std::string EraComparator::equipment_properties_to_json(const EquipmentProperties& eq) {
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

std::string EraComparator::equipment_comparison_to_json(const EquipmentComparisonResult& result) {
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

std::string EraComparator::handle_get_equipment_types(const std::unordered_map<std::string, std::string>&) {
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

std::string EraComparator::handle_compare_equipment(const std::unordered_map<std::string, std::string>& params) {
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

}
