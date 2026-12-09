"""Refresh the shared Unity/browser slice with python + openpyxl."""
import json
from pathlib import Path

from openpyxl import load_workbook

ROOT = Path(__file__).resolve().parents[1]


def lookup(book, sheet, key):
    paths = list((ROOT / "docs").glob(f"{book}_*.xlsx"))
    if len(paths) != 1:
        raise ValueError(f"Expected one workbook for {book}, found {paths}")
    workbook = load_workbook(paths[0], read_only=True, data_only=True)
    try:
        rows = [r for r in workbook[sheet].values if r[0] == key]
        if len(rows) != 1:
            raise ValueError(f"Expected one row for {sheet} / {key}")
        return rows[0]
    finally:
        workbook.close()


def main():
    boss = lookup("02", "01_BOSS全清单_人界500关", "BOS_R01")
    sword = lookup("03", "02_1至9阶飞剑完整谱系", "S01_1")
    reward = lookup("03", "02_1至9阶飞剑完整谱系", "S02_1")
    balance = lookup("04", "02_千关进度与战力对标", 25)
    bosses = json.loads((ROOT / "data/bosses.json").read_text(encoding="utf-8-sig"))
    rhythm = next(entry for entry in bosses if entry["id"] == "boss-0")
    ledger = lookup("05", "01_台账_人界BOSS", boss[0])
    if ledger[3] != boss[3] or not all(isinstance(balance[i], (float, int)) for i in (5, 6)):
        raise ValueError("Check boss name and cached balance formulas in the design sheets")
    config = {
        "region": "峨眉云海", "destination": "慈云地宫", "size": 500,
        "spawnZ": 74, "bossZ": -42, "bossId": boss[0], "boss": boss[3],
        "bossHp": balance[5], "swordId": sword[0], "sword": sword[2],
        "reward": reward[2], "rewardMultiplier": reward[5],
        "hit": balance[6], "range": 44, "trialStrikes": 3, "flight": [0, 2, 36],
        "phases": rhythm["phases"], "windup": rhythm["telegraph"]["windup"],
        "attackRate": rhythm["attackRate"]
    }
    path = ROOT / "Shushan/Assets/Resources/emei.json"
    path.write_text(json.dumps(config, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
