import { defineConfig } from 'vite'

export default defineConfig({
  base: process.env.APP_BASE || '/',
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [{ name: 'three-core', test: /three\.core\.js$/ }]
        }
      }
    }
  }
})
