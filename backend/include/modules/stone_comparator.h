#pragma once

#include "common.h"
#include <string>
#include <unordered_map>
#include <sstream>

namespace stone_mill {

class StoneComparator {
public:
    StoneComparator() = default;

    std::string handle_get_stone_types(const std::unordered_map<std::string, std::string>& params);

    std::string handle_compare_stones(const std::unordered_map<std::string, std::string>& params);

    std::string stone_properties_to_json(const RollerStoneProperties& stone);
    std::string stone_comparison_to_json(const StoneComparisonResult& result);
};

}
