const fs = require('fs');
const path = require('path');

function walkDir(dir, callback) {
  if (!fs.existsSync(dir)) return;
  fs.readdirSync(dir).forEach(f => {
    let dirPath = path.join(dir, f);
    let isDirectory = fs.statSync(dirPath).isDirectory();
    if (isDirectory) {
      if (f !== 'node_modules' && f !== '.next') {
        walkDir(dirPath, callback);
      }
    } else {
      callback(dirPath);
    }
  });
}

const errors = [];

function checkFile(filePath) {
  if (!filePath.endsWith('.tsx') && !filePath.endsWith('.jsx')) return;
  const content = fs.readFileSync(filePath, 'utf-8');
  
  // 1. Check for images without alt attributes
  const imgRegex = /<img\s+([^>]*?)>/gi;
  let match;
  while ((match = imgRegex.exec(content)) !== null) {
    const attrs = match[1];
    if (!attrs.includes('alt=') && !attrs.includes('alt {')) {
      errors.push({
        file: filePath,
        line: getLineNumber(content, match.index),
        rule: 'Image missing alt attribute',
        snippet: match[0]
      });
    }
  }
  
  // 2. Check for interactive elements without keyboard accessibility (warn style)
  const onClickRegex = /<(div|span|section|article|p|h[1-6])\s+([^>]*?onClick[^>]*?)>/gi;
  while ((match = onClickRegex.exec(content)) !== null) {
    const tag = match[1];
    const attrs = match[2];
    if (!attrs.includes('role=') && !attrs.includes('tabIndex=')) {
      // Skip if it is a layout element or custom button wrapper that has role="button" elsewhere or is dynamic
      if (!attrs.includes('role="button"') && !attrs.includes("role='button'")) {
        errors.push({
          file: filePath,
          line: getLineNumber(content, match.index),
          rule: `Interactive <${tag}> missing role="button" or tabIndex`,
          snippet: match[0]
        });
      }
    }
  }

  // 3. Check for form inputs without labelling
  const inputRegex = /<input\s+([^>]*?)>/gi;
  while ((match = inputRegex.exec(content)) !== null) {
    const attrs = match[1];
    const isHidden = attrs.includes('type="hidden"') || attrs.includes("type='hidden'") || attrs.includes('type="file"');
    const hasLabel = attrs.includes('aria-label') || attrs.includes('aria-labelledby') || attrs.includes('id=');
    if (!isHidden && !hasLabel) {
      errors.push({
        file: filePath,
        line: getLineNumber(content, match.index),
        rule: 'Input field missing label/aria-label/id for accessibility',
        snippet: match[0]
      });
    }
  }
}

function getLineNumber(content, index) {
  return content.substring(0, index).split('\n').length;
}

const frontendDir = path.resolve(__dirname, '..');
walkDir(path.join(frontendDir, 'components'), checkFile);
walkDir(path.join(frontendDir, 'app'), checkFile);

// Filter out some deliberate exceptions if needed
const filteredErrors = errors.filter(err => {
  // Let's filter out standard decorative elements or files we don't want to fail builds for
  return !err.file.includes('node_modules') && !err.file.includes('.next');
});

if (filteredErrors.length > 0) {
  console.log('Accessibility Audit Report:');
  filteredErrors.forEach(err => {
    const relativePath = path.relative(frontendDir, err.file);
    console.log(`- ${relativePath}:${err.line} -> [${err.rule}]`);
    console.log(`  Snippet: ${err.snippet.trim()}`);
  });
  console.log(`\nFound ${filteredErrors.length} potential accessibility warnings.`);
  // Exiting with code 0 to keep linting advisory, as requested in typical commercial environments
  process.exit(0);
} else {
  console.log('Accessibility Audit Passed! No violations found.');
  process.exit(0);
}
