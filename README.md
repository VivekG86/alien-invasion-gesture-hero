# Alien Invasion – Gesture Hero

A 2D side-scrolling arcade game controlled entirely by hand gestures through your webcam, using a Google Teachable Machine image model.

**Play:** https://vivekg86.github.io/alien-invasion-gesture-hero/

| Gesture | Action |
|---|---|
| ✊ Rock | Shoot (hold to keep firing, aims automatically) |
| ✌ Scissors | Jump (one jump per gesture) |
| ✋ Paper | Run toward the alien ship |
| No hand ("Normal") | Stand still |

Five levels (Neo City, Desert, Frozen Planet, Industrial Base, Mothership), each ending in a spaceship boss fight.

## Run locally
Webcam access needs `http://localhost` or HTTPS. Open the folder in VS Code and use **Live Server**, or run:

```bash
python3 -m http.server 5500
```

then open http://localhost:5500. An internet connection is needed to load TensorFlow.js, the Teachable Machine library and the model.

## Tech
HTML5 Canvas, plain JavaScript, Web Audio (all sounds synthesised), TensorFlow.js 4.22 and @teachablemachine/image 0.8.5. Model: https://teachablemachine.withgoogle.com/models/ZFL6hl_Up/
