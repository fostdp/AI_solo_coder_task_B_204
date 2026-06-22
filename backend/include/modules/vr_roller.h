#pragma once

#include "common.h"
#include <string>
#include <unordered_map>
#include <mutex>
#include <sstream>

namespace stone_mill {

class VRRoller {
public:
    VRRoller() = default;

    std::string handle_interactive_step(const std::unordered_map<std::string, std::string>& params);

    std::string interactive_state_to_json(const InteractiveState& state);

private:
    mutable std::mutex interactive_mutex_;
    std::unordered_map<uint32_t, InteractiveState> interactive_states_;

    static GrainSizeDistribution evolve_distribution(
        const GrainSizeDistribution& current,
        double speed,
        double gap,
        double stone_eff,
        double dt
    );
};

}
