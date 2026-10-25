"""
Local Disk Storage Engine for NIKKE Overload Gear Optimizer.
Implements the Account + Character two-tier hierarchical storage model.
All data is stored as human-readable JSON files in the local 'userdata/' directory.
"""

import os
import sys
import json
import time
from typing import Dict, Any, List, Optional, Tuple

from server.crawler import import_blablalink_character, normalize_cookies, parse_blabla_url


def get_base_userdata_dir() -> str:
    """Returns persistent userdata directory located next to the executable or project root."""
    if getattr(sys, 'frozen', False):
        base_dir = os.path.dirname(sys.executable)
    else:
        base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

    userdata_dir = os.path.join(base_dir, "userdata")
    accounts_dir = os.path.join(userdata_dir, "accounts")
    os.makedirs(userdata_dir, exist_ok=True)
    os.makedirs(accounts_dir, exist_ok=True)
    return userdata_dir


def get_app_state_path() -> str:
    return os.path.join(get_base_userdata_dir(), "app_state.json")


def get_accounts_dir() -> str:
    return os.path.join(get_base_userdata_dir(), "accounts")


def get_clean_starter_gear() -> Dict[str, Any]:
    """Generates empty generic starter gear set."""
    return {
        "head": {"lines": [{"attribute": None, "tier": 11, "lock_type": "none"}, {"attribute": None, "tier": 11, "lock_type": "none"}, {"attribute": None, "tier": 11, "lock_type": "none"}]},
        "torso": {"lines": [{"attribute": None, "tier": 11, "lock_type": "none"}, {"attribute": None, "tier": 11, "lock_type": "none"}, {"attribute": None, "tier": 11, "lock_type": "none"}]},
        "arms": {"lines": [{"attribute": None, "tier": 11, "lock_type": "none"}, {"attribute": None, "tier": 11, "lock_type": "none"}, {"attribute": None, "tier": 11, "lock_type": "none"}]},
        "legs": {"lines": [{"attribute": None, "tier": 11, "lock_type": "none"}, {"attribute": None, "tier": 11, "lock_type": "none"}, {"attribute": None, "tier": 11, "lock_type": "none"}]}
    }


def create_default_account(account_id: str = "account_default", commander_name: str = "指挥官_01", uid: str = "") -> Dict[str, Any]:
    return {
        "account_id": account_id,
        "commander_name": commander_name,
        "uid": uid,
        "cookie": "",
        "active_character_id": "char_1",
        "characters": {
            "char_1": {
                "id": "char_1",
                "name": "角色 1",
                "share_url": "",
                "template_id": "standard_dps",
                "target_counts": {
                    "elemental_damage": 4,
                    "atk": 4,
                    "max_ammo": 2
                },
                "min_tiers": {
                    "elemental_damage": 11,
                    "atk": 11,
                    "max_ammo": 11
                },
                "gear_set": get_clean_starter_gear(),
                "updated_at": time.strftime("%Y-%m-%d %H:%M:%S")
            }
        },
        "updated_at": time.strftime("%Y-%m-%d %H:%M:%S")
    }


class StorageManager:
    @staticmethod
    def get_app_state() -> Dict[str, Any]:
        path = get_app_state_path()
        if os.path.exists(path):
            try:
                with open(path, "r", encoding="utf-8") as f:
                    return json.load(f)
            except Exception:
                pass
        
        # Default starter state
        default_state = {
            "last_active_account_id": "account_default",
            "last_active_character_id": "char_1",
            "lock_mode": "key",
            "strategy_mode": "speed"
        }
        StorageManager.save_app_state(default_state)
        return default_state

    @staticmethod
    def save_app_state(state: Dict[str, Any]):
        path = get_app_state_path()
        try:
            with open(path, "w", encoding="utf-8") as f:
                json.dump(state, f, ensure_ascii=False, indent=2)
        except Exception as e:
            print(f"[!] Failed to save app state: {e}")

    @staticmethod
    def list_accounts() -> List[Dict[str, Any]]:
        accounts_dir = get_accounts_dir()
        result = []
        if not os.path.exists(accounts_dir):
            return result

        for fname in os.listdir(accounts_dir):
            if fname.endswith(".json"):
                fpath = os.path.join(accounts_dir, fname)
                try:
                    with open(fpath, "r", encoding="utf-8") as f:
                        data = json.load(f)
                        result.append({
                            "account_id": data.get("account_id", fname[:-5]),
                            "commander_name": data.get("commander_name", "指挥官"),
                            "uid": data.get("uid", ""),
                            "char_count": len(data.get("characters", {})),
                            "has_cookie": bool(data.get("cookie", "").strip()),
                            "updated_at": data.get("updated_at", "")
                        })
                except Exception:
                    continue

        # Sort by updated_at descending
        result.sort(key=lambda x: x.get("updated_at", ""), reverse=True)
        return result

    @staticmethod
    def load_account(account_id: str) -> Optional[Dict[str, Any]]:
        if not account_id:
            return None
        safe_id = "".join(c for c in account_id if c.isalnum() or c in ("-", "_"))
        fpath = os.path.join(get_accounts_dir(), f"{safe_id}.json")
        if os.path.exists(fpath):
            try:
                with open(fpath, "r", encoding="utf-8") as f:
                    return json.load(f)
            except Exception as e:
                print(f"[!] Error loading account {account_id}: {e}")
        return None

    @staticmethod
    def save_account(account_data: Dict[str, Any]) -> str:
        acc_id = account_data.get("account_id") or account_data.get("uid") or f"acc_{int(time.time())}"
        safe_id = "".join(c for c in acc_id if c.isalnum() or c in ("-", "_"))
        account_data["account_id"] = safe_id
        account_data["updated_at"] = time.strftime("%Y-%m-%d %H:%M:%S")

        fpath = os.path.join(get_accounts_dir(), f"{safe_id}.json")
        try:
            with open(fpath, "w", encoding="utf-8") as f:
                json.dump(account_data, f, ensure_ascii=False, indent=2)
        except Exception as e:
            print(f"[!] Error saving account {safe_id}: {e}")

        # Update last active in app state
        app_state = StorageManager.get_app_state()
        app_state["last_active_account_id"] = safe_id
        if account_data.get("active_character_id"):
            app_state["last_active_character_id"] = account_data["active_character_id"]
        StorageManager.save_app_state(app_state)
        return safe_id

    @staticmethod
    def delete_account(account_id: str) -> bool:
        safe_id = "".join(c for c in account_id if c.isalnum() or c in ("-", "_"))
        fpath = os.path.join(get_accounts_dir(), f"{safe_id}.json")
        if os.path.exists(fpath):
            try:
                os.remove(fpath)
                return True
            except Exception:
                return False
        return False

    @staticmethod
    def get_or_create_active_account() -> Dict[str, Any]:
        """Loads the last active account, or first available account, or creates default."""
        app_state = StorageManager.get_app_state()
        last_acc_id = app_state.get("last_active_account_id")

        if last_acc_id:
            acc = StorageManager.load_account(last_acc_id)
            if acc:
                return acc

        # Fallback to any account on disk
        accs = StorageManager.list_accounts()
        if accs:
            acc = StorageManager.load_account(accs[0]["account_id"])
            if acc:
                app_state["last_active_account_id"] = acc["account_id"]
                StorageManager.save_app_state(app_state)
                return acc

        # Create new default starter account
        def_acc = create_default_account()
        StorageManager.save_account(def_acc)
        return def_acc

    @staticmethod
    def batch_refresh_account(account_id: str) -> Dict[str, Any]:
        """
        Refreshes all characters in the specified account using saved cookies.
        """
        acc = StorageManager.load_account(account_id)
        if not acc:
            return {"success": False, "message": f"未找到账号 ID: {account_id}"}

        cookie = acc.get("cookie", "").strip()
        if not cookie:
            return {"success": False, "message": "该账号尚未保存登录 Cookie，无法进行批量在线刷新"}

        uid = acc.get("uid", "")
        chars = acc.get("characters", {})
        if not chars:
            return {"success": False, "message": "当前账号下暂无已保存的角色"}

        refreshed_count = 0
        failed_names = []

        for cid, cdata in list(chars.items()):
            nikke_id = None
            url = cdata.get("share_url", "")
            if url:
                try:
                    _, parsed_id, _ = parse_blabla_url(url)
                    nikke_id = parsed_id
                except Exception:
                    pass

            if not nikke_id:
                # Try parsing from id if numeric
                try:
                    nikke_id = int(cid)
                except ValueError:
                    pass

            if not nikke_id:
                failed_names.append(cdata.get("name", cid))
                continue

            # Fetch live gear via crawler
            raw_url = url or f"https://www.blablalink.com/shiftyspad/nikke?uid={uid}&nikke={nikke_id}"
            res = import_blablalink_character(raw_url=raw_url, cookie=cookie)

            if res.get("success") and res.get("gear_set"):
                # Preserve existing lock types if character already has custom locks
                new_gear = res["gear_set"]
                old_gear = cdata.get("gear_set", {})
                for p in ("head", "torso", "arms", "legs"):
                    if p in new_gear and p in old_gear:
                        for idx, line in enumerate(new_gear[p].get("lines", [])):
                            old_lines = old_gear[p].get("lines", [])
                            if idx < len(old_lines):
                                old_line = old_lines[idx]
                                # If player manually module-locked this line, preserve module lock!
                                if old_line.get("lock_type") == "module":
                                    line["lock_type"] = "module"
                                    line["is_locked"] = True
                                elif old_line.get("lock_type") == "key":
                                    line["lock_type"] = "key"
                                    line["is_locked"] = True

                cdata["gear_set"] = new_gear
                cdata["last_synced_at"] = time.strftime("%Y-%m-%d %H:%M:%S")
                if res.get("commander_name") and not acc.get("commander_name"):
                    acc["commander_name"] = res["commander_name"]
                refreshed_count += 1
            else:
                failed_names.append(cdata.get("name", cid))

        StorageManager.save_account(acc)

        msg = f"成功刷新 {refreshed_count} 位角色的最新超载装备！"
        if failed_names:
            msg += f" (未能刷新的角色: {', '.join(failed_names)})"

        return {
            "success": True,
            "refreshed_count": refreshed_count,
            "failed_count": len(failed_names),
            "account": acc,
            "message": msg
        }

    @staticmethod
    def import_account_json(raw_json_str: str, overwrite: bool = False) -> Dict[str, Any]:
        """
        Parses imported JSON content. Checks for existing identical account / characters.
        If conflict found and overwrite is False, asks for confirmation.
        """
        try:
            data = json.loads(raw_json_str)
        except Exception as e:
            return {"success": False, "message": f"JSON 解析失败: {e}"}

        # Check if format is account model or legacy profile map
        if "characters" in data:
            acc_data = data
        elif any("gearSet" in v or "head" in v for v in data.values() if isinstance(v, dict)):
            # Legacy profiles map
            acc_data = create_default_account()
            acc_data["characters"] = {}
            for k, v in data.items():
                if isinstance(v, dict) and ("gearSet" in v or "head" in v):
                    acc_data["characters"][k] = {
                        "id": k,
                        "name": v.get("name", k),
                        "share_url": "",
                        "template_id": v.get("templateId", "standard_dps"),
                        "target_counts": v.get("targetCounts", {"elemental_damage": 4, "atk": 4, "max_ammo": 2}),
                        "min_tiers": v.get("minTiers", {"elemental_damage": 11, "atk": 11, "max_ammo": 11}),
                        "gear_set": v.get("gearSet", v),
                        "updated_at": time.strftime("%Y-%m-%d %H:%M:%S")
                    }
        else:
            return {"success": False, "message": "未能识别出有效的账号或角色配置数据"}

        acc_id = acc_data.get("account_id") or acc_data.get("uid") or "imported_account"
        safe_id = "".join(c for c in acc_id if c.isalnum() or c in ("-", "_"))
        acc_data["account_id"] = safe_id

        # Check if already exists
        existing = StorageManager.load_account(safe_id)
        if existing and not overwrite:
            return {
                "success": False,
                "conflict": True,
                "account_id": safe_id,
                "commander_name": existing.get("commander_name", "指挥官"),
                "message": f"检测到本地已存在相同账号【{existing.get('commander_name', '指挥官')}】(ID: {safe_id})，是否覆盖现有数据？"
            }

        StorageManager.save_account(acc_data)
        return {
            "success": True,
            "account": acc_data,
            "message": f"成功导入账号【{acc_data.get('commander_name', '指挥官')}】的存档数据！"
        }


def prompt_save_file_dialog(default_filename: str) -> Optional[str]:
    """Pops up native Windows File Save dialog."""
    try:
        import tkinter as tk
        from tkinter import filedialog
        root = tk.Tk()
        root.withdraw()
        root.attributes("-topmost", True)
        file_path = filedialog.asksaveasfilename(
            parent=root,
            title="选择导出账号存档位置",
            initialfile=default_filename,
            defaultextension=".json",
            filetypes=[("JSON Files (*.json)", "*.json"), ("All Files (*.*)", "*.*")]
        )
        root.destroy()
        return file_path if file_path else None
    except Exception as e:
        print(f"[!] File dialog error: {e}")
        return None
