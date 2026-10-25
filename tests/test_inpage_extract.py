import subprocess
import os
import json

chrome = r"C:\Program Files\Google\Chrome\Application\chrome.exe"

# Extract inPageSelfHealingExtract from sidepanel.js
with open("extension/sidepanel.js", "r", encoding="utf-8") as f:
    sp_code = f.read()

# Grab the function definition
fn_start = sp_code.find("async function inPageSelfHealingExtract()")
fn_end = sp_code.find("function requestPageSync()", fn_start)
extractor_fn_code = sp_code[fn_start:fn_end].strip()

# Create realistic HTML page simulating BlablaLink for Summer Anis
mock_blablalink_html = f"""<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>阿尼斯：超級巨星 - BlablaLink</title>
</head>
<body>
  <div class="nikke-detail-name">阿尼斯：超級巨星</div>
  
  <!-- Summary Box (Which must NOT be parsed as Head) -->
  <div class="nikkes-detail-equips">
    <div class="summary-box">
      <div>【優越代碼傷害增加】 94.22%</div>
      <div>【攻擊力增加】 35.27%</div>
      <div>【最大裝彈數增加】 40.17%</div>
      <div>【蓄力傷害增加】 6.18%</div>
    </div>

    <!-- Card 1: Head -->
    <div class="nikkes-detail-equip">
      <div class="equip-name">05 头部装备</div>
      <div class="stat-info">
        <div>體力 90167</div>
        <div>攻擊 6015</div>
      </div>
      <div class="overload-section">
        <div class="overload-title">改造裝備效果</div>
        <div class="sub">效果數值將在進入戰鬥時生效。</div>
        <div class="option-row" data-cname="equip-effect">
          <span class="name">【優越代碼傷害增加】</span>
          <span class="val">24.96%</span>
        </div>
        <div class="option-row" data-cname="equip-effect">
          <span class="name">【攻擊力增加】</span>
          <span class="val">10.40%</span>
        </div>
        <div class="option-row empty" data-cname="equip-effect">
          <span>未獲得效果</span>
        </div>
      </div>
    </div>

    <!-- Card 2: Torso -->
    <div class="nikkes-detail-equip">
      <div class="equip-name">05 躯干装备</div>
      <div class="stat-info">
        <div>體力 293040</div>
        <div>攻擊 1094</div>
      </div>
      <div class="overload-section">
        <div class="overload-title">改造裝備效果</div>
        <div class="sub">效果數值將在进入戰鬥時生效。</div>
        <div class="option-row" data-cname="equip-effect">
          <span class="name">【攻擊力增加】</span>
          <span class="val">8.29%</span>
        </div>
        <div class="option-row" data-cname="equip-effect">
          <span class="name">【最大裝彈數增加】</span>
          <span class="val">40.17%</span>
        </div>
        <div class="option-row" data-cname="equip-effect">
          <span class="name">【優越代碼傷害增加】</span>
          <span class="val">22.15%</span>
        </div>
      </div>
    </div>

    <!-- Card 3: Arms -->
    <div class="nikkes-detail-equip">
      <div class="equip-name">05 手部装备</div>
      <div class="stat-info">
        <div>攻擊 3827</div>
        <div>防禦 1200</div>
      </div>
      <div class="overload-section">
        <div class="overload-title">改造裝備效果</div>
        <div class="sub">效果數值將在進入戰鬥時生效。</div>
        <div class="option-row" data-cname="equip-effect">
          <span class="name">【攻擊力增加】</span>
          <span class="val">6.18%</span>
        </div>
        <div class="option-row" data-cname="equip-effect">
          <span class="name">【優越代碼傷害增加】</span>
          <span class="val">24.96%</span>
        </div>
        <div class="option-row empty" data-cname="equip-effect">
          <span>未獲得效果</span>
        </div>
      </div>
    </div>

    <!-- Card 4: Legs -->
    <div class="nikkes-detail-equip">
      <div class="equip-name">00 脚部装备</div>
      <div class="stat-info">
        <div>體力 45084</div>
        <div>防禦 1199</div>
      </div>
      <div class="overload-section">
        <div class="overload-title">改造裝備效果</div>
        <div class="sub">效果數值將在進入戰鬥時生效。</div>
        <div class="option-row">
          <span class="name">【攻擊力增加】</span>
          <span class="val">10.40%</span>
        </div>
        <div class="option-row">
          <span class="name">【蓄力傷害增加】</span>
          <span class="val">6.18%</span>
        </div>
        <div class="option-row">
          <span class="name">【優越代碼傷害增加】</span>
          <span class="val">22.15%</span>
        </div>
      </div>
    </div>
  </div>

  <div id="test-result">RUNNING</div>
  <pre id="test-log"></pre>

  <script>
    {extractor_fn_code}

    (async () => {{
      try {{
        const payload = await inPageSelfHealingExtract();
        document.getElementById("test-result").textContent = "SUCCESS: " + JSON.stringify(payload);
      }} catch(err) {{
        document.getElementById("test-result").textContent = "ERR: " + err.message + "\\n" + err.stack;
      }}
    }})();
  </script>
</body>
</html>"""

with open("extension/mock_page.html", "w", encoding="utf-8") as f:
    f.write(mock_blablalink_html)

abs_path = os.path.abspath("extension/mock_page.html").replace("\\", "/")
cmd = [chrome, "--headless=new", "--no-sandbox", "--allow-file-access-from-files", "--dump-dom", f"file:///{abs_path}"]
res = subprocess.run(cmd, capture_output=True, text=True, encoding="utf-8")
for l in res.stdout.splitlines():
    if 'id="test-result"' in l:
        print("RESULT:")
        print(l)

if os.path.exists("extension/mock_page.html"):
    os.remove("extension/mock_page.html")
