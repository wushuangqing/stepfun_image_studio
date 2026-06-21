"""
输入校验工具：对来自前端的字符串做安全转换和范围校验。
所有校验失败抛 ValidationError。
"""
from errors import ValidationError

# 数值范围常量
CFG_SCALE_MIN, CFG_SCALE_MAX = 1.0, 10.0
STEPS_MIN, STEPS_MAX = 1, 50
SEED_MIN, SEED_MAX = 0, 2_147_483_647


def validate_cfg_scale(value, default: float = 1.0) -> float:
    """CFG Scale 校验，范围 [1.0, 10.0]"""
    if value is None or value == "":
        return default
    try:
        v = float(value)
    except (TypeError, ValueError):
        raise ValidationError(f"cfg_scale 必须是数字，收到: {value!r}")
    if not (CFG_SCALE_MIN <= v <= CFG_SCALE_MAX):
        raise ValidationError(f"cfg_scale 超出范围 [{CFG_SCALE_MIN}, {CFG_SCALE_MAX}]，收到: {v}")
    return v


def validate_steps(value, default: int = 8, max_val: int = STEPS_MAX) -> int:
    """Steps 校验，范围 [1, max_val]"""
    if value is None or value == "":
        return default
    try:
        v = int(float(value))  # 允许前端传 "8" 或 "8.0"
    except (TypeError, ValueError):
        raise ValidationError(f"steps 必须是整数，收到: {value!r}")
    if not (STEPS_MIN <= v <= max_val):
        raise ValidationError(f"steps 超出范围 [{STEPS_MIN}, {max_val}]，收到: {v}")
    return v


def validate_seed(value):
    """Seed 校验，可选（返回 None 表示不设置）"""
    if value is None or value == "":
        return None
    try:
        v = int(float(value))
    except (TypeError, ValueError):
        raise ValidationError(f"seed 必须是整数，收到: {value!r}")
    if not (SEED_MIN <= v <= SEED_MAX):
        raise ValidationError(f"seed 超出范围 [{SEED_MIN}, {SEED_MAX}]，收到: {v}")
    return v


def validate_model(value, allowed: set, default: str) -> str:
    """模型名校验（白名单）"""
    if not value:
        return default
    if value not in allowed:
        raise ValidationError(f"不支持的模型: {value}。可选: {sorted(allowed)}")
    return value


def validate_size(value, allowed: set, default: str) -> str:
    """尺寸校验（白名单）。"""
    if not value:
        return default
    if value not in allowed:
        raise ValidationError(f"不支持的尺寸: {value}。可选: {sorted(allowed)}")
    return value


def validate_choice(value, allowed: set, field_name: str, default: str | None = None):
    """通用枚举校验"""
    if value is None or value == "":
        if default is not None:
            return default
        raise ValidationError(f"{field_name} 不能为空")
    if value not in allowed:
        raise ValidationError(f"{field_name} 无效: {value}。可选: {sorted(allowed)}")
    return value