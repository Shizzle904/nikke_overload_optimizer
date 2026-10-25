import subprocess
import os

chrome_path = r"C:\Program Files\Google\Chrome\Application\chrome.exe"

files = [
    "extension/background.js",
    "extension/content.js",
    "extension/sidepanel.js",
    "extension/shared/core.js"
]

for f in files:
    abs_js = os.path.abspath(f).replace("\\", "/")
    html = f"""<!DOCTYPE html>
<html>
<head>
<title>INITIAL</title>
<script>
window.onerror = function(msg, url, line) {{
    document.title = "ERR: " + msg + " at " + line;
}};
</script>
<script src="file:///{abs_js}"></script>
</head>
<body>
<h1>Testing {f}</h1>
</body>
</html>"""
    with open("temp_test.html", "w", encoding="utf-8") as tf:
        tf.write(html)
    
    abs_html = os.path.abspath("temp_test.html").replace("\\", "/")
    cmd = [chrome_path, "--headless=new", "--no-sandbox", "--allow-file-access-from-files", "--dump-dom", f"file:///{abs_html}"]
    res = subprocess.run(cmd, capture_output=True, text=True, encoding="utf-8")
    title_line = [l for l in res.stdout.splitlines() if "<title>" in l]
    print(f, "===>", title_line)

if os.path.exists("temp_test.html"):
    os.remove("temp_test.html")
