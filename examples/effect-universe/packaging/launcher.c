// The app's executable. It runs qode with the bundled app and passes its
// arguments on. QODE and SCRIPT are paths relative to this executable's
// folder, set by CMakeLists.txt.
#ifdef _WIN32

#define WIN32_LEAN_AND_MEAN
#include <windows.h>
#include <shellapi.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <wchar.h>

static int fail_win32(const char *what) {
  DWORD err = GetLastError();
  HANDLE hErr = GetStdHandle(STD_ERROR_HANDLE);
  if (hErr != NULL && hErr != INVALID_HANDLE_VALUE) {
    char msg[256];
    int n = snprintf(msg, sizeof msg, "launcher: %s failed (error %lu)\n", what, (unsigned long)err);
    if (n > 0) {
      DWORD written = 0;
      WriteFile(hErr, msg, (DWORD)n, &written, NULL);
    }
  }
  return 127;
}

static int append_wide(wchar_t **buf, size_t *len, size_t *cap, const wchar_t *src, size_t n) {
  if (*len + n + 1 > *cap) {
    size_t next = *cap ? *cap * 2 : 512;
    while (next < *len + n + 1) next *= 2;
    wchar_t *grown = realloc(*buf, next * sizeof(wchar_t));
    if (!grown) return 0;
    *buf = grown;
    *cap = next;
  }
  wmemcpy(*buf + *len, src, n);
  *len += n;
  (*buf)[*len] = L'\0';
  return 1;
}

static int append_ch(wchar_t **buf, size_t *len, size_t *cap, wchar_t c) {
  return append_wide(buf, len, cap, &c, 1);
}

// Quotes an argument following Windows CommandLineToArgvW rules.
static int append_arg(wchar_t **buf, size_t *len, size_t *cap, const wchar_t *arg) {
  if (*len > 0 && !append_ch(buf, len, cap, L' ')) return 0;
  int need_quotes = arg[0] == L'\0';
  for (const wchar_t *p = arg; *p && !need_quotes; p++) {
    if (*p == L' ' || *p == L'\t' || *p == L'"') need_quotes = 1;
  }
  if (!need_quotes) return append_wide(buf, len, cap, arg, wcslen(arg));
  if (!append_ch(buf, len, cap, L'"')) return 0;
  size_t slashes = 0;
  for (const wchar_t *p = arg; *p; p++) {
    if (*p == L'\\') {
      slashes++;
    } else if (*p == L'"') {
      for (size_t i = 0; i < slashes * 2 + 1; i++) {
        if (!append_ch(buf, len, cap, L'\\')) return 0;
      }
      slashes = 0;
      if (!append_ch(buf, len, cap, L'"')) return 0;
    } else {
      for (size_t i = 0; i < slashes; i++) {
        if (!append_ch(buf, len, cap, L'\\')) return 0;
      }
      slashes = 0;
      if (!append_ch(buf, len, cap, *p)) return 0;
    }
  }
  for (size_t i = 0; i < slashes * 2; i++) {
    if (!append_ch(buf, len, cap, L'\\')) return 0;
  }
  return append_ch(buf, len, cap, L'"');
}

static int join_utf8(wchar_t *out, size_t out_cap, const wchar_t *dir, const char *rel) {
  wchar_t wide[512];
  int n = MultiByteToWideChar(CP_UTF8, 0, rel, -1, wide, (int)(sizeof wide / sizeof wide[0]));
  if (n <= 0) return 0;
  for (wchar_t *p = wide; *p; p++) {
    if (*p == L'/') *p = L'\\';
  }
  size_t dlen = wcslen(dir), rlen = wcslen(wide);
  if (dlen + 1 + rlen + 1 > out_cap) return 0;
  wmemcpy(out, dir, dlen);
  out[dlen] = L'\\';
  wmemcpy(out + dlen + 1, wide, rlen + 1);
  return 1;
}

int WINAPI WinMain(HINSTANCE hInstance, HINSTANCE hPrevInstance, LPSTR lpCmdLine, int nCmdShow) {
  (void)hInstance;
  (void)hPrevInstance;
  (void)lpCmdLine;
  (void)nCmdShow;

  wchar_t self[4096];
  DWORD got = GetModuleFileNameW(NULL, self, (DWORD)(sizeof self / sizeof self[0]));
  if (got == 0 || got >= (DWORD)(sizeof self / sizeof self[0])) return fail_win32("GetModuleFileNameW");

  wchar_t *sep = wcsrchr(self, L'\\');
  if (!sep) sep = wcsrchr(self, L'/');
  if (!sep) return fail_win32("dirname");
  *sep = L'\0';

  wchar_t qode[4096], script[4096];
  if (!join_utf8(qode, sizeof qode / sizeof qode[0], self, QODE)) return fail_win32("join qode");
  if (!join_utf8(script, sizeof script / sizeof script[0], self, SCRIPT)) return fail_win32("join script");

  int argc = 0;
  LPWSTR *argv = CommandLineToArgvW(GetCommandLineW(), &argc);
  if (!argv) return fail_win32("CommandLineToArgvW");

  wchar_t *cmdline = NULL;
  size_t len = 0, cap = 0;
  int ok = append_arg(&cmdline, &len, &cap, qode) && append_arg(&cmdline, &len, &cap, script);
  for (int i = 1; ok && i < argc; i++) ok = append_arg(&cmdline, &len, &cap, argv[i]);
  LocalFree(argv);
  if (!ok) {
    free(cmdline);
    return fail_win32("cmdline");
  }

  STARTUPINFOW si;
  ZeroMemory(&si, sizeof si);
  si.cb = sizeof si;
  HANDLE hIn = GetStdHandle(STD_INPUT_HANDLE);
  HANDLE hOut = GetStdHandle(STD_OUTPUT_HANDLE);
  HANDLE hErr = GetStdHandle(STD_ERROR_HANDLE);
  BOOL inherit = (hOut != NULL && hOut != INVALID_HANDLE_VALUE) ||
                 (hErr != NULL && hErr != INVALID_HANDLE_VALUE);
  if (inherit) {
    si.dwFlags = STARTF_USESTDHANDLES;
    si.hStdInput = hIn;
    si.hStdOutput = hOut;
    si.hStdError = hErr;
  }

  PROCESS_INFORMATION pi;
  ZeroMemory(&pi, sizeof pi);
  BOOL started = CreateProcessW(qode, cmdline, NULL, NULL, inherit, CREATE_NO_WINDOW, NULL, NULL, &si, &pi);
  free(cmdline);
  if (!started) return fail_win32("CreateProcessW");

  WaitForSingleObject(pi.hProcess, INFINITE);
  DWORD code = 127;
  if (!GetExitCodeProcess(pi.hProcess, &code)) {
    CloseHandle(pi.hThread);
    CloseHandle(pi.hProcess);
    return fail_win32("GetExitCodeProcess");
  }
  CloseHandle(pi.hThread);
  CloseHandle(pi.hProcess);
  return (int)code;
}

#else

#include <libgen.h>
#include <limits.h>
#include <stdio.h>
#include <stdlib.h>
#include <unistd.h>
#ifdef __APPLE__
#include <mach-o/dyld.h>
#endif

int main(int argc, char **argv) {
  char self[PATH_MAX];
#ifdef __APPLE__
  char path[PATH_MAX];
  uint32_t size = sizeof path;
  if (_NSGetExecutablePath(path, &size) != 0 || !realpath(path, self)) return 127;
#else
  if (!realpath("/proc/self/exe", self)) return 127;
#endif
  const char *dir = dirname(self);

  char qode[PATH_MAX], script[PATH_MAX];
  int nq = snprintf(qode, sizeof qode, "%s/%s", dir, QODE);
  int ns = snprintf(script, sizeof script, "%s/%s", dir, SCRIPT);
  if (nq < 0 || (size_t)nq >= sizeof qode || ns < 0 || (size_t)ns >= sizeof script) {
    fprintf(stderr, "launcher: path exceeds PATH_MAX\n");
    return 127;
  }

  char **args = calloc((size_t)argc + 2, sizeof *args);
  if (!args) return 127;
  args[0] = qode;
  args[1] = script;
  for (int i = 1; i < argc; i++) args[i + 1] = argv[i];

  execv(qode, args);
  perror(qode);
  return 127;
}

#endif
