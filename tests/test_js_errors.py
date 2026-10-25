import subprocess
import os

chrome = r"C:\Program Files\Google\Chrome\Application\chrome.exe"
for f in ["background.js", "content.js", "sidepanel.js", "shared/core.js"]:
    abs_js = os.path.abspath("extension/" + f).replace("\\", "/")
    # To check for syntax error, we can embed the script text inside an inline <script> block, or use eval/Function!
    with open("extension/" + f, "r", encoding="utf-8") as jf:
        code = jf.read()
    
    # We test via Function(code) in browser, or new Script
    html = f"""<!DOCTYPE html>
<html>
<head>
<script>
window.testResult = "OK";
try {{
    new Function({repr(code)});
}} catch(err) {{
    window.testResult = "SYNTAX_ERR: " + err.message + " (" + err.stack + ")";
}}
</script>
</head>
<body>
<div id="output"></div>
<script>
document.getElementById("output").textContent = window.testResult;
</script>
</body>
</html>"""
    with open("temp_eval.html", "w", encoding="utf-8") as tf:
        tf.write(html)
    
    abs_html = os.path.abspath("temp_eval.html").replace("\\", "/")
    cmd = [chrome, "--headless=new", "--no-sandbox", "--allow-file-access-from-files", "--dump-dom", f"file:///{abs_html}"]
    res = subprocess.run(cmd, capture_output=True, text=True, encoding="utf-8")
    out_line = [l for l in res.stdout.splitlines() if 'id="output"' in l]
    print(f, "===>", out_line)

if os.path.exists("temp_eval.html"):
    os.remove("temp_eval.html")
