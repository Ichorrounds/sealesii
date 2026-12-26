// Sealesii for Windows. Opens the web app in its own window, and does nothing else:
// it installs nothing, saves nothing and changes no settings.
#include <windows.h>
#include <shellapi.h>

#define SITE L"https://ichorrounds.github.io/sealesii/"

static BOOL run(const wchar_t *what, const wchar_t *args) {
    SHELLEXECUTEINFOW s = { sizeof s };
    s.fMask = SEE_MASK_FLAG_NO_UI;  // a missing browser is not an error, so show no message
    s.lpFile = what;
    s.lpParameters = args;
    s.nShow = SW_SHOWNORMAL;
    return ShellExecuteExW(&s);
}

int WINAPI wWinMain(HINSTANCE self, HINSTANCE before, PWSTR line, int show) {
    // Edge comes with Windows. Chrome can do the same if Edge was removed.
    if (run(L"msedge.exe", L"--app=" SITE L"?app")) return 0;
    if (run(L"chrome.exe", L"--app=" SITE L"?app")) return 0;
    // Otherwise a normal tab in whichever browser this PC uses.
    if (run(SITE, NULL)) return 0;
    MessageBoxW(NULL, L"Sealesii could not find a web browser to open.\n\n" SITE, L"Sealesii", MB_ICONINFORMATION);
    return 1;
}
