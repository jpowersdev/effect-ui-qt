import starlight from "@astrojs/starlight"
import { defineConfig } from "astro/config"

export default defineConfig({
  site: "https://jpowersdev.github.io",
  base: "/effect-ui-qt",
  integrations: [
    starlight({
      title: "effect-ui-qt",
      description: "A desktop host for Effect UI: Linux, macOS and Windows apps, rendered with Qt 6 through NodeGui.",
      favicon: "/favicon.svg",
      logo: { src: "../assets/icon.svg" },
      head: [
        {
          tag: "meta",
          attrs: {
            property: "og:image",
            content: "https://jpowersdev.github.io/effect-ui-qt/social-preview.png"
          }
        },
        {
          tag: "meta",
          attrs: {
            property: "og:image:alt",
            content: "effect-ui-qt — Qt 6 desktop host for Effect UI on Linux, macOS and Windows"
          }
        },
        {
          tag: "meta",
          attrs: {
            name: "twitter:card",
            content: "summary_large_image"
          }
        },
        {
          tag: "meta",
          attrs: {
            name: "twitter:image",
            content: "https://jpowersdev.github.io/effect-ui-qt/social-preview.png"
          }
        }
      ],
      customCss: ["./src/styles/theme.css"],
      components: { Footer: "./src/components/Footer.astro" },
      social: [{ icon: "github", label: "GitHub", href: "https://github.com/jpowersdev/effect-ui-qt" }],
      editLink: { baseUrl: "https://github.com/jpowersdev/effect-ui-qt/edit/main/site/" },
      sidebar: [
        { label: "Guides", items: ["getting-started", { autogenerate: { directory: "guides" } }] },
        { label: "API reference", items: [{ autogenerate: { directory: "api" } }] }
      ]
    })
  ],
  vite: {
    // Images and the logo come from the repository's docs/ and assets/.
    server: { fs: { allow: [".."] } }
  }
})
