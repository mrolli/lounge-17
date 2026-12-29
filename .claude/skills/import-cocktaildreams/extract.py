"""Print the schema.org Recipe of a saved cocktaildreams.de recipe page.

Usage: python3 -I extract.py <page.html>
"""

import html
import json
import re
import sys

page = open(sys.argv[1], encoding="utf-8").read()
for block in re.findall(r'<script type="application/ld\+json">(.*?)</script>', page, re.S):
    data = json.loads(html.unescape(block))
    if data.get("@type") != "Recipe":
        continue
    recipe = {
        "name": data.get("name"),
        "category": data.get("recipeCategory"),
        "description": data.get("description"),
        "ingredients": data.get("recipeIngredient", []),
        "instructions": data.get("recipeInstructions"),
        "author": (data.get("author") or {}).get("name"),
        "image": data.get("image"),
        "keywords": data.get("keywords"),
    }
    print(json.dumps(recipe, ensure_ascii=False, indent=2))
    break
else:
    sys.exit("no schema.org Recipe found")
