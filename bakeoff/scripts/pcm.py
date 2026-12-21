#!/usr/bin/env python3
# Panako's audio decoder on this Mac, in place of ffmpeg (macOS's own afconvert does the decoding).
# Panako calls it as:
#   pcm.py <start s> [-t <seconds>] <file> <rate>   -> 16-bit mono PCM at <rate> on stdout
#   pcm.py --duration <file>                         -> the length in seconds
import os, subprocess, sys, tempfile, wave

def wav_at(path, rate):
    """A WAV of the file in 16-bit mono at the rate: the file itself if it already is one, else a temp copy."""
    if path.lower().endswith('.wav'):
        with wave.open(path, 'rb') as w:
            if w.getframerate() == rate and w.getnchannels() == 1 and w.getsampwidth() == 2:
                return path, False
    fd, tmp = tempfile.mkstemp(suffix='.wav')
    os.close(fd)
    subprocess.run(['/usr/bin/afconvert', '-f', 'WAVE', '-d', f'LEI16@{rate}', '-c', '1', path, tmp],
                   check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    return tmp, True

def main(a):
    if a[0] == '--duration':
        if a[1].lower().endswith('.wav'):
            with wave.open(a[1], 'rb') as w:
                print(w.getnframes() / w.getframerate())
            return
        out = subprocess.run(['/usr/bin/afinfo', a[1]], capture_output=True, text=True).stdout
        for line in out.splitlines():
            if 'estimated duration' in line:
                print(line.split(':')[1].split()[0])
                return
        sys.exit(1)
    start = float(a[0])
    length = 0.0
    rest = a[1:]
    if rest[0] == '-t':
        length = float(rest[1])
        rest = rest[2:]
    path, rate = rest[0], int(rest[1])
    wav, temp = wav_at(path, rate)
    try:
        with wave.open(wav, 'rb') as w:
            w.setpos(min(w.getnframes(), int(start * rate)))
            left = w.getnframes() - w.tell()
            n = min(left, int(length * rate)) if length > 0 else left
            out = sys.stdout.buffer
            while n > 0:
                chunk = w.readframes(min(n, 65536))
                if not chunk:
                    break
                out.write(chunk)
                n -= len(chunk) // 2
            out.flush()
    finally:
        if temp:
            os.remove(wav)

main(sys.argv[1:])
