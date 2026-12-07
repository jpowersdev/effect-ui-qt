import starlight from "@astrojs/starlight"
import { defineConfig } from "astro/config"

export default defineConfig({
  site: "https://jpowersdev.github.io",
  base: "/effect-ui-qt",
  integrations: [
    starlight({
      title: "effect-ui-qt",
      description: "A desktop host for Effect UI: Linux, macOS and Windows apps, rendered with Qt 6 through NodeGui.",
      logo: { src: "../assets/icon.svg" },
      customCss: ["./src/styles/theme.css"],
      social: [{ icon: "github", label: "GitHub", href: "https://github.com/jpowersdev/effect-ui-qt" }],
      editLink: { baseUrl: "https://github.com/jpowersdev/effect-ui-qt/edit/main/site/" },
      sidebar: [
        { label: "Start here", items: ["getting-started", "examples"] },
        { label: "Guides", items: [{ autogenerate: { directory: "guides" } }] },
        { label: "API reference", items: [{ autogenerate: { directory: "api" } }] },
        { label: "Development", collapsed: true, items: [{ autogenerate: { directory: "development" } }] }
      ]
    })
  ],
  vite: {
    // Images and the logo come from the repository's docs/ and assets/.
    server: { fs: { allow: [".."] } }
  }
})
