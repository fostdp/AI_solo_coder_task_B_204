#pragma once

#include "common.h"
#include <string>
#include <unordered_map>
#include <sstream>

namespace stone_mill {

class EraComparator {
public:
    EraComparator() = default;

    std::string handle_get_equipment_types(const std::unordered_map<std::string, std::string>& params);

    std::string handle_compare_equipment(const std::unordered_map<std::string, std::string>& params);

    std::string equipment_properties_to_json(const EquipmentProperties& eq);
    std::string equipment_comparison_to_json(const EquipmentComparisonResult& result);
};

}
