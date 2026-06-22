#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Module Refactoring Test Suite
验证4个独立模块 + DEM异步线程重构的正确性：
  1. stone_comparator 模块独立性和接口完整性
  2. era_comparator 模块独立性和接口完整性
  3. parallel_optimizer 模块独立性和接口完整性
  4. vr_roller 模块独立性和接口完整性
  5. DEM异步线程架构
  6. HTTPServer 路由委托
  7. 前端模块拆分
  8. CMakeLists 集成
"""
import io
import os
import re
import sys
from pathlib import Path

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

ROOT = Path(__file__).resolve().parent.parent.parent
BACKEND = ROOT / "backend"
FRONTEND = ROOT / "frontend"

PASS = 0
FAIL = 0


def check(cond, msg):
    global PASS, FAIL
    if cond:
        PASS += 1
        print(f"  [PASS] {msg}")
    else:
        FAIL += 1
        print(f"  [FAIL] {msg}")


def read(p):
    return Path(p).read_text(encoding="utf-8")


def grep(path, pattern):
    try:
        txt = read(path)
        return re.search(pattern, txt) is not None
    except Exception:
        return False


def grep_text(text, pattern):
    return re.search(pattern, text) is not None


# ============================================================
print("=" * 60)
print("TEST 1: StoneComparator 模块独立性")
print("=" * 60)
# ============================================================

sc_h = BACKEND / "include" / "modules" / "stone_comparator.h"
sc_cpp = BACKEND / "src" / "modules" / "stone_comparator.cpp"

check(sc_h.exists(), "stone_comparator.h 文件存在")
check(sc_cpp.exists(), "stone_comparator.cpp 文件存在")

if sc_h.exists():
    sc_h_text = read(sc_h)
    check("class StoneComparator" in sc_h_text, "StoneComparator 类声明存在")
    check("handle_get_stone_types" in sc_h_text, "handle_get_stone_types 方法声明")
    check("handle_compare_stones" in sc_h_text, "handle_compare_stones 方法声明")
    check("stone_properties_to_json" in sc_h_text, "stone_properties_to_json 方法声明")
    check("stone_comparison_to_json" in sc_h_text, "stone_comparison_to_json 方法声明")
    check('#include "common.h"' in sc_h_text, "依赖 common.h 头文件")

if sc_cpp.exists():
    sc_cpp_text = read(sc_cpp)
    check("StoneComparator::handle_get_stone_types" in sc_cpp_text, "handle_get_stone_types 实现")
    check("StoneComparator::handle_compare_stones" in sc_cpp_text, "handle_compare_stones 实现")
    check("StoneComparator::stone_properties_to_json" in sc_cpp_text, "stone_properties_to_json 实现")
    check("StoneComparator::stone_comparison_to_json" in sc_cpp_text, "stone_comparison_to_json 实现")
    check("json_response" in sc_cpp_text, "局部 json_response 辅助函数")
    check("distribution_to_json" in sc_cpp_text, "局部 distribution_to_json 辅助函数")
    check("compare_stone_types" in sc_cpp_text, "调用 compare_stone_types 核心计算")
    check("get_all_roller_stones" in sc_cpp_text, "调用 get_all_roller_stones 获取石材")

# ============================================================
print("\n" + "=" * 60)
print("TEST 2: EraComparator 模块独立性")
print("=" * 60)
# ============================================================

ec_h = BACKEND / "include" / "modules" / "era_comparator.h"
ec_cpp = BACKEND / "src" / "modules" / "era_comparator.cpp"

check(ec_h.exists(), "era_comparator.h 文件存在")
check(ec_cpp.exists(), "era_comparator.cpp 文件存在")

if ec_h.exists():
    ec_h_text = read(ec_h)
    check("class EraComparator" in ec_h_text, "EraComparator 类声明存在")
    check("handle_get_equipment_types" in ec_h_text, "handle_get_equipment_types 方法声明")
    check("handle_compare_equipment" in ec_h_text, "handle_compare_equipment 方法声明")
    check("equipment_properties_to_json" in ec_h_text, "equipment_properties_to_json 方法声明")
    check("equipment_comparison_to_json" in ec_h_text, "equipment_comparison_to_json 方法声明")
    check('#include "common.h"' in ec_h_text, "依赖 common.h 头文件")

if ec_cpp.exists():
    ec_cpp_text = read(ec_cpp)
    check("EraComparator::handle_get_equipment_types" in ec_cpp_text, "handle_get_equipment_types 实现")
    check("EraComparator::handle_compare_equipment" in ec_cpp_text, "handle_compare_equipment 实现")
    check("EraComparator::equipment_properties_to_json" in ec_cpp_text, "equipment_properties_to_json 实现")
    check("EraComparator::equipment_comparison_to_json" in ec_cpp_text, "equipment_comparison_to_json 实现")
    check("json_response" in ec_cpp_text, "局部 json_response 辅助函数")
    check("compare_equipment_types" in ec_cpp_text, "调用 compare_equipment_types 核心计算")
    check("get_all_equipment_types" in ec_cpp_text, "调用 get_all_equipment_types 获取设备")

# ============================================================
print("\n" + "=" * 60)
print("TEST 3: ParallelOptimizer 模块独立性")
print("=" * 60)
# ============================================================

po_h = BACKEND / "include" / "modules" / "parallel_optimizer.h"
po_cpp = BACKEND / "src" / "modules" / "parallel_optimizer.cpp"

check(po_h.exists(), "parallel_optimizer.h 文件存在")
check(po_cpp.exists(), "parallel_optimizer.cpp 文件存在")

if po_h.exists():
    po_h_text = read(po_h)
    check("class ParallelOptimizer" in po_h_text, "ParallelOptimizer 类声明存在")
    check("handle_calculate_parallel" in po_h_text, "handle_calculate_parallel 方法声明")
    check("parallel_result_to_json" in po_h_text, "parallel_result_to_json 方法声明")
    check('#include "common.h"' in po_h_text, "依赖 common.h 头文件")

if po_cpp.exists():
    po_cpp_text = read(po_cpp)
    check("ParallelOptimizer::handle_calculate_parallel" in po_cpp_text, "handle_calculate_parallel 实现")
    check("ParallelOptimizer::parallel_result_to_json" in po_cpp_text, "parallel_result_to_json 实现")
    check("calculate_parallel_mills" in po_cpp_text, "调用 calculate_parallel_mills 核心计算")
    check("load_distribution_method" in po_cpp_text, "解析 load_distribution_method 参数")
    check("per_mill_loads" in po_cpp_text, "序列化 per_mill_loads")
    check("load_imbalance_factor" in po_cpp_text, "序列化 load_imbalance_factor")

# ============================================================
print("\n" + "=" * 60)
print("TEST 4: VRRoller 模块独立性")
print("=" * 60)
# ============================================================

vr_h = BACKEND / "include" / "modules" / "vr_roller.h"
vr_cpp = BACKEND / "src" / "modules" / "vr_roller.cpp"

check(vr_h.exists(), "vr_roller.h 文件存在")
check(vr_cpp.exists(), "vr_roller.cpp 文件存在")

if vr_h.exists():
    vr_h_text = read(vr_h)
    check("class VRRoller" in vr_h_text, "VRRoller 类声明存在")
    check("handle_interactive_step" in vr_h_text, "handle_interactive_step 方法声明")
    check("interactive_state_to_json" in vr_h_text, "interactive_state_to_json 方法声明")
    check("interactive_mutex_" in vr_h_text, "interactive_mutex_ 互斥锁成员")
    check("interactive_states_" in vr_h_text, "interactive_states_ 会话状态映射")
    check("evolve_distribution" in vr_h_text, "evolve_distribution 静态方法声明")
    check('#include "common.h"' in vr_h_text, "依赖 common.h 头文件")
    check("std::mutex" in vr_h_text, "使用 std::mutex 线程安全")

if vr_cpp.exists():
    vr_cpp_text = read(vr_cpp)
    check("VRRoller::handle_interactive_step" in vr_cpp_text, "handle_interactive_step 实现")
    check("VRRoller::interactive_state_to_json" in vr_cpp_text, "interactive_state_to_json 实现")
    check("VRRoller::evolve_distribution" in vr_cpp_text, "evolve_distribution 静态方法实现")
    check('action == "reset"' in vr_cpp_text, "RESET 操作处理")
    check('action == "add_grains"' in vr_cpp_text, "ADD_GRAINS 操作处理")
    check('action == "adjust_gap"' in vr_cpp_text, "ADJUST_GAP 操作处理")
    check('action == "adjust_speed"' in vr_cpp_text, "ADJUST_SPEED 操作处理")
    check('action == "change_stone"' in vr_cpp_text, "CHANGE_STONE 操作处理")
    check('action == "change_grain"' in vr_cpp_text, "CHANGE_GRAIN 操作处理")
    check("std::lock_guard" in vr_cpp_text, "互斥锁保护交互状态")
    check("state.current_gap = std::max(0.1, std::min(10.0," in vr_cpp_text, "间隙边界校验 [0.1, 10.0]")
    check("state.current_speed = std::max(1.0, std::min(60.0," in vr_cpp_text, "转速边界校验 [1.0, 60.0]")
    check("state.operation_time = 0.0" in vr_cpp_text, "重置运行时间")

# ============================================================
print("\n" + "=" * 60)
print("TEST 5: DEM 异步线程架构")
print("=" * 60)
# ============================================================

http_h = BACKEND / "include" / "http_server.h"
http_cpp = BACKEND / "src" / "http_server.cpp"

if http_h.exists():
    http_h_text = read(http_h)
    check("dem_queue_mutex_" in http_h_text, "DEM 任务队列互斥锁声明")
    check("dem_queue_cv_" in http_h_text, "DEM 任务队列条件变量声明")
    check("dem_task_queue_" in http_h_text, "DEM 任务队列声明")
    check("dem_thread_" in http_h_text, "DEM 工作线程声明")
    check("dem_running_" in http_h_text, "DEM 运行标志声明")
    check("DEMTask" in http_h_text, "DEMTask 任务结构体声明")
    check("dem_worker_thread" in http_h_text, "dem_worker_thread 方法声明")
    check("enqueue_dem_task" in http_h_text, "enqueue_dem_task 方法声明")
    check("execute_dem_sync" in http_h_text, "execute_dem_sync 方法声明")
    check("condition_variable" in http_h_text, "包含 condition_variable 头文件")
    check("queue" in http_h_text, "包含 queue 头文件")

if http_cpp.exists():
    http_cpp_text = read(http_cpp)
    check("dem_worker_thread" in http_cpp_text, "dem_worker_thread 实现")
    check("dem_task_queue_.push" in http_cpp_text, "DEM 任务入队逻辑")
    check("execute_dem_sync" in http_cpp_text, "execute_dem_sync 实现（DEM核心计算）")
    check("dem_running_" in http_cpp_text, "DEM 运行标志使用")
    check("dem_queue_cv_" in http_cpp_text, "条件变量通知/等待")
    check("std::unique_lock" in http_cpp_text or "std::lock_guard" in http_cpp_text, "使用锁机制")
    check("dem_thread_" in http_cpp_text, "DEM 线程启动和加入")
    check("30" in http_cpp_text and "timeout" in http_cpp_text.lower() or "wait_for" in http_cpp_text or "cv_status" in http_cpp_text,
          "DEM 请求超时等待机制")

# ============================================================
print("\n" + "=" * 60)
print("TEST 6: HTTPServer 路由委托")
print("=" * 60)
# ============================================================

if http_cpp.exists():
    http_cpp_text = read(http_cpp)
    check("stone_comparator_" in http_cpp_text, "HTTPServer 持有 StoneComparator 实例")
    check("era_comparator_" in http_cpp_text, "HTTPServer 持有 EraComparator 实例")
    check("parallel_optimizer_" in http_cpp_text, "HTTPServer 持有 ParallelOptimizer 实例")
    check("vr_roller_" in http_cpp_text, "HTTPServer 持有 VRRoller 实例")
    check('stone_comparator_.handle_get_stone_types' in http_cpp_text,
          "石材类型路由委托给 StoneComparator")
    check('stone_comparator_.handle_compare_stones' in http_cpp_text,
          "石材对比路由委托给 StoneComparator")
    check('era_comparator_.handle_get_equipment_types' in http_cpp_text,
          "设备类型路由委托给 EraComparator")
    check('era_comparator_.handle_compare_equipment' in http_cpp_text,
          "设备对比路由委托给 EraComparator")
    check('parallel_optimizer_.handle_calculate_parallel' in http_cpp_text,
          "并联计算路由委托给 ParallelOptimizer")
    check('vr_roller_.handle_interactive_step' in http_cpp_text,
          "交互步骤路由委托给 VRRoller")

if http_h.exists():
    http_h_text = read(http_h)
    check("StoneComparator" in http_h_text, "http_server.h 引入 StoneComparator")
    check("EraComparator" in http_h_text, "http_server.h 引入 EraComparator")
    check("ParallelOptimizer" in http_h_text, "http_server.h 引入 ParallelOptimizer")
    check("VRRoller" in http_h_text, "http_server.h 引入 VRRoller")
    check("stone_comparator_" in http_h_text, "成员变量 stone_comparator_")
    check("era_comparator_" in http_h_text, "成员变量 era_comparator_")
    check("parallel_optimizer_" in http_h_text, "成员变量 parallel_optimizer_")
    check("vr_roller_" in http_h_text, "成员变量 vr_roller_")

    removed_methods = [
        "handle_get_stone_types", "handle_compare_stones",
        "handle_get_equipment_types", "handle_compare_equipment",
        "handle_calculate_parallel", "handle_interactive_step",
        "stone_properties_to_json", "equipment_properties_to_json",
        "stone_comparison_to_json", "equipment_comparison_to_json",
        "parallel_result_to_json", "interactive_state_to_json",
    ]
    all_kept = True
    for method in removed_methods:
        func_match = re.search(rf'(?:std::string|HttpResponse)\s+{re.escape(method)}\s*\(', http_h_text)
        if func_match:
            all_kept = False
            break
    check(all_kept, "HTTPServer 已移除旧的业务处理方法声明")

    check("interactive_states_" not in http_h_text, "HTTPServer 已移除 interactive_states_")
    check("interactive_mutex_" not in http_h_text, "HTTPServer 已移除 interactive_mutex_")

# ============================================================
print("\n" + "=" * 60)
print("TEST 7: 前端模块拆分")
print("=" * 60)
# ============================================================

sc_js = FRONTEND / "js" / "stone_comparator.js"
ec_js = FRONTEND / "js" / "era_comparator.js"
po_js = FRONTEND / "js" / "parallel_optimizer.js"
vr_js = FRONTEND / "js" / "vr_roller.js"

check(sc_js.exists(), "stone_comparator.js 文件存在")
check(ec_js.exists(), "era_comparator.js 文件存在")
check(po_js.exists(), "parallel_optimizer.js 文件存在")
check(vr_js.exists(), "vr_roller.js 文件存在")

if sc_js.exists():
    sc_js_text = read(sc_js)
    check("class StoneComparator" in sc_js_text, "StoneComparator 前端类声明")
    check("generateMockStoneComparison" in sc_js_text, "StoneComparator 模拟数据方法")
    check("render" in sc_js_text, "StoneComparator render 方法")
    check("refresh" in sc_js_text, "StoneComparator refresh 方法")
    check("constructor(api, charts)" in sc_js_text, "StoneComparator 构造函数接收 api 和 charts")

if ec_js.exists():
    ec_js_text = read(ec_js)
    check("class EraComparator" in ec_js_text, "EraComparator 前端类声明")
    check("generateMockEquipmentComparison" in ec_js_text, "EraComparator 模拟数据方法")
    check("_drawRadarChart" in ec_js_text, "EraComparator 雷达图绘制方法")
    check("constructor(api, charts)" in ec_js_text, "EraComparator 构造函数接收 api 和 charts")

if po_js.exists():
    po_js_text = read(po_js)
    check("class ParallelOptimizer" in po_js_text, "ParallelOptimizer 前端类声明")
    check("generateMockParallelResult" in po_js_text, "ParallelOptimizer 模拟数据方法")
    check("_drawParallelCurve" in po_js_text, "ParallelOptimizer 曲线绘制方法")
    check("constructor(api, charts)" in po_js_text, "ParallelOptimizer 构造函数接收 api 和 charts")
    check("efficiencyDiminish = Math.max(0.7, 1 - (millCount - 1) * 0.03)" in po_js_text,
          "ParallelOptimizer 效率衰减公式")

if vr_js.exists():
    vr_js_text = read(vr_js)
    check("class VRRoller" in vr_js_text, "VRRoller 前端类声明")
    check("calculateForceFeedback" in vr_js_text, "VRRoller 力反馈计算方法")
    check("updateForceDisplay" in vr_js_text, "VRRoller 力反馈显示方法")
    check("init3D" in vr_js_text, "VRRoller 3D场景初始化方法")
    check("constructor(api, charts)" in vr_js_text, "VRRoller 构造函数接收 api 和 charts")
    check("GAP_REF" in vr_js_text, "VRRoller 力反馈模型参考间隙")
    check("hardnessMap" in vr_js_text, "VRRoller 石材硬度映射")
    check("requestAnimationFrame" in vr_js_text, "VRRoller 使用 requestAnimationFrame")

index_html = read(FRONTEND / "index.html")
check("stone_comparator.js" in index_html, "index.html 包含 stone_comparator.js")
check("era_comparator.js" in index_html, "index.html 包含 era_comparator.js")
check("parallel_optimizer.js" in index_html, "index.html 包含 parallel_optimizer.js")
check("vr_roller.js" in index_html, "index.html 包含 vr_roller.js")

app_js = read(FRONTEND / "js" / "app.js")
check("new StoneComparator" in app_js, "app.js 实例化 StoneComparator")
check("new EraComparator" in app_js, "app.js 实例化 EraComparator")
check("new ParallelOptimizer" in app_js, "app.js 实例化 ParallelOptimizer")
check("new VRRoller" in app_js, "app.js 实例化 VRRoller")
check("this.stoneComparator" in app_js, "app.js 存储 stoneComparator 实例")
check("this.eraComparator" in app_js, "app.js 存储 eraComparator 实例")
check("this.parallelOptimizerModule" in app_js, "app.js 存储 parallelOptimizerModule 实例")
check("this.vrRollerModule" in app_js, "app.js 存储 vrRollerModule 实例")

# ============================================================
print("\n" + "=" * 60)
print("TEST 8: CMakeLists 集成")
print("=" * 60)
# ============================================================

cmake = read(ROOT / "CMakeLists.txt")
check("modules/stone_comparator.cpp" in cmake, "CMakeLists 包含 stone_comparator.cpp")
check("modules/era_comparator.cpp" in cmake, "CMakeLists 包含 era_comparator.cpp")
check("modules/parallel_optimizer.cpp" in cmake, "CMakeLists 包含 parallel_optimizer.cpp")
check("modules/vr_roller.cpp" in cmake, "CMakeLists 包含 vr_roller.cpp")
check("modules/stone_comparator.h" in cmake, "CMakeLists 包含 stone_comparator.h")
check("modules/era_comparator.h" in cmake, "CMakeLists 包含 era_comparator.h")
check("modules/parallel_optimizer.h" in cmake, "CMakeLists 包含 parallel_optimizer.h")
check("modules/vr_roller.h" in cmake, "CMakeLists 包含 vr_roller.h")
check("http_server.cpp" in cmake, "CMakeLists 包含 http_server.cpp")
check("http_server.h" in cmake, "CMakeLists 包含 http_server.h")

# ============================================================
print("\n" + "=" * 60)
print("TEST 9: 模块间无循环依赖")
print("=" * 60)
# ============================================================

if sc_h.exists() and ec_h.exists() and po_h.exists() and vr_h.exists():
    sc_h_text = read(sc_h)
    ec_h_text = read(ec_h)
    po_h_text = read(po_h)
    vr_h_text = read(vr_h)

    check("era_comparator" not in sc_h_text, "StoneComparator 不依赖 EraComparator")
    check("parallel_optimizer" not in sc_h_text, "StoneComparator 不依赖 ParallelOptimizer")
    check("vr_roller" not in sc_h_text, "StoneComparator 不依赖 VRRoller")

    check("stone_comparator" not in ec_h_text, "EraComparator 不依赖 StoneComparator")
    check("parallel_optimizer" not in ec_h_text, "EraComparator 不依赖 ParallelOptimizer")
    check("vr_roller" not in ec_h_text, "EraComparator 不依赖 VRRoller")

    check("stone_comparator" not in po_h_text, "ParallelOptimizer 不依赖 StoneComparator")
    check("era_comparator" not in po_h_text, "ParallelOptimizer 不依赖 EraComparator")
    check("vr_roller" not in po_h_text, "ParallelOptimizer 不依赖 VRRoller")

    check("stone_comparator" not in vr_h_text, "VRRoller 不依赖 StoneComparator")
    check("era_comparator" not in vr_h_text, "VRRoller 不依赖 EraComparator")
    check("parallel_optimizer" not in vr_h_text, "VRRoller 不依赖 ParallelOptimizer")

# ============================================================
print("\n" + "=" * 60)
print("TEST 10: API 路由保持一致")
print("=" * 60)
# ============================================================

if http_cpp.exists():
    http_cpp_text = read(http_cpp)
    check('"/api/stones"' in http_cpp_text, "/api/stones 路由保留")
    check('"/api/stones/compare"' in http_cpp_text, "/api/stones/compare 路由保留")
    check('"/api/equipment"' in http_cpp_text, "/api/equipment 路由保留")
    check('"/api/equipment/compare"' in http_cpp_text, "/api/equipment/compare 路由保留")
    check('"/api/parallel/calculate"' in http_cpp_text, "/api/parallel/calculate 路由保留")
    check('"/api/interactive/step"' in http_cpp_text, "/api/interactive/step 路由保留")
    check('"/api/dem/simulate"' in http_cpp_text, "/api/dem/simulate 路由保留")


# ============================================================
print("\n" + "=" * 60)
RESULT_MSG = f"PASS={PASS}, FAIL={FAIL}"
print(f"TEST RESULT: {RESULT_MSG}")
print("=" * 60)

if FAIL > 0:
    print("\n[!] 存在失败的测试项，请检查上述 [FAIL] 标记")
    sys.exit(1)
else:
    print("\n[OK] 所有模块重构测试通过!")
    print("   - StoneComparator 模块: 独立性验证通过")
    print("   - EraComparator 模块:   独立性验证通过")
    print("   - ParallelOptimizer 模块: 独立性验证通过")
    print("   - VRRoller 模块:        独立性验证通过")
    print("   - DEM 异步线程:         架构验证通过")
    print("   - HTTPServer 委托:      路由委托验证通过")
    print("   - 前端模块拆分:         组件验证通过")
    print("   - CMakeLists 集成:      构建验证通过")
    print("   - 模块无循环依赖:       解耦验证通过")
    print("   - API 路由一致:         接口兼容验证通过")
    sys.exit(0)
