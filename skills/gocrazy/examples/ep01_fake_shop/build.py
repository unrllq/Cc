#!/usr/bin/env python3
"""Pilot storyboard -> timeline.json. Anchors are script phrases, mapped onto Whisper words."""
import json, re, difflib, sys
from pathlib import Path

J = Path(__file__).resolve().parent
script = re.sub(r"\[\w+\]", " ", (J / "script.txt").read_text())
words = json.loads((J / "words.json").read_text())
tl0 = json.loads((J / "timeline.json").read_text())
DUR = tl0["duration"]


def norm(w):
    return re.sub(r"[^\wё]", "", w.lower().replace("ё", "е"))


A = [norm(w) for w in script.split()]
A = [a for a in A if a]
B = [norm(w["w"]) for w in words]
m = {}
for blk in difflib.SequenceMatcher(None, A, B, autojunk=False).get_matching_blocks():
    for k in range(blk.size):
        m[blk.a + k] = blk.b + k


def widx(ai):
    """script token -> whisper word index (nearest matched, interpolated)"""
    if ai in m:
        return m[ai]
    lo = max([k for k in m if k < ai], default=None)
    hi = min([k for k in m if k > ai], default=None)
    if lo is None: return m[hi]
    if hi is None: return m[lo]
    return round(m[lo] + (m[hi] - m[lo]) * (ai - lo) / (hi - lo))


def find(phrase, occ=0):
    p = [norm(w) for w in phrase.split() if norm(w)]
    hits = [i for i in range(len(A) - len(p) + 1) if A[i:i + len(p)] == p]
    if len(hits) <= occ:
        sys.exit(f"phrase not in script: {phrase!r}")
    return hits[occ]


def T(phrase, k=0, occ=0, off=0.0):
    return round(words[widx(find(phrase, occ) + k)]["t0"] + off, 2)


def E(phrase, k=-1, occ=0, off=0.0):
    i = find(phrase, occ)
    n = len([w for w in phrase.split() if norm(w)])
    k = n - 1 if k == -1 else k
    return round(words[widx(i + k)]["t1"] + off, 2)


items = []
def add(**kw):
    items.append(kw); return kw


# ---------------- scenes: (start phrase, transition into it) ----------------
SC = [
    ("Короче Я открыла", None),
    ("Но спокойно", "blocks"),
    ("Сегодня разберём", "square"),
    ("Схема простая", "blocks"),
    ("И вот главный секрет", None),
    ("Курьер получает копейки", "pixels"),
    ("Владелец в это время", None),
    ("Посчитаем экономику", "blocks"),
    ("Только следы не теряются", "square"),
    ("И ловят их обычно", "pixels"),
    ("Знаешь кого они нанимают", "blocks"),
    ("И никто не говорит", None),
    ("Теперь про покупателей", "square"),
    ("Реферальная программа", None),
    ("И вот тут я подумала", "pixels"),
    ("И я сделала фейковый шоп", None),
    ("Ноль товара", "blocks"),
    ("Кнопка заказать вела", "square"),
    ("Результат за семь дней", "blocks"),
    ("Самому младшему", None),
    ("Я читала эти сообщения", "pixels"),
    ("Понимаешь масштаб", "blocks"),
    ("И вот что важно", "square"),
    ("А другая половина", None),
    ("Итак бизнес-модель целиком", "blocks"),
    ("Единственный кто здесь", None),
    ("Я удалила шоп", "pixels"),
    ("Так что если тебе", None),
    ("Это был Toilet Entrepreneur", "square"),
]
HOLD = {"Посчитаем экономику": 1.0}   # let the yacht punch breathe
starts = [0.0] + [T(p, off=-0.15 + HOLD.get(p, 0)) for p, _ in SC[1:]]
ends = starts[1:] + [DUR]
S = {p: (s, e) for (p, _), s, e in zip(SC, starts, ends)}
for (p, tr), s in zip(SC, starts):
    if tr:
        kw = {"type": tr, "mid": s, "z": 80}
        if tr == "blocks": kw.update(dur=0.8, rows=6, color="acc")
        if tr == "pixels": kw.update(dur=0.7, cols=16, color="ink")
        if tr == "square": kw.update(dur=0.8, color="acc", x=1500, y=540)
        items.append(kw)


def bg(p, color="paper", **kw):
    a, b = S[p]; add(type="bg", color=color, at=a, until=b, z=0, **kw)


def kin(at, until, lines, **kw):
    add(type="kinetic", at=at, until=until, lines=lines, **kw)


# 1 HOOK -------------------------------------------------------------
p = "Короче Я открыла"; a, b = S[p]
bg(p, "dark")
add(type="iris", at=0.0, until=b, y=300, size=176, gap=0,
    rows=[[{"t": "I OPENED", "at": T("Я открыла")}, {"media": "dubai_a", "at": T("наркошоп"), "w": 2.4}],
          [{"t": "A *drug shop.*", "at": T("наркошоп", off=0.15), "style": "sans"}]],
    expandAt=T("Да-да свой"), expandDur=0.7, shrinkAt=T("С логотипом"), shrinkDur=0.6,
    shrinkTo={"x": 110, "y": 200, "w": 900, "h": 680, "r": 22})
for i, (txt, ph) in enumerate([("LOGO ✓", "логотипом"), ("REVIEWS ★★★★★", "отзывами"), ("PRICE LIST ✓", "прайсом")]):
    add(type="pill", at=T(ph), until=T("И за семь"), x=1080, y=280 + i * 130, text=txt, size=46)
kin(T("И за семь"), b, [{"text": "7 DAYS", "style": "giant", "size": 330, "at": T("семь дней"), "color": "acc"},
                       {"text": "> my *candle* business", "style": "sans-lc", "size": 64, "at": T("больше людей")},
                       {"text": "in a whole year.", "style": "serif", "size": 96, "at": T("за целый год")}],
    x=1080, y=260, color="paper")

# 2 ZERO GRAMS ------------------------------------------------------
p = "Но спокойно"; a, b = S[p]
bg(p, "paper")
add(type="dots", at=a + 0.3, until=T("И то что"), from_=0, to=0, suffix=" G", x=140, y=300, cell=44, color="ink",
    label="stock · total", labelColor="ink", lightDur=0.6, dur=0.3)
kin(T("Там не было"), T("И то что"), [{"text": "ZERO.", "style": "giant", "size": 300, "at": T("ни грамма")},
                                      {"text": "NOT A *single* GRAM.", "size": 90, "at": T("Ни одного")}],
    x=820, y=280, color="ink")
add(type="pill", at=T("Это был эксперимент"), until=T("И то что"), x=820, y=820, text="EXPERIMENT · 7 DAYS", size=44, dot=True)
add(type="card", media="pinkroom_b", at=T("И то что"), until=b, x=110, y=140, w=1120, h=800, t0=4, enter="rise",
    cap="REACTION · DAY 7")
kin(T("реально напугало"), b, [{"text": "it *scared*", "style": "serif", "size": 130, "at": T("напугало")}, {"text": "me.", "style": "serif", "size": 130, "at": T("напугало", off=0.15)}],
    x=1290, y=380, color="ink")

# 3 CHAPTER -----------------------------------------------------------
p = "Сегодня разберём"; a, b = S[p]
bg(p, "dark")
add(type="zoom", at=a, until=T("Без романтики"), hero="garden_a", t0=2,
    photos=["dolphin_a", "pinkroom_a", "garden_b", "dubai_c", "lotus_a", "toilet_a", "dolphin_d", "pinkroom_c"],
    headline="HOW THE *underground* WORKS", size=140, flyAt=T("подпольный", off=-0.3), dur=2.0)
kin(T("Без романтики"), b, [{"text": "NO ROMANCE.", "size": 120, "at": T("Без романтики")},
                            {"text": "NO NETFLIX.", "size": 120, "at": T("Без сериалов")},
                            {"text": "[A BUSINESS MODEL.]", "size": 120, "at": T("Как бизнес-модель")},
                            {"text": "the most *toxic* startup", "style": "serif", "size": 120, "at": T("Самый токсичный")}],
    x=140, y=200, color="paper")
add(type="prop3d", at=T("Самый токсичный", off=-0.3), until=b, z=20,
    props=[{"id": "pill_bottle_phantocil", "at": T("Самый токсичный", off=-0.2), "x": 1480, "y": 560, "size": 620,
            "rot": [10, -30, 8], "motion": "drop", "dur": 1.1, "spin": 14}])

# 4 PYRAMID -----------------------------------------------------------
p = "Схема простая"; a, b = S[p]
bg(p, "paper")
kin(a, T("Наверху владелец"), [{"text": "LIKE A *pyramid.*", "style": "sans", "size": 150, "at": T("как пирамида")}],
    align="center", y=420, color="ink")
pyr = [("OWNER", "Наверху владелец", 1, 90), ("OPERATOR", "Под ним оператор", 2, 120), ("STASH", "Дальше склад", 1, 150),
       ("COURIERS", "Дальше курьеры", 1, 180), ("[YOU.]", "низу ты", 1, 210)]
kin(T("Наверху владелец"), b, [{"text": t, "style": "sans", "size": s, "at": T(ph, k=k)}
                               for i, (t, ph, k, s) in enumerate(pyr)],
    align="center", y=110, color="ink", gap=6)
kin(T("Он видит только"), T("Под ним оператор"), [{"text": "sees only numbers", "style": "mono", "size": 26, "at": T("только цифры")}],
    x=1330, y=200, color="alt")

# 5 RISK DOWN / MONEY UP --------------------------------------------------
p = "И вот главный секрет"; a, b = S[p]
bg(p, "dark")
kin(T("главный секрет"), T("Риск течёт"), [{"text": "THE *secret* OF THE PYRAMID", "size": 80, "at": T("главный секрет")}],
    align="center", y=480, color="paper")
kin(T("Риск течёт"), b, [{"text": "RISK ↓", "style": "giant", "size": 300, "at": T("Риск"), "color": "alt"},
                        {"text": "flows down.", "style": "serif", "size": 110, "at": T("течёт вниз")}], x=140, y=200, color="paper")
kin(T("А деньги текут"), b, [{"text": "MONEY ↑", "style": "giant", "size": 300, "at": T("А деньги текут", k=1), "color": "acc"},
                            {"text": "flows up.", "style": "serif", "size": 110, "at": T("текут вверх")}], x=1000, y=200, color="paper")
add(type="prop3d", at=T("А деньги текут"), until=b, z=20,
    props=[{"id": "dollar_stack", "at": T("А деньги текут", k=1), "x": 1500, "y": 820, "size": 380, "rot": [60, 20, 0], "motion": "fly", "spin": 30}])

# 6 COURIER TIME ---------------------------------------------------------
p = "Курьер получает копейки"; a, b = S[p]
bg(p, "paper")
add(type="card", media="dolphin_b", at=a, until=b, x=110, y=140, w=760, h=800, t0=2, enter="wipe", cap="COURIER · PAY: PENNIES")
add(type="counter", at=T("Десять лет"), until=T("Двенадцать"), **{"from": 0, "to": 10}, dur=0.4, suffix="", size=520, right=180, y=140,
    color="ink", label="YEARS", labelColor="alt")
add(type="counter", at=T("Двенадцать"), until=b, **{"from": 10, "to": 12}, dur=0.3, size=520, right=180, y=140,
    color="alt", label="YEARS", labelColor="alt")
kin(T("За зарплату"), b, [{"text": "for a salary that won't buy", "style": "sans-lc", "size": 50, "at": T("За зарплату")},
                          {"text": "a *coffee* in Dubai.", "style": "serif", "size": 110, "at": T("кофе не купишь")}],
    x=960, y=700, color="ink")

# 7 YACHT punch ---------------------------------------------------------
p = "Владелец в это время"; a, b = S[p]
add(type="bg", media="dubai_monkey", at=a, until=b, z=0, t0=3)
kin(T("тоже сидит"), b, [{"text": "THE OWNER IS *also* SITTING.", "size": 80, "at": T("тоже сидит")},
                         {"text": "[ON A YACHT.]", "style": "giant", "size": 260, "at": T("на яхте"), "color": "ink"}],
    x=120, y=640, color="paper")
add(type="prop3d", at=T("на яхте", off=-0.2), until=b, z=20,
    props=[{"id": "briefcase_money", "at": T("на яхте", off=-0.1), "x": 1500, "y": 380, "size": 560, "rot": [18, -30, 0], "motion": "fly", "spin": 10}])

# 8 ECONOMICS ----------------------------------------------------------
p = "Посчитаем экономику"; a, b = S[p]
bg(p, "paper")
kin(a, T("Деньги гоняют"), [{"text": "THE *economics.*", "size": 130, "at": T("экономику")},
                           {"text": "price × every step", "style": "mono", "size": 30, "at": T("растёт в разы")}],
    x=140, y=200, color="ink")
pl = lambda ph, off=0: T(ph, off=off)
add(type="printer", at=a + 0.2, until=b, x=1060, y=60, w=560, scale=1.3, title="UNIT · ECONOMICS", tearAt=T("Деньги гоняют", off=-0.3),
    lines=[{"at": pl("Товар дробится"), "l": "BULK", "r": "× 1"},
           {"at": pl("на каждом шаге"), "l": "SPLIT", "r": "× 3"},
           {"at": pl("растёт в разы"), "l": "STREET", "r": "× 10"},
           {"at": pl("растёт в разы", 0.4), "rule": True},
           {"at": pl("Только маржа"), "l": "MARGIN", "r": "→ OWNER", "big": True},
           {"at": pl("тем кто рискует"), "l": "RISK", "r": "→ COURIER"}])
add(type="coin", at=T("Деньги гоняют"), until=b, x=560, y=620, size=380, symbol="₿", back="₮", label="CRYPTO · CHAIN-HOPPING",
    breakAt=T("через крипту"), turns=3, spinDur=2.4, sleeveText="WALLET → WALLET → ?")
add(type="toast", at=T("цепочки кошельков"), until=b, x=1150, y=640, w=620, z=30,
    items=[{"at": T("цепочки кошельков"), "title": "Wallet 01", "body": "→ Wallet 02", "icon": "₮"},
           {"at": T("кошельков", off=0.3), "title": "Wallet 02", "body": "→ Wallet 03", "icon": "₮"},
           {"at": T("левые обменники"), "title": "Exchange", "body": "shady · no questions", "icon": "?", "iconBg": "alt"}])

# 9 BLOCKCHAIN REMEMBERS -------------------------------------------------
p = "Только следы не теряются"; a, b = S[p]
bg(p, "dark")
add(type="browser", at=a, until=b, z=10, x=210, y=110, w=1500, h=860, url="chainscan.io", site="CHAINSCAN",
    tab="Chainscan · Explorer", h1="The blockchain *remembers.*", sub="every transaction · public · forever",
    text="0x7f3a…c91e", pasteAt=T("Блокчейн помнит"), clickAt=T("Каждая транзакция"), loadAt=T("Каждая транзакция", off=0.3), loadDur=0.6,
    cursor=[[a, 1150, 760], [T("Блокчейн помнит"), 720, 430], [T("Каждая транзакция"), 1340, 418], [b, 1342, 418]],
    cam=[[a, 1, 50, 50], [T("Каждая транзакция"), 1.1, 55, 48], [b, 1.18, 62, 50]],
    rows=[["0x7f3a…c91e", "W01", "W02", "1.2 BTC"], ["0x1c88…02ab", "W02", "W03", "1.2 BTC"],
          ["0x9e01…77f0", "W03", "EXCH", "1.2 BTC"], ["0x4b2c…e310", "EXCH", "KYC · PASSPORT", "$ 71,400"]])
add(type="pill", at=T("это улика"), until=b, x=1280, y=930, text="EVIDENCE · PUBLIC · FOREVER", size=28, dot=True, z=50)

# 10 CAUGHT ON SMALL THINGS ------------------------------------------------
p = "И ловят их обычно"; a, b = S[p]
bg(p, "paper")
kin(a, T("Один курьер"), [{"text": "NOT GENIUS *hackers.*", "size": 110, "at": T("не гениальные")},
                         {"text": "[small mistakes.]", "size": 110, "at": T("на мелочах")}], x=140, y=360, color="ink")
add(type="deal", at=T("Один курьер", off=-0.2), until=b, cols=3, step=0.35, flight=0.9, tint="acc", aspect=0.75,
    cards=[{"title": "ONE *phone*", "text": "courier caught · full chat history"},
           {"title": "ONE *lazy* operator", "text": "never changed the account"},
           {"title": "ONE *transaction*", "text": "hit an exchange · passport attached", "bg": "acc"}])
kin(T("И вся красивая"), b, [{"text": "a house of *cards.*", "style": "serif", "size": 120, "at": T("карточный домик")},
                             {"text": "BOTTOM ↑ UP.", "size": 70, "at": T("Снизу вверх"), "color": "alt"}],
    align="center", y=820, color="ink")

# 11 RECRUITING ---------------------------------------------------------
p = "Знаешь кого они нанимают"; a, b = S[p]
bg(p, "paper")
add(type="card", media="dolphin_c", at=a, until=T("Объявление выглядит"), x=110, y=140, w=760, h=800, t0=1, enter="rise", cap="WHO THEY HIRE")
kin(T("Не бандитов"), T("Объявление выглядит"),
    [{"text": "NOT _GANGSTERS._", "size": 120, "at": T("Не бандитов")},
     {"text": "SCHOOL KIDS.", "size": 120, "at": T("Школьников")},
     {"text": "STUDENTS.", "size": 120, "at": T("Студентов")},
     {"text": "anyone who *needs cash.*", "style": "serif", "size": 100, "at": T("срочно нужны")}], x=960, y=220, color="ink")
add(type="panel", at=T("Объявление выглядит"), until=b, x=110, y=170, w=760, head="JOBS · Courier", headR="● hiring", title="Courier wanted",
    rows=[{"k": "Schedule", "v": "flexible", "at": T("Свободный график")},
          {"k": "Pay", "v": "from 100k / mo", "at": T("Доход от ста"), "color": "acc"},
          {"k": "Experience", "v": "not needed", "at": T("Доход от ста", off=0.6)},
          {"k": "Risk", "v": "—", "at": T("Ага"), "type": 1}])
kin(T("Свободный график блять"), b, [{"text": "FLEXIBLE SCHEDULE.", "size": 90, "at": T("Свободный график блять")},
                                     {"text": "8 YEARS", "style": "giant", "size": 280, "at": T("на восемь вперёд"), "color": "alt"},
                                     {"text": "a *very clear* schedule.", "style": "serif", "size": 96, "at": T("очень чёткий")}],
    x=960, y=200, color="ink")
add(type="prop3d", at=T("на восемь вперёд", off=-0.3), until=b, z=20,
    props=[{"id": "desk_clock", "at": T("на восемь вперёд", off=-0.2), "x": 1640, "y": 820, "size": 300, "rot": [10, -25, 0], "motion": "drop", "dur": 1.0}])

# 12 DISPOSABLE ----------------------------------------------------------
p = "И никто не говорит"; a, b = S[p]
bg(p, "dark")
kin(a + 0.1, b, [{"text": "DISPOSABLE.", "style": "giant", "size": 330, "at": T("ты расходник"), "color": "alt"},
                 {"text": "NO TRAINING.", "size": 70, "at": T("Тебя не учат")},
                 {"text": "NO PROTECTION.", "size": 70, "at": T("Тебя не защищают")}], x=140, y=180, color="paper")
add(type="toast", at=T("Попался"), until=b, x=1150, y=560, w=640, z=20,
    items=[{"at": T("удаляет чат"), "title": "Operator", "body": "chat deleted", "icon": "✕", "iconBg": "alt"},
           {"at": T("нанимает следующего"), "title": "JOBS", "body": "New courier hired · #48", "icon": "+", "iconBg": "acc", "iconColor": "ink"}])

# 13 TRUST -----------------------------------------------------------------
p = "Теперь про покупателей"; a, b = S[p]
bg(p, "paper")
kin(a, T("Красивая витрина"), [{"text": "THEY DON'T SELL *product.*", "size": 110, "at": T("не товар")},
                               {"text": "[THEY SELL TRUST.]", "size": 130, "at": T("продают доверие")}], x=140, y=330, color="ink")
pills = [("STOREFRONT ✓", "Красивая витрина", 160, 130), ("REVIEWS · 2,341", "отзывы", 900, 250), ("RATING ★ 4.9", "рейтинг", 220, 420),
         ("BONUS +", "бонусы", 1100, 560), ("−15% FIRST ORDER", "скидка на первый", 300, 690)]
for txt, ph, x, y in pills:
    add(type="pill", at=T(ph), until=b, x=x, y=y, text=txt, size=58)
kin(T("Всё как в нормальном"), b, [{"text": "like any *normal* online store.", "style": "serif", "size": 90, "at": T("нормальном")}],
    x=140, y=900, color="ink")

# 14 REFERRAL FUNNEL ---------------------------------------------------
p = "Реферальная программа"; a, b = S[p]
bg(p, "dark")
add(type="toast", at=a, until=b, x=1220, y=200, w=600, z=20,
    items=[{"at": T("Реферальная программа"), "title": "Referral", "body": "Bring a friend → −10%", "icon": "★", "iconBg": "acc", "iconColor": "ink"},
           {"at": T("Кешбэк"), "title": "Cashback", "body": "+5% back", "icon": "%"},
           {"at": T("Розыгрыши"), "title": "Giveaway", "body": "Win a free order!", "icon": "!"}])
kin(T("Маркетологи"), b, [{"text": "marketers would be *jealous.*", "style": "serif", "size": 76, "at": T("Маркетологи")},
                         {"text": "END OF THE FUNNEL:", "style": "mono", "size": 30, "at": T("в этой воронке")},
                         {"text": "NOT A SUBSCRIPTION.", "size": 90, "at": T("не подписку")},
                         {"text": "[PROBLEMS.]", "style": "giant", "size": 220, "at": T("а проблемы")}], x=140, y=180, color="paper")

# 15 HOW MUCH TO FAKE TRUST -----------------------------------------------
p = "И вот тут я подумала"; a, b = S[p]
bg(p, "paper")
add(type="card", media="pinkroom_c", at=a, until=b, x=960, y=140, w=850, h=800, t0=2, enter="wipe", cap="IDEA · 03:12 AM")
kin(a + 0.2, b, [{"text": "HOW MUCH", "size": 140, "at": T("А сколько")},
                 {"text": "TO *fake*", "style": "sans", "size": 140, "at": T("подделать")},
                 {"text": "[TRUST?]", "size": 140, "at": T("доверие подделать")}], x=140, y=260, color="ink")

# 16 FAKE SHOP (whisper) ---------------------------------------------------
p = "И я сделала фейковый шоп"; a, b = S[p]
bg(p, "dark")
add(type="aperture", at=a, until=b, text="FAKE SHOP", color="paper", media="pinkroom_a", openAt=T("фейковый шоп", off=0.2), dur=1.1, size=380)

# 17 BUILD THE SHOP -------------------------------------------------------
p = "Ноль товара"; a, b = S[p]
bg(p, "paper")
kin(a, T("Логотип"), [{"text": "0 PRODUCT.", "style": "giant", "size": 200, "at": T("Ноль товара")},
                      {"text": "0 COURIERS.", "style": "giant", "size": 200, "at": T("Ноль курьеров")},
                      {"text": "[1 STOREFRONT.]", "size": 120, "at": T("Только витрина")}], x=140, y=150, color="ink")
add(type="card", media="dubai_monkey_still", at=T("Логотип"), until=T("Прайс с выдуманными"), x=1000, y=160, w=800, h=760,
    enter="scale", cap="LOGO · A FUNNY MONKEY")
kin(T("Название"), T("Прайс с выдуманными"), [{"text": "TOILET", "style": "giant", "size": 260, "at": T("Toilet Pharma")},
                                              {"text": "<<PHARMA.>>", "style": "giant", "size": 260, "at": T("Toilet Pharma", k=1)}],
    x=140, y=520, color="ink")
add(type="browser", at=T("Прайс с выдуманными"), until=b, z=10, x=210, y=110, w=1500, h=860, url="toilet.pharma", site="TOILET PHARMA",
    tab="Toilet Pharma · trusted since yesterday", h1="Trusted since *yesterday.*", sub="0 products · 0 couriers · 100% fake",
    text="", focusAt=T("Прайс с выдуманными"),
    cursor=[[T("Прайс с выдуманными"), 1200, 800], [b, 1300, 700]],
    cam=[[T("Прайс с выдуманными"), 1, 50, 50], [b, 1.08, 50, 55]],
    rows=[["AIR · premium", "0 g", "★ 4.9", "OUT OF STOCK"], ["NOTHING · classic", "0 g", "★ 5.0", "OUT OF STOCK"],
          ["PLACEBO deluxe", "0 g", "★ 4.8", "OUT OF STOCK"], ["COMMON SENSE", "free", "★ —", "IN STOCK"]])
add(type="toast", at=T("десяток фейковых"), until=b, x=1180, y=150, w=600, z=50,
    items=[{"at": T("десяток фейковых"), "title": "★★★★★", "body": "best shop ever — anon", "icon": "★", "iconBg": "acc", "iconColor": "ink"},
           {"at": T("фейковых отзывов"), "title": "★★★★★", "body": "fast & discreet!!! — anon", "icon": "★", "iconBg": "acc", "iconColor": "ink"},
           {"at": T("за один вечер"), "title": "★★★★★", "body": "10/10 would trust — anon", "icon": "★", "iconBg": "acc", "iconColor": "ink"}])
add(type="card", media="toilet_a", at=T("В туалете", off=-0.1), until=b, x=560, y=200, w=800, h=680, t0=0.5, enter="scale",
    cap="WRITTEN IN A TOILET", z=60)

# 18 ORDER BUTTON -> WARNING --------------------------------------------------
p = "Кнопка заказать вела"; a, b = S[p]
bg(p, "paper")
warn = T("огромными буквами", off=-0.2)
add(type="browser", at=a, until=warn, z=10, x=210, y=110, w=1500, h=860, url="toilet.pharma/order", site="TOILET PHARMA",
    tab="Checkout", h1="Your *order.*", sub="1 × AIR · premium", text="", clickAt=T("вела на одну"),
    cursor=[[a, 700, 800], [T("вела на одну"), 1340, 418], [warn, 1342, 418]], cam=[[a, 1, 50, 50], [warn, 1.25, 70, 45]],
    rows=[["ITEM", "AIR · premium", "QTY 1", "[ ORDER ]"]])
add(type="bg", color="alt", at=warn, until=b, z=15)
kin(warn, b, [{"text": "YOU ALMOST", "style": "giant", "size": 250, "at": T("ты только что")},
              {"text": "WENT TO *jail.*", "style": "giant", "size": 250, "at": T("чуть не сел")},
              {"text": "[THINK.]", "size": 130, "at": T("Подумай")},
              {"text": "help line · free · anonymous", "style": "mono", "size": 30, "at": T("номер линии")}],
    x=140, y=120, color="paper", z=20, sfx=[{"s": "hit", "at": T("чуть не сел"), "gain": -4}])

# 19 RESULTS -----------------------------------------------------------------
p = "Результат за семь дней"; a, b = S[p]
bg(p, "dark")
kin(a, T("Сорок семь человек"), [{"text": "RESULTS · 7 DAYS", "style": "mono", "size": 30, "at": a + 0.1}], x=140, y=110, color="acc")
add(type="counter", at=T("Тысяча четыреста"), until=T("Сорок семь человек"), **{"from": 0, "to": 1400}, dur=0.9, commas=True, size=230, x=140, y=190,
    color="paper", label="VISITED THE STOREFRONT", labelColor="acc")
add(type="counter", at=T("Триста двенадцать"), until=T("Сорок семь человек"), **{"from": 0, "to": 312}, dur=0.7, size=230, x=140, y=500,
    color="paper", label="PRESSED ORDER", labelColor="acc")
add(type="dots", at=T("сорок семь", off=-0.1), until=T("Сорок семь человек"), **{"from": 0, "to": 47}, dur=0.8, right=160, y=240, cell=60,
    color="alt", label="APPLIED TO BE A COURIER", labelColor="alt", lightDur=0.5)
add(type="deal", at=T("Сорок семь человек"), until=b, cols=3, step=0.25, flight=0.8, tint="alt", aspect=0.75,
    cards=[{"title": "#01 · *age 19*", "text": "ready to start today"}, {"title": "#07 · *age 17*", "text": "need money fast"},
           {"title": "#12 · *age 22*", "text": "any city"}, {"title": "#23 · *age 16*", "text": "after school ok?"},
           {"title": "#31 · *age 20*", "text": "what do I carry?"}, {"title": "#47 · *age ?*", "text": "knew nothing", "bg": "alt"}])

# 20 FIFTEEN -------------------------------------------------------------------
p = "Самому младшему"; a, b = S[p]
bg(p, "dark")
kin(a + 0.2, b, [{"text": "THE YOUNGEST:", "style": "mono", "size": 34, "at": T("Самому младшему")},
                 {"text": "15.", "style": "giant", "size": 640, "at": T("пятнадцать"), "color": "alt"}],
    align="center", y=150, color="paper", sfx=[{"s": "sub_drop", "at": T("пятнадцать"), "gain": -6}])

# 21 MESSAGES ------------------------------------------------------------------
p = "Я читала эти сообщения"; a, b = S[p]
bg(p, "paper")
add(type="toast", at=a, until=b, x=1060, y=160, w=700, z=20,
    items=[{"at": T("Привет есть работа"), "title": "Applicant", "body": "hi, is there work?", "icon": "?"},
           {"at": T("Мне нужны деньги"), "title": "Applicant", "body": "need money for a phone", "icon": "?"},
           {"at": T("Мама не узнает"), "title": "Applicant", "body": "mom won't find out?", "icon": "?"},
           {"at": T("Сколько платите"), "title": "Applicant", "body": "how much per day?", "icon": "?"}])
kin(T("И никто вообще"), b, [{"text": "NOBODY ASKED:", "size": 110, "at": T("никто не спросил")},
                            {"text": "*what if I get caught?*", "style": "serif", "size": 110, "at": T("если поймают"), "color": "alt"}],
    x=140, y=640, color="ink")
add(type="card", media="garden_b", at=a, until=T("И никто вообще"), x=110, y=160, w=820, h=760, t0=3, enter="rise", cap="INBOX · 47 UNREAD")

# 22 SCALE --------------------------------------------------------------------
p = "Понимаешь масштаб"; a, b = S[p]
bg(p, "paper")
mk = T("незнакомой обезьяне", off=-0.2)
add(type="card", media="dolphin_e", at=a, until=mk, x=1000, y=140, w=810, h=800, t0=1, enter="wipe", cap="WHAT IT TOOK")
kin(T("Мне не понадобились"), mk, [{"text": "<<CONNECTIONS ✕>>", "size": 100, "at": T("связи")},
                                  {"text": "<<STASH ✕>>", "size": 100, "at": T("склад лаборатория")},
                                  {"text": "<<LAB ✕>>", "size": 100, "at": T("лаборатория")},
                                  {"text": "[PICTURES ✓]", "size": 100, "at": T("картинки")},
                                  {"text": "[REVIEWS ✓]", "size": 100, "at": T("и отзывы")}], x=140, y=160, color="ink", gap=10)
add(type="bg", media="dubai_monkey", at=mk, until=b, z=30, t0=6)
kin(mk, b, [{"text": "TO A STRANGE *monkey*", "size": 100, "at": T("незнакомой обезьяне")},
            {"text": "ON THE INTERNET.", "size": 100, "at": T("в интернете")}], x=120, y=760, color="paper", z=40)

# 23 SCAM ---------------------------------------------------------------------
p = "И вот что важно"; a, b = S[p]
bg(p, "dark")
add(type="counter", at=T("Половина таких"), until=T("Куда ты пойдёшь"), **{"from": 0, "to": 50}, dur=0.6, suffix="%", size=420, x=140, y=170,
    color="acc", label="OF THESE SHOPS", labelColor="paper")
kin(T("это вообще кидалово"), T("Куда ты пойдёшь"), [{"text": "= *SCAM.*", "style": "giant", "size": 300, "at": T("кидалово")},
                                                     {"text": "money taken. gone.", "style": "mono", "size": 30, "at": T("взяли и пропали")}],
    x=1000, y=220, color="paper")
add(type="card", media="toilet_b", at=T("Куда ты пойдёшь"), until=b, x=110, y=140, w=760, h=800, t0=1, enter="rise", cap="COMPLAINT DEPT.")
kin(T("Здравствуйте"), b, [{"text": "“hello, I got *scammed*", "style": "serif", "size": 90, "at": T("Здравствуйте")},
                           {"text": "buying *drugs.*”", "style": "serif", "size": 90, "at": T("при покупке")}], x=960, y=300, color="paper")
add(type="pill", at=T("Отличный план"), until=b, x=960, y=640, text="GREAT PLAN ✓", size=52, dot=True)

# 24 TRAP ---------------------------------------------------------------------
p = "А другая половина"; a, b = S[p]
bg(p, "paper")
kin(a, b, [{"text": "THE OTHER HALF:", "size": 100, "at": T("другая половина")},
           {"text": "[A TRAP.]", "style": "giant", "size": 260, "at": T("ловушкой")},
           {"text": "anyone can build a storefront like mine.", "style": "sans-lc", "size": 50, "at": T("может сделать кто угодно")}],
    x=140, y=200, color="ink")
add(type="prop3d", at=T("ловушкой", off=-0.4), until=b, z=20,
    props=[{"id": "cctv_camera", "at": T("ловушкой", off=-0.3), "x": 1450, "y": 420, "size": 620, "rot": [8, -40, 0], "motion": "fly", "spin": 0}])
add(type="card", media="garden_b", at=T("И не только блогерша"), until=b, x=1080, y=520, w=720, h=430, t0=5, enter="scale",
    cap="NOT ONLY A BLOGGER IN A MASK")

# 25 BUSINESS MODEL ------------------------------------------------------------
p = "Итак бизнес-модель целиком"; a, b = S[p]
bg(p, "paper")
kin(a, b, [{"text": "THE FULL", "size": 100, "at": T("бизнес-модель целиком")}, {"text": "*business model.*", "size": 100, "at": T("бизнес-модель целиком", off=0.2)}], x=140, y=110, color="ink")
add(type="printer", at=a + 0.3, until=b, x=1080, y=40, w=560, scale=1.3, title="WHO GETS WHAT", tearAt=b - 0.4,
    lines=[{"at": T("Владелец получает"), "l": "OWNER", "r": "MONEY"},
           {"at": T("Оператор получает"), "l": "OPERATOR", "r": "%"},
           {"at": T("Курьер получает срок"), "l": "COURIER", "r": "PRISON TERM", "big": True},
           {"at": T("Покупатель получает"), "rule": True},
           {"at": T("либо кидалово"), "l": "BUYER", "r": "SCAM"},
           {"at": T("либо зависимость"), "l": "", "r": "OR ADDICTION"},
           {"at": T("либо статью"), "l": "", "r": "OR CHARGES"},
           {"at": T("А государство"), "rule": True},
           {"at": T("отчёт о раскрытом"), "l": "STATE", "r": "CASE CLOSED ✓"}])
add(type="prop3d", at=T("Владелец получает"), until=T("Оператор получает", off=0.5), z=20,
    rain={"ids": ["banknote", "dollar_stack", "money_roll"], "count": 20, "size": [110, 220], "at": T("Владелец получает", k=2), "dur": 2.4, "spread": 1.2})
add(type="card", media="dolphin_d", at=T("Курьер получает срок"), until=b, x=140, y=380, w=820, h=600, t0=2, enter="rise", cap="ROLES · OUTCOMES")

# 26 NOT PLAYING ----------------------------------------------------------------
p = "Единственный кто здесь"; a, b = S[p]
bg(p, "acc")
kin(a + 0.1, b, [{"text": "THE ONLY ONE IN PROFIT:", "size": 80, "at": T("гарантированно в плюсе")},
                 {"text": "THE ONE WHO", "style": "giant", "size": 230, "at": T("это тот")},
                 {"text": "DOESN'T PLAY.", "style": "giant", "size": 230, "at": T("не участвует")}],
    x=140, y=200, color="ink", sfx=[{"s": "hit", "at": T("не участвует"), "gain": -4}])

# 27 DELETED --------------------------------------------------------------------
p = "Я удалила шоп"; a, b = S[p]
bg(p, "dark")
kin(a + 0.1, T("Но сорок семь заявок"), [{"text": "DAY 8 · SHOP _DELETED._", "size": 100, "at": T("на восьмой день")}],
    x=140, y=470, color="paper")
add(type="dots", at=T("Но сорок семь заявок"), until=T("Потому что это не"), **{"from": 0, "to": 47}, dur=0.6, x=140, y=260, cell=56,
    color="alt", label="APPLICATIONS · I STILL REMEMBER", labelColor="alt", lightDur=0.4)
add(type="card", media="lotus_c", at=T("Потому что это не"), until=b, x=1000, y=140, w=810, h=800, t0=3, enter="wipe", cap="AFTER")
kin(T("Потому что это не"), b, [{"text": "NOT GANGSTERS.", "size": 100, "at": T("Потому что это не", k=4)},
                                {"text": "just *kids*", "style": "serif", "size": 140, "at": T("обычные дети")},
                                {"text": "promised easy money.", "style": "sans-lc", "size": 60, "at": T("лёгкие деньги")}],
    x=140, y=280, color="paper")

# 28 NICE FONT --------------------------------------------------------------------
p = "Так что если тебе"; a, b = S[p]
bg(p, "paper")
add(type="panel", at=a, until=b, x=110, y=200, w=760, head="JOBS · Courier", headR="● hiring", title="Courier wanted",
    rows=[{"k": "Pay", "v": "from 100k / mo", "at": T("с доходом от"), "color": "acc"},
          {"k": "Actually", "v": "a prison term", "at": T("объявление о твоём"), "color": "alt"}])
kin(T("это не работа"), b, [{"text": "NOT A JOB.", "size": 120, "at": T("это не работа")},
                            {"text": "A SENTENCE.", "size": 120, "at": T("о твоём сроке"), "color": "alt"},
                            {"text": "just a *nice font.*", "style": "sweep", "size": 150, "at": T("шрифт красивый")}],
    x=960, y=260, color="ink")

# 29 OUTRO --------------------------------------------------------------------------
p = "Это был Toilet Entrepreneur"; a, b = S[p]
bg(p, "acc")
add(type="card", media="dubai_bts", at=a, until=b, x=1100, y=160, w=720, h=760, t0=6, enter="scale", cap="BACKSTAGE · IT WAS ALL AN EXPERIMENT")
kin(a + 0.1, b, [{"text": "TOILET", "style": "giant", "size": 250, "at": T("Toilet Entrepreneur")},
                 {"text": "ENTREPRENEUR", "style": "giant", "size": 138, "at": T("Toilet Entrepreneur", k=1)},
                 {"text": "[SUBSCRIBE]", "size": 70, "at": T("Подписывайся")},
                 {"text": "see you in the next *experiment.*", "style": "serif", "size": 70, "at": T("следующем эксперименте")}],
    x=120, y=220, color="ink")

# fix 'from_' key used by dots in scene 2
for it in items:
    if "from_" in it:
        it["from"] = it.pop("from_")

media = {}
for it in items:
    for k in ("media", "hero"):
        if k in it: media[it[k]] = "host:" + it[k]
    for r in it.get("rows", []) if it["type"] == "iris" else []:
        for c in r:
            if "media" in c: media[c["media"]] = "host:" + c["media"]
    for ph in it.get("photos", []):
        media[ph] = "host:" + ph
    for c in it.get("cards", []):
        if isinstance(c, dict) and "media" in c: media[c["media"]] = "host:" + c["media"]

tl = dict(tl0)
tl.update(name="GOCRAZY_EP01_fake_drug_shop", fps=30, crf=16,
          theme={"paper": "#ECEBE6", "ink": "#0A0A0A", "acc": "#3DFF9A", "alt": "#FF3B30", "dark": "#0B0B0C"},
          media=media, items=items)
(J / "timeline.json").write_text(json.dumps(tl, ensure_ascii=False, indent=1))
unmatched = len(A) - len(m)
print(f"{len(items)} items, {len(media)} media, duration {DUR}s, script tokens {len(A)}, unmatched {unmatched}")
for (p, _), s, e in zip(SC, starts, ends):
    print(f"{s:7.2f}-{e:7.2f}  {p}")
