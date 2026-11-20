"""
Lightweight REST API backend for NIKKE Overload Gear Optimizer.
Supports both PyWebView desktop app and local browser usage.
"""

import json
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import os
import urllib.parse
from typing import Dict, Any

from core.constants import (
    PIECES,
    PIECE_NAMES_CN,
    ATTRIBUTE_WEIGHTS,
    ATTRIBUTE_NAMES_CN,
    ATTRIBUTE_SHORT_CN,
    TIER_WEIGHTS,
    TIER_VALUES,
    CUSTOM_LOCK_KEY_COST,
    CUSTOM_MODULE_PERM_LOCK_COST,
    REROLL_MODULE_COST,
    get_tier_color_type,
    value_to_closest_tier
)
from core.templates import TARGET_TEMPLATES
from core.mechanics import GearState, LineState, roll_change_effects, roll_reset_attributes
from core.optimizer import OverloadOptimizer
from server.crawler import import_blablalink_character
from server.storage import StorageManager, prompt_save_file_dialog, create_default_account
import time

import sys

if getattr(sys, 'frozen', False) and hasattr(sys, '_MEIPASS'):
    BASE_DIR = sys._MEIPASS
else:
    BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
STATIC_DIR = os.path.join(BASE_DIR, "gui")


class ApiHandler(SimpleHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=STATIC_DIR, **kwargs)

    def end_headers(self):
        self.send_header("Connection", "close")
        super().end_headers()

    def do_GET(self):
        self.close_connection = True
        parsed = urllib.parse.urlparse(self.path)
        if parsed.path == "/api/init_data":
            active_acc = StorageManager.get_or_create_active_account()
            self.send_json_response({
                "pieces": PIECES,
                "piece_names": PIECE_NAMES_CN,
                "attributes": ATTRIBUTE_WEIGHTS,
                "attribute_names": ATTRIBUTE_NAMES_CN,
                "attribute_short": ATTRIBUTE_SHORT_CN,
                "tier_values": TIER_VALUES,
                "tier_weights": TIER_WEIGHTS,
                "templates": TARGET_TEMPLATES,
                "lock_key_costs": CUSTOM_LOCK_KEY_COST,
                "module_perm_costs": CUSTOM_MODULE_PERM_LOCK_COST,
                "reroll_module_costs": REROLL_MODULE_COST,
                "app_state": StorageManager.get_app_state(),
                "accounts": StorageManager.list_accounts(),
                "active_account": active_acc
            })
            return
        elif parsed.path == "/api/account/current":
            active_acc = StorageManager.get_or_create_active_account()
            self.send_json_response({
                "success": True,
                "account": active_acc,
                "accounts": StorageManager.list_accounts(),
                "app_state": StorageManager.get_app_state()
            })
            return
        elif parsed.path == "/api/account/list":
            self.send_json_response({
                "success": True,
                "accounts": StorageManager.list_accounts()
            })
            return
        # Serve static file
        return super().do_GET()

    def do_POST(self):
        self.close_connection = True
        parsed = urllib.parse.urlparse(self.path)
        content_length = int(self.headers.get("Content-Length", 0))
        body = self.rfile.read(content_length).decode("utf-8") if content_length > 0 else "{}"
        
        try:
            req_data = json.loads(body)
        except Exception:
            req_data = {}

        if parsed.path == "/api/optimize":
            self.handle_optimize(req_data)
        elif parsed.path == "/api/simulate_roll":
            self.handle_simulate_roll(req_data)
        elif parsed.path == "/api/import_blabla":
            self.handle_import_blabla(req_data)
        elif parsed.path == "/api/account/save":
            self.handle_account_save(req_data)
        elif parsed.path == "/api/account/switch":
            self.handle_account_switch(req_data)
        elif parsed.path == "/api/account/delete":
            self.handle_account_delete(req_data)
        elif parsed.path == "/api/account/refresh_all":
            self.handle_account_refresh_all(req_data)
        elif parsed.path == "/api/account/export_dialog":
            self.handle_export_dialog(req_data)
        elif parsed.path == "/api/account/import_json":
            self.handle_import_json(req_data)
        else:
            self.send_error(404, "Endpoint not found")

    def handle_account_save(self, data: Dict[str, Any]):
        acc_data = data.get("account", {})
        saved_id = StorageManager.save_account(acc_data)
        self.send_json_response({
            "success": True,
            "account_id": saved_id,
            "account": acc_data,
            "accounts": StorageManager.list_accounts()
        })

    def handle_account_switch(self, data: Dict[str, Any]):
        acc_id = data.get("account_id")
        char_id = data.get("character_id")
        acc = StorageManager.load_account(acc_id) or StorageManager.get_or_create_active_account()
        if char_id and char_id in acc.get("characters", {}):
            acc["active_character_id"] = char_id
        StorageManager.save_account(acc)
        self.send_json_response({
            "success": True,
            "account": acc,
            "accounts": StorageManager.list_accounts()
        })

    def handle_account_delete(self, data: Dict[str, Any]):
        acc_id = data.get("account_id")
        StorageManager.delete_account(acc_id)
        next_acc = StorageManager.get_or_create_active_account()
        self.send_json_response({
            "success": True,
            "account": next_acc,
            "accounts": StorageManager.list_accounts()
        })

    def handle_account_refresh_all(self, data: Dict[str, Any]):
        acc_id = data.get("account_id")
        res = StorageManager.batch_refresh_account(acc_id)
        self.send_json_response(res)

    def handle_export_dialog(self, data: Dict[str, Any]):
        acc_id = data.get("account_id")
        acc = StorageManager.load_account(acc_id) or StorageManager.get_or_create_active_account()
        cmd_name = data.get("commander_name") or acc.get("commander_name", "指挥官")
        clean_name = "".join(c for c in cmd_name if c.isalnum() or c in ("-", "_", " ")).strip() or "指挥官"
        default_fname = f"【NIKKE】{clean_name}_账号存档.json"
        
        save_path = prompt_save_file_dialog(default_fname)
        if save_path:
            try:
                with open(save_path, "w", encoding="utf-8") as f:
                    json.dump(acc, f, ensure_ascii=False, indent=2)
                self.send_json_response({
                    "success": True,
                    "saved_path": save_path,
                    "canceled": False,
                    "message": f"账号存档已成功导出至:\n{save_path}"
                })
            except Exception as e:
                self.send_json_response({
                    "success": False,
                    "canceled": False,
                    "message": f"写入文件失败: {e}"
                })
        else:
            self.send_json_response({
                "success": False,
                "canceled": True,
                "message": "用户取消了导出操作"
            })

    def handle_import_json(self, data: Dict[str, Any]):
        raw_json = data.get("json_content", "")
        overwrite = data.get("overwrite", False)
        res = StorageManager.import_account_json(raw_json, overwrite=overwrite)
        self.send_json_response(res)

    def handle_optimize(self, data: Dict[str, Any]):
        gear_data = data.get("gear_set", {})
        target_counts = data.get("targets", {})
        min_tiers = data.get("min_tiers", {})
        lock_mode = data.get("lock_mode", "smart")  # "smart", "key" or "module"
        strategy_mode = data.get("strategy_mode", "speed")  # "speed" or "ceiling"
        secondary_attrs = data.get("secondary_attrs")
        secondary_min_tier = data.get("secondary_min_tier", 11)
        inventory = data.get("inventory") or {}
        inv_modules = inventory.get("modules")
        inv_keys = inventory.get("keys")

        gear_set: Dict[str, GearState] = {}
        for p in PIECES:
            p_data = gear_data.get(p, {})
            lines_data = p_data.get("lines", [])
            lines = [LineState.from_dict(ld) for ld in lines_data]
            gear_set[p] = GearState(lines)

        optimizer = OverloadOptimizer(
            gear_set=gear_set,
            target_counts=target_counts,
            min_tiers=min_tiers,
            lock_mode=lock_mode,
            strategy_mode=strategy_mode,
            secondary_attrs=secondary_attrs,
            secondary_min_tier=secondary_min_tier,
            inventory_modules=inv_modules,
            inventory_keys=inv_keys,
        )
        res = optimizer.compute_next_best_action()
        self.send_json_response(res)

    def handle_import_blabla(self, data: Dict[str, Any]):
        url = data.get("url", "")
        cookie = data.get("cookie", "")
        res = import_blablalink_character(raw_url=url, cookie=cookie)

        if res.get("success") and res.get("gear_set"):
            # Link Import directly overwrites character and auto-saves to disk
            active_acc = StorageManager.get_or_create_active_account()
            uid = res.get("uid", "")
            cmd_name = res.get("commander_name", "")
            nikke_id = str(res.get("nikke_id", "char_1"))
            char_name = res.get("character_name", f"角色 #{nikke_id}")

            target_acc = active_acc
            if uid and active_acc.get("uid") and active_acc.get("uid") != uid:
                for a_meta in StorageManager.list_accounts():
                    if a_meta.get("uid") == uid:
                        target_acc = StorageManager.load_account(a_meta["account_id"]) or active_acc
                        break

            if uid:
                target_acc["uid"] = uid
            if cmd_name:
                target_acc["commander_name"] = cmd_name
            if cookie:
                target_acc["cookie"] = cookie

            chars = target_acc.setdefault("characters", {})
            char_obj = chars.get(nikke_id, {})
            char_obj["id"] = nikke_id
            char_obj["name"] = char_name
            char_obj["share_url"] = url
            char_obj["gear_set"] = res["gear_set"]
            char_obj["updated_at"] = time.strftime("%Y-%m-%d %H:%M:%S")

            if "target_counts" not in char_obj:
                char_obj["template_id"] = "standard_dps"
                char_obj["target_counts"] = {"elemental_damage": 4, "atk": 4, "max_ammo": 2}
                char_obj["min_tiers"] = {"elemental_damage": 11, "atk": 11, "max_ammo": 11}

            chars[nikke_id] = char_obj
            target_acc["active_character_id"] = nikke_id
            StorageManager.save_account(target_acc)
            res["saved_account"] = target_acc
            res["active_character_id"] = nikke_id

        self.send_json_response(res)

    def handle_simulate_roll(self, data: Dict[str, Any]):
        piece_name = data.get("piece", "head")
        action_type = data.get("action_type", "change_effects")
        lines_data = data.get("lines", [])
        lines = [LineState.from_dict(ld) for ld in lines_data]
        gear = GearState(lines)

        if action_type == "reset_attributes":
            new_gear = roll_reset_attributes(gear)
        else:
            new_gear = roll_change_effects(gear)

        self.send_json_response({
            "piece": piece_name,
            "action_type": action_type,
            "old_gear": gear.to_dict(),
            "new_gear": new_gear.to_dict()
        })

    def send_json_response(self, data: Any):
        response_bytes = json.dumps(data, ensure_ascii=False).encode("utf-8")
        self.send_response(200)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(response_bytes)))
        self.send_header("Access-Control-Allow-Origin", "*")
        self.end_headers()
        self.wfile.write(response_bytes)
        self.wfile.flush()
        self.close_connection = True

    def log_message(self, format, *args):
        # Silence routine request logging to keep console clean
        pass


def run_server(port: int = 28888) -> ThreadingHTTPServer:
    server_address = ("127.0.0.1", port)
    httpd = ThreadingHTTPServer(server_address, ApiHandler)
    httpd.daemon_threads = True
    return httpd
