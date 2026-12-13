# Packages Effect Universe with Qt's deployment tooling and CPack: a macOS app
# in a disk image, a Windows NSIS installer, or a Linux AppImage.
#
#   cmake -S packaging -B build/cmake
#   cmake --build build/cmake --config Release
#   cpack -C Release --config build/cmake/CPackConfig.cmake -B build
#
# Run it from the app's folder after `npm install`: Qt and qode come from
# NodeGui's install in node_modules.
cmake_minimum_required(VERSION 3.25)
if(NOT APPLE AND NOT WIN32 AND CMAKE_VERSION VERSION_LESS 4.2)
  message(FATAL_ERROR "CPack's AppImage generator needs CMake 4.2 or later")
endif()

set(APP_NAME "EffectUniverse" CACHE STRING "The app's name")
set(APP_ID "dev.jpowers.effect-universe" CACHE STRING "The app's reverse-DNS identifier")
set(APP_VERSION "0.1.0" CACHE STRING "The app's version")
set(APP_ENTRY "main.ts" CACHE STRING "The app's entry file, in APP_DIR")
set(APP_DIR "${CMAKE_SOURCE_DIR}/.." CACHE PATH "The app's folder, with its node_modules")
# NodeGui's qode needs macOS 13.5.
set(CMAKE_OSX_DEPLOYMENT_TARGET "13.5" CACHE STRING "The oldest macOS the app runs on")

project("${APP_NAME}" VERSION "${APP_VERSION}" LANGUAGES C CXX)

if(WIN32)
  # Install executables and Qt DLLs together at the app root on Windows.
  set(CMAKE_INSTALL_BINDIR ".")
  set(CMAKE_INSTALL_SYSTEM_RUNTIME_DESTINATION ".")
  include(InstallRequiredSystemLibraries)
endif()

# Qt and qode, from NodeGui's install.
find_program(NODE node REQUIRED)
function(node_eval out code)
  execute_process(COMMAND "${NODE}" -p "${code}" WORKING_DIRECTORY "${APP_DIR}"
    OUTPUT_VARIABLE value OUTPUT_STRIP_TRAILING_WHITESPACE COMMAND_ERROR_IS_FATAL ANY)
  file(TO_CMAKE_PATH "${value}" value)
  set("${out}" "${value}" PARENT_SCOPE)
endfunction()
node_eval(QT_HOME [[require("@nodegui/nodegui/config/qtConfig.js").qtHome]])
node_eval(QODE [[require(require.resolve("@nodegui/qode", { paths: [require.resolve("@nodegui/nodegui")] })).qodePath]])
list(APPEND CMAKE_PREFIX_PATH "${QT_HOME}")
find_package(Qt6 REQUIRED COMPONENTS Core)
qt_standard_project_setup()

string(TOLOWER "${APP_NAME}" SLUG)
string(REPLACE " " "-" SLUG "${SLUG}")

# The app, bundled into one ES module with NodeGui's add-on next to it.
set(BUNDLE "${CMAKE_BINARY_DIR}/bundle")
add_custom_target(bundle ALL
  COMMAND "${NODE}" "${CMAKE_SOURCE_DIR}/bundle.ts" "${APP_ENTRY}" "${BUNDLE}"
  WORKING_DIRECTORY "${APP_DIR}"
  VERBATIM)

# The executable runs qode with the bundle; see launcher.c.
qt_add_executable(app WIN32 MACOSX_BUNDLE launcher.c)
add_dependencies(app bundle)

if(APPLE)
  set(CONTENTS "${APP_NAME}.app/Contents")
  set(APP_FILES "${CONTENTS}/Resources/app")

  # The icon, rendered from the SVG.
  set(ICONSET "${CMAKE_BINARY_DIR}/${SLUG}.iconset")
  set(ICNS "${CMAKE_BINARY_DIR}/${SLUG}.icns")
  set(icon_commands "")
  foreach(size 16 32 128 256 512)
    math(EXPR double "${size} * 2")
    list(APPEND icon_commands
      COMMAND sips -s format png -z ${size} ${size} "${CMAKE_SOURCE_DIR}/icon.svg" --out "${ICONSET}/icon_${size}x${size}.png"
      COMMAND sips -s format png -z ${double} ${double} "${CMAKE_SOURCE_DIR}/icon.svg" --out "${ICONSET}/icon_${size}x${size}@2x.png")
  endforeach()
  add_custom_command(OUTPUT "${ICNS}"
    COMMAND "${CMAKE_COMMAND}" -E make_directory "${ICONSET}"
    ${icon_commands}
    COMMAND iconutil -c icns "${ICONSET}" -o "${ICNS}"
    DEPENDS "${CMAKE_SOURCE_DIR}/icon.svg"
    VERBATIM)
  target_sources(app PRIVATE "${ICNS}")
  set_source_files_properties("${ICNS}" PROPERTIES MACOSX_PACKAGE_LOCATION Resources)

  set_target_properties(app PROPERTIES
    OUTPUT_NAME "${APP_NAME}"
    MACOSX_BUNDLE_BUNDLE_NAME "${APP_NAME}"
    MACOSX_BUNDLE_GUI_IDENTIFIER "${APP_ID}"
    MACOSX_BUNDLE_BUNDLE_VERSION "${APP_VERSION}"
    MACOSX_BUNDLE_SHORT_VERSION_STRING "${APP_VERSION}"
    MACOSX_BUNDLE_ICON_FILE "${SLUG}.icns")
  target_compile_definitions(app PRIVATE QODE="qode" SCRIPT="../Resources/app/main.mjs")

  install(TARGETS app BUNDLE DESTINATION .)
  install(PROGRAMS "${QODE}" DESTINATION "${CONTENTS}/MacOS")
  set(DEPLOY_EXECUTABLE "${APP_NAME}.app")
elseif(WIN32)
  # Keep main.mjs and nodegui_core.node beside the Qt DLLs: Node's dlopen uses
  # LOAD_WITH_ALTERED_SEARCH_PATH, which searches the add-on's own directory.
  set(APP_FILES ".")
  set_target_properties(app PROPERTIES OUTPUT_NAME "${APP_NAME}")
  target_compile_definitions(app PRIVATE QODE="qode.exe" SCRIPT="main.mjs")
  target_link_libraries(app PRIVATE shell32)

  install(TARGETS app RUNTIME DESTINATION ".")
  install(PROGRAMS "${QODE}" DESTINATION ".")
  set(DEPLOY_EXECUTABLE "${APP_NAME}.exe")
else()
  find_program(PATCHELF patchelf REQUIRED)
  set(APP_FILES "${CMAKE_INSTALL_LIBDIR}/${SLUG}")

  set_target_properties(app PROPERTIES OUTPUT_NAME "${SLUG}")
  target_compile_definitions(app PRIVATE QODE="qode" SCRIPT="../${APP_FILES}/main.mjs")

  install(TARGETS app RUNTIME DESTINATION "${CMAKE_INSTALL_BINDIR}")
  install(PROGRAMS "${QODE}" DESTINATION "${CMAKE_INSTALL_BINDIR}")
  file(CONFIGURE OUTPUT "${SLUG}.desktop" @ONLY CONTENT "[Desktop Entry]
Type=Application
Name=@APP_NAME@
Exec=@SLUG@
Icon=@SLUG@
Categories=Development;
")
  install(FILES "${CMAKE_BINARY_DIR}/${SLUG}.desktop" DESTINATION "${CMAKE_INSTALL_DATADIR}/applications")
  install(FILES icon.svg DESTINATION "${CMAKE_INSTALL_DATADIR}/icons/hicolor/scalable/apps" RENAME "${SLUG}.svg")
  set(DEPLOY_EXECUTABLE "${CMAKE_INSTALL_BINDIR}/${SLUG}")
endif()

install(FILES
  "${BUNDLE}/main.mjs"
  "${BUNDLE}/nodegui_core.node"
  "${APP_DIR}/icon.png"
  "${APP_DIR}/chevron-down.png"
  DESTINATION "${APP_FILES}")

# qode ships with symbols, a quarter of its size.
if(APPLE)
  set(QODE_INSTALLED "${CONTENTS}/MacOS/qode")
  set(STRIP_FLAGS -x)
elseif(NOT WIN32)
  set(QODE_INSTALLED "${CMAKE_INSTALL_BINDIR}/qode")
  set(STRIP_FLAGS "")
endif()
if(NOT WIN32)
  install(CODE "execute_process(COMMAND strip ${STRIP_FLAGS} \"\$ENV{DESTDIR}\${CMAKE_INSTALL_PREFIX}/${QODE_INSTALLED}\" COMMAND_ERROR_IS_FATAL ANY)")
endif()

# Qt's libraries and plugins, with Qt's deploy tool; see deploy.cmake.in.
configure_file(deploy.cmake.in deploy-app.cmake @ONLY)
qt_generate_deploy_script(TARGET app OUTPUT_SCRIPT deploy
  CONTENT "include([[${CMAKE_BINARY_DIR}/deploy-app.cmake]])")
install(SCRIPT "${deploy}")

if(APPLE)
  set(CPACK_GENERATOR DragNDrop)
elseif(WIN32)
  set(CPACK_GENERATOR NSIS)
  set(CPACK_PACKAGE_INSTALL_DIRECTORY "${APP_NAME}")
  set(CPACK_NSIS_DISPLAY_NAME "${APP_NAME}")
  set(CPACK_NSIS_ENABLE_UNINSTALL_BEFORE_INSTALL ON)
  set(CPACK_PACKAGE_EXECUTABLES "${APP_NAME}" "${APP_NAME}")
else()
  set(CPACK_GENERATOR AppImage)
  set(CPACK_PACKAGE_ICON "${SLUG}.svg")
  set(CPACK_APPIMAGE_NO_APPSTREAM ON)
endif()

set(CPACK_PACKAGE_NAME "${APP_NAME}")
set(CPACK_PACKAGE_FILE_NAME "${APP_NAME}-${APP_VERSION}-${CMAKE_SYSTEM_NAME}-${CMAKE_SYSTEM_PROCESSOR}")
include(CPack)
