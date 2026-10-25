import subprocess
import glob
import os

chrome_path = r"C:\Program Files\Google\Chrome\Application\chrome.exe"

for js in glob.glob("extension/**/*.js", recursive=True):
    abs_js = os.path.abspath(js).replace("\\", "/")
    html_content = f"""<!DOCTYPE html>
<html>
<head>
<script>
window.errors = [];
window.onerror = function(m, u, l, c, e) {{
    window.errors.push({{msg: m, line: l, col: c}});
}};
</script>
<script src="file:///{abs_js}"></script>
</head>
<body>
<div id="res"></div>
<script>
document.getElementById("res").textContent = JSON.stringify(window.errors);
</script>
</body>
</html>"""
    test_html_path = "test_check.html"
    with open(test_html_path, "w", encoding="utf-8") as f:
        f.write(html_content)
    cmd = [chrome_path, "--headless=new", "--allow-file-access-from-files", "--dump-dom", test_html_path]
    res = subprocess.run(cmd, capture_output=True, text=True, encoding="utf-8")
    for line in res.stdout.splitlines():
        if 'id="res"' in line:
            print(f"{js} --> {line}")
    if os.path.exists(test_html_path):
        os.remove(test_html_path)
