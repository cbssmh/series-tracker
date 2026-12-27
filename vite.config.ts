import react from '@vitejs/plugin-react'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { defineConfig, type Plugin } from 'vite'
import { viteSingleFile } from 'vite-plugin-singlefile'

/** The cat is in the page itself, so it is there before any of the app's code has run. */
function bootCat(): Plugin {
  const picture = (name: string) => `data:image/webp;base64,${readFileSync(`src/assets/${name}`).toString('base64')}`
  return {
    name: 'boot-cat',
    transformIndexHtml: (html) =>
      html.replace(
        '<div id="root"></div>',
        `<div id="root"><div class="splash boot" aria-hidden="true"><div class="cat"><img src="${picture('cat.webp')}" alt="" /></div><div class="dots"><i></i><i></i><i></i></div></div></div>`,
      ),
  }
}

/** Writes /sw.js with the list of everything this build is made of. */
function offline(): Plugin {
  return {
    name: 'offline',
    enforce: 'post',
    generateBundle(_, bundle) {
      const built = Object.keys(bundle).filter((f) => f !== 'index.html').map((f) => `/${f}`)
      const files = ['/', '/manifest.webmanifest', '/apple-touch-icon.png', '/icon-512.png', ...built.sort()]
      const page = bundle['index.html']
      const version = createHash('sha256')
        .update(JSON.stringify(files) + (page && 'source' in page ? page.source : ''))
        .digest('hex')
        .slice(0, 10)
      const source = readFileSync('offline/sw.js', 'utf8')
        .replace('__VERSION__', version)
        .replace('__FILES__', JSON.stringify(files))
      this.emitFile({ type: 'asset', fileName: 'sw.js', source })
    },
  }
}

// `--mode preview` builds one self-contained HTML file for trying the UI.
export default defineConfig(({ mode }) => ({
  plugins: [react(), bootCat(), ...(mode === 'preview' ? [viteSingleFile()] : [offline()])],
  // Libraries change far less often than the app, so an update only downloads the app's part again.
  build:
    mode === 'preview'
      ? {}
      : { rolldownOptions: { output: { codeSplitting: { groups: [{ name: 'vendor', test: /node_modules/ }] } } } },
}))
