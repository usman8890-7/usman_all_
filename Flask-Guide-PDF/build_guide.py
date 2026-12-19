#!/usr/bin/env python3
"""
Master Builder for Flask Complete Guide PDF
Assembles diagrams, content, styles, performs Pygments syntax highlighting,
and invokes headless Chrome to render the final presentation-quality PDF.
"""

import os
import sys
import subprocess
import pygments
from pygments.lexers import PythonLexer, BashLexer, TextLexer
from pygments.formatters import HtmlFormatter

import diagrams
import content

def highlight_code(code_str: str, lang: str = "python") -> str:
    """Highlights code using Pygments with nowrap formatting."""
    if lang == "python":
        lexer = PythonLexer()
    elif lang == "bash":
        lexer = BashLexer()
    else:
        lexer = TextLexer()
    
    formatter = HtmlFormatter(nowrap=True)
    return pygments.highlight(code_str.strip(), lexer, formatter)

def build_cover_html() -> str:
    """Renders high-impact presentation cover page."""
    return '''
<div class="cover-page">
  <div class="cover-header">
    <div class="cover-badge-top">
      <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
        <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5"/>
      </svg>
      Comprehensive Developer Edition
    </div>
    <div class="cover-version-tag">FLASK 3.x • PYTHON 3.10+</div>
  </div>

  <div class="cover-hero">
    <!-- Stylized Flask Vector Logo -->
    <svg class="cover-flask-logo" viewBox="0 0 128 128" fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect width="128" height="128" rx="28" fill="url(#logoGrad)"/>
      <path d="M52 28H76V44L94 88C98 98 90 108 80 108H48C38 108 30 98 34 88L52 44V28Z" stroke="#ffffff" stroke-width="6" stroke-linejoin="round"/>
      <path d="M48 28H80" stroke="#ffffff" stroke-width="6" stroke-linecap="round"/>
      <path d="M40 76C48 72 80 72 88 76L82 92C80 96 74 100 68 100H60C54 100 48 96 46 92L40 76Z" fill="#38bdf8" opacity="0.85"/>
      <circle cx="56" cy="84" r="4" fill="#ffffff"/>
      <circle cx="68" cy="88" r="3" fill="#ffffff" opacity="0.8"/>
      <defs>
        <linearGradient id="logoGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#0284c7"/>
          <stop offset="50%" stop-color="#4f46e5"/>
          <stop offset="100%" stop-color="#059669"/>
        </linearGradient>
      </defs>
    </svg>

    <h1 class="cover-title">THE ULTIMATE <span>FLASK GUIDE</span></h1>
    <p class="cover-subtitle">
      Complete Architecture, Syntax Blueprints, Production Engineering Patterns &amp; Architectural Flowcharts.
      Everything from WSGI fundamentals to modern SQLAlchemy 2.0, Blueprints, and Cloud Deployment.
    </p>

    <div class="cover-meta-grid">
      <div class="cover-meta-card">
        <div class="cover-meta-label">Framework Target</div>
        <div class="cover-meta-value">Flask 3.0 &amp; 3.1</div>
      </div>
      <div class="cover-meta-card">
        <div class="cover-meta-label">Python Runtime</div>
        <div class="cover-meta-value">Python 3.10 – 3.13</div>
      </div>
      <div class="cover-meta-card">
        <div class="cover-meta-label">Architecture</div>
        <div class="cover-meta-value">WSGI &amp; Async I/O</div>
      </div>
      <div class="cover-meta-card">
        <div class="cover-meta-label">Curated Scope</div>
        <div class="cover-meta-value">24 Core Modules</div>
      </div>
    </div>

    <div class="cover-roadmap">
      <div class="cover-roadmap-title">What's Covered In This Guide</div>
      <div class="cover-roadmap-pills">
        <span class="roadmap-pill">WSGI &amp; ASGI Architecture</span>
        <span class="roadmap-pill">Dual Context Stack</span>
        <span class="roadmap-pill">Routing &amp; Converters</span>
        <span class="roadmap-pill">Request &amp; Response API</span>
        <span class="roadmap-pill">Jinja2 Engine</span>
        <span class="roadmap-pill">Modular Blueprints</span>
        <span class="roadmap-pill">Application Factory</span>
        <span class="roadmap-pill">Lifecycle Hooks</span>
        <span class="roadmap-pill">SQLAlchemy 2.0 ORM</span>
        <span class="roadmap-pill">Flask-Migrate</span>
        <span class="roadmap-pill">WTForms &amp; CSRF</span>
        <span class="roadmap-pill">Flask-Login</span>
        <span class="roadmap-pill">JWT REST APIs</span>
        <span class="roadmap-pill">Blinker Signals</span>
        <span class="roadmap-pill">Async Views &amp; Celery</span>
        <span class="roadmap-pill">Pytest Test Suites</span>
        <span class="roadmap-pill">Production Security</span>
        <span class="roadmap-pill">Gunicorn &amp; Nginx</span>
        <span class="roadmap-pill">Docker Deployment</span>
        <span class="roadmap-pill">Click CLI</span>
      </div>
    </div>
  </div>

  <div class="cover-footer">
    <div>Flask Architecture &amp; Developer Reference Handbook</div>
    <div>Publication Release • Production Ready</div>
  </div>
</div>
'''

def build_topic_html(topic: dict) -> str:
    """Renders a single structured topic card."""
    # Build concept bullets
    concept_items = "".join([f"<li>{c}</li>" for c in topic["concepts"]])
    
    # Build syntax table
    syntax_rows = "".join([
        f"<tr><td><code>{row[0]}</code></td><td>{row[1]}</td></tr>"
        for row in topic["syntax_rows"]
    ])
    syntax_table = f'''
    <table class="syntax-table">
      <thead>
        <tr><th style="width: 44%;">Syntax / Method Signature</th><th>Functional Purpose</th></tr>
      </thead>
      <tbody>
        {syntax_rows}
      </tbody>
    </table>
    '''

    # Syntax highlight code snippet
    highlighted_code = highlight_code(topic["code"], topic["code_lang"])
    code_block = f'''
    <div class="code-card">
      <div class="code-header">
        <div class="code-dots">
          <span class="dot dot-red"></span>
          <span class="dot dot-yellow"></span>
          <span class="dot dot-green"></span>
        </div>
        <span class="code-filename">{topic["filename"]}</span>
        <span class="code-lang">{topic["code_lang"]}</span>
      </div>
      <div class="code-content highlight">
        <pre><code>{highlighted_code}</code></pre>
      </div>
    </div>
    '''

    # Build Callout
    callout_icon = "💡" if topic["callout_type"] == "callout-pro" else ("⚠️" if topic["callout_type"] == "callout-gotcha" else "ℹ️")
    callout_box = f'''
    <div class="callout {topic["callout_type"]}">
      <div class="callout-icon">{callout_icon}</div>
      <div class="callout-body">
        <div class="callout-title">{topic["callout_title"]}</div>
        <div>{topic["callout_text"]}</div>
      </div>
    </div>
    '''

    # Check for attached vector diagram
    diagram_html = ""
    if topic.get("diagram"):
        if topic["diagram"] == "ecosystem":
            diagram_html = f'<div class="diagram-container">{diagrams.get_diagram_1_ecosystem()}</div>'
        elif topic["diagram"] == "contexts":
            diagram_html = f'<div class="diagram-container">{diagrams.get_diagram_2_contexts()}</div>'
        elif topic["diagram"] == "blueprints":
            diagram_html = f'<div class="diagram-container">{diagrams.get_diagram_3_blueprints()}</div>'
        elif topic["diagram"] == "lifecycle":
            diagram_html = f'<div class="diagram-container">{diagrams.get_diagram_4_lifecycle()}</div>'
        elif topic["diagram"] == "database":
            diagram_html = f'<div class="diagram-container">{diagrams.get_diagram_5_database()}</div>'
        elif topic["diagram"] == "auth":
            diagram_html = f'<div class="diagram-container">{diagrams.get_diagram_6_auth()}</div>'
        elif topic["diagram"] == "production":
            diagram_html = f'<div class="diagram-container">{diagrams.get_diagram_7_production()}</div>'

    # Determine classes and page breaking
    has_diagram = bool(topic.get("diagram"))
    card_classes = "topic-card avoid-break"
    if has_diagram:
        card_classes += " has-diagram"
        if topic["id"] in [3, 9, 14, 22]:
            card_classes += " page-break"

    # Assemble complete topic card HTML
    return f'''
    <div class="{card_classes}" id="topic-{topic["id"]}">
      <div class="topic-header">
        <div class="topic-title-group">
          <span class="topic-number">{topic["id"]:02d}</span>
          <h2 class="topic-title">{topic["title"]}</h2>
        </div>
        <span class="badge {topic["badge_color"]}">{topic["badge"]}</span>
      </div>

      <div class="topic-grid">
        <div class="concept-box">
          <ul class="concept-bullets">
            {concept_items}
          </ul>
          {syntax_table}
        </div>
        <div>
          {code_block}
        </div>
      </div>

      {callout_box}
      {diagram_html}
    </div>
    '''

def build_part_header(part: dict) -> str:
    """Renders clean part divider header."""
    return f'''
    <div class="part-header avoid-break">
      <div class="part-tag">PART {part["num"]}</div>
      <h2 class="part-title">{part["title"]}</h2>
      <p class="part-desc">{part["desc"]}</p>
    </div>
    '''

def assemble_guide_html() -> str:
    """Loads styles, content, diagrams and returns complete HTML document."""
    with open('styles.css', 'r', encoding='utf-8') as f:
        css_content = f.read()

    topics = content.get_topics()
    parts = content.get_parts()

    # Group topics by part
    topics_by_part = {}
    for t in topics:
        p = t["part"]
        if p not in topics_by_part:
            topics_by_part[p] = []
        topics_by_part[p].append(t)

    # Build parts and topics body
    body_parts = []
    part_num_to_index = {1: 0, 2: 1, 3: 2, 4: 3, 5: 4}

    for p_id in sorted(topics_by_part.keys()):
        part_meta = parts[part_num_to_index[p_id]]
        # Add page break before every part except the very first one after cover
        break_class = "page-break" if p_id > 1 else ""
        part_html = f'<div class="{break_class}">{build_part_header(part_meta)}</div>'
        body_parts.append(part_html)

        for topic in topics_by_part[p_id]:
            body_parts.append(build_topic_html(topic))

    body_content = "\n".join(body_parts)
    cover_content = build_cover_html()

    html = f'''<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>Flask 3.x Complete Architecture &amp; Syntax Reference Guide</title>
  <style>
    {css_content}
  </style>
</head>
<body>
  {cover_content}
  <main>
    {body_content}
  </main>
</body>
</html>
'''
    return html

def main():
    print("🚀 Compiling Flask Complete Architecture & Syntax Guide...")
    html_output = assemble_guide_html()
    
    html_file = "Flask_Complete_Guide.html"
    pdf_file = "Flask_Complete_Guide.pdf"

    with open(html_file, "w", encoding="utf-8") as f:
        f.write(html_output)
    print(f"✓ Generated standalone HTML source: {html_file} ({len(html_output):,} bytes)")

    print(f"🖨️ Rendering PDF using Google Chrome Headless engine...")
    cmd = [
        "google-chrome",
        "--headless=new",
        "--disable-gpu",
        "--no-sandbox",
        "--no-pdf-header-footer",
        "--run-all-compositor-stages-before-draw",
        f"--print-to-pdf={pdf_file}",
        html_file
    ]
    res = subprocess.run(cmd, capture_output=True, text=True)
    if res.returncode != 0:
        print(f"❌ Error rendering PDF: {res.stderr}")
        sys.exit(1)
    
    print(f"✓ Successfully generated PDF: {pdf_file}")

    # Verify with pdfinfo
    pdfinfo_res = subprocess.run(["pdfinfo", pdf_file], capture_output=True, text=True)
    print("\n--- PDF Information ---")
    print(pdfinfo_res.stdout)

if __name__ == "__main__":
    main()
