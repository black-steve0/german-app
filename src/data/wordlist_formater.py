import json

with open("words-a1.json", "r", encoding="utf-8") as f:
    words = json.load(f)

counters = {}

cleaned = []

for word in words:
    level = word["cefr_level"].lower()
    number = counters.get(level, 0)

    cleaned.append({
        "id": f"{level}-{number}",
        "lemma": word["lemma"],
        "cefr_level": word["cefr_level"],
        "pos": word["pos"],
        "ipa": word["ipa"],
        "definition_target": word["definition_target"]
    })

    counters[level] = number + 1

with open("output.json", "w", encoding="utf-8") as f:
    json.dump(cleaned, f, ensure_ascii=False, indent=2)

print(f"Processed {len(cleaned)} words.")