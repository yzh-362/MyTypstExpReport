// Typst renderer using @myriaddreamin/typst.ts
// This is a best-effort local compilation that falls back to backend if it fails

export async function compileTypstToSvg(
  source: string, 
  config: { 
    name: string; 
    studentId: string; 
    college: string; 
    major: string;
    title: string;
  }
): Promise<string[]> {
  try {
    // Dynamic import to avoid issues
    const typstModule = await import('@myriaddreamin/typst.ts');
    const $typst = typstModule.$typst;
    
    if (!$typst) {
      throw new Error('Typst module not properly loaded');
    }
    
    // Initialize if needed
    if (typeof $typst.init === 'function') {
      await $typst.init();
    }
    
    // Create the full document with config
    const fullSource = `
#let my-info = (
  name: "${config.name}",
  student-id: "${config.studentId}",
  college: "${config.college}",
  major: "${config.major}",
)

${source}
`;
    
    // Try to compile to SVG
    let result: any;
    
    if (typeof $typst.svg === 'function') {
      result = await $typst.svg({ mainContent: fullSource });
    } else if (typeof $typst.compile === 'function') {
      result = await $typst.compile({ mainContent: fullSource, format: 'svg' });
    } else {
      throw new Error('No compilation method available');
    }
    
    // Handle different return formats
    if (Array.isArray(result)) {
      return result.map((item: any) => typeof item === 'string' ? item : item.content || String(item));
    }
    
    if (typeof result === 'string') {
      return [result];
    }
    
    if (result && result.pages && Array.isArray(result.pages)) {
      return result.pages.map((page: any) => page.content || String(page));
    }
    
    throw new Error('Unexpected compilation result format');
    
  } catch (error) {
    console.error('Local Typst compilation failed:', error);
    throw error;
  }
}

// Test if Typst is available and working
export async function testTypst(): Promise<boolean> {
  try {
    const typstModule = await import('@myriaddreamin/typst.ts');
    const $typst = typstModule.$typst;
    
    if (!$typst) {
      return false;
    }
    
    if (typeof $typst.init === 'function') {
      await $typst.init();
    }
    
    // Try a simple compilation
    let result: any;
    if (typeof $typst.svg === 'function') {
      result = await $typst.svg({ mainContent: 'Hello World' });
    } else if (typeof $typst.compile === 'function') {
      result = await $typst.compile({ mainContent: 'Hello World', format: 'svg' });
    }
    
    return !!result;
  } catch (error) {
    console.error('Typst test failed:', error);
    return false;
  }
}
