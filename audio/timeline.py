# Ever Given picture/sound timeline. DUR is the measured voice.wav duration; every
# beat is anchored to words.json (sentence-by-sentence estimated timings) and
# sentences.json (exact sentence starts).
import json
import os
import wave

FPS = 30
_HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(_HERE)
VOICE = os.path.join(ROOT, "voice", "voice.wav")


def _voice_dur():
    with wave.open(VOICE, "rb") as w:
        return w.getnframes() / w.getframerate()


DUR = _voice_dur()                       # 68.965 s (measured)
TOTAL = int(round(DUR * FPS))
fr = lambda f: f / FPS

WORDS = json.load(open(os.path.join(ROOT, "voice", "words.json"), encoding="utf-8"))


def word_start(word, occurrence=0):
    """start time of the n-th occurrence of a word in words.json"""
    hits = [w for w in WORDS if w["word"] == word]
    return float(hits[occurrence]["start"])


def word_end(word, occurrence=0):
    hits = [w for w in WORDS if w["word"] == word]
    return float(hits[occurrence]["end"])


# sentence starts (exact, from sentences.json) -- the reliable anchors
SENT = {0: 0.0, 1: 4.617, 2: 7.538, 3: 13.183, 4: 15.461, 5: 18.304,
        6: 19.913, 7: 21.727, 8: 23.439, 9: 26.128, 10: 27.685,
        11: 30.271, 12: 33.86, 13: 36.831, 14: 42.246, 15: 44.138,
        16: 48.986, 17: 50.904, 18: 54.724, 19: 56.538, 20: 58.79,
        21: 63.51, 22: 66.405}

# ---- anchors from the narration (words.json / sentences.json) ----
HOOK_END = SENT[1]                       # 4.617  hook -> setting ("The Suez Canal, Egypt...")
SETTING_END = SENT[3]                    # 13.183 action: the sandstorm hits
SAND = SENT[3]                           # 13.183 "A sandstorm hit, winds over forty knots."
SAIL = SENT[4]                           # 15.461 "The containers stacked high on deck caught the wind like a sail."
DRIFT = SENT[5]                          # 18.304 "The ship drifted sideways."
BOW = SENT[6]                            # 19.913 "The bow dug into one bank."
STERN = SENT[7]                          # 21.727 "The stern swung into the other."
WEDGE = SENT[8]                          # 23.439 "The ship was wedged across the canal's only lane."
QUEUE = SENT[9]                          # 26.128 "Behind it, ships queued."
DAY5 = SENT[10]                          # 27.685 "By day five, three hundred and sixty-nine were waiting."
SNAP = SENT[11]                          # 30.271 "For six days, twelve percent of the world's trade was stuck..." (the snap)
LUCKILY = SENT[12]                       # 33.86  deadpan: "Luckily, nobody was hurt..."
UNLUCKY = SENT[13]                       # 36.831
BANK = SENT[14]                          # 42.246 "The problem was the bank effect."
SQUEEZE = SENT[15]                       # 44.138 "When a big ship sails close to a bank, the water... gets squeezed..."
PULL = SENT[16]                          # 48.986 "The stern is pulled toward the bank."
POOL = SENT[17]                          # 50.904 pool analogy ("It is like walking too close to the edge of a swimming pool...")
WIDEN = SENT[18]                         # 54.724 consequence ("After that, the canal was widened.")
NARROW = SENT[19]                        # 56.538 "One narrow stretch can stop the whole world."
TIDE = SENT[20]                          # 58.79  callback: "The ship was freed on March twenty-ninth, with the help of a high spring tide..."
DIGGER = SENT[21]                        # 63.51  "One small digger beside it became famous around the world."
SAILON = SENT[22]                        # 66.405 "And the Ever Given sailed on, three months late."
END = DUR

# aliases used by mix.py (same contract as Hindenburg/Mississippi)
FLAME = SAND                             # music dead stop: the sandstorm cut (dropout start)
DROPOUT_START = SAND
RETURN = LUCKILY
CRASH = SNAP
POP = POOL
BALLOON = POOL                           # pool analogy section (mix.py REPORT uses "pool")
AFTER = WIDEN
FLEW = TIDE

# music dropout: silent from the sandstorm through the wedge, the queue and the snap
SECTIONS = [
    ("hook", 0.0, HOOK_END),
    ("setting", HOOK_END, SETTING_END),
    ("action", 11.183, SAND),
    ("dropout", SAND, RETURN),
    ("return", RETURN, POOL),
    ("pool", POOL, WIDEN),
    ("consequence", WIDEN, TIDE),
    ("callback", TIDE, DUR),
]


def words(path):
    return json.load(open(path, encoding="utf-8"))
