"""Read a WAV file written by Wwise's output capture (mod/probe/sound-capture.js) and say what is in it.

    python tools/read-sound-capture.py <file.wav> [--markers] [--onsets] [--after-ms 300] [--json out.json]
    python tools/read-sound-capture.py --self-test

What it reads: the format, the length, the markers the probe put in (the 'cue ' chunk and the labels in the
'LIST adtl' chunk), and the loudness over time (root mean square per 10 ms of all channels mixed, in decibels below
full scale, dBFS). What it derives:
  - per marker: the loudest 10 ms in the 100 ms before it and in the time after it (--after-ms, default 300), and
    the rise between the two. A rise says that something began to sound after the marker; it does not say what.
  - onsets (--onsets): moments where the level climbs at least 12 dB above the median of the 100 ms before and
    above -60 dBFS, at least 80 ms apart.
It cannot tell which sound is playing, whether it is the right one, or how it sounds to a person.
"""
import json
import struct
import sys

import numpy as np

FRAME_MS = 10
FLOOR_DB = -120.0


def read_chunks(data):
    """Yield (id, start, size) for the chunks of a RIFF/WAVE file; a wrong size runs to the end of the file."""
    if data[:4] != b'RIFF' or data[8:12] != b'WAVE':
        raise ValueError('not a RIFF/WAVE file')
    at = 12
    while at + 8 <= len(data):
        ident = data[at:at + 4]
        size = struct.unpack_from('<I', data, at + 4)[0]
        start = at + 8
        if size == 0 and ident == b'data' or start + size > len(data):
            size = len(data) - start          # a capture that was not closed properly
        yield ident, start, size
        at = start + size + (size & 1)


def read_wav(path):
    data = open(path, 'rb').read()
    fmt = None
    samples = None
    cues = {}
    labels = {}
    for ident, start, size in read_chunks(data):
        if ident == b'fmt ':
            tag, channels, rate, _, block, bits = struct.unpack_from('<HHIIHH', data, start)
            if tag == 0xFFFE and size >= 26:
                tag = struct.unpack_from('<H', data, start + 24)[0]
            fmt = dict(tag=tag, channels=channels, rate=rate, block=block, bits=bits)
        elif ident == b'data' and fmt:
            raw = data[start:start + size - size % fmt['block']]
            if fmt['tag'] == 3 and fmt['bits'] == 32:
                x = np.frombuffer(raw, dtype='<f4').astype(np.float64)
            elif fmt['tag'] == 1 and fmt['bits'] == 16:
                x = np.frombuffer(raw, dtype='<i2').astype(np.float64) / 32768.0
            elif fmt['tag'] == 1 and fmt['bits'] == 32:
                x = np.frombuffer(raw, dtype='<i4').astype(np.float64) / 2147483648.0
            elif fmt['tag'] == 1 and fmt['bits'] == 24:
                b = np.frombuffer(raw, dtype=np.uint8).reshape(-1, 3).astype(np.int32)
                v = b[:, 0] | (b[:, 1] << 8) | (b[:, 2] << 16)
                v = np.where(v >= 1 << 23, v - (1 << 24), v)
                x = v.astype(np.float64) / 8388608.0
            else:
                raise ValueError('sample format %r not handled' % (fmt,))
            samples = x.reshape(-1, fmt['channels'])
        elif ident == b'cue ':
            count = struct.unpack_from('<I', data, start)[0]
            for i in range(count):
                base = start + 4 + 24 * i
                if base + 24 > start + size:
                    break
                name, position, _, _, _, offset = struct.unpack_from('<II4sIII', data, base)
                cues[name] = offset if offset else position
        elif ident == b'LIST' and data[start:start + 4] == b'adtl':
            at = start + 4
            while at + 8 <= start + size:
                sub = data[at:at + 4]
                sub_size = struct.unpack_from('<I', data, at + 4)[0]
                if sub in (b'labl', b'note') and sub_size >= 4:
                    name = struct.unpack_from('<I', data, at + 8)[0]
                    text = data[at + 12:at + 8 + sub_size].split(b'\0')[0].decode('utf-8', 'replace')
                    labels[name] = text
                at += 8 + sub_size + (sub_size & 1)
    if fmt is None or samples is None:
        raise ValueError('no format or no audio data in the file')
    markers = sorted((cues[name] / fmt['rate'] * 1000.0, labels.get(name, 'marker %d' % name)) for name in cues)
    return fmt, samples, markers


def envelope(samples, rate):
    """Level per 10 ms in dBFS (root mean square of the channels mixed down)."""
    mono = samples.mean(axis=1)
    step = max(1, int(rate * FRAME_MS / 1000))
    count = len(mono) // step
    if count == 0:
        return np.zeros(0)
    frames = mono[:count * step].reshape(count, step)
    rms = np.sqrt((frames * frames).mean(axis=1))
    return 20.0 * np.log10(np.maximum(rms, 10 ** (FLOOR_DB / 20.0)))


def find_onsets(level, rise_db=12.0, floor_db=-60.0, apart_ms=80):
    onsets = []
    back = int(100 / FRAME_MS)
    last = -10 ** 9
    for i in range(len(level)):
        before = level[max(0, i - back):i]
        base = float(np.median(before)) if len(before) else FLOOR_DB
        if level[i] >= floor_db and level[i] - base >= rise_db and (i - last) * FRAME_MS >= apart_ms:
            onsets.append((i * FRAME_MS, float(level[i]), base))
            last = i
    return onsets


def around_marker(level, at_ms, after_ms):
    i = int(at_ms / FRAME_MS)
    before = level[max(0, i - int(100 / FRAME_MS)):i]
    after = level[i:i + max(1, int(after_ms / FRAME_MS))]
    b = float(before.max()) if len(before) else FLOOR_DB
    a = float(after.max()) if len(after) else FLOOR_DB
    first = None
    for k, value in enumerate(after):
        if value >= b + 6.0 and value >= -70.0:
            first = k * FRAME_MS
            break
    return b, a, first


def describe(path, after_ms=300, want_markers=False, want_onsets=False, json_path=None):
    fmt, samples, markers = read_wav(path)
    rate = fmt['rate']
    seconds = len(samples) / rate
    level = envelope(samples, rate)
    peak = float(np.abs(samples).max()) if len(samples) else 0.0
    loud = float((level > -60.0).mean() * 100.0) if len(level) else 0.0
    print('%s: %d channels, %d Hz, %d-bit %s, %.2f s' % (path, fmt['channels'], rate, fmt['bits'], 'float' if fmt['tag'] == 3 else 'PCM', seconds))
    print('peak %.4f of full scale (%.1f dBFS); loudest 10 ms %.1f dBFS; median level %.1f dBFS; above -60 dBFS for %.1f%% of the time' % (
        peak, 20 * np.log10(max(peak, 1e-6)), float(level.max()) if len(level) else FLOOR_DB, float(np.median(level)) if len(level) else FLOOR_DB, loud))
    print('%d markers' % len(markers))
    rows = []
    for at, text in markers:
        b, a, first = around_marker(level, at, after_ms)
        rows.append(dict(at=round(at, 1), text=text, before=round(b, 1), after=round(a, 1), rise=round(a - b, 1), first=first))
    if want_markers:
        for r in rows:
            print('  %9.1f ms  %-44s before %6.1f  after %6.1f  rise %5.1f dB  %s' % (
                r['at'], r['text'][:44], r['before'], r['after'], r['rise'], 'sound begins +%d ms' % r['first'] if r['first'] is not None else 'no rise'))
    onsets = find_onsets(level)
    print('%d onsets' % len(onsets))
    if want_onsets:
        for at, value, base in onsets:
            print('  %9d ms  %6.1f dBFS (from %6.1f)' % (at, value, base))
    if json_path:
        with open(json_path, 'w', encoding='utf-8') as handle:
            json.dump(dict(file=path, channels=fmt['channels'], rate=rate, bits=fmt['bits'], seconds=round(seconds, 3), peak=round(peak, 5),
                           markers=rows, onsets=[dict(at=o[0], level=round(o[1], 1), base=round(o[2], 1)) for o in onsets],
                           level=[round(float(v), 1) for v in level]), handle)
    return dict(seconds=seconds, peak=peak, markers=rows, onsets=onsets)


def self_test():
    import os
    import tempfile
    rate = 48000
    t = np.arange(rate * 3) / rate
    x = np.zeros(len(t))
    for start in (0.5, 1.5, 2.2):                       # three 100 ms tone bursts
        part = (t >= start) & (t < start + 0.1)
        x[part] = 0.5 * np.sin(2 * np.pi * 440 * t[part])
    stereo = np.stack([x, x], axis=1)
    pcm = (stereo * 32767).astype('<i2').tobytes()
    fmt = struct.pack('<HHIIHH', 1, 2, rate, rate * 4, 4, 16)
    marks = [(int(0.48 * rate), 'first burst'), (int(1.0 * rate), 'nothing here'), (int(2.19 * rate), 'third burst')]
    cue = struct.pack('<I', len(marks)) + b''.join(struct.pack('<II4sIII', i + 1, pos, b'data', 0, 0, pos) for i, (pos, _) in enumerate(marks))
    adtl = b'adtl'
    for i, (_, text) in enumerate(marks):
        body = struct.pack('<I', i + 1) + text.encode() + b'\0'
        adtl += b'labl' + struct.pack('<I', len(body)) + body + (b'\0' if len(body) & 1 else b'')
    def chunk(ident, body):
        return ident + struct.pack('<I', len(body)) + body + (b'\0' if len(body) & 1 else b'')
    body = b'WAVE' + chunk(b'fmt ', fmt) + chunk(b'data', pcm) + chunk(b'cue ', cue) + chunk(b'LIST', adtl)
    path = os.path.join(tempfile.mkdtemp(prefix='sound-capture-test-'), 'three-bursts.wav')
    with open(path, 'wb') as handle:
        handle.write(b'RIFF' + struct.pack('<I', len(body)) + body)
    got = describe(path, want_markers=True, want_onsets=True)
    problems = []
    if abs(got['seconds'] - 3.0) > 0.01:
        problems.append('length %r' % got['seconds'])
    if abs(got['peak'] - 0.5) > 0.01:
        problems.append('peak %r' % got['peak'])
    if [m['text'] for m in got['markers']] != ['first burst', 'nothing here', 'third burst']:
        problems.append('markers %r' % [m['text'] for m in got['markers']])
    rises = [m['first'] is not None for m in got['markers']]
    if rises != [True, False, True]:
        problems.append('rises %r' % rises)
    if [o[0] for o in got['onsets']] != [500, 1500, 2200]:
        problems.append('onsets %r' % [o[0] for o in got['onsets']])
    # A file whose data chunk was never closed (size 0) still reads to the end.
    open_body = b'WAVE' + chunk(b'fmt ', fmt) + b'data' + struct.pack('<I', 0) + pcm
    path2 = os.path.join(os.path.dirname(path), 'not-closed.wav')
    with open(path2, 'wb') as handle:
        handle.write(b'RIFF' + struct.pack('<I', 0) + open_body)
    got2 = describe(path2)
    if abs(got2['seconds'] - 3.0) > 0.01:
        problems.append('unclosed length %r' % got2['seconds'])
    print('self-test: %s' % ('ok' if not problems else 'PROBLEMS: ' + '; '.join(problems)))
    return 1 if problems else 0


def main(argv):
    if '--self-test' in argv:
        return self_test()
    files = [a for a in argv if not a.startswith('--')]
    after_ms = 300
    json_path = None
    if '--after-ms' in argv:
        after_ms = int(argv[argv.index('--after-ms') + 1]); files.remove(str(after_ms))
    if '--json' in argv:
        json_path = argv[argv.index('--json') + 1]; files.remove(json_path)
    if len(files) != 1:
        print(__doc__)
        return 2
    describe(files[0], after_ms, '--markers' in argv, '--onsets' in argv, json_path)
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
