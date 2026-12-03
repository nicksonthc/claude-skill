"""Original soft synth bed + transition cues. No samples or external dependencies."""
from array import array
import math
from pathlib import Path
import random
import wave

RATE, DURATION = 48000, 32
random.seed(7)
audio = array('f', [0]) * (RATE * DURATION)


def note(start, duration, frequency, gain, soft=False):
    begin, count = int(start * RATE), int(duration * RATE)
    for i in range(min(count, len(audio) - begin)):
        t = i / RATE
        envelope = (min(t / .35, 1) * min((duration - t) / .8, 1)
                    if soft else min(t / .008, 1) * math.exp(-t * 5))
        tone = math.sin(2 * math.pi * frequency * t)
        tone += .15 * math.sin(2 * math.pi * frequency * 2.002 * t)
        audio[begin + i] += gain * max(0, envelope) * tone


# A minor / F major / C major / G suspended, voiced quietly below the cues.
chords = [(110, 164.81, 220, 261.63), (87.31, 130.81, 174.61, 220),
          (130.81, 164.81, 196, 261.63), (98, 146.83, 196, 220)]
for bar in range(8):
    chord = chords[bar % 4]
    for frequency in chord:
        note(bar * 4, 4.6, frequency, .018, True)
    for beat in range(8):
        note(bar * 4 + beat * .5, .7, chord[beat % 4] * 4, .028)

# Low, short ticks and brushed noise follow the film's chapter transitions.
for cue in [0.3, 4, 7, 10, 13, 16, 19.25, 23, 28, 28.8]:
    note(cue, .3, 660 if cue == 28.8 else 330, .065)
    start = int(max(0, cue - .14) * RATE)
    for i in range(int(.3 * RATE)):
        if start + i < len(audio):
            env = math.sin(math.pi * i / (.3 * RATE)) ** 2
            audio[start + i] += (random.random() * 2 - 1) * .012 * env

pcm = array('h')
for i, sample in enumerate(audio):
    t = i / RATE
    fade = min(1, t / .5, (DURATION - t) / 1.5)
    value = int(max(-1, min(1, sample * max(0, fade))) * 32767)
    pcm.extend((value, value))
target = Path(__file__).parent / '.cache' / 'soundtrack.wav'
target.parent.mkdir(exist_ok=True)
with wave.open(str(target), 'wb') as output:
    output.setnchannels(2)
    output.setsampwidth(2)
    output.setframerate(RATE)
    output.writeframes(pcm.tobytes())
print(target)
