import os
import sys
from reportlab.lib.pagesizes import letter
from reportlab.lib import colors
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, PageBreak, KeepTogether
from reportlab.pdfgen import canvas

# Two-pass canvas for dynamic total page count and professional headers/footers
class NumberedCanvas(canvas.Canvas):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self._saved_page_states = []

    def showPage(self):
        self._saved_page_states.append(dict(self.__dict__))
        self._startPage()

    def save(self):
        num_pages = len(self._saved_page_states)
        for state in self._saved_page_states:
            self.__dict__.update(state)
            
            self.saveState()
            self.setFont("Helvetica", 8)
            self.setFillColor(colors.HexColor("#475569"))
            
            # Running header (pages 2+)
            if self._pageNumber > 1:
                self.drawString(54, 750, "ENTERPRISE AI CHATBOT PLATFORM")
                self.drawRightString(612 - 54, 750, "System Requirements & Dependency Specifications")
                self.setStrokeColor(colors.HexColor("#CBD5E1"))
                self.setLineWidth(0.5)
                self.line(54, 742, 612 - 54, 742)
            
            # Running footer (pages 2+)
            if self._pageNumber > 1:
                self.drawString(54, 36, "Powered By: usmanrauf490@gmail.com | 03150708890")
                self.drawRightString(612 - 54, 36, f"Page {self._pageNumber} of {num_pages}")
                self.setStrokeColor(colors.HexColor("#CBD5E1"))
                self.setLineWidth(0.5)
                self.line(54, 48, 612 - 54, 48)
                
            self.restoreState()
            canvas.Canvas.showPage(self)
        canvas.Canvas.save(self)


def get_divider():
    t = Table([['']], colWidths=[504], rowHeights=[1])
    t.setStyle(TableStyle([
        ('LINEBELOW', (0,0), (-1,-1), 0.5, colors.HexColor("#CBD5E1")),
        ('BOTTOMPADDING', (0,0), (-1,-1), 0),
        ('TOPPADDING', (0,0), (-1,-1), 0),
    ]))
    return t


def build_pdf(filename="Enterprise_AI_Chatbot_Requirements_Guide.pdf"):
    # Margins: 54 pt (0.75 inch). Total width = 612, height = 792. Printable width = 504.
    doc = SimpleDocTemplate(
        filename,
        pagesize=letter,
        leftMargin=54,
        rightMargin=54,
        topMargin=72,
        bottomMargin=72
    )

    styles = getSampleStyleSheet()
    
    # Custom styles to maintain a sleek corporate tech identity
    c_primary = colors.HexColor("#1E3A8A")   # Deep Slate Blue
    c_secondary = colors.HexColor("#4F46E5") # Royal Indigo
    c_dark = colors.HexColor("#0F172A")      # Slate 900
    c_text = colors.HexColor("#334155")      # Slate 700
    c_light_bg = colors.HexColor("#F8FAFC")  # Slate 50
    c_border = colors.HexColor("#E2E8F0")    # Slate 200

    styles.add(ParagraphStyle(
        name='DocTitle',
        fontName='Helvetica-Bold',
        fontSize=22,
        leading=28,
        textColor=c_primary,
        alignment=1, # Center
        spaceAfter=10
    ))
    
    styles.add(ParagraphStyle(
        name='DocSubtitle',
        fontName='Helvetica',
        fontSize=11,
        leading=15,
        textColor=c_secondary,
        alignment=1, # Center
        spaceAfter=30
    ))

    styles.add(ParagraphStyle(
        name='DocMetaLabel',
        fontName='Helvetica-Bold',
        fontSize=9.5,
        leading=14,
        textColor=c_dark
    ))

    styles.add(ParagraphStyle(
        name='DocMetaVal',
        fontName='Helvetica',
        fontSize=9.5,
        leading=14,
        textColor=c_text
    ))

    styles.add(ParagraphStyle(
        name='SecH1',
        fontName='Helvetica-Bold',
        fontSize=14,
        leading=18,
        textColor=c_primary,
        spaceBefore=16,
        spaceAfter=8,
        keepWithNext=True
    ))

    styles.add(ParagraphStyle(
        name='SecH2',
        fontName='Helvetica-Bold',
        fontSize=11,
        leading=15,
        textColor=c_secondary,
        spaceBefore=12,
        spaceAfter=6,
        keepWithNext=True
    ))

    styles.add(ParagraphStyle(
        name='SecH3',
        fontName='Helvetica-Bold',
        fontSize=9.5,
        leading=13,
        textColor=c_dark,
        spaceBefore=8,
        spaceAfter=4,
        keepWithNext=True
    ))

    styles.add(ParagraphStyle(
        name='ManualBody',
        fontName='Helvetica',
        fontSize=9.5,
        leading=13.5,
        textColor=c_text,
        spaceBefore=4,
        spaceAfter=4
    ))

    styles.add(ParagraphStyle(
        name='ManualBullet',
        fontName='Helvetica',
        fontSize=9.5,
        leading=13.5,
        textColor=c_text,
        leftIndent=15,
        firstLineIndent=-10,
        spaceBefore=2,
        spaceAfter=2
    ))

    styles.add(ParagraphStyle(
        name='ManualCode',
        fontName='Courier',
        fontSize=8,
        leading=10.5,
        textColor=colors.HexColor("#0F172A"),
        spaceBefore=6,
        spaceAfter=6
    ))

    story = []

    # ==========================================
    # PAGE 1: COVER PAGE
    # ==========================================
    story.append(Spacer(1, 80))
    
    # Large Decorative Blue Header Box
    header_data = [[
        Paragraph("<font color='white'><b>SYSTEM REQUIREMENTS &amp; DEPENDENCIES</b></font>", 
                  ParagraphStyle('BoxText', fontName='Helvetica-Bold', fontSize=16, alignment=1))
    ]]
    header_table = Table(header_data, colWidths=[504], rowHeights=[60])
    header_table.setStyle(TableStyle([
        ('BACKGROUND', (0,0), (-1,-1), c_primary),
        ('ALIGN', (0,0), (-1,-1), 'CENTER'),
        ('VALIGN', (0,0), (-1,-1), 'MIDDLE'),
        ('BOTTOMPADDING', (0,0), (-1,-1), 15),
    ]))
    story.append(header_table)
    story.append(Spacer(1, 30))

    # Document Title and Subtitle
    story.append(Paragraph("Enterprise AI Chatbot Platform<br/>Exhaustive Specifications &amp; Setup Guide", styles['DocTitle']))
    story.append(Paragraph("A Comprehensive Blueprint Mapping Libraries, Local LLMs, Databases, and Step-by-Step Installation", styles['DocSubtitle']))
    
    story.append(Spacer(1, 100))

    # Metadata Panel (using clean table)
    meta_data = [
        [Paragraph("Document Ref:", styles['DocMetaLabel']), Paragraph("EACP-REQ-2026-V1", styles['DocMetaVal'])],
        [Paragraph("Target Environment:", styles['DocMetaLabel']), Paragraph("Local dev (Ubuntu/Windows/macOS), Docker, or Kubernetes", styles['DocMetaVal'])],
        [Paragraph("Core Stack:", styles['DocMetaLabel']), Paragraph("FastAPI (Python 3.12+) &amp; Next.js 15 (React 19) + Redis + PostgreSQL", styles['DocMetaVal'])],
        [Paragraph("LLM Setup:", styles['DocMetaLabel']), Paragraph("Ollama (Llama 3.1 / Qwen 2.5) or OpenAI SDK API", styles['DocMetaVal'])],
        [Paragraph("Developer Contact:", styles['DocMetaLabel']), Paragraph("usmanrauf490@gmail.com | +92 315 0708890", styles['DocMetaVal'])],
        [Paragraph("Generated Date:", styles['DocMetaLabel']), Paragraph("August 2, 2026", styles['DocMetaVal'])],
    ]
    meta_table = Table(meta_data, colWidths=[150, 354])
    meta_table.setStyle(TableStyle([
        ('LINEBELOW', (0,0), (-1,-1), 0.5, c_border),
        ('BOTTOMPADDING', (0,0), (-1,-1), 6),
        ('TOPPADDING', (0,0), (-1,-1), 6),
    ]))
    story.append(meta_table)
    
    story.append(PageBreak())

    # ==========================================
    # PAGE 2: TABLE OF CONTENTS (MANUALLY DESIGNED)
    # ==========================================
    story.append(Paragraph("TABLE OF CONTENTS", styles['SecH1']))
    story.append(get_divider())
    story.append(Spacer(1, 15))

    toc_data = [
        [Paragraph("<b>1. System-Level Prerequisites</b>", styles['DocMetaLabel']), Paragraph(". . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . .", styles['DocMetaVal']), Paragraph("Page 3", styles['DocMetaLabel'])],
        [Paragraph("<b>2. Backend (FastAPI) Requirements &amp; Libraries</b>", styles['DocMetaLabel']), Paragraph(". . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . .", styles['DocMetaVal']), Paragraph("Page 4", styles['DocMetaLabel'])],
        [Paragraph("&nbsp;&nbsp;&nbsp;&nbsp;<i>2.1 Core API Server &amp; DB Connection</i>", styles['DocMetaVal']), Paragraph(". . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . .", styles['DocMetaVal']), Paragraph("Page 4", styles['DocMetaVal'])],
        [Paragraph("&nbsp;&nbsp;&nbsp;&nbsp;<i>2.2 Document Processing &amp; Parser Utilities</i>", styles['DocMetaVal']), Paragraph(". . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . .", styles['DocMetaVal']), Paragraph("Page 4", styles['DocMetaVal'])],
        [Paragraph("&nbsp;&nbsp;&nbsp;&nbsp;<i>2.3 AI Ingestion &amp; RAG Support</i>", styles['DocMetaVal']), Paragraph(". . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . .", styles['DocMetaVal']), Paragraph("Page 5", styles['DocMetaLabel'])],
        [Paragraph("<b>3. Frontend (Next.js 15) Requirements &amp; Libraries</b>", styles['DocMetaLabel']), Paragraph(". . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . .", styles['DocMetaVal']), Paragraph("Page 5", styles['DocMetaLabel'])],
        [Paragraph("&nbsp;&nbsp;&nbsp;&nbsp;<i>3.1 Core Framework &amp; State Management</i>", styles['DocMetaVal']), Paragraph(". . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . .", styles['DocMetaVal']), Paragraph("Page 5", styles['DocMetaVal'])],
        [Paragraph("&nbsp;&nbsp;&nbsp;&nbsp;<i>3.2 User Interface &amp; Component Rendering</i>", styles['DocMetaVal']), Paragraph(". . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . .", styles['DocMetaVal']), Paragraph("Page 6", styles['DocMetaLabel'])],
        [Paragraph("<b>4. LLM &amp; Vector Database Specifications</b>", styles['DocMetaLabel']), Paragraph(". . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . .", styles['DocMetaVal']), Paragraph("Page 6", styles['DocMetaLabel'])],
        [Paragraph("<b>5. Step-by-Step Installation &amp; Launch Guide</b>", styles['DocMetaLabel']), Paragraph(". . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . .", styles['DocMetaVal']), Paragraph("Page 7", styles['DocMetaLabel'])],
        [Paragraph("&nbsp;&nbsp;&nbsp;&nbsp;<i>Step 5.1 Environment Configuration Files</i>", styles['DocMetaVal']), Paragraph(". . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . .", styles['DocMetaVal']), Paragraph("Page 7", styles['DocMetaVal'])],
        [Paragraph("&nbsp;&nbsp;&nbsp;&nbsp;<i>Step 5.2 Backend Service Provisioning</i>", styles['DocMetaVal']), Paragraph(". . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . .", styles['DocMetaVal']), Paragraph("Page 8", styles['DocMetaLabel'])],
        [Paragraph("&nbsp;&nbsp;&nbsp;&nbsp;<i>Step 5.3 Frontend Service Setup</i>", styles['DocMetaVal']), Paragraph(". . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . .", styles['DocMetaVal']), Paragraph("Page 8", styles['DocMetaLabel'])],
    ]
    toc_table = Table(toc_data, colWidths=[180, 274, 50])
    toc_table.setStyle(TableStyle([
        ('VALIGN', (0,0), (-1,-1), 'BOTTOM'),
        ('BOTTOMPADDING', (0,0), (-1,-1), 4),
        ('TOPPADDING', (0,0), (-1,-1), 4),
    ]))
    story.append(toc_table)
    
    story.append(PageBreak())

    # ==========================================
    # PAGE 3: 1. SYSTEM-LEVEL PREREQUISITES
    # ==========================================
    story.append(Paragraph("1. SYSTEM-LEVEL PREREQUISITES", styles['SecH1']))
    story.append(get_divider())
    story.append(Spacer(1, 10))

    story.append(Paragraph(
        "To successfully host, compile, and run the Enterprise AI Chatbot Platform, the host machine "
        "or deployment server must satisfy several core system-level runtime requirements. "
        "The application utilizes a distributed design where database, cache, local inference engines, "
        "backend API endpoints, and frontend client pages communicate asynchronously.",
        styles['ManualBody']
    ))
    story.append(Spacer(1, 10))

    story.append(Paragraph("<b>Primary Hardware Recommendations</b>", styles['SecH2']))
    story.append(Paragraph(
        "• <b>CPU:</b> Minimum 4 Cores (8 Cores recommended for running local models).<br/>"
        "• <b>RAM:</b> 16 GB minimum (32 GB recommended if hosting PostgreSQL, Redis, and Ollama/LLM together).<br/>"
        "• <b>Storage:</b> 30 GB of free space (SSD preferred) for index storage and model weights.",
        styles['ManualBody']
    ))
    story.append(Spacer(1, 10))

    story.append(Paragraph("<b>Required Host Runtime Services</b>", styles['SecH2']))
    
    runtime_data = [
        [Paragraph("<b>Runtime / Service</b>", styles['DocMetaLabel']), Paragraph("<b>Version</b>", styles['DocMetaLabel']), Paragraph("<b>Core Role in Project</b>", styles['DocMetaLabel'])],
        [Paragraph("Python Runtime", styles['DocMetaVal']), Paragraph("3.12 or 3.13+", styles['DocMetaVal']), Paragraph("Runs the FastAPI backend API engine, parses files, processes RAG prompts.", styles['DocMetaVal'])],
        [Paragraph("Node.js Environment", styles['DocMetaVal']), Paragraph("v20.x or v22.x (LTS)", styles['DocMetaVal']), Paragraph("Compiles and runs Next.js 15 frontend, executes hydration, builds modules.", styles['DocMetaVal'])],
        [Paragraph("PostgreSQL Server", styles['DocMetaVal']), Paragraph("v15.0 or higher", styles['DocMetaVal']), Paragraph("Core database repository storing multi-tenant tables, conversations, users.", styles['DocMetaVal'])],
        [Paragraph("pgvector Extension", styles['DocMetaVal']), Paragraph("v0.5.0+", styles['DocMetaVal']), Paragraph("Enables vector database capabilities directly inside PostgreSQL tables.", styles['DocMetaVal'])],
        [Paragraph("Redis Cache Engine", styles['DocMetaVal']), Paragraph("v7.0 or higher", styles['DocMetaVal']), Paragraph("Acts as a fast store for session variables, token blacklisting, and rate limiting.", styles['DocMetaVal'])],
        [Paragraph("Ollama Service", styles['DocMetaVal']), Paragraph("Latest Release", styles['DocMetaVal']), Paragraph("Hosts and serves local LLMs (Llama 3.1, Qwen 2.5) via API endpoints.", styles['DocMetaVal'])],
    ]
    
    t_runtime = Table(runtime_data, colWidths=[110, 94, 300])
    t_runtime.setStyle(TableStyle([
        ('BACKGROUND', (0,0), (-1,0), c_light_bg),
        ('GRID', (0,0), (-1,-1), 0.5, c_border),
        ('PADDING', (0,0), (-1,-1), 5),
        ('VALIGN', (0,0), (-1,-1), 'TOP'),
    ]))
    story.append(t_runtime)
    story.append(Spacer(1, 10))

    story.append(Paragraph("<b>Operating System Compatibility</b>", styles['SecH2']))
    story.append(Paragraph(
        "• <b>Linux:</b> Native execution is fully supported (Ubuntu 22.04 LTS / Debian 12 recommended).<br/>"
        "• <b>macOS:</b> Fully supported (Native Apple Silicon acceleration for Ollama is highly recommended).<br/>"
        "• <b>Windows:</b> Run via WSL2 (Windows Subsystem for Linux) or containerized via Docker Desktop.",
        styles['ManualBody']
    ))

    story.append(PageBreak())

    # ==========================================
    # PAGE 4: 2. BACKEND REQUIREMENTS & LIBRARIES
    # ==========================================
    story.append(Paragraph("2. BACKEND REQUIREMENTS &amp; LIBRARIES", styles['SecH1']))
    story.append(get_divider())
    story.append(Spacer(1, 10))

    story.append(Paragraph(
        "The backend API engine is built using FastAPI (Python 3.12+) and is driven by the requirements "
        "defined in `backend/requirements.txt`. The backend acts as the orchestrator for multi-tenant database "
        "operations, user permissions (RBAC), WebSocket messaging, web crawlers, and LLM completions.",
        styles['ManualBody']
    ))
    story.append(Spacer(1, 10))

    story.append(Paragraph("<b>2.1 Core API Server &amp; Database Connection</b>", styles['SecH2']))
    
    be_core_data = [
        [Paragraph("<b>Library</b>", styles['DocMetaLabel']), Paragraph("<b>Version Scope</b>", styles['DocMetaLabel']), Paragraph("<b>Function / Purpose</b>", styles['DocMetaLabel'])],
        [Paragraph("<code>fastapi</code>", styles['DocMetaVal']), Paragraph("&gt;= 0.110.0", styles['DocMetaVal']), Paragraph("Provides routing, openAPI specifications, dependency injection, and validations.", styles['DocMetaVal'])],
        [Paragraph("<code>uvicorn[standard]</code>", styles['DocMetaVal']), Paragraph("&gt;= 0.28.0", styles['DocMetaVal']), Paragraph("High-speed ASGI web server gateway to deploy and run the app asynchronously.", styles['DocMetaVal'])],
        [Paragraph("<code>sqlalchemy</code>", styles['DocMetaVal']), Paragraph("&gt;= 2.0.0", styles['DocMetaVal']), Paragraph("SQL Toolkit and asynchronous Object-Relational Mapper (ORM) for PostgreSQL.", styles['DocMetaVal'])],
        [Paragraph("<code>alembic</code>", styles['DocMetaVal']), Paragraph("&gt;= 1.13.0", styles['DocMetaVal']), Paragraph("Handles database schema versioning and automates migration revisions.", styles['DocMetaVal'])],
        [Paragraph("<code>psycopg2-binary</code>", styles['DocMetaVal']), Paragraph("&gt;= 2.9.0", styles['DocMetaVal']), Paragraph("PostgreSQL database adapter driver for Python execution.", styles['DocMetaVal'])],
    ]
    t_be_core = Table(be_core_data, colWidths=[120, 94, 290])
    t_be_core.setStyle(TableStyle([
        ('BACKGROUND', (0,0), (-1,0), c_light_bg),
        ('GRID', (0,0), (-1,-1), 0.5, c_border),
        ('PADDING', (0,0), (-1,-1), 4),
        ('VALIGN', (0,0), (-1,-1), 'TOP'),
    ]))
    story.append(t_be_core)
    story.append(Spacer(1, 10))

    story.append(Paragraph("<b>2.2 Document Processing &amp; Parser Utilities</b>", styles['SecH2']))
    story.append(Paragraph(
        "To support diverse knowledge sources, the backend uses targeted Python libraries to extract "
        "raw text from standard enterprise file formats before embedding:",
        styles['ManualBody']
    ))

    be_parser_data = [
        [Paragraph("<b>Library</b>", styles['DocMetaLabel']), Paragraph("<b>Version Scope</b>", styles['DocMetaLabel']), Paragraph("<b>Target Format / Function</b>", styles['DocMetaLabel'])],
        [Paragraph("<code>pypdf2</code>", styles['DocMetaVal']), Paragraph("&gt;= 3.0.0", styles['DocMetaVal']), Paragraph("Reads and extracts text lines from Portable Document Format (PDF) files.", styles['DocMetaVal'])],
        [Paragraph("<code>python-docx</code>", styles['DocMetaVal']), Paragraph("&gt;= 1.0.0", styles['DocMetaVal']), Paragraph("Reads and parses paragraphs, headings, and tables from Word (.docx) files.", styles['DocMetaVal'])],
        [Paragraph("<code>python-pptx</code>", styles['DocMetaVal']), Paragraph("&gt;= 1.0.0", styles['DocMetaVal']), Paragraph("Extracts textual slide elements and note sections from PowerPoint (.pptx).", styles['DocMetaVal'])],
        [Paragraph("<code>openpyxl</code>", styles['DocMetaVal']), Paragraph("&gt;= 3.1.0", styles['DocMetaVal']), Paragraph("Parses sheet matrices, cell items, and grid data from Excel sheets (.xlsx).", styles['DocMetaVal'])],
        [Paragraph("<code>beautifulsoup4</code>", styles['DocMetaVal']), Paragraph("&gt;= 4.12.0", styles['DocMetaVal']), Paragraph("Strips HTML scripts, stylesheet tags, and nav elements from crawled pages.", styles['DocMetaVal'])],
        [Paragraph("<code>markdown</code>", styles['DocMetaVal']), Paragraph("&gt;= 3.5.0", styles['DocMetaVal']), Paragraph("Converts markdown documentation pages into readable format for processing.", styles['DocMetaVal'])],
        [Paragraph("<code>python-magic</code>", styles['DocMetaVal']), Paragraph("&gt;= 0.4.27", styles['DocMetaVal']), Paragraph("Determines true MIME types of uploaded documents via file signature analysis.", styles['DocMetaVal'])],
    ]
    t_be_parser = Table(be_parser_data, colWidths=[120, 94, 290])
    t_be_parser.setStyle(TableStyle([
        ('BACKGROUND', (0,0), (-1,0), c_light_bg),
        ('GRID', (0,0), (-1,-1), 0.5, c_border),
        ('PADDING', (0,0), (-1,-1), 4),
        ('VALIGN', (0,0), (-1,-1), 'TOP'),
    ]))
    story.append(t_be_parser)

    story.append(PageBreak())

    # ==========================================
    # PAGE 5: 2.3 BACKEND AI LIBRARIES & 3. FRONTEND REQUIREMENTS
    # ==========================================
    story.append(Paragraph("2.3 AI Ingestion &amp; RAG Support Libraries", styles['SecH2']))
    story.append(Paragraph(
        "For performing RAG vector operations, streaming responses token-by-token via WebSockets, "
        "and general utilities, the backend leverages several specialised libraries:",
        styles['ManualBody']
    ))

    be_ai_data = [
        [Paragraph("<b>Library</b>", styles['DocMetaLabel']), Paragraph("<b>Version Scope</b>", styles['DocMetaLabel']), Paragraph("<b>Operational Function</b>", styles['DocMetaLabel'])],
        [Paragraph("<code>numpy</code>", styles['DocMetaVal']), Paragraph("&gt;= 1.24.0", styles['DocMetaVal']), Paragraph("Enables high-performance vector math operations, similarity scores.", styles['DocMetaVal'])],
        [Paragraph("<code>websockets</code>", styles['DocMetaVal']), Paragraph("&gt;= 12.0", styles['DocMetaVal']), Paragraph("Establishes low-latency, bidirectional persistent chat connections.", styles['DocMetaVal'])],
        [Paragraph("<code>loguru</code>", styles['DocMetaVal']), Paragraph("&gt;= 0.7.0", styles['DocMetaVal']), Paragraph("Provides rotating, structured logging (JSON outputs) for monitoring.", styles['DocMetaVal'])],
        [Paragraph("<code>bcrypt</code>", styles['DocMetaVal']), Paragraph("&gt;= 4.1.0", styles['DocMetaVal']), Paragraph("Salts and hashes passwords securely using standard blowfish encryption.", styles['DocMetaVal'])],
        [Paragraph("<code>pyjwt</code>", styles['DocMetaVal']), Paragraph("&gt;= 2.8.0", styles['DocMetaVal']), Paragraph("Creates, encodes, and decrypts JSON Web Tokens (JWT) for authentication.", styles['DocMetaVal'])],
        [Paragraph("<code>python-multipart</code>", styles['DocMetaVal']), Paragraph("&gt;= 0.0.9", styles['DocMetaVal']), Paragraph("Parses incoming multipart form payloads containing file uploads.", styles['DocMetaVal'])],
        [Paragraph("<code>httpx</code>", styles['DocMetaVal']), Paragraph("&gt;= 0.27.0", styles['DocMetaVal']), Paragraph("Asynchronous HTTP client to coordinate API calls to external services/LLMs.", styles['DocMetaVal'])],
    ]
    t_be_ai = Table(be_ai_data, colWidths=[120, 94, 290])
    t_be_ai.setStyle(TableStyle([
        ('BACKGROUND', (0,0), (-1,0), c_light_bg),
        ('GRID', (0,0), (-1,-1), 0.5, c_border),
        ('PADDING', (0,0), (-1,-1), 4),
        ('VALIGN', (0,0), (-1,-1), 'TOP'),
    ]))
    story.append(t_be_ai)
    story.append(Spacer(1, 12))

    story.append(Paragraph("3. FRONTEND (NEXT.JS 15) REQUIREMENTS &amp; LIBRARIES", styles['SecH1']))
    story.append(get_divider())
    story.append(Spacer(1, 10))

    story.append(Paragraph(
        "The user dashboard and chat workspace are built on Next.js 15 and React 19. "
        "The system relies on client-side state managers, visual plotting modules, and "
        "animation libraries configured in `frontend/package.json`.",
        styles['ManualBody']
    ))
    story.append(Spacer(1, 10))

    story.append(Paragraph("<b>3.1 Core Framework &amp; State Management</b>", styles['SecH2']))
    
    fe_core_data = [
        [Paragraph("<b>Library / Dependency</b>", styles['DocMetaLabel']), Paragraph("<b>Version Scope</b>", styles['DocMetaLabel']), Paragraph("<b>Role / Purpose</b>", styles['DocMetaLabel'])],
        [Paragraph("<code>next</code>", styles['DocMetaVal']), Paragraph("15.5.21", styles['DocMetaVal']), Paragraph("React Framework with server-side rendering (SSR) and Turbopack.", styles['DocMetaVal'])],
        [Paragraph("<code>react</code> &amp; <code>react-dom</code>", styles['DocMetaVal']), Paragraph("19.1.0", styles['DocMetaVal']), Paragraph("Core component UI libraries and virtual DOM management.", styles['DocMetaVal'])],
        [Paragraph("<code>zustand</code>", styles['DocMetaVal']), Paragraph("&gt;= 5.0.14", styles['DocMetaVal']), Paragraph("Fast, micro-state store to manage active chat sessions and configurations.", styles['DocMetaVal'])],
        [Paragraph("<code>@tanstack/react-query</code>", styles['DocMetaVal']), Paragraph("&gt;= 5.101.4", styles['DocMetaVal']), Paragraph("Handles server state cache retrieval, API refetching, and query cache.", styles['DocMetaVal'])],
        [Paragraph("<code>zod</code>", styles['DocMetaVal']), Paragraph("&gt;= 4.4.3", styles['DocMetaVal']), Paragraph("TypeScript-first schema validation for forms and API requests.", styles['DocMetaVal'])],
        [Paragraph("<code>react-hook-form</code>", styles['DocMetaVal']), Paragraph("&gt;= 7.83.0", styles['DocMetaVal']), Paragraph("Controls, validates, and manages submit states of dashboard forms.", styles['DocMetaVal'])],
    ]
    t_fe_core = Table(fe_core_data, colWidths=[130, 94, 280])
    t_fe_core.setStyle(TableStyle([
        ('BACKGROUND', (0,0), (-1,0), c_light_bg),
        ('GRID', (0,0), (-1,-1), 0.5, c_border),
        ('PADDING', (0,0), (-1,-1), 4),
        ('VALIGN', (0,0), (-1,-1), 'TOP'),
    ]))
    story.append(t_fe_core)

    story.append(PageBreak())

    # ==========================================
    # PAGE 6: FRONTEND UI & LLM SPECIFICATIONS
    # ==========================================
    story.append(Paragraph("3.2 User Interface &amp; Component Rendering Libraries", styles['SecH2']))
    
    fe_ui_data = [
        [Paragraph("<b>Library / Dependency</b>", styles['DocMetaLabel']), Paragraph("<b>Version Scope</b>", styles['DocMetaLabel']), Paragraph("<b>Role / Visual Function</b>", styles['DocMetaLabel'])],
        [Paragraph("<code>tailwindcss</code>", styles['DocMetaVal']), Paragraph("&gt;= 4.0.0", styles['DocMetaVal']), Paragraph("Utility-first styling framework for responsive grids, layout themes.", styles['DocMetaVal'])],
        [Paragraph("<code>framer-motion</code>", styles['DocMetaVal']), Paragraph("&gt;= 12.42.2", styles['DocMetaVal']), Paragraph("Executes premium micro-animations, slide transitions, hover events.", styles['DocMetaVal'])],
        [Paragraph("<code>lucide-react</code>", styles['DocMetaVal']), Paragraph("&gt;= 1.26.0", styles['DocMetaVal']), Paragraph("Sleek vector icon family used across dashboard navigation components.", styles['DocMetaVal'])],
        [Paragraph("<code>recharts</code>", styles['DocMetaVal']), Paragraph("&gt;= 3.10.0", styles['DocMetaVal']), Paragraph("Renders statistics charts on the analytics page.", styles['DocMetaVal'])],
        [Paragraph("<code>react-markdown</code>", styles['DocMetaVal']), Paragraph("&gt;= 10.1.0", styles['DocMetaVal']), Paragraph("Parses raw markdown text strings from LLMs into styled HTML pages.", styles['DocMetaVal'])],
        [Paragraph("<code>react-syntax-highlighter</code>", styles['DocMetaVal']), Paragraph("&gt;= 16.1.1", styles['DocMetaVal']), Paragraph("Enables syntax highlighting for code blocks inside chat answers.", styles['DocMetaVal'])],
        [Paragraph("<code>socket.io-client</code>", styles['DocMetaVal']), Paragraph("&gt;= 4.8.3", styles['DocMetaVal']), Paragraph("WebSocket connection driver to interface client to backend queues.", styles['DocMetaVal'])],
        [Paragraph("<code>sonner</code>", styles['DocMetaVal']), Paragraph("&gt;= 2.0.7", styles['DocMetaVal']), Paragraph("Triggers floating alert notifications (toasts) for client updates.", styles['DocMetaVal'])],
    ]
    t_fe_ui = Table(fe_ui_data, colWidths=[130, 94, 280])
    t_fe_ui.setStyle(TableStyle([
        ('BACKGROUND', (0,0), (-1,0), c_light_bg),
        ('GRID', (0,0), (-1,-1), 0.5, c_border),
        ('PADDING', (0,0), (-1,-1), 4),
        ('VALIGN', (0,0), (-1,-1), 'TOP'),
    ]))
    story.append(t_fe_ui)
    story.append(Spacer(1, 12))

    story.append(Paragraph("4. LLM &amp; VECTOR DATABASE SPECIFICATIONS", styles['SecH1']))
    story.append(get_divider())
    story.append(Spacer(1, 10))

    story.append(Paragraph(
        "The RAG (Retrieval-Augmented Generation) pipeline operates via local LLMs and vector indexes "
        "designed to guarantee complete tenant isolation. No data queries are sent to public clouds "
        "unless configured explicitly.",
        styles['ManualBody']
    ))
    story.append(Spacer(1, 8))

    story.append(Paragraph("<b>4.1 LLM Run Engine (Ollama)</b>", styles['SecH2']))
    story.append(Paragraph(
        "• <b>Default Inference Host:</b> Ollama server running locally on port <code>11434</code>.<br/>"
        "• <b>Primary Model:</b> <code>Qwen 2.5-Coder (7B / 14B)</code> or <code>Llama 3.1 (8B)</code>.<br/>"
        "• <b>System Context Window:</b> Configured to <code>8192</code> tokens to support large retrieved documents.<br/>"
        "• <b>Temperature:</b> Default set to <code>0.2</code> to prioritize deterministic, fact-grounded responses.",
        styles['ManualBody']
    ))
    story.append(Spacer(1, 8))

    story.append(Paragraph("<b>4.2 Vector Database &amp; Embeddings</b>", styles['SecH2']))
    story.append(Paragraph(
        "• <b>Vector Extension:</b> <code>pgvector</code> running on the PostgreSQL instance.<br/>"
        "• <b>Embedding Model:</b> Local Sentence-Transformers (e.g. <code>all-MiniLM-L6-v2</code> producing 384-dimensional dense floats) or external OpenAI embeddings (1536 dimensions).<br/>"
        "• <b>Indexing Strategy:</b> Hierarchical Navigable Small World (HNSW) indices for sub-10ms query execution.<br/>"
        "• <b>Similarity Metric:</b> Cosine Distance similarity calculation (threshold configured to <code>0.70</code>).",
        styles['ManualBody']
    ))
    story.append(Spacer(1, 8))

    story.append(Paragraph("<b>4.3 Retrieval Parameters</b>", styles['SecH2']))
    story.append(Paragraph(
        "• <b>Top-K Value:</b> 4 unique text fragments are retrieved per query.<br/>"
        "• <b>Chunk Size:</b> 500 characters maximum, with a sliding overlap window of 50 characters.<br/>"
        "• <b>Reranking Algorithm:</b> Maximal Marginal Relevance (MMR) with a lambda factor of <code>0.50</code> to enforce variety.",
        styles['ManualBody']
    ))

    story.append(PageBreak())

    # ==========================================
    # PAGE 7: 5. STEP-BY-STEP INSTALLATION GUIDE (STEP 5.1)
    # ==========================================
    story.append(Paragraph("5. STEP-BY-STEP INSTALLATION &amp; LAUNCH GUIDE", styles['SecH1']))
    story.append(get_divider())
    story.append(Spacer(1, 10))

    story.append(Paragraph(
        "Follow these structured steps to install dependencies, configure environment variables, "
        "apply schema migrations, and run the backend and frontend components.",
        styles['ManualBody']
    ))
    story.append(Spacer(1, 6))

    story.append(Paragraph("<b>Step 5.1: Create Configuration Environment Files</b>", styles['SecH2']))
    story.append(Paragraph(
        "Create configuration environment files in the backend and frontend root folders. "
        "These manage credentials, API links, and key configurations.",
        styles['ManualBody']
    ))
    
    story.append(Paragraph("<b>Backend Configuration: <code>backend/.env</code></b>", styles['SecH3']))
    be_env_code = (
        "<code>DATABASE_URL=postgresql+asyncpg://postgres:postgres@localhost:5432/ai_chatbot<br/>"
        "REDIS_URL=redis://localhost:6379/0<br/>"
        "JWT_SECRET=super_secret_hmac_key_at_least_32_characters_long<br/>"
        "JWT_ALGORITHM=HS256<br/>"
        "ACCESS_TOKEN_EXPIRE_MINUTES=15<br/>"
        "OLLAMA_API_URL=http://localhost:11434/api<br/>"
        "OLLAMA_MODEL=qwen2.5-coder:latest<br/>"
        "OPENAI_API_KEY=your-optional-openai-key-here<br/>"
        "ENVIRONMENT=development</code>"
    )
    story.append(Paragraph(be_env_code, styles['ManualCode']))
    story.append(Spacer(1, 6))

    story.append(Paragraph("<b>Frontend Configuration: <code>frontend/.env.local</code></b>", styles['SecH3']))
    fe_env_code = (
        "<code>NEXT_PUBLIC_API_URL=http://localhost:8000/api/v1<br/>"
        "NEXT_PUBLIC_WS_URL=ws://localhost:8000/api/v1/chat/ws<br/>"
        "NEXT_PUBLIC_DEFAULT_LLM=qwen2.5-coder:latest</code>"
    )
    story.append(Paragraph(fe_env_code, styles['ManualCode']))
    story.append(Spacer(1, 6))

    story.append(Paragraph("<b>Host Service Provisioning Commands</b>", styles['SecH2']))
    story.append(Paragraph(
        "On Ubuntu/Debian hosts, make sure your PostgreSQL and Redis services are active:",
        styles['ManualBody']
    ))
    
    sys_provision = (
        "<code># 1. Install PostgreSQL &amp; Redis<br/>"
        "sudo apt update &amp;&amp; sudo apt install -y postgresql postgresql-contrib redis-server<br/><br/>"
        "# 2. Install pgvector from repository sources<br/>"
        "sudo apt install -y postgresql-16-pgvector<br/><br/>"
        "# 3. Start and enable system services<br/>"
        "sudo systemctl start postgresql &amp;&amp; sudo systemctl enable postgresql<br/>"
        "sudo systemctl start redis-server &amp;&amp; sudo systemctl enable redis-server</code>"
    )
    story.append(Paragraph(sys_provision, styles['ManualCode']))

    story.append(PageBreak())

    # ==========================================
    # PAGE 8: STEP-BY-STEP INSTALLATION GUIDE (STEP 5.2 - 5.3)
    # ==========================================
    story.append(Paragraph("5.2 Backend Service Provisioning &amp; Migration Steps", styles['SecH2']))
    story.append(Paragraph(
        "Execute these console commands sequentially to provision a clean virtual environment, "
        "install the backend libraries, initialize the database schema, and boot the API engine:",
        styles['ManualBody']
    ))

    be_setup_cmds = (
        "<code># Navigate into the backend root directory<br/>"
        "cd backend<br/><br/>"
        "# Create a clean virtual environment using Python 3.12+<br/>"
        "python3 -m venv venv<br/><br/>"
        "# Activate the environment session<br/>"
        "source venv/bin/activate<br/><br/>"
        "# Upgrade pip packages installer engine<br/>"
        "pip install --upgrade pip<br/><br/>"
        "# Install the backend requirements list (excluding ReportLab)<br/>"
        "pip install -r requirements.txt<br/><br/>"
        "# Run database schema migrations using Alembic framework<br/>"
        "alembic upgrade head<br/><br/>"
        "# Start the backend Uvicorn development server on default port 8000<br/>"
        "uvicorn app.main:app --reload --host 127.0.0.1 --port 8000</code>"
    )
    story.append(Paragraph(be_setup_cmds, styles['ManualCode']))
    story.append(Spacer(1, 10))

    story.append(Paragraph("5.3 Frontend Service Setup &amp; Development Launch", styles['SecH2']))
    story.append(Paragraph(
        "Open a separate terminal window. Run these commands to install node dependencies "
        "and run the Next.js development portal:",
        styles['ManualBody']
    ))

    fe_setup_cmds = (
        "<code># Navigate into the frontend root directory<br/>"
        "cd frontend<br/><br/>"
        "# Install required Node.js package dependencies from package.json<br/>"
        "npm install<br/><br/>"
        "# Start the Next.js local development server (accessible via http://localhost:3000)<br/>"
        "npm run dev</code>"
    )
    story.append(Paragraph(fe_setup_cmds, styles['ManualCode']))
    story.append(Spacer(1, 10))

    # Summary box
    summary_data = [[
        Paragraph("<b>Final Launch Verification Steps</b><br/>"
                  "1. Open <b>http://localhost:3000/auth/register</b> to register the admin user and tenant.<br/>"
                  "2. Use <b>http://localhost:8000/docs</b> to explore the FastAPI Swagger documentation UI.<br/>"
                  "3. Run <b>ollama pull qwen2.5-coder</b> or <b>ollama pull llama3.1</b> on the host server CLI.<br/>"
                  "4. Ensure Redis is listening on port 6379 for token revocation operations.",
                  styles['ManualBody'])
    ]]
    summary_table = Table(summary_data, colWidths=[504])
    summary_table.setStyle(TableStyle([
        ('BACKGROUND', (0,0), (-1,-1), c_light_bg),
        ('BOX', (0,0), (-1,-1), 1, c_border),
        ('PADDING', (0,0), (-1,-1), 8),
    ]))
    story.append(summary_table)

    # Build the PDF
    doc.build(story, canvasmaker=NumberedCanvas)
    print(f"Successfully generated {filename}")


if __name__ == "__main__":
    build_pdf()
