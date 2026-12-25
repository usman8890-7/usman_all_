import fs from 'fs';
import path from 'path';

export default function RootPage() {
  let bodyContent = '';
  try {
    const filePath = path.join(process.cwd(), 'public', 'index.html');
    const html = fs.readFileSync(filePath, 'utf8');
    const bodyMatch = html.match(/<body[^>]*>([\s\S]*)<\/body>/i);
    bodyContent = bodyMatch ? bodyMatch[1] : html;
  } catch (e) {
    bodyContent = '<div>Error loading landing page</div>';
  }

  return (
    <>
      <link rel="preload" href="/assets/css/style.css" as="style" />
      <link rel="stylesheet" href="/assets/css/style.css" />
      <script src="/assets/js/theme.js" defer />
      <div dangerouslySetInnerHTML={{ __html: bodyContent }} />
    </>
  );
}
