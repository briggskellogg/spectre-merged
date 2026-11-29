"""Bridge v65: the source checks for what tools/tests/death-presentation-harness.cpp cannot see, because it builds
tools/LocalDeathPresentation.h alone: where tools/LocalRangeBridge.cpp calls the attempt after a completed range setup.
Added by the second reader (tools/pending/bridge-v65/notes.md, "## Review"). Reads the two files; changes nothing.
usage: check-integration.py [LocalRangeBridge.cpp] [LocalDeathPresentation.h]   (defaults: the project's tools/)"""
import os, re, sys
here = os.path.dirname(os.path.abspath(__file__))
tools = os.path.normpath(os.path.join(here, '..', '..'))
cpp_path = sys.argv[1] if len(sys.argv) > 1 else os.path.join(tools, 'LocalRangeBridge.cpp')
hdr_path = sys.argv[2] if len(sys.argv) > 2 else os.path.join(tools, 'LocalDeathPresentation.h')
cpp = open(cpp_path, encoding='utf-8').read().replace('\r\n', '\n')
hdr = open(hdr_path, encoding='utf-8').read().replace('\r\n', '\n')
problems, checks = [], 0
def check(ok, what):
    global checks
    checks += 1
    if not ok: problems.append(what)
def body(text, signature):
    """The text of a function from its signature to its matching closing brace."""
    start = text.find(signature)
    if start < 0: return ''
    i = text.index('{', start); depth = 0
    for j in range(i, len(text)):
        if text[j] == '{': depth += 1
        elif text[j] == '}':
            depth -= 1
            if depth == 0: return text[start:j + 1]
    return ''
def guarded65(text, needle):
    """True when the last preprocessor conditional before the needle is '#if SPECTRE_PRESENTATION_BUILD>=65'."""
    at = text.find(needle)
    if at < 0: return False
    directives = list(re.finditer(r'^[ \t]*#[ \t]*(if|ifdef|ifndef|elif|else|endif)\b.*$', text[:at], re.M))
    return bool(directives) and directives[-1].group(0).strip() == '#if SPECTRE_PRESENTATION_BUILD>=65'
# 1. The completion call: once, in lifeRunSetup, after the settled state is written, at >=65 only.
check(cpp.count('deathPresentationSetupCompleted(') == 1, 'deathPresentationSetupCompleted( is called exactly once in LocalRangeBridge.cpp')
setup = body(cpp, 'static void lifeRunSetup(){')
check(bool(setup), 'lifeRunSetup found')
written = setup.find('lifeState=LifeRange;lifeWriteState("range",lifeOutput);')
completed = setup.find('deathPresentationSetupCompleted(GetTickCount64());')
check(written >= 0 and completed > written, 'the completion call comes after lifeState=LifeRange;lifeWriteState("range",...) in lifeRunSetup')
check(completed > written >= 0 and 'return' not in setup[written:completed], 'nothing returns between the settled state and the completion call')
loop_end = setup.find('if(lifeStepIndex<lifeStepCount)return;')
check(0 <= loop_end < written, 'the completion call is past the step loop and its unfinished-steps return')
check(guarded65(cpp, 'deathPresentationSetupCompleted(GetTickCount64());'), 'the completion call is inside #if SPECTRE_PRESENTATION_BUILD>=65')
tail = setup[completed:] if completed >= 0 else ''
check(re.fullmatch(r'deathPresentationSetupCompleted\(GetTickCount64\(\)\);\s*#endif\s*\}', tail) is not None, 'the completion call is the last statement of lifeRunSetup')
# 2. The timer step: once, in Timer, after the lifecycle, guarded by its own __try (deathPresentationSetupTimer), at >=65 only.
timer = body(cpp, 'static VOID CALLBACK Timer(HWND,UINT,UINT_PTR,DWORD){')   # the definition, not the forward declaration
check(cpp.count('timerDeathSetup();') == 1 and 'timerDeathSetup();' in timer, 'timerDeathSetup() is called exactly once, from Timer')
check(timer.find('timerLifecycle();') >= 0 and timer.find('timerDeathSetup();') > timer.find('timerLifecycle();'), 'timerDeathSetup() comes after timerLifecycle() in Timer')
check(timer.find('timerDeathSetup();') < timer.find('busy=false;'), 'timerDeathSetup() comes before busy=false in Timer')
check(guarded65(cpp, 'timerDeathSetup();'), 'the timer call is inside #if SPECTRE_PRESENTATION_BUILD>=65')
check(re.search(r'static void timerDeathSetup\(\)\{deathPresentationSetupTimer\(lifeRangeSettled\(\),GetTickCount64\(\),deathRangeWorld\);\}', cpp) is not None,
      'timerDeathSetup calls the guarded deathPresentationSetupTimer with lifeRangeSettled(), the time and the range world lookup')
check(re.search(r'static uintptr_t deathRangeWorld\(\)\{Found f=scan\(false\);return f\.world;\}', cpp) is not None, 'the range world comes from scan(false), the command\'s lookup')
check('deathPresentationSetupTick(' not in cpp, 'LocalRangeBridge.cpp never calls the unguarded deathPresentationSetupTick')
lifecycle = body(cpp, 'static void timerLifecycle(){') + body(cpp, 'static void lifeTick(){')
check('deathPresentationSetup' not in lifecycle and 'timerDeathSetup' not in lifecycle, 'nothing of the attempt runs inside timerLifecycle or lifeTick (whose exception handler sets LifeFailed)')
# 3. The header cannot name the lifecycle: it is included before the lifecycle's declarations and does not name them.
include = cpp.find('#include "LocalDeathPresentation.h"'); declared = cpp.find('enum LifeState{')
check(0 <= include < declared, 'LocalDeathPresentation.h is included before enum LifeState is declared')
code = re.sub(r'/\*.*?\*/', ' ', re.sub(r'//[^\n]*', '', hdr), flags=re.S)   # the header without its comments
for name in ('lifeState', 'lifeWriteState', 'lifeOutput', 'lifeStepIndex', 'LifeFailed', 'LifeRange', 'range-lifecycle', 'commandOk', 'batchMode'):
    check(re.search(r'\b' + re.escape(name) + r'\b', code) is None, f'LocalDeathPresentation.h does not name {name} (outside comments)')
# 4. In the header the unguarded tick is called only by its guard.
check(len(re.findall(r'deathPresentationSetupTick\(', hdr)) == 2 and '__try{deathPresentationSetupTick(' in hdr,
      'deathPresentationSetupTick is defined once and called only inside deathPresentationSetupTimer\'s __try')
check(re.search(r'__declspec\(noinline\) static void deathPresentationSetupTick\(', hdr) is not None,
      'deathPresentationSetupTick is never inlined (a fault inside it reaches the guard)')
if problems:
    for p in problems: print('FAILED: ' + p)
    print(f'FAIL: {len(problems)} of {checks} v65 integration checks')
    sys.exit(1)
print(f'PASS: {checks} v65 integration checks: the completion call is the last statement of lifeRunSetup after the settled state is written, '
      'the attempt runs from Timer after the lifecycle through its own guard, and the header cannot name the lifecycle')
