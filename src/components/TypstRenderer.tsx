import React, { useEffect, useRef, useState } from 'react';

// Global instances
let typstCompiler: any = null;
let typstRenderer: any = null;
let initLoading: Promise<boolean> | null = null;

// Load script from CDN
const loadScript = (src: string): Promise<void> => {
  return new Promise((resolve, reject) => {
    // Check if already loaded
    if (document.querySelector(`script[src="${src}"]`)) {
      resolve();
      return;
    }

    const script = document.createElement('script');
    script.type = 'module';
    script.src = src;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error(`Failed to load ${src}`));
    document.head.appendChild(script);
  });
};

// Initialize typst compiler and renderer
const initTypst = async (): Promise<boolean> => {
  if (typstCompiler && typstRenderer) return true;
  if (initLoading) return initLoading;

  initLoading = new Promise(async (resolve) => {
    try {
      // Load the all-in-one bundle
      await loadScript('https://cdn.jsdelivr.net/npm/@myriaddreamin/typst.ts@0.6.1-rc5/dist/esm/contrib/all-in-one-lite.bundle.js');

      // Wait for $typst to be available
      const win = window as any;
      let attempts = 0;
      const maxAttempts = 100;

      while (!win.$typst && attempts < maxAttempts) {
        await new Promise(r => setTimeout(r, 100));
        attempts++;
      }

      if (!win.$typst) {
        console.error('Timeout waiting for $typst');
        resolve(false);
        return;
      }

      console.log('$typst available:', win.$typst);
      console.log('$typst keys:', Object.keys(win.$typst));

      // Try different export patterns
      let createTypstCompiler = win.$typst.createTypstCompiler;
      let createTypstRenderer = win.$typst.createTypstRenderer;

      // If not found directly, try to find in module
      if (!createTypstCompiler && win.$typst.default) {
        createTypstCompiler = win.$typst.default.createTypstCompiler;
        createTypstRenderer = win.$typst.default.createTypstRenderer;
      }

      if (!createTypstCompiler || !createTypstRenderer) {
        console.error('Failed to load typst.ts exports. Available:', Object.keys(win.$typst));
        resolve(false);
        return;
      }

      // Create compiler and renderer instances
      typstCompiler = createTypstCompiler();
      typstRenderer = createTypstRenderer();

      // Initialize compiler with WASM module and package fetcher
      await typstCompiler.init({
        getModule: () =>
          'https://cdn.jsdelivr.net/npm/@myriaddreamin/typst-ts-web-compiler@0.6.1-rc5/pkg/typst_ts_web_compiler_bg.wasm',
        // Configure package fetching
        fetchPackage: async (path: string) => {
          console.log('Fetching package:', path);

          // Map @preview packages to our backend
          if (path.startsWith('@preview/')) {
            const parts = path.slice(9).split('/');
            const name = parts[0];
            const version = parts[1] || 'latest';
            const filePath = parts.slice(2).join('/') || 'lib.typ';

            const url = `/api/packages/preview/${name}/${version}/${filePath}`;
            const response = await fetch(url);
            if (!response.ok) {
              throw new Error(`Failed to fetch package: ${path} from ${url}`);
            }
            return await response.text();
          }

          // Map @local packages to our backend
          if (path.startsWith('@local/')) {
            const parts = path.slice(7).split('/');
            const name = parts[0];
            const version = parts[1] || 'latest';
            const filePath = parts.slice(2).join('/') || 'lib.typ';

            const url = `/api/packages/local/${name}/${version}/${filePath}`;
            const response = await fetch(url);
            if (!response.ok) {
              throw new Error(`Failed to fetch package: ${path} from ${url}`);
            }
            return await response.text();
          }

          // For other paths, try to fetch directly
          const response = await fetch(path);
          if (!response.ok) {
            throw new Error(`Failed to fetch: ${path}`);
          }
          return await response.text();
        }
      });

      // Initialize renderer with WASM module
      await typstRenderer.init({
        getModule: () =>
          'https://cdn.jsdelivr.net/npm/@myriaddreamin/typst-ts-renderer@0.6.1-rc5/pkg/typst_ts_renderer_bg.wasm',
      });

      console.log('Typst compiler and renderer initialized successfully');
      resolve(true);
    } catch (error) {
      console.error('Error initializing typst:', error);
      resolve(false);
    }
  });

  return initLoading;
};

interface TypstRendererProps {
  source: string;
  className?: string;
  onError?: (error: string) => void;
  onSuccess?: () => void;
}

export default function TypstRenderer({ source, className = '', onError, onSuccess }: TypstRendererProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isReady, setIsReady] = useState(false);
  const [debugInfo, setDebugInfo] = useState<string>('');

  // Initialize typst
  useEffect(() => {
    let mounted = true;

    const init = async () => {
      try {
        setDebugInfo('Loading typst.ts...');
        const success = await initTypst();
        if (!mounted) return;

        if (success) {
          setIsReady(true);
          setIsLoading(false);
          setDebugInfo('Typst loaded successfully');
        } else {
          setError('Failed to initialize Typst renderer');
          setIsLoading(false);
          setDebugInfo('Failed to load typst.ts exports');
          onError?.('Failed to initialize Typst renderer');
        }
      } catch (err: any) {
        if (!mounted) return;
        setError(err.message || 'Initialization failed');
        setIsLoading(false);
        setDebugInfo(`Error: ${err.message}`);
        onError?.(err.message || 'Initialization failed');
      }
    };

    init();

    return () => {
      mounted = false;
    };
  }, [onError]);

  // Render when source changes
  useEffect(() => {
    if (!isReady || !containerRef.current) return;

    const render = async () => {
      try {
        setError(null);

        // Compile the source
        const vector = typstCompiler.compile({ mainContent: source });

        if (!vector) {
          throw new Error('Compilation failed: no output');
        }

        // Render to SVG using a session
        const svg = await typstRenderer.runWithSession(async (session: any) => {
          await typstRenderer.manipulateData({
            renderSession: session,
            action: 'reset',
            data: vector,
          });

          const result = await typstRenderer.renderSvg({
            renderSession: session,
          });

          return result;
        });

        if (containerRef.current && svg) {
          containerRef.current.innerHTML = svg;

          // Adjust SVG size to fit container
          const svgElem = containerRef.current.firstElementChild as SVGElement;
          if (svgElem) {
            svgElem.style.maxWidth = '100%';
            svgElem.style.height = 'auto';
          }
        }

        onSuccess?.();
      } catch (err: any) {
        console.error('Typst render error:', err);
        const errorMessage = err.message || 'Render failed';
        setError(errorMessage);
        onError?.(errorMessage);

        if (containerRef.current) {
          containerRef.current.innerHTML = `
            <div style="padding: 40px; text-align: center; color: #666;">
              <p style="font-size: 16px; margin-bottom: 16px;">预览渲染失败</p>
              <p style="font-size: 12px; color: #999; margin-bottom: 20px; white-space: pre-wrap; font-family: monospace; text-align: left; max-width: 600px; margin: 0 auto 20px; padding: 10px; background: #f5f5f5; border-radius: 4px; overflow: auto;">
                ${errorMessage.replace(/</g, '&lt;').replace(/>/g, '&gt;')}
              </p>
              <p style="font-size: 11px; color: #aaa;">
                提示：前端渲染需要下载 cetz 等包，请确保后端已配置包服务
              </p>
            </div>
          `;
        }
      }
    };

    // Debounce rendering
    const timer = setTimeout(render, 500);
    return () => clearTimeout(timer);
  }, [source, isReady, onError, onSuccess]);

  if (isLoading) {
    return (
      <div className={`flex items-center justify-center p-8 ${className}`} style={{ background: 'white', minHeight: '300px' }}>
        <div className="flex flex-col items-center space-y-3">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
          <span className="text-sm text-gray-500">Loading Typst renderer...</span>
          <span className="text-xs text-gray-400">{debugInfo}</span>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className={`typst-preview ${className}`}
      style={{
        overflow: 'auto',
        background: 'white',
        padding: '20px',
        minHeight: '300px',
        height: '100%',
      }}
    />
  );
}
