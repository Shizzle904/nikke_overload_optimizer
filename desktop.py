"""
PyWebView Native Desktop Window Launcher for NIKKE Overload Gear Optimizer.
Creates a frameless/modern hardware-accelerated desktop application window.
"""

import sys
import threading
import time
import socket
from server.api import run_server


def find_free_port(default_port: int = 28888) -> int:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        try:
            s.bind(("127.0.0.1", default_port))
            return default_port
        except OSError:
            # Pick any free port
            s.bind(("127.0.0.1", 0))
            return s.getsockname()[1]


def start_desktop_app():
    try:
        import webview
    except ImportError:
        print("[!] pywebview is not installed, falling back to browser server mode.")
        return False

    port = find_free_port()
    server = run_server(port)

    # Run HTTP server in background daemon thread
    server_thread = threading.Thread(target=server.serve_forever, daemon=True)
    server_thread.start()

    time.sleep(0.3)
    target_url = f"http://127.0.0.1:{port}/index.html"
    print(f"[*] Starting NIKKE Overload Optimizer Desktop Window at {target_url}...")

    # Create PyWebView window
    window = webview.create_window(
        title="NIKKE 词条优化辅助",
        url=target_url,
        width=1460,
        height=920,
        min_size=(1100, 720),
        background_color="#0a0e17",
        text_select=True
    )

    try:
        webview.start(debug=False)
    except Exception as e:
        print(f"[!] PyWebView failed to launch window: {e}")
        return False
    finally:
        try:
            server.shutdown()
            server.server_close()
            server_thread.join(timeout=1.0)
        except Exception:
            pass

    return True


if __name__ == "__main__":
    start_desktop_app()
