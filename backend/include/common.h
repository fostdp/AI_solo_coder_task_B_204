#pragma once

#include <string>
#include <vector>
#include <array>
#include <chrono>
#include <optional>
#include <mutex>
#include <atomic>
#include <cstring>

namespace stone_mill {

constexpr size_t GRAIN_SIZE_BINS = 6;
constexpr size_t SIZE_BINS = GRAIN_SIZE_BINS;
constexpr size_t OPT_PARAM_STR_LEN = 64;

struct GrainSizeDistribution {
    std::array<double, GRAIN_SIZE_BINS> bins;
    GrainSizeDistribution() {
        for (auto& v : bins) v = 0.0;
    }
    double& operator[](size_t i) { return bins[i]; }
    double operator[](size_t i) const { return bins[i]; }
    double sum() const {
        double s = 0;
        for (auto v : bins) s += v;
        return s;
    }
    void normalize() {
        double s = sum();
        if (s > 0) for (auto& v : bins) v /= s;
    }
};

struct SensorData {
    uint32_t mill_id;
    std::chrono::system_clock::time_point timestamp;
    double roller_speed;
    double roller_pressure;
    GrainSizeDistribution size_dist;
    double yield;
    double wear_degree;
    double roller_gap;
};

struct DEMParticle {
    double x, y, z;
    double vx, vy, vz;
    double fx, fy, fz;
    double radius;
    double mass;
    double youngs_modulus;
    double poisson_ratio;
    double restitution;
    double strength;
    double moisture;
    double cohesion;
    bool broken;
    bool is_coarse;
    uint32_t coarse_scale;
    uint32_t id;
};

struct DEMConfig {
    double dt;
    double gravity;
    double damping;
    double roller_radius;
    double roller_width;
    double mill_radius;
    double static_friction;
    double dynamic_friction;

    bool use_coarse_graining;
    uint32_t coarse_scale;
    double coarse_radius_scale;

    bool use_spatial_grid;
    double grid_cell_size;

    double default_moisture;
    double moisture_strength_factor;
    double moisture_cohesion_base;
};

struct DEMResult {
    std::vector<DEMParticle> particles;
    GrainSizeDistribution final_distribution;
    double breakage_rate;
    double avg_velocity;
    double avg_force;
    double max_force;
    double simulation_time;
};

struct OptimizationParams {
    uint32_t mill_id;
    char target_size_range[OPT_PARAM_STR_LEN];
    double min_speed;
    double max_speed;
    double min_gap;
    double max_gap;
    uint32_t population_size;
    uint32_t max_generations;
    double mutation_rate;
    double crossover_rate;
};

struct OptimizationResult {
    double best_speed;
    double best_gap;
    double predicted_yield;
    double predicted_target_ratio;
    double fitness;
    uint32_t generations;
    std::string parameters;
};

enum class AlertType {
    WEAR,
    LOW_YIELD,
    ABNORMAL_SPEED,
    ABNORMAL_PRESSURE
};

enum class AlertSeverity {
    INFO,
    WARNING,
    CRITICAL
};

struct Alert {
    std::string alert_id;
    uint32_t mill_id;
    std::chrono::system_clock::time_point timestamp;
    AlertType type;
    AlertSeverity severity;
    std::string message;
    double current_value;
    double threshold;
    bool resolved = false;
};

struct AlertThresholds {
    double wear_warning;
    double wear_critical;
    double low_yield;
    double min_speed;
    double max_speed;
    double min_pressure;
    double max_pressure;
};

struct ProcessConfig {
    std::string mqtt_host;
    int mqtt_port;
    std::string mqtt_topic;
    std::string alert_topic;
    std::string clickhouse_host;
    int clickhouse_port;
    std::string clickhouse_user;
    std::string clickhouse_password;
    std::string clickhouse_database;
    int http_port;
    AlertThresholds thresholds;
};

enum class BreakageFunctionType {
    TAVAR,
    ROSIN_RAMMLER,
    BOND
};

struct BreakageModel {
    BreakageFunctionType type;
    double selection_function_param;
    double breakage_distribution_param;
    double screening_efficiency;
};

enum class RollerStoneType {
    GRANITE,
    SANDSTONE,
    LIMESTONE,
    BASALT
};

struct RollerStoneProperties {
    RollerStoneType type;
    std::string name;
    double hardness;
    double density;
    double friction_coeff;
    double wear_resistance;
    double breakage_efficiency_factor;
    double surface_roughness;
    double compressive_strength;
    std::string data_source;
};

enum class EquipmentType {
    ANCIENT_STONE_MILL,
    MODERN_ROLLER_CRUSHER,
    MODERN_HAMMER_MILL,
    MODERN_BALL_MILL
};

struct EquipmentProperties {
    EquipmentType type;
    std::string name;
    std::string era;
    double typical_speed_min;
    double typical_speed_max;
    double typical_capacity;
    double energy_efficiency;
    double breakage_ratio_max;
    double maintenance_cost;
    double initial_cost;
    bool has_multiple_rollers;
    uint32_t roller_count;
    RollerStoneType default_stone;
    std::string standard_source;
    std::string capacity_unit;
    std::string speed_unit;
};

struct StoneComparisonEntry {
    RollerStoneType stone_type;
    std::string stone_name;
    double hardness;
    GrainSizeDistribution final_distribution;
    double breakage_rate;
    double yield;
    double specific_energy;
    double wear_rate;
    double processing_time;
};

struct StoneComparisonResult {
    std::vector<StoneComparisonEntry> entries;
    double baseline_yield;
    double baseline_breakage_rate;
    std::string reference_stone;
};

struct EquipmentComparisonEntry {
    EquipmentType equipment_type;
    std::string equipment_name;
    std::string era;
    GrainSizeDistribution final_distribution;
    double breakage_rate;
    double yield_kg_per_hour;
    double energy_consumption_kwh_per_ton;
    double throughput_tph;
    double efficiency_score;
    double cost_per_ton;
};

struct EquipmentComparisonResult {
    std::vector<EquipmentComparisonEntry> entries;
    double reference_yield;
    std::string reference_equipment;
};

struct ParallelMillConfig {
    uint32_t mill_count;
    std::vector<uint32_t> mill_ids;
    RollerStoneType stone_type;
    double target_gap;
    double target_speed;
    double feed_rate_kg_per_hour;
    GrainSizeDistribution feed_distribution;
    double target_fineness;
    enum class LoadDistributionMethod {
        UNIFORM,
        BY_CAPACITY,
        BY_GAP_ADJUSTMENT
    };
    LoadDistributionMethod load_distribution_method;
    double max_imbalance_tolerance;
};

struct PerMillLoad {
    uint32_t mill_id;
    double feed_rate_tph;
    double actual_gap;
    double actual_speed;
    double throughput_tph;
    double energy_kwh;
    double efficiency;
};

struct ParallelMillResult {
    uint32_t mill_count;
    double total_throughput_tph;
    double avg_breakage_rate;
    double avg_yield;
    double total_energy_kwh;
    double specific_energy_kwh_per_ton;
    double efficiency_factor;
    GrainSizeDistribution combined_distribution;
    double capacity_utilization;
    double optimum_mill_count;
    std::string recommendation;
    std::vector<PerMillLoad> per_mill_loads;
    double load_imbalance_factor;
    std::string distribution_method;
};

enum class InteractiveActionType {
    ADJUST_GAP,
    ADJUST_SPEED,
    CHANGE_STONE,
    CHANGE_GRAIN,
    ADD_GRAINS,
    RESET
};

struct InteractiveState {
    double current_gap;
    double current_speed;
    RollerStoneType stone_type;
    std::string grain_type;
    uint32_t particle_count;
    GrainSizeDistribution current_distribution;
    double current_yield;
    double current_breakage_rate;
    double operation_time;
};

std::string to_string(AlertType type);
std::string to_string(AlertSeverity severity);
AlertType alert_type_from_string(const std::string& s);
AlertSeverity alert_severity_from_string(const std::string& s);

std::string to_string(RollerStoneType type);
std::string to_string(EquipmentType type);
RollerStoneType roller_stone_from_string(const std::string& s);
EquipmentType equipment_from_string(const std::string& s);

RollerStoneProperties get_roller_stone_properties(RollerStoneType type);
std::vector<RollerStoneProperties> get_all_roller_stones();

EquipmentProperties get_equipment_properties(EquipmentType type);
std::vector<EquipmentProperties> get_all_equipment_types();

ProcessConfig default_process_config();
DEMConfig default_dem_config();
BreakageModel default_breakage_model();
OptimizationParams default_optimization_params();
AlertThresholds default_alert_thresholds();
InteractiveState default_interactive_state();

StoneComparisonResult compare_stone_types(
    const DEMConfig& base_config,
    const BreakageModel& breakage_model,
    const GrainSizeDistribution& feed_dist,
    double simulation_time = 0.1
);

EquipmentComparisonResult compare_equipment_types(
    const DEMConfig& base_config,
    const BreakageModel& breakage_model,
    const GrainSizeDistribution& feed_dist
);

ParallelMillResult calculate_parallel_mills(
    const ParallelMillConfig& config,
    const DEMConfig& dem_config,
    const BreakageModel& breakage_model
);

}
