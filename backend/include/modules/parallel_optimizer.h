#pragma once

#include "common.h"
#include <string>
#include <unordered_map>
#include <sstream>

namespace stone_mill {

class ParallelOptimizer {
public:
    ParallelOptimizer() = default;

    std::string handle_calculate_parallel(const std::unordered_map<std::string, std::string>& params);

    std::string parallel_result_to_json(const ParallelMillResult& result);
};

}
