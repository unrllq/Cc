"""Shared paths, constants and landmark index sets."""
from pathlib import Path

ENGINE = Path(__file__).resolve().parent.parent
SRC_DIR = ENGINE / "avatar_src"          # source clips of the avatar
MODEL_DIR = ENGINE / "model"             # built avatar model (features + trained weights)
FACE_TASK = ENGINE / "face_landmarker.task"
HAND_TASK = ENGINE / "hand_landmarker.task"

FPS = 24          # avatar clips are 24 fps; output is rendered at the same rate
SR = 16000        # audio analysis sample rate

# ---- MediaPipe 478-point face mesh indices -------------------------------
# Face oval (silhouette), clockwise from the forehead centre.
FACE_OVAL = [10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365,
             379, 378, 400, 377, 152, 148, 176, 149, 150, 136, 172, 58, 132, 93,
             234, 127, 162, 21, 54, 103, 67, 109]
# Lower jaw part of the oval: from right cheek (under the ear) through the chin to the left.
JAW = [454, 323, 361, 288, 397, 365, 379, 378, 400, 377, 152, 148, 176, 149, 150,
       136, 172, 58, 132, 93, 234]
# Points around the nose wings / under the nose that close the lower-face region on top.
UNDER_NOSE = [234, 227, 116, 117, 118, 101, 36, 203, 98, 97, 2, 326, 327, 423, 266,
              330, 347, 346, 345, 447, 454]
# Rigid points used to align one frame's head onto another (they barely move when talking).
STABLE = [6, 168, 197, 195, 5, 4, 1, 33, 133, 362, 263, 130, 359, 116, 345, 50, 280,
          234, 454, 93, 323, 98, 327]
# Lips
LIP_OUTER = [61, 185, 40, 39, 37, 0, 267, 269, 270, 409, 291, 375, 321, 405, 314,
             17, 84, 181, 91, 146]
LIP_INNER = [78, 191, 80, 81, 82, 13, 312, 311, 310, 415, 308, 324, 318, 402, 317,
             14, 87, 178, 88, 95]
# Blendshapes that describe the mouth (MediaPipe names)
MOUTH_BS = ["jawOpen", "mouthClose", "mouthFunnel", "mouthPucker", "mouthSmileLeft",
            "mouthSmileRight", "mouthStretchLeft", "mouthStretchRight",
            "mouthRollLower", "mouthRollUpper", "mouthShrugLower", "mouthShrugUpper",
            "mouthPressLeft", "mouthPressRight", "mouthLowerDownLeft",
            "mouthLowerDownRight", "mouthUpperUpLeft", "mouthUpperUpRight"]
