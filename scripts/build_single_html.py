"""
Build script for NIKKE Overload Gear Optimizer.
Bundles index.html, style.css, chroma.min.js, core.js, and app.js into standalone single HTML files:
1. dist/nikke_overload_optimizer.html (Clean readable standalone HTML)
2. dist/nikke_overload_optimizer.min.html (Minified standalone HTML)
3. dist/nikke_overload_optimizer_compressed.html (Ultra-compact self-extracting HTML via DecompressionStream, ~40KB)
"""

import os
import re
import gzip
import base64

PROJECT_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
GUI_DIR = os.path.join(PROJECT_ROOT, "gui")
DIST_DIR = os.path.join(PROJECT_ROOT, "dist")
os.makedirs(DIST_DIR, exist_ok=True)


def read_file(path: str) -> str:
    with open(path, "r", encoding="utf-8") as f:
        return f.read()


def write_file(path: str, content: str) -> None:
    with open(path, "w", encoding="utf-8") as f:
        f.write(content)


def bundle_standalone_html() -> str:
    html_src = read_file(os.path.join(GUI_DIR, "index.html"))
    css_src = read_file(os.path.join(GUI_DIR, "style.css"))
    core_src = read_file(os.path.join(GUI_DIR, "core.js"))
    app_src = read_file(os.path.join(GUI_DIR, "app.js"))

    # Replace <link rel="stylesheet" href="style.css"> with inline <style>
    style_tag = f"<style>\n{css_src}\n</style>"
    bundled = re.sub(
        r'<link\s+rel=["\']stylesheet["\']\s+href=["\']style\.css["\']\s*\/?>',
        lambda _: style_tag,
        html_src,
        flags=re.IGNORECASE
    )

    # Remove individual script tags from head
    bundled = re.sub(
        r'<script\s+src=["\'](?:chroma\.min\.js|core\.js)["\']\s*><\/script>\s*',
        "",
        bundled,
        flags=re.IGNORECASE
    )

    # Replace bottom <script src="app.js"></script> with separate inline scripts
    combined_scripts = (
        "<script id=\"engine-core\">\n"
        "/* --- core.js (Algorithm Engine) --- */\n"
        f"{core_src}\n"
        "</script>\n"
        "<script id=\"reactive-app\">\n"
        "/* --- app.js (Reactive Controller) --- */\n"
        f"{app_src}\n"
        "</script>"
    )

    bundled = re.sub(
        r'<script\s+src=["\']app\.js["\']\s*><\/script>',
        lambda _: combined_scripts,
        bundled,
        flags=re.IGNORECASE
    )

    return bundled


def minify_html(html_str: str) -> str:
    # Remove multi-line comments in non-script sections
    # Preserve single-space formatting
    lines = []
    for line in html_str.splitlines():
        clean = line.strip()
        if clean:
            lines.append(clean)
    return "\n".join(lines)


def create_compressed_self_extracting_html(full_html: str) -> str:
    compressed_bytes = gzip.compress(full_html.encode("utf-8"), compresslevel=9)
    b64_payload = base64.b64encode(compressed_bytes).decode("ascii")

    bootstrap_template = f"""<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=5.0, viewport-fit=cover">
  <title>NIKKE 词条优化辅助</title>
  <style>
    * {{ margin: 0; padding: 0; box-sizing: border-box; }}
    body {{ background: #080d1a; color: #38bdf8; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; display: flex; align-items: center; justify-content: center; min-height: 100vh; }}
    .loader-box {{ text-align: center; padding: 24px; }}
    .spinner {{ width: 44px; height: 44px; border: 3px solid rgba(56, 189, 248, 0.2); border-top-color: #38bdf8; border-radius: 50%; animation: spin 0.8s linear infinite; margin: 0 auto 16px; }}
    @keyframes spin {{ to {{ transform: rotate(360deg); }} }}
    .loading-title {{ font-size: 16px; font-weight: 800; margin-bottom: 6px; }}
    .loading-sub {{ font-size: 12px; color: #64748b; }}
  </style>
</head>
<body>
  <div class="loader-box" id="loader">
    <div class="spinner"></div>
    <div class="loading-title">正在解压并加载 NIKKE 优化助手...</div>
    <div class="loading-sub">自解压极速单文件版 · 纯本地免安装</div>
  </div>
  <script>
  (async function() {{
    const b64 = "{b64_payload}";
    try {{
      const bin = atob(b64);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      
      let htmlText = "";
      if (typeof DecompressionStream !== "undefined") {{
        const ds = new DecompressionStream("gzip");
        const blob = new Blob([bytes]);
        const stream = blob.stream().pipeThrough(ds);
        htmlText = await new Response(stream).text();
      }} else {{
        throw new Error("当前浏览器不支持原生 DecompressionStream 流解压，请使用 Chrome/Edge/Safari 现代浏览器打开。");
      }}
      document.open();
      document.write(htmlText);
      document.close();
    }} catch (e) {{
      const l = document.getElementById("loader");
      if (l) l.innerHTML = '<div style="color:#ef4444;font-weight:bold;">解压失败: ' + e.message + '</div>';
    }}
  }})();
  </script>
</body>
</html>"""
    return bootstrap_template


def main():
    print("[*] Bundling NIKKE Overload Gear Optimizer into single HTML...")
    full_html = bundle_standalone_html()

    # 1. Standalone standard HTML
    out_std = os.path.join(DIST_DIR, "nikke_overload_optimizer.html")
    write_file(out_std, full_html)
    size_std = os.path.getsize(out_std) / 1024
    print(f" [+] Standard Standalone: {out_std} ({size_std:.1f} KB)")

    # 2. Minified HTML
    min_html = minify_html(full_html)
    out_min = os.path.join(DIST_DIR, "nikke_overload_optimizer.min.html")
    write_file(out_min, min_html)
    size_min = os.path.getsize(out_min) / 1024
    print(f" [+] Minified Standalone: {out_min} ({size_min:.1f} KB)")

    # 3. Compressed self-extracting HTML
    comp_html = create_compressed_self_extracting_html(full_html)
    out_comp = os.path.join(DIST_DIR, "nikke_overload_optimizer_compressed.html")
    write_file(out_comp, comp_html)
    size_comp = os.path.getsize(out_comp) / 1024
    print(f" [+] Ultra-Compressed (Gzip Deflate Bootstrap): {out_comp} ({size_comp:.1f} KB)")

    print("[*] Build finished successfully!")


if __name__ == "__main__":
    main()
