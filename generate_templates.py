"""
批量生成模板示例图
使用 StepFun API 为每个模板生成一张参考图

用法：
  python generate_templates.py           # 跳过已有图片，只生成缺失的
  python generate_templates.py --force   # 强制重新生成所有图片

想要重新生成某张图？直接删除对应的 .webp 文件，再运行脚本即可。
"""
import os
import sys
import time
import base64
import json
from pathlib import Path

# 从 prompt_service 导入模板定义（避免重复维护）
sys.path.insert(0, str(Path(__file__).parent))
from services.prompt_service import TEMPLATES

# 读取 .env 文件
def load_env():
    env_path = Path(__file__).parent / ".env"
    if not env_path.exists():
        return
    for line in env_path.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line or line.startswith("#"):
            continue
        if "=" in line:
            k, v = line.split("=", 1)
            os.environ.setdefault(k.strip(), v.strip())

load_env()

API_KEY = os.environ.get("STEPFUN_API_KEY", "")
BASE_URL = os.environ.get("STEPFUN_BASE_URL", "https://api.stepfun.com/step_plan/v1")
MODEL = "step-image-edit-2"
OUTPUT_DIR = Path(__file__).parent / "static" / "templates"
SIZE = "1024x1024"


def get_client():
    if not API_KEY:
        print("用法：python generate_templates.py <API_KEY> [--force]")
        print("  API_KEY: StepFun API Key (sk-xxx)")
        print("  --force: 强制重新生成所有图片")
        sys.exit(1)
    from openai import OpenAI
    return OpenAI(api_key=API_KEY, base_url=BASE_URL, timeout=120)


def generate_one(client, template_id: str, prompt: str, force: bool = False) -> bool:
    """生成一张图片并保存为 WebP"""
    out_path = OUTPUT_DIR / f"{template_id}.webp"
    if out_path.exists() and not force:
        print(f"  [SKIP] {template_id} 已存在")
        return True

    try:
        result = client.images.generate(
            model=MODEL,
            prompt=prompt,
            response_format="b64_json",
            size=SIZE,
            n=1,
        )
        img_b64 = result.data[0].b64_json
        img_bytes = base64.b64decode(img_b64)

        # PNG → WebP 转换（压缩率更高）
        from PIL import Image
        import io
        img = Image.open(io.BytesIO(img_bytes))
        webp_buf = io.BytesIO()
        img.save(webp_buf, 'WEBP', quality=82)
        webp_bytes = webp_buf.getvalue()

        out_path.write_bytes(webp_bytes)
        print(f"  [OK]   {template_id} ({len(webp_bytes) // 1024}KB)")
        return True
    except Exception as e:
        print(f"  [FAIL] {template_id}: {e}")
        return False


def main():
    force = "--force" in sys.argv
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    client = get_client()

    total = sum(len(v) for v in TEMPLATES.values())
    done = 0
    skipped = 0
    failed = []

    print(f"=== 模板示例图生成 ===")
    print(f"总计: {total} 张, 输出: {OUTPUT_DIR}")
    print()

    for category, templates in TEMPLATES.items():
        print(f"[{category}] ({len(templates)} 张)")
        for i, tpl in enumerate(templates):
            template_id = f"{category}_{i}"
            out_path = OUTPUT_DIR / f"{template_id}.webp"
            if out_path.exists() and not force:
                skipped += 1
                print(f"  [跳过] {template_id}")
                continue
            done += 1
            ok = generate_one(client, template_id, tpl["prompt"], force)
            if not ok:
                failed.append(template_id)
            time.sleep(1)
        print()

    print(f"=== 完成 ===")
    print(f"生成: {done}, 跳过: {skipped}, 失败: {len(failed)}")
    if failed:
        print(f"失败: {', '.join(failed)}")

    # 更新 manifest
    manifest = {}
    for category, templates in TEMPLATES.items():
        manifest[category] = [
            {"id": f"{category}_{i}", "name": tpl["name"], "image": f"/static/templates/{category}_{i}.webp"}
            for i, tpl in enumerate(templates)
        ]
    manifest_path = OUTPUT_DIR / "manifest.json"
    manifest_path.write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"\nManifest: {manifest_path}")


if __name__ == "__main__":
    main()
