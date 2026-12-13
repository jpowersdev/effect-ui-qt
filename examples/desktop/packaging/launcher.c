// The app's executable. It replaces itself with qode, running the bundled app
// and passing its arguments on. QODE and SCRIPT are paths relative to this
// executable's folder, set by CMakeLists.txt.
#include <libgen.h>
#include <limits.h>
#include <stdio.h>
#include <stdlib.h>
#include <unistd.h>
#ifdef __APPLE__
#include <mach-o/dyld.h>
#endif

int main(int argc, char **argv) {
  char path[PATH_MAX], self[PATH_MAX];
#ifdef __APPLE__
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
