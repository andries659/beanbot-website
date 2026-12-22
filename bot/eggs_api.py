"""Website Easter eggs: remembers who found what and which rank card backgrounds that unlocks."""
from aiohttp import web

EGGS = {"night", "impostor", "brew"}
# eggs needed -> your background (change these to your three files or URLs)
REWARDS = {1: "assets/EggCards/variant1.png", 2: "assets/EggCards/variant2.png", 3: "assets/EggCards/variant3.png"}


def unlocked_backgrounds(data, user_id):
    """Use this in your bot to decide which egg backgrounds a member may equip."""
    count = len(data.get("eggs", {}).get(str(user_id), []))
    return [path for need, path in REWARDS.items() if count >= need]


class EggRoutes:
    def __init__(self, api):
        self.api = api

    def routes(self):
        path = r"/v1/users/{uid:\d+}/eggs"
        return [web.get(path, self.get), web.post(path, self.post)]

    def _reply(self, data, uid):
        return web.json_response({"eggs": data.get("eggs", {}).get(uid, []), "unlocked": unlocked_backgrounds(data, uid)})

    async def get(self, request):
        return self._reply(self.api._data(), request.match_info["uid"])

    async def post(self, request):
        try:
            egg = (await request.json()).get("egg")
        except (ValueError, AttributeError):
            egg = None
        if egg not in EGGS:
            return web.json_response({"error": "unknown egg"}, status=422)
        uid, data = request.match_info["uid"], self.api._data()
        have = data.setdefault("eggs", {}).setdefault(uid, [])
        if egg not in have:
            have.append(egg)
            self.api.save_data()
        return self._reply(data, uid)
