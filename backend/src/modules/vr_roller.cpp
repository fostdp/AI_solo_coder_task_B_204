#include "modules/vr_roller.h"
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

GrainSizeDistribution VRRoller::evolve_distribution(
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

std::string VRRoller::interactive_state_to_json(const InteractiveState& state) {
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

std::string VRRoller::handle_interactive_step(const std::unordered_map<std::string, std::string>& params) {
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

}
