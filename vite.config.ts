import { resolve } from 'node:path';
import { defineConfig } from 'vite';
import { viteStaticCopy } from 'vite-plugin-static-copy';

export default defineConfig({
  build: {
    outDir: 'dist',
    rollupOptions: {
      input: {
        background: resolve(__dirname, 'src/background.ts'),
        content: resolve(__dirname, 'src/content.ts'),
        options: resolve(__dirname, 'src/options.ts'),
      },
      output: {
        entryFileNames: '[name].js',
        assetFileNames: '[name].[ext]',
        // Chrome 拡張では各スクリプトが独立して動作するため、
        // チャンクを分割せず、各ファイルに全てのコードをバンドル
        inlineDynamicImports: false,
        manualChunks: undefined,
      },
    },
    emptyOutDir: true,
    // ソースマップを有効化（開発時のデバッグ用）
    sourcemap: process.env.NODE_ENV !== 'production',
    // 最小化設定
    minify: process.env.NODE_ENV === 'production' ? 'esbuild' : false,
  },
  plugins: [
    viteStaticCopy({
      targets: [
        { src: 'src/manifest.json', dest: '.' },
        { src: 'src/options.html', dest: '.' },
      ],
    }),
  ],
});
