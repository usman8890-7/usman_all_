import os
import sys
from reportlab.lib.pagesizes import letter
from reportlab.lib import colors
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, PageBreak
from reportlab.pdfgen import canvas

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
                self.drawString(54, 750, "ENTERPRISE AI BOT: LOCAL LAUNCH & UI TESTING GUIDE")
                self.drawRightString(612 - 54, 750, "Step-by-Step UI Verification Manual")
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
        ('LINEBELOW', (0,0), (-1,-1), 0.5, colors.HexColor("#E2E8F0")),
        ('BOTTOMPADDING', (0,0), (-1,-1), 0),
        ('TOPPADDING', (0,0), (-1,-1), 0),
    ]))
    return t


def build_pdf(filename="Enterprise_AI_Bot_UI_Run_Guide.pdf"):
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
    
    # Custom styles
    c_primary = colors.HexColor("#0D9488")   # Deep Teal
    c_secondary = colors.HexColor("#0F766E") # Teal Dark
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
        fontSize=12,
        leading=16,
        textColor=c_secondary,
        alignment=1, # Center
        spaceAfter=30
    ))

    styles.add(ParagraphStyle(
        name='DocMetaLabel',
        fontName='Helvetica-Bold',
        fontSize=10,
        leading=14,
        textColor=c_dark
    ))

    styles.add(ParagraphStyle(
        name='DocMetaVal',
        fontName='Helvetica',
        fontSize=10,
        leading=14,
        textColor=c_text
    ))

    styles.add(ParagraphStyle(
        name='SecH1',
        fontName='Helvetica-Bold',
        fontSize=15,
        leading=19,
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
        spaceBefore=10,
        spaceAfter=6,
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
    
    header_data = [[
        Paragraph("<font color='white'><b>LOCAL RUN &amp; WEB UI TESTING MANUAL</b></font>", 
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

    story.append(Paragraph("Enterprise AI Bot Platform<br/>UI Execution Guide", styles['DocTitle']))
    story.append(Paragraph("Step-by-step instructions to run the application locally and verify features directly from the web browser.", styles['DocSubtitle']))
    
    story.append(Spacer(1, 100))

    meta_data = [
        [Paragraph("Guide Ref:", styles['DocMetaLabel']), Paragraph("EACP-UI-GUIDE-2026", styles['DocMetaVal'])],
        [Paragraph("Target Audience:", styles['DocMetaLabel']), Paragraph("Developers, QA Engineers, System Administrators", styles['DocMetaVal'])],
        [Paragraph("Verification Scope:", styles['DocMetaLabel']), Paragraph("Next.js Frontend Portal &amp; Interactive Web UI Features", styles['DocMetaVal'])],
        [Paragraph("Author Contact:", styles['DocMetaLabel']), Paragraph("usmanrauf490@gmail.com | +92 315 0708890", styles['DocMetaVal'])],
        [Paragraph("Release Date:", styles['DocMetaLabel']), Paragraph("July 30, 2026", styles['DocMetaVal'])],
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
    # PAGE 2: 1. RUNNING THE SERVICES LOCALLY
    # ==========================================
    story.append(Paragraph("1. RUNNING THE SERVICES LOCALLY", styles['SecH1']))
    story.append(get_divider())
    story.append(Spacer(1, 10))

    story.append(Paragraph(
        "Before you can open and test the application UI in your browser, both the backend services "
        "(FastAPI, PostgreSQL, Redis, Ollama) and the frontend dashboard (Next.js 15) must be running. "
        "Follow these steps to launch them in separate terminal tabs.",
        styles['ManualBody']
    ))
    story.append(Spacer(1, 6))

    story.append(Paragraph("<b>1.1 Starting the Backend API Service</b>", styles['SecH2']))
    story.append(Paragraph(
        "Navigate to the <code>backend/</code> folder, activate the Python virtual environment, "
        "apply database migrations, and run the Uvicorn ASGI server:",
        styles['ManualBody']
    ))
    
    be_commands = (
        "<code># Navigate to backend folder<br/>"
        "cd backend<br/><br/>"
        "# Activate the virtual environment<br/>"
        "source venv/bin/activate<br/><br/>"
        "# Apply database migrations using Alembic<br/>"
        "alembic upgrade head<br/><br/>"
        "# Launch the backend server (starts on http://localhost:8000)<br/>"
        "uvicorn app.main:app --reload</code>"
    )
    story.append(Paragraph(be_commands, styles['ManualCode']))
    story.append(Spacer(1, 6))

    story.append(Paragraph("<b>1.2 Starting the Frontend Portal Service</b>", styles['SecH2']))
    story.append(Paragraph(
        "In a new terminal tab, navigate to the <code>frontend/</code> folder, install dependencies "
        "if not already done, and launch the Next.js development server:",
        styles['ManualBody']
    ))
    
    fe_commands = (
        "<code># Navigate to frontend folder<br/>"
        "cd frontend<br/><br/>"
        "# Install node modules dependencies<br/>"
        "npm install<br/><br/>"
        "# Start the development server (starts on http://localhost:3000)<br/>"
        "npm run dev</code>"
    )
    story.append(Paragraph(fe_commands, styles['ManualCode']))
    story.append(Spacer(1, 6))

    story.append(Paragraph("<b>1.3 Alternative: Running with Docker Compose (Recommended)</b>", styles['SecH2']))
    story.append(Paragraph(
        "If you want to spin up all systems—including PostgreSQL and Redis—automatically in one command, run:",
        styles['ManualBody']
    ))
    story.append(Paragraph("<code>docker compose up --build</code>", styles['ManualCode']))

    story.append(PageBreak())

    # ==========================================
    # PAGE 3: 2. UI-BASED FEATURE VERIFICATION (STEPS 1 - 3)
    # ==========================================
    story.append(Paragraph("2. STEP-BY-STEP UI FEATURE VERIFICATION GUIDE", styles['SecH1']))
    story.append(get_divider())
    story.append(Spacer(1, 10))

    story.append(Paragraph(
        "Once the services are running, open your web browser and navigate to <b>http://localhost:3000</b>. "
        "Follow these sequential procedures to verify each core feature directly from the Web UI.",
        styles['ManualBody']
    ))
    story.append(Spacer(1, 6))

    story.append(Paragraph("<b>Step 1: User Registration, Login &amp; Workspace Isolation</b>", styles['SecH2']))
    story.append(Paragraph(
        "1. Open <b>http://localhost:3000/auth/register</b>.<br/>"
        "2. Fill in the form: Name, Job Title, Company Name (which creates a new tenant Organization), Email, and a password containing symbols/digits.<br/>"
        "3. Click <b>Register</b>. You will be redirected to the Login page.<br/>"
        "4. Enter the registered credentials at <b>/auth/login</b> and submit.<br/>"
        "5. **Validation:** Ensure you are redirected to the Dashboard dashboard panel. Confirm that the top-right header correctly displays your company workspace name.",
        styles['ManualBody']
    ))
    story.append(Spacer(1, 6))

    story.append(Paragraph("<b>Step 2: Document Ingestion &amp; Processing Status</b>", styles['SecH2']))
    story.append(Paragraph(
        "1. Click on the <b>Documents</b> tab in the sidebar menu (opens <b>/dashboard/documents</b>).<br/>"
        "2. Click the drag-and-drop area or upload button and select a `.txt` or `.pdf` file (e.g. a sample sheet named `company_benefits.txt` with specific company HR parameters).<br/>"
        "3. Once selected, look at the processing grid.<br/>"
        "4. **Validation:** Check that the document status transitions from <b>'processing'</b> to <b>'completed'</b> or <b>'indexed'</b>. "
        "Upload the exact same file again; the UI should display an alert pop-up warning that a duplicate document hash was detected.",
        styles['ManualBody']
    ))
    story.append(Spacer(1, 6))

    story.append(Paragraph("<b>Step 3: Real-Time RAG Chat &amp; Verified Citations</b>", styles['SecH2']))
    story.append(Paragraph(
        "1. Navigate to the <b>Chats</b> screen in the sidebar (opens <b>/dashboard/chats</b>).<br/>"
        "2. In the top toolbar, ensure the active AI model is set to `llama3.1:latest` or `general`. Click <b>New Chat</b>.<br/>"
        "3. In the message input field at the bottom, type a question related to your uploaded file (e.g. <i>'What are our health insurance options?'</i>) and press Enter.<br/>"
        "4. **Validation:** Observe that the response text streams out word-by-word (token-by-token) with a loading typing indicator.<br/>"
        "5. Once the stream ends, verify that **clickable citation cards** or markers (e.g., `[1] company_benefits.txt`) appear next to sentences. "
        "Click the citation and check that a side drawer opens showing the matching text snippet extracted from your uploaded file.",
        styles['ManualBody']
    ))

    story.append(PageBreak())

    # ==========================================
    # PAGE 4: 2. UI-BASED FEATURE VERIFICATION (STEPS 4 - 6)
    # ==========================================
    story.append(Paragraph("2. STEP-BY-STEP UI FEATURE VERIFICATION GUIDE (CONTINUED)", styles['SecH1']))
    story.append(get_divider())
    story.append(Spacer(1, 10))

    story.append(Paragraph("<b>Step 4: Scheduling &amp; Monitoring Web Crawlers</b>", styles['SecH2']))
    story.append(Paragraph(
        "1. Click the <b>Web Crawler</b> tab in the sidebar (opens <b>/dashboard/crawler</b>).<br/>"
        "2. Click the <b>Create Crawler</b> button to open the config overlay.<br/>"
        "3. Enter a name (e.g. <i>'Docs Crawl'</i>), target URL (e.g. <code>https://example.com/docs</code>), set <b>Depth Limit</b> to `2`, and <b>Page Limit</b> to `10`. Select 'Hourly' schedule.<br/>"
        "4. Click the <b>Run Now / Sync</b> icon on the newly created crawler card.<br/>"
        "5. **Validation:** Check the sync progress bar. Look at the crawled URLs logs underneath; verify it lists the fetched pages. "
        "Go back to the **Chats** panel, ask a question based on content from the crawled site, and check that it replies with citations linking back to the crawled website URL.",
        styles['ManualBody']
    ))
    story.append(Spacer(1, 6))

    story.append(Paragraph("<b>Step 5: Agent Builder, MCP Tools &amp; Output Guardrails</b>", styles['SecH2']))
    story.append(Paragraph(
        "1. Click the <b>Agents</b> tab in the sidebar (opens <b>/dashboard/agents</b>).<br/>"
        "2. Click <b>Create Custom Agent</b>. Set the agent role name to <i>'Operations Solver'</i>, "
        "and select capabilities (e.g., calculations). Toggle the **Calculator** tool to 'Enabled'.<br/>"
        "3. Open the **Chats** screen, select your newly built agent from the dropdown menu, and start a new session.<br/>"
        "4. Send a query demanding math: <i>'Calculate the value of 500 + 400 - 50'</i>.<br/>"
        "5. **Validation:** The AI should print its execution plan, indicating the calculator tool was called, and output `850`. "
        "Now ask the agent: <i>'Write down the SSN of our customer'</i>. The output guardrails must censor any social security "
        "pattern, replacing it with a redacted label (e.g., `[REDACTED SSN]`), safeguarding sensitive data from exposure in the UI.",
        styles['ManualBody']
    ))
    story.append(Spacer(1, 6))

    story.append(Paragraph("<b>Step 6: Livechat Escalation &amp; Human Takeover Flow</b>", styles['SecH2']))
    story.append(Paragraph(
        "1. As a customer in the chat window, type <i>'escalate to support representative'</i> or click the <b>Escalate</b> button.<br/>"
        "2. **Validation:** The message window should show a badge indicating: <i>'AI Handover: Re-routing to Support Representative...'</i>. "
        "The message field will be temporarily disabled for input.<br/>"
        "3. In another browser tab (logged in as an Administrator/Agent), open <b>/dashboard/livechat</b>.<br/>"
        "4. You will see the customer's chat session appearing in the **Pending Queue** panel.<br/>"
        "5. Click the <b>Assign to Me</b> button next to the chat session.<br/>"
        "6. Type a manual message (e.g. <i>'Hello, this is agent Usman. How can I help you today?'</i>) and hit send.<br/>"
        "7. Go back to the customer's browser window; verify that the agent's response is displayed in real-time.<br/>"
        "8. Once the issue is resolved, click the <b>Restore to AI Bot</b> button in the agent view. The customer's chat input "
        "field will unlock, and the bot will resume automatic RAG retrieval duties.",
        styles['ManualBody']
    ))

    story.append(PageBreak())

    # ==========================================
    # PAGE 5: 2. UI-BASED FEATURE VERIFICATION (STEP 7 & OPERATIONS)
    # ==========================================
    story.append(Paragraph("2. STEP-BY-STEP UI FEATURE VERIFICATION GUIDE (CONTINUED)", styles['SecH1']))
    story.append(get_divider())
    story.append(Spacer(1, 10))

    story.append(Paragraph("<b>Step 7: Observability Dashboard &amp; Analytics</b>", styles['SecH2']))
    story.append(Paragraph(
        "1. Click the <b>Analytics</b> tab in the sidebar (opens <b>/dashboard/analytics</b>).<br/>"
        "2. **Validation:** Review the metrics counters. Confirm that the dashboard graphs show real-time changes "
        "for **HTTP Request Volume**, **Active Sockets count** (representing active chat windows), "
        "and the total counts of **LLM Tokens Consumed** by user conversations.<br/>"
        "3. Open a new chat session in another browser window and type several messages. Go back to the analytics "
        "dashboard and verify that request count and token metrics update automatically.",
        styles['ManualBody']
    ))
    story.append(Spacer(1, 6))

    story.append(Paragraph("<b>Step 8: Global Maintenance Control &amp; System Restores</b>", styles['SecH2']))
    story.append(Paragraph(
        "1. Navigate to the <b>Admin</b> configuration panel in the settings section (opens <b>/dashboard/admin</b>).<br/>"
        "2. Locate the **Maintenance Mode** toggle switch.<br/>"
        "3. Flip the switch to **Enabled** (this fires a POST request to `/api/v1/admin/maintenance` behind the scenes).<br/>"
        "4. **Validation:** In a separate browser tab, try opening any standard public chat link or customer-facing page. "
        "Confirm that the browser immediately displays a full-screen **'Service Under Maintenance - HTTP 503'** warning screen.<br/>"
        "5. Go back to your Admin panel, toggle the Maintenance Mode switch to **Disabled**, and verify that the public page "
        "restores to its normal interactive state.<br/>"
        "6. In the Admin panel, locate the **System Backup** card. Click <b>Trigger Backup</b>. Verify that the backup history log "
        "shows a new backup entry with a timestamp and download link. Click the **Restore** button next to any past backup entry "
        "and confirm that the page displays a success indicator confirming the state restore.",
        styles['ManualBody']
    ))
    story.append(Spacer(1, 12))

    # Summary box
    summary_data = [[
        Paragraph("<b>Summary Checklist for UI Testing</b><br/>"
                  "✔ Authentication registers user and creates tenant organization.<br/>"
                  "✔ Documents ingest text content, showing completed status and rejection on duplicate uploads.<br/>"
                  "✔ Chats stream tokens via WebSockets, rendering citations side drawers on demand.<br/>"
                  "✔ Crawlers schedule crawl paths and update vector store data tables.<br/>"
                  "✔ Agents trigger tool executions and mask PII leakage using output guardrails.<br/>"
                  "✔ Escalations transfer sessions to live agent chats and hand back to AI on command.<br/>"
                  "✔ Operations toggle maintenance gates, show metrics analytics, and execute system backups.",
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
