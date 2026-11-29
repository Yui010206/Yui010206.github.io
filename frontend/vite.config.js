import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
export default defineConfig({
    plugins: [react()],
    build: {
        rollupOptions: {
            input: {
                main: 'index.html',
                blog: 'blog/index.html',
                blogZh: 'blog/zh/index.html',
                blogCode: 'blog/use-code-for-visual-reasoning/index.html',
                blogCodeZh: 'blog/use-code-for-visual-reasoning/zh/index.html',
            },
        },
    },
});
