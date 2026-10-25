"""
Main entry point for NIKKE Overload Gear Optimizer.
Prioritizes native desktop window via PyWebView, with automatic browser fallback.
"""

import sys
import webbrowser
import threading
import time
from desktop import start_desktop_app, find_free_port
from server.api import run_server


def start_browser_mode():
    port = find_free_port()
    server = run_server(port)
    url = f"http://127.0.0.1:{port}/index.html"
    print(f"[*] Starting local server at {url}...")

    def open_browser():
        time.sleep(0.5)
        webbrowser.open(url)

    threading.Thread(target=open_browser, daemon=True).start()
    try:
        print("[*] Press Ctrl+C to stop the application.")
        server.serve_forever()
    except KeyboardInterrupt:
        print("\n[*] Shutting down server.")
        server.shutdown()


def main():
    if "--browser" in sys.argv:
        start_browser_mode()
        return

    # User priority: "整体框架优先使用桌面应用实现"
    try:
        success = start_desktop_app()
        if not success:
            start_browser_mode()
    except Exception as e:
        print(f"[!] Desktop window error ({e}), launching in default browser instead...")
        start_browser_mode()


if __name__ == "__main__":
    main()
