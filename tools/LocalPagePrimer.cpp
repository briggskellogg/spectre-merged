// Local test helper: exercise unwind metadata for protected executable pages.
// Technique adapted from SpectrePatcher's public DecryptPage routine:
// https://github.com/astroval0/SpectrePatcher/blob/master/BE_ClientDLL.cpp
#include <windows.h>
#include <stdint.h>
#include <stdio.h>

static bool ProbeUnwind(uintptr_t address) {
    CONTEXT context = {};
    context.ContextFlags = CONTEXT_FULL;
    context.Rip = address;
    // Give the unwind routine real, bounded scratch stack storage.
    alignas(16) unsigned char scratch[8192] = {};
    context.Rsp = reinterpret_cast<DWORD64>(scratch + 2048);
    context.Rbp = context.Rsp;
    DWORD64 base = 0, establisher = 0;
    PVOID handler = nullptr;
    __try {
        auto function = RtlLookupFunctionEntry(address, &base, nullptr);
        if (!function) return false;
        RtlVirtualUnwind(UNW_FLAG_NHANDLER, base, address, function,
                         &context, &handler, &establisher, nullptr);
        return true;
    } __except(EXCEPTION_EXECUTE_HANDLER) { return false; }
}

static DWORD WINAPI Worker(void*) {
    const uintptr_t base = reinterpret_cast<uintptr_t>(GetModuleHandleW(nullptr));
    auto dos = reinterpret_cast<IMAGE_DOS_HEADER*>(base);
    auto nt = reinterpret_cast<IMAGE_NT_HEADERS64*>(base + dos->e_lfanew);
    if (dos->e_magic != IMAGE_DOS_SIGNATURE || nt->OptionalHeader.SizeOfImage != 0x96ae000) return 1;
    FILE* log = fopen("C:/Users/FLP02/Documents/MineScape/SpectreMerge/logs/page-primer.log", "w");
    if (!log) return 2;
    unsigned attempted = 0, readable = 0, failed = 0;
    FILETIME created = {}, exited = {}, kernel = {}, user = {};
    if (!GetProcessTimes(GetCurrentProcess(), &created, &exited, &kernel, &user)) {
        fclose(log);
        return 3;
    }
    const unsigned long long creation = (static_cast<unsigned long long>(created.dwHighDateTime) << 32) | created.dwLowDateTime;
    fprintf(log, "Primer started; pid=%lu creation=%llu image size verified.\n", GetCurrentProcessId(), creation); fflush(log);
    for (uintptr_t rva = 0x1000; rva < 0x704d000; rva += 0x1000) {
        MEMORY_BASIC_INFORMATION before = {}, after = {};
        if (!VirtualQuery(reinterpret_cast<void*>(base + rva), &before, sizeof(before))) continue;
        if (before.State != MEM_COMMIT || (before.Protect != PAGE_NOACCESS && before.Protect != PAGE_EXECUTE && !(before.Protect & PAGE_GUARD))) continue;
        ++attempted;
        ProbeUnwind(base + rva);
        VirtualQuery(reinterpret_cast<void*>(base + rva), &after, sizeof(after));
        if (after.Protect != PAGE_NOACCESS && after.Protect != PAGE_EXECUTE && !(after.Protect & PAGE_GUARD)) ++readable;
        else ++failed;
        if (attempted % 128 == 0) {
            fprintf(log, "rva=%llx attempted=%u readable=%u unchanged=%u\n", (unsigned long long)rva, attempted, readable, failed);
            fflush(log);
        }
    }
    fprintf(log, "Complete: pid=%lu creation=%llu attempted=%u readable=%u unchanged=%u\n", GetCurrentProcessId(), creation, attempted, readable, failed);
    fclose(log);
    return 0;
}

BOOL WINAPI DllMain(HINSTANCE module, DWORD reason, void*) {
    if (reason == DLL_PROCESS_ATTACH) {
        DisableThreadLibraryCalls(module);
        HANDLE thread = CreateThread(nullptr, 0, Worker, nullptr, 0, nullptr);
        if (thread) CloseHandle(thread);
    }
    return TRUE;
}
