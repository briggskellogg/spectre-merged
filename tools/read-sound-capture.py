"""Read a WAV file written by Wwise's output capture (mod/probe/sound-capture.js) and say what is in it.

    python tools/read-sound-capture.py <file.wav> [--markers] [--groups] [--onsets] [--after-ms 300] [--json out.json]
    python tools/read-sound-capture.py <file.wav> --compare <other.wav> [--after-ms 300]
    python tools/read-sound-capture.py --self-test

What it reads: the format, the length, the markers the probe put in (the 'cue ' chunk and the labels in the
'LIST adtl' chunk), and the loudness over time (root mean square per 10 ms of all channels mixed, in decibels below
full scale, dBFS). What it derives:
  - per marker: the loudest 10 ms in the 100 ms before it and in the time after it (--after-ms, default 300), and
    the rise between the two. A rise says that something began to sound after the marker; it does not say what.
  - onsets (--onsets): moments where the level climbs at least 12 dB above the median of the 100 ms before and
    above -60 dBFS, at least 80 ms apart.
  - groups (--groups): the markers counted by their text without numbers, with how many were followed by a rise.
  - a comparison (--compare): markers with the same text, taken in order, in two recordings of the same walk; for
    each the loudest 10 ms after it in both and the difference. It shows what one recording has that the other
    lacks, for example with a repair switched off.
It cannot tell which sound is playing, whether it is the right one, or how it sounds to a person. A sound that
starts while a louder one is still ringing shows no rise.
"""
import json
import re
import struct
import sys

import numpy as np

FRAME_MS = 10
FLOOR_DB = -120.0


# Markers added in the same moment come out of the engine as ONE cue point whose label is their texts run together
# (seen in run listen1: "...GrenadeBounceask audio-play-sound S_Soldier_Splinter_Spawn"). The probe now ends every
# text with ';'. Labels of recordings made before that are split where one of the probes' known beginnings follows
# a letter or digit directly.
JOINED = re.compile(r'(?<=[^ ;])(?=(?:ask [a-z]|kit slot |kit walk |in [A-Z]|axis [A-Z]|shot |capture-))')


def split_label(text):
    if ';' in text:
        return [part.strip() for part in text.split(';') if part.strip()]
    return [part for part in JOINED.split(text) if part]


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
    markers = []
    for name in sorted(cues, key=lambda n: (cues[n], n)):
        for text in split_label(labels.get(name, 'marker %d' % name)) or ['marker %d' % name]:
            markers.append((cues[name] / fmt['rate'] * 1000.0, text))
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


def group_key(text):
    """A marker's text without its numbers: 'kit slot 2 left pressed' and 'kit slot 0 left pressed' are one group."""
    words = [w for w in text.split(' ') if w and not w.replace('.', '').replace('-', '').isdigit()]
    return ' '.join(words)[:70]


def print_groups(rows):
    groups = {}
    order = []
    for r in rows:
        key = group_key(r['text'])
        if key not in groups:
            groups[key] = [0, 0, []]
            order.append(key)
        g = groups[key]
        g[0] += 1
        if r['first'] is not None:
            g[1] += 1
        g[2].append(r['after'])
    print('%d kinds of marker: count, followed by a rise, loudest 10 ms after (median)' % len(order))
    for key in order:
        count, rose, after = groups[key]
        print('  %4d  %4d  %7.1f dBFS  %s' % (count, rose, float(np.median(after)), key))
    return groups


def compare(path_a, path_b, after_ms):
    """Markers with the same text, in order, in two recordings of the same walk."""
    results = []
    for path in (path_a, path_b):
        fmt, samples, markers = read_wav(path)
        level = envelope(samples, fmt['rate'])
        rows = {}
        for at, text in markers:
            before, after, first = around_marker(level, at, after_ms)
            rows.setdefault(text, []).append((at, after, first))
        results.append(rows)
    a, b = results
    print('first:  %s' % path_a)
    print('second: %s' % path_b)
    louder_a = louder_b = same = 0
    only_a = sum(len(v) for k, v in a.items() if k not in b)
    only_b = sum(len(v) for k, v in b.items() if k not in a)
    table = []
    for text in a:
        if text not in b:
            continue
        pairs = min(len(a[text]), len(b[text]))
        only_a += len(a[text]) - pairs
        only_b += len(b[text]) - pairs
        for k in range(pairs):
            diff = a[text][k][1] - b[text][k][1]
            table.append((a[text][k][0], text, a[text][k][1], b[text][k][1], diff))
            if diff >= 10:
                louder_a += 1
            elif diff <= -10:
                louder_b += 1
            else:
                same += 1
    table.sort()
    for at, text, level_a, level_b, diff in table:
        flag = 'FIRST LOUDER' if diff >= 10 else 'SECOND LOUDER' if diff <= -10 else ''
        print('  %9.1f ms  %-46s first %6.1f  second %6.1f  %+6.1f dB  %s' % (at, text[:46], level_a, level_b, diff, flag))
    print('%d markers matched: first louder by 10 dB or more after %d, second louder after %d, within 10 dB after %d; only in the first %d, only in the second %d' % (
        len(table), louder_a, louder_b, same, only_a, only_b))
    return dict(matched=len(table), louder_first=louder_a, louder_second=louder_b, same=same, only_first=only_a, only_second=only_b)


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
    if split_label('ask audio-play-sound S_Aask audio-ui-sound S_Bkit slot 2 left pressedin Fire down') != ['ask audio-play-sound S_A', 'ask audio-ui-sound S_B', 'kit slot 2 left pressed', 'in Fire down']:
        problems.append('old joined label %r' % split_label('ask audio-play-sound S_Aask audio-ui-sound S_Bkit slot 2 left pressedin Fire down'))
    if split_label('ask audio-play-sound S_A;kit slot 2 left pressed;') != ['ask audio-play-sound S_A', 'kit slot 2 left pressed'] or split_label('kit slot 1 slot key pressed') != ['kit slot 1 slot key pressed'] or split_label('ask audio-ui-sound S_HitMarker_Body') != ['ask audio-ui-sound S_HitMarker_Body']:
        problems.append('joined label with separators')
    groups = print_groups(got['markers'] + [dict(text='first burst 2', first=None, after=-120.0)])
    if groups.get('first burst', [0, 0])[:2] != [2, 1] or groups.get('nothing here', [0, 0])[:2] != [1, 0]:
        problems.append('groups %r' % {k: v[:2] for k, v in groups.items()})
    # The same walk with the first burst missing: the comparison must name it.
    quiet = stereo.copy()
    quiet[(t >= 0.5) & (t < 0.6)] = 0.0
    body3 = b'WAVE' + chunk(b'fmt ', fmt) + chunk(b'data', (quiet * 32767).astype('<i2').tobytes()) + chunk(b'cue ', cue) + chunk(b'LIST', adtl)
    path3 = os.path.join(os.path.dirname(path), 'first-burst-missing.wav')
    with open(path3, 'wb') as handle:
        handle.write(b'RIFF' + struct.pack('<I', len(body3)) + body3)
    got3 = compare(path, path3, 300)
    if (got3['matched'], got3['louder_first'], got3['louder_second'], got3['same']) != (3, 1, 0, 2):
        problems.append('comparison %r' % got3)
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
    other = None
    if '--compare' in argv:
        other = argv[argv.index('--compare') + 1]; files.remove(other)
    if len(files) != 1:
        print(__doc__)
        return 2
    if other:
        compare(files[0], other, after_ms)
        return 0
    got = describe(files[0], after_ms, '--markers' in argv, '--onsets' in argv, json_path)
    if '--groups' in argv:
        print_groups(got['markers'])
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
